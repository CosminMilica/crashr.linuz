---
title: "Alter & views"
order: 8
level: changing-data
summary: "Changing a table that is in use: which ALTER TABLE forms only touch metadata and which rewrite the table in each engine, the MODIFY trap in MySQL, and views, updatable views and materialized views."
topics: ["ALTER TABLE", "ALGORITHM=INSTANT", "VIEW", "MATERIALIZED VIEW"]
takeaways:
  - "Adding a column with a constant default is a metadata change in both engines; changing a column type rewrites the table."
  - "A type change can silently round data: `numeric(10,2)` to `integer` turned 79.90 into 80 in both engines."
  - "MySQL `MODIFY COLUMN` restates the whole definition, so leaving out `NOT NULL` makes the column nullable."
  - "Ask MySQL for `ALGORITHM=INSTANT` or `INPLACE, LOCK=NONE` explicitly; it then fails instead of choosing a blocking copy."
  - "A view stores a query, not data; PostgreSQL has materialized views you refresh, MySQL has none."
---

## ALTER TABLE changes a live table

Schemas change: a new column, a longer name, a rule that was missing. `ALTER TABLE` does it, and the question for an operator is how much work it makes the server do and what it locks meanwhile. A tiny change can take milliseconds, and an innocent-looking one can rewrite a 200 GB table while blocking every writer.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Three levels of ALTER TABLE work. Level 1, metadata only: adding a column with a constant default, dropping or renaming a column; instant. Level 2, table rebuilt while writes continue: MySQL INPLACE operations such as widening a varchar or adding an index. Level 3, table rewritten while writes are blocked: PostgreSQL column type changes, and MySQL COPY operations.">
    <defs><marker id="b0308-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M242 36H262" marker-end="url(#b0308-head)" />
    <path class="edge" d="M498 36H518" marker-end="url(#b0308-head)" />
    <text class="edge-label" x="380" y="172">more work and longer locks</text>
    <g class="node node--ok"><rect x="2" y="16" width="240" height="40" rx="8" /><text x="122" y="36">metadata only</text></g>
    <g class="node node--call"><rect x="264" y="16" width="234" height="40" rx="8" /><text x="381" y="36">rebuild, writes go on</text></g>
    <g class="node node--muted"><rect x="520" y="16" width="238" height="40" rx="8" /><text x="639" y="36">rewrite, writes blocked</text></g>
    <g class="node node--muted"><rect x="2" y="76" width="240" height="74" rx="8" /><text x="122" y="94">add column + default</text><text x="122" y="114">drop column, rename</text><text x="122" y="134">MySQL: ALGORITHM=INSTANT</text></g>
    <g class="node node--muted"><rect x="264" y="76" width="234" height="74" rx="8" /><text x="381" y="94">MySQL ALGORITHM=INPLACE</text><text x="381" y="114">widen a VARCHAR</text><text x="381" y="134">add an index</text></g>
    <g class="node node--muted"><rect x="520" y="76" width="238" height="74" rx="8" /><text x="639" y="94">PostgreSQL type change</text><text x="639" y="114">volatile default</text><text x="639" y="134">MySQL ALGORITHM=COPY</text></g>
  </svg>
  <figcaption>Know which of the three an ALTER is before you run it on a big table</figcaption>
</figure>

The daily forms, side by side:

| Task | PostgreSQL | MySQL |
|---|---|---|
| Add a column | `ALTER TABLE t ADD COLUMN c boolean NOT NULL DEFAULT false` | the same |
| Drop a column | `ALTER TABLE t DROP COLUMN c` | the same |
| Rename a column | `ALTER TABLE t RENAME COLUMN a TO b` | the same |
| Change a type | `ALTER COLUMN c TYPE varchar(200)` | `MODIFY COLUMN c VARCHAR(200) NOT NULL` |
| Forbid NULL | `ALTER COLUMN c SET NOT NULL` | `MODIFY COLUMN c ... NOT NULL` |
| Set a default | `ALTER COLUMN c SET DEFAULT 'x'` | `ALTER COLUMN c SET DEFAULT 'x'` |
| Add or drop a rule | `ADD CONSTRAINT name CHECK (...)`, `DROP CONSTRAINT name` | `ADD CONSTRAINT ...`, `DROP CHECK name`, `DROP FOREIGN KEY name` |
| Rename the table | `ALTER TABLE t RENAME TO t2` | `RENAME TABLE t TO t2` |

