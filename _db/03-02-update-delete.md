---
title: "Update & delete"
order: 2
level: changing-data
summary: "Changing and removing rows without accidents: the transaction habit, UPDATE and DELETE with joins, safe-update mode, batched deletes, foreign key errors, and TRUNCATE versus DELETE."
topics: ["UPDATE", "DELETE", "TRUNCATE", "sql_safe_updates"]
takeaways:
  - "`UPDATE` or `DELETE` without `WHERE` hits every row; run the same `WHERE` as a `SELECT` first and use a transaction."
  - "Compare the reported row count with what you expected before you `COMMIT`; `ROLLBACK` costs nothing."
  - "To use another table, PostgreSQL has `UPDATE ... FROM` and `DELETE ... USING`; MySQL joins in the `UPDATE` or `DELETE` itself."
  - "Delete old rows in batches of about a thousand per transaction so locks stay short and replicas keep up."
  - "`TRUNCATE` is fast and resets counters, but MySQL commits it at once and PostgreSQL can roll it back."
---

## The safe habit

`UPDATE` and `DELETE` have no undo button once you commit, and a missing `WHERE` is the classic outage: every row changed or gone. A routine that costs ten seconds and prevents it:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="Safe change workflow. Step 1, run a SELECT with the same WHERE to see the rows. Step 2, BEGIN a transaction. Step 3, run the UPDATE or DELETE and read the row count. If the count is what you expected, COMMIT. If not, ROLLBACK and fix the WHERE.">
    <defs><marker id="b0302-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M178 36H206" marker-end="url(#b0302-head)" />
    <path class="edge" d="M326 36H354" marker-end="url(#b0302-head)" />
    <path class="edge" d="M544 36H562" marker-end="url(#b0302-head)" />
    <path class="edge" d="M449 56V94" marker-end="url(#b0302-head)" />
    <g class="node node--muted"><rect x="2" y="16" width="176" height="40" rx="8" /><text x="90" y="36">SELECT same WHERE</text></g>
    <g class="node node--proc"><rect x="208" y="16" width="118" height="40" rx="8" /><text x="267" y="36">BEGIN</text></g>
    <g class="node node--call"><rect x="356" y="16" width="188" height="40" rx="8" /><text x="450" y="36">UPDATE / DELETE</text></g>
    <g class="node node--ok"><rect x="564" y="16" width="194" height="40" rx="8" /><text x="661" y="36">count ok: COMMIT</text></g>
    <g class="node node--muted"><rect x="356" y="96" width="188" height="40" rx="8" /><text x="450" y="116">wrong: ROLLBACK</text></g>
  </svg>
  <figcaption>Look first, change inside a transaction, compare the count, then commit or roll back</figcaption>
</figure>

The Transactions & locking section explains `BEGIN`, `COMMIT` and isolation in depth. For now: both engines run every statement in its own transaction unless you open one with `BEGIN` (or `START TRANSACTION` in MySQL), and a transaction you never close keeps its locks, so do not walk away from an open one.

```
shop=# BEGIN;
BEGIN
shop=*# UPDATE products SET price = round(price * 1.10, 2)
shop-*# WHERE sku IN ('MS-002', 'CB-005')
shop-*# RETURNING sku, price;
  sku   | price 
--------+-------
 MS-002 | 26.95
 CB-005 |  8.69
(2 rows)

UPDATE 2
shop=*# ROLLBACK;
ROLLBACK
```

The `*` in the prompt means a transaction is open. The command tag `UPDATE 2` is the row count to compare. PostgreSQL 18 and later can also return the old and new row in one statement, which is a ready-made audit of what changed:

```
shop=*# UPDATE products SET price = price * 2
shop-*# RETURNING WITH (OLD AS o, NEW AS n) sku, o.price AS old_price, n.price AS new_price;
  sku   | old_price | new_price 
--------+-----------+-----------
 KB-001 |     79.90 |    159.80
 HD-003 |     39.00 |     78.00
 MN-004 |    219.00 |    438.00
 WC-006 |     49.90 |     99.80
 MS-002 |     26.95 |     53.90
 CB-005 |      8.69 |     17.38
(6 rows)

UPDATE 6
```

That statement had no `WHERE`, and the transaction is the only reason it is harmless: it was rolled back. In MySQL there is no `RETURNING`, so the row count comes from `ROW_COUNT()` (or the client's "Rows matched" line), and the rows from a `SELECT` before and after:

```
mysql> START TRANSACTION;
mysql> UPDATE products SET price = round(price * 1.10, 2) WHERE sku IN ('MS-002', 'CB-005');
mysql> SELECT ROW_COUNT();
+-------------+
| ROW_COUNT() |
+-------------+
|           2 |
+-------------+
mysql> ROLLBACK;
```

> **Note:** After an `UPDATE`, MySQL counts only rows that really changed. A row set to the value it already has is matched but not counted, and the `mysql` client prints both numbers as `Rows matched` and `Changed`.

### Safe-update mode in MySQL

The `mysql` client has `--safe-updates` (also `--i-am-a-dummy`). It sets the session variable `sql_safe_updates`, and then the server refuses an `UPDATE` or `DELETE` that has no `WHERE` on a key column and no `LIMIT`:

```
mysql> SET sql_safe_updates = 1;
mysql> UPDATE products SET active = false;
ERROR 1175 (HY000): You are using safe update mode and you tried to update a table without a WHERE that uses a KEY column.
mysql> DELETE FROM orders;
ERROR 1175 (HY000): You are using safe update mode and you tried to update a table without a WHERE that uses a KEY column.
```

PostgreSQL has no such setting; the habit above is the protection there. Admins sometimes put `safe-updates` in the `[mysql]` group of `~/.my.cnf` for interactive work.

## Using another table

To update or delete rows based on a related table, the engines use different syntax for the same idea. Cancel the new orders of one customer, found by email:

```
shop=# UPDATE orders o SET status = 'cancelled'
shop-# FROM customers c
shop-# WHERE c.id = o.customer_id AND c.email = 'dan.ionescu@example.com' AND o.status = 'new'
shop-# RETURNING o.id, o.status;
 id |  status   
----+-----------
 12 | cancelled
(1 row)

UPDATE 1
```

```
mysql> UPDATE orders o JOIN customers c ON c.id = o.customer_id
    -> SET o.status = 'cancelled'
    -> WHERE c.email = 'dan.ionescu@example.com' AND o.status = 'new';
mysql> SELECT ROW_COUNT();
+-------------+
| ROW_COUNT() |
+-------------+
|           1 |
+-------------+
```

| | PostgreSQL | MySQL |
|---|---|---|
| Update with another table | `UPDATE t SET ... FROM other WHERE ...` | `UPDATE t JOIN other ON ... SET ...` |
| Delete with another table | `DELETE FROM t USING other WHERE ...` | `DELETE t FROM t JOIN other ON ... WHERE ...` |
| Row count | the command tag, e.g. `DELETE 3` | `ROW_COUNT()` |
| `ORDER BY` / `LIMIT` on `DELETE` and `UPDATE` | not available (use a subquery) | single-table form only |

A subquery works in both engines and is portable: `DELETE FROM orders WHERE customer_id IN (SELECT id FROM customers WHERE country = 'US')`. The `FROM` and `JOIN` forms have a trap: if the second table matches one target row several times, the row is updated only once. In PostgreSQL only one of the matching rows is used and you cannot tell which. Join to a table that gives one match per row.

## Deleting, and what stops you

A delete respects foreign keys. Customer 1 has orders, so the default rule (refuse) applies:

```
shop=# DELETE FROM customers WHERE id = 1;
ERROR:  update or delete on table "customers" violates foreign key constraint "orders_customer_id_fkey" on table "orders"
DETAIL:  Key (id)=(1) is still referenced from table "orders".

mysql> DELETE FROM customers WHERE id = 1;
ERROR 1451 (23000): Cannot delete or update a parent row: a foreign key constraint fails (`shop`.`orders`, CONSTRAINT `orders_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`))
```

Deleting an order is different: `order_items` was declared `ON DELETE CASCADE`, so the lines go with it. Order 5 is cancelled and has one line. Deleting it inside a transaction removes that line too (25 lines before, 24 after):

```
shop=# BEGIN;
shop=*# SELECT count(*) FROM order_items;
 count 
-------
    25
(1 row)

shop=*# DELETE FROM orders WHERE status = 'cancelled' RETURNING id;
 id 
----
  5
(1 row)

DELETE 1
shop=*# SELECT count(*) FROM order_items;
 count 
-------
    24
(1 row)

shop=*# ROLLBACK;
```

The Constraints module explains the delete rules. `DELETE` itself does not free disk space: both engines keep the space inside the table file for reuse, and the Maintenance section covers when and how to give it back.

### Batches for big deletes

Deleting 50 million old rows in one statement builds one huge transaction: long locks, a flood of log, replicas that fall behind, and a rollback that takes as long as the delete if it fails. Delete in chunks and repeat until zero rows are deleted:

```
shop=# DELETE FROM audit_log
shop-# WHERE id IN (SELECT id FROM audit_log
shop(#              WHERE logged_at < now() - interval '90 days'
shop(#              ORDER BY id LIMIT 1000);
DELETE 1000
```

```
mysql> DELETE FROM audit_log WHERE logged_at < NOW() - INTERVAL 90 DAY ORDER BY id LIMIT 1000;
mysql> SELECT ROW_COUNT();
+-------------+
| ROW_COUNT() |
+-------------+
|        1000 |
+-------------+
```

(`audit_log` is a scratch table with 5000 rows, used only for this example.) Run the statement from a script or a cron job in a loop, with a short sleep between rounds. When the whole table is old data by date, partitioning (Tuning section) lets you drop a partition instead.

## TRUNCATE

`TRUNCATE` empties a whole table by throwing away its storage instead of visiting rows. It is much faster than `DELETE` on a big table, takes no per-row work, and also resets the id counter in MySQL. It does not take a `WHERE`.

| | `DELETE FROM t` | `TRUNCATE t` |
|---|---|---|
| Speed on a large table | one row at a time | near instant |
| `WHERE` | yes | no, all rows |
| Rolled back | yes | PostgreSQL yes; MySQL no (commits immediately) |
| Id counter | kept | PostgreSQL kept unless `RESTART IDENTITY`; MySQL reset to 1 |
| Table referenced by a foreign key | works, the key rules apply | refused; PostgreSQL allows `CASCADE` |
| `ON DELETE` triggers | fire | do not fire |

Both engines refuse to truncate a table that other tables reference. PostgreSQL offers a way out, which empties the children too, so read the notice:

```
shop=# TRUNCATE orders;
ERROR:  cannot truncate a table referenced in a foreign key constraint
DETAIL:  Table "order_items" references "orders".
HINT:  Truncate table "order_items" at the same time, or use TRUNCATE ... CASCADE.
shop=# TRUNCATE orders CASCADE;
NOTICE:  truncate cascades to table "order_items"
TRUNCATE TABLE

mysql> TRUNCATE orders;
ERROR 1701 (42000): Cannot truncate a table referenced in a foreign key constraint (`shop`.`order_items`, CONSTRAINT `order_items_ibfk_1`)
```

The transaction difference is easy to see on a scratch table with three rows. `TRUNCATE` then `ROLLBACK` brings the rows back in PostgreSQL and does not in MySQL:

```
shop=# BEGIN; TRUNCATE audit_log; ROLLBACK;
shop=# SELECT count(*) FROM audit_log;
 count 
-------
     3
(1 row)

mysql> START TRANSACTION; TRUNCATE audit_log; ROLLBACK;
mysql> SELECT count(*) FROM audit_log;
+----------+
| count(*) |
+----------+
|        0 |
+----------+
```

For the id counter, the same scratch table in PostgreSQL gave id 4 after `DELETE` of three rows (the counter goes on), id 5 after `TRUNCATE`, and id 1 after `TRUNCATE ... RESTART IDENTITY`. In MySQL the counter went back to 1 after `TRUNCATE` and was 2 after a `DELETE` of that row.

> **Note:** `TRUNCATE` needs its own privilege (`TRUNCATE` in PostgreSQL, `DROP` in MySQL). Application accounts rarely need it. Test tooling that truncates "all tables" between runs should never point at a shared database.

> **Key idea:** Make every manual `UPDATE` and `DELETE` a three-step habit (`SELECT` the rows, change them in a transaction, check the row count before `COMMIT`), delete big sets in batches of about a thousand, and remember that `TRUNCATE` is fast and unfiltered, rolls back in PostgreSQL and commits instantly in MySQL.