Several changes can be put in one statement, separated by commas, and then the table is processed once.

### PostgreSQL: what rewrites the table

A rewrite writes a complete new copy of the table (and its indexes) and holds an `ACCESS EXCLUSIVE` lock the whole time, which blocks even `SELECT`. You can see a rewrite by looking at the table's file name, which changes when the table is rewritten:

```
shop=# SELECT pg_relation_filepath('customers') AS file;
       file       
------------------
 base/18543/18545
(1 row)

shop=# ALTER TABLE customers ADD COLUMN marketing_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE
shop=# SELECT pg_relation_filepath('customers') AS file;
       file       
------------------
 base/18543/18545
(1 row)

shop=# ALTER TABLE customers ALTER COLUMN name TYPE varchar(200);
ALTER TABLE
shop=# SELECT pg_relation_filepath('customers') AS file;
       file       
------------------
 base/18543/18621
(1 row)
```

The new column with a constant default did not touch the file: PostgreSQL keeps the default in the catalog. Changing `text` to `varchar(200)` produced a new file, a rewrite. Changing it back to `text` did not (the file stayed 18621), and neither does widening a `varchar`. The rules of thumb:

| Does not rewrite | Rewrites |
|---|---|
| `ADD COLUMN` with no default, or a constant default | `ADD COLUMN` with a volatile default such as `gen_random_uuid()` or `clock_timestamp()` |
| `DROP COLUMN`, `RENAME` | most `ALTER COLUMN ... TYPE` changes (`bigint` to `integer`, `text` to `varchar(n)`) |
| `SET DEFAULT`, `DROP NOT NULL` | `ADD COLUMN ... GENERATED ... IDENTITY` or a stored generated column |
| widening `varchar(n)`, `varchar(n)` to `text` | |

`SET NOT NULL` and `ADD CONSTRAINT` do not rewrite but they scan the whole table to check the rows. `ADD CONSTRAINT ... NOT VALID` skips the scan for old rows, and a later `VALIDATE CONSTRAINT` checks them with a lighter lock. The Upgrades & migrations section builds on this for zero-downtime releases.

```
shop=# ALTER TABLE customers ADD COLUMN mobile text;
ALTER TABLE
shop=# ALTER TABLE customers ALTER COLUMN mobile SET NOT NULL;
ERROR:  column "mobile" of relation "customers" contains null values
```

A well-behaved migration adds the column, backfills it in batches, and only then sets `NOT NULL`. Most PostgreSQL DDL is transactional, so a failing migration rolls back whole; that makes `BEGIN; ALTER ...; SELECT ...; ROLLBACK;` a good way to try a change:

```
shop=# BEGIN;
shop=*# ALTER TABLE products ALTER COLUMN price TYPE integer;
ALTER TABLE
shop=*# SELECT sku, price FROM products ORDER BY id LIMIT 2;
  sku   | price 
--------+-------
 KB-001 |    80
 MS-002 |    25
(2 rows)

shop=*# ROLLBACK;
```

PostgreSQL did not refuse: it rounded 79.90 to 80 and 24.50 to 25, because the cast from `numeric` to `integer` rounds. A type change on a populated column is data conversion, so look at the result before you commit it.

### MySQL: ALGORITHM and LOCK

MySQL describes how an `ALTER` runs with two clauses. Say what you accept, and the server refuses to do anything heavier:

| `ALGORITHM` | What it does | Concurrent writes |
|---|---|---|
| `INSTANT` | changes only the data dictionary | yes |
| `INPLACE` | changes the table in place, may rebuild it | normally yes |
| `COPY` | builds a copy of the table, then swaps | no |

Without a clause MySQL picks the best of these that the operation supports, silently falling back to `COPY`. With the clause, an operation that cannot run that way fails at once, before it touches data. `LOCK=NONE` adds "refuse if it would block writers".

```
mysql> ALTER TABLE customers ADD COLUMN marketing_opt_in BOOLEAN NOT NULL DEFAULT false;
Query OK, 0 rows affected (0.01 sec)
Records: 0  Duplicates: 0  Warnings: 0

mysql> ALTER TABLE customers MODIFY COLUMN name VARCHAR(200) NOT NULL, ALGORITHM=INSTANT;
ERROR 1845 (0A000): ALGORITHM=INSTANT is not supported for this operation. Try ALGORITHM=COPY/INPLACE.

mysql> ALTER TABLE customers MODIFY COLUMN name VARCHAR(200) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE;
Query OK, 0 rows affected (0.00 sec)
Records: 0  Duplicates: 0  Warnings: 0

mysql> ALTER TABLE customers ADD INDEX idx_country (country), ALGORITHM=INSTANT;
ERROR 1845 (0A000): ALGORITHM=INSTANT is not supported for this operation. Try ALGORITHM=COPY/INPLACE.

mysql> ALTER TABLE customers ADD INDEX idx_country (country), ALGORITHM=INPLACE, LOCK=NONE;
Query OK, 0 rows affected (0.01 sec)
Records: 0  Duplicates: 0  Warnings: 0
```

In 8.4, adding a column, dropping a column, renaming a table and setting or dropping a default are `INSTANT`, with limits listed in the manual. Widening a `VARCHAR` and adding an index are `INPLACE`. Changing a column type is a table rebuild. Write the clause in every migration you run on a large table, and put `ALGORITHM=INSTANT` or `ALGORITHM=INPLACE, LOCK=NONE` where it must hold. Even those can wait on the table's metadata lock behind a long-running transaction, and everything queues behind them, which the Transactions & locking section covers.

### The MODIFY trap

`MODIFY COLUMN` replaces the whole column definition, not just the part you meant to change. A statement that leaves out `NOT NULL` makes the column nullable:

```
mysql> ALTER TABLE customers MODIFY COLUMN name VARCHAR(300);
Query OK, 0 rows affected (0.00 sec)
Records: 0  Duplicates: 0  Warnings: 0

mysql> DESCRIBE customers;
+------------------+-----------------+------+-----+-------------------+-------------------+
| Field            | Type            | Null | Key | Default           | Extra             |
+------------------+-----------------+------+-----+-------------------+-------------------+
| id               | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| email            | varchar(255)    | NO   | UNI | NULL              |                   |
| name             | varchar(300)    | YES  |     | NULL              |                   |
...
```

`name` lost its `NOT NULL`. The same goes for defaults, comments and the character set. Copy the full current definition from `SHOW CREATE TABLE` and change only the part you want. MySQL converts types just as PostgreSQL does: `MODIFY COLUMN price INT UNSIGNED NOT NULL` on `products` stored 80 and 25 where the prices were 79.90 and 24.50, and since MySQL DDL commits at once there is no rollback. Test on a copy.

## Views

A **view** is a saved query with a name. It stores no data: every time you select from it the database runs the query. Views hide joins behind a stable name, give a read-only window to a reporting role, and let you change the tables underneath without changing the callers.

```
CREATE VIEW order_totals AS
SELECT o.id AS order_id, o.customer_id, o.status, o.ordered_at,
       SUM(i.quantity * i.unit_price) AS total
FROM orders o JOIN order_items i ON i.order_id = o.id
GROUP BY o.id;
```

The statement is the same in both engines (the shop has no `total` column, as section 1 explained, and this view computes it). Use it like a table:

```
shop=# SELECT * FROM order_totals WHERE total > 200 ORDER BY order_id;
 order_id | customer_id |  status   |       ordered_at       | total  
----------+-------------+-----------+------------------------+--------
        2 |           2 | delivered | 2026-01-15 15:30:00+00 | 234.80
        5 |           4 | cancelled | 2026-02-12 19:00:00+00 | 219.00
        9 |           6 | paid      | 2026-03-10 21:30:00+00 | 226.90
(3 rows)
```

The rules that matter in operation:

- `CREATE OR REPLACE VIEW` may add columns at the end, but not drop or reorder them. PostgreSQL answers `ERROR:  cannot drop columns from view`. To change a view incompatibly, drop it and create it again.
- A view can have dependants. `DROP TABLE orders` is refused while `order_totals` uses it, and the error lists every view that does. `DROP ... CASCADE` removes them too.
- **Renames.** PostgreSQL stores the view by column identity, so renaming `orders.ordered_at` to `placed_at` rewrites the view to `o.placed_at AS ordered_at` and callers see no change. MySQL stores the text, so the same rename leaves the view broken:

```
mysql> ALTER TABLE orders RENAME COLUMN ordered_at TO placed_at;
mysql> SELECT * FROM order_totals LIMIT 1;
ERROR 1356 (HY000): View 'shop.order_totals' references invalid table(s) or column(s) or function(s) or definer/invoker of view lack rights to use them
```

- **Security.** By default a PostgreSQL view reads its tables with the privileges of the **view owner**, so a role with access to the view needs none on the tables. `WITH (security_invoker = true)` makes it use the caller's privileges instead. A MySQL view has `SQL SECURITY DEFINER` by default and an `INVOKER` option; the definer must keep the rights the view needs, or the view fails as above. The Users & access section covers the privilege side.

### Updating through a view

A view over one table with no grouping can be updated, and `WITH CHECK OPTION` stops a change from moving a row out of the view:

```
shop=# CREATE VIEW ro_customers AS SELECT id, name, country FROM customers
shop-# WHERE country = 'RO' WITH CHECK OPTION;
CREATE VIEW
shop=# UPDATE ro_customers SET country = 'DE' WHERE id = 1;
ERROR:  new row violates check option for view "ro_customers"
DETAIL:  Failing row contains (1, ana.pop@example.com, Ana Pop, DE, 2026-01-05 08:30:00+00).

mysql> UPDATE ro_customers SET country = 'DE' WHERE id = 1;
ERROR 1369 (HY000): CHECK OPTION failed 'shop.ro_customers'
```

A view with `GROUP BY`, `DISTINCT` or an aggregate is read-only: `ERROR:  cannot update view "order_totals"` in PostgreSQL, `ERROR 1288 (HY000): The target table order_totals of the UPDATE is not updatable` in MySQL.

### Materialized views (PostgreSQL)

A normal view recomputes every time, so a heavy report query is as slow as it always was. PostgreSQL can store the result: a **materialized view** holds the rows until you refresh it.

```
shop=# CREATE MATERIALIZED VIEW daily_revenue AS
shop-# SELECT o.ordered_at::date AS day, SUM(i.quantity * i.unit_price) AS revenue
shop-# FROM orders o JOIN order_items i ON i.order_id = o.id
shop-# WHERE o.status <> 'cancelled' GROUP BY 1;
SELECT 12
shop=# REFRESH MATERIALIZED VIEW CONCURRENTLY daily_revenue;
ERROR:  cannot refresh materialized view "public.daily_revenue" concurrently
HINT:  Create a unique index with no WHERE clause on one or more columns of the materialized view.
shop=# CREATE UNIQUE INDEX ON daily_revenue (day);
CREATE INDEX
shop=# REFRESH MATERIALIZED VIEW CONCURRENTLY daily_revenue;
REFRESH MATERIALIZED VIEW
```

A plain `REFRESH` locks out readers while it rebuilds; `CONCURRENTLY` keeps the old rows readable and needs a unique index. Nothing refreshes it by itself: schedule the refresh (cron, `pg_cron`, your job runner) and monitor its age. MySQL has no materialized views. The usual replacement is a summary table that a scheduled event or job refills, for example with the upsert from the Upserts module.

> **Note:** Anything that depends on a column blocks dropping or retyping it. Before a risky `ALTER`, list dependants (`\d+ table`, `SHOW CREATE VIEW`, the error from a plain `DROP`) so that the migration does not fail halfway.

> **Key idea:** Know what an `ALTER` costs before you run it: metadata-only changes are instant, a PostgreSQL type change or volatile default rewrites the table under an exclusive lock, and in MySQL you name `ALGORITHM` and `LOCK` so it fails instead of blocking; restate the whole column in `MODIFY`, and remember a view is a stored query while a materialized view is stored data you refresh.
