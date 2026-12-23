---
title: "Shaped indexes"
order: 4
level: indexes
summary: "Unique, expression (functional) and partial indexes: enforce rules the schema cannot express, index a computed value, or index only the rows you query."
topics: ["UNIQUE", "expression index", "partial index", "functional key part"]
takeaways:
  - "A unique index is the mechanism behind `UNIQUE`: the database refuses a duplicate with an error naming the key."
  - "An index on `lower(email)` takes `WHERE lower(email) = ...` from a 31.8 ms scan to 0.056 ms, but only for that exact expression."
  - "A partial index with `WHERE status = 'new'` was about 230 kB against 21 MB for a full index on the same column."
  - "MySQL has functional key parts and case-insensitive default collations, but no partial indexes."
  - "A query can use a partial index only if its WHERE clause visibly implies the index predicate."
---

## Unique indexes

A **unique index** is a normal B-tree that refuses a second entry with the same key. A `UNIQUE` constraint and a primary key are just names for it: both engines build a unique index behind the constraint, and you do not need to create another one on the same columns. The duplicate check and the lookup use the same structure.

```
shop=# INSERT INTO customers (email, name, country) VALUES ('ana.pop@example.com', 'Another Ana', 'RO');
ERROR:  duplicate key value violates unique constraint "customers_email_key"
DETAIL:  Key (email)=(ana.pop@example.com) already exists.
```

```
mysql> INSERT INTO customers (email, name, country) VALUES ('ana.pop@example.com', 'Another Ana', 'RO');
ERROR 1062 (23000): Duplicate entry 'ana.pop@example.com' for key 'customers.email'
```

Two details trip people up:

- **NULLs.** In both engines a unique index allows many rows with `NULL` in the key, because `NULL` is never equal to `NULL`. PostgreSQL can change that with `CREATE UNIQUE INDEX ... (a, b) NULLS NOT DISTINCT`, after which a second `(1, NULL)` is rejected as `Key (a, b)=(1, null) already exists`. MySQL has no such option.
- **Case and accents.** MySQL's default collation, `utf8mb4_0900_ai_ci`, compares case-insensitively. On `shop`, inserting `ANA.POP@EXAMPLE.COM` fails with the same duplicate error, and `WHERE email = 'USER4242@EXAMPLE.COM'` finds the row through the unique index. PostgreSQL compares exactly: both spellings are accepted, as two different customers. The [Collations]({{ site.baseurl }}{% link _db/03-09-collations.md %}) lesson has the details.

The cost of a unique index is the check on every insert and update, on top of the normal index cost. The benefit is a rule that holds even when two sessions race, which an application check cannot promise.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="One table of 1,000,014 orders feeds three kinds of index. A full index holds every row and is 21 MB. A partial index holds only the rows where status is new and is about 230 kB. An expression index holds the computed value, such as lower of email, so that queries on that expression can use it.">
    <defs><marker id="a1004-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="2" y="82" width="190" height="38" rx="8" /><text x="97" y="101">table: all rows</text></g>
    <g class="node node--muted"><rect x="330" y="4" width="370" height="38" rx="8" /><text x="515" y="23">full index: every row, 21 MB</text></g>
    <g class="node node--ok"><rect x="330" y="82" width="370" height="38" rx="8" /><text x="515" y="101">partial: status = 'new', 230 kB</text></g>
    <g class="node node--call"><rect x="330" y="160" width="370" height="38" rx="8" /><text x="515" y="179">expression: stores lower(email)</text></g>
    <path class="edge" d="M192 92L330 28" marker-end="url(#a1004-head)" />
    <path class="edge" d="M192 101H330" marker-end="url(#a1004-head)" />
    <path class="edge" d="M192 110L330 174" marker-end="url(#a1004-head)" />
  </svg>
  <figcaption>A partial index keeps a subset of the rows; an expression index keeps a computed value instead of the column</figcaption>
</figure>

## Expression indexes

Wrapping a column in a function in the `WHERE` clause hides it from an ordinary index: the index is sorted by `email`, not by `lower(email)`. The fix is to index the expression itself. PostgreSQL calls it an expression index, MySQL a functional key part.

```
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id, name FROM customers
shop-#   WHERE lower(email) = 'user4242@example.com';
 Seq Scan on customers (actual time=0.754..31.781 rows=1.00 loops=1)
   Filter: (lower(email) = 'user4242@example.com'::text)
   Rows Removed by Filter: 200007
   Buffers: shared hit=2062
 Execution Time: 31.792 ms

shop=# CREATE UNIQUE INDEX customers_email_lower_idx ON customers (lower(email));
CREATE INDEX
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id, name FROM customers
shop-#   WHERE lower(email) = 'user4242@example.com';
 Index Scan using customers_email_lower_idx on customers (actual time=0.045..0.045 rows=1.00 loops=1)
   Index Cond: (lower(email) = 'user4242@example.com'::text)
   Index Searches: 1
   Buffers: shared hit=1 read=3
 Execution Time: 0.056 ms
```

Because the index is also `UNIQUE`, it enforces something the plain `email` constraint cannot: no two customers whose emails differ only by case.

```
shop=# INSERT INTO customers (email, name, country) VALUES ('ANA.POP@example.com', 'Another Ana', 'RO');
ERROR:  duplicate key value violates unique constraint "customers_email_lower_idx"
DETAIL:  Key (lower(email))=(ana.pop@example.com) already exists.
```

The rules for expression indexes:

- The query must contain the same expression. `WHERE lower(email) = ...` uses it, `WHERE email ILIKE ...` does not.
- The expression is computed on every insert and every update of its columns, never during a search. It is a write cost for a read gain.
- PostgreSQL accepts only immutable expressions, ones whose result depends on the inputs alone. A cast of `timestamptz` to `date` depends on the session time zone, so it is refused:

```
shop=# CREATE INDEX orders_day_idx ON orders (CAST(ordered_at AS date));
ERROR:  functions in index expression must be marked IMMUTABLE
shop=# CREATE INDEX orders_day_idx ON orders (date(ordered_at AT TIME ZONE 'UTC'));
CREATE INDEX
```

Fixing the zone makes it allowed, but the query must then spell the same expression. Often the better move is to rewrite the query as a range on the plain column, `ordered_at >= '2025-03-01' AND ordered_at < '2025-03-02'`, which any index on `ordered_at` serves.

MySQL syntax wraps each expression in its own pair of parentheses:

```
mysql> EXPLAIN ANALYZE SELECT COUNT(*) FROM orders WHERE DATE(ordered_at) = '2025-03-01'\G
EXPLAIN: -> Aggregate: count(0)  (cost=200224 rows=1) (actual time=89.2..89.2 rows=1 loops=1)
    -> Filter: (cast(orders.ordered_at as date) = '2025-03-01')  ...

mysql> ALTER TABLE orders ADD INDEX orders_day_idx ((DATE(ordered_at)));
mysql> EXPLAIN ANALYZE SELECT COUNT(*) FROM orders WHERE DATE(ordered_at) = '2025-03-01'\G
EXPLAIN: -> Aggregate: count(0)  (cost=1296 rows=1) (actual time=1.17..1.17 rows=1 loops=1)
    -> Index lookup on orders using orders_day_idx (cast(ordered_at as date)='2025-03-01')  ...
```

89 ms became 1.2 ms. MySQL builds a functional key part as a hidden virtual generated column, so it follows the rules for generated columns (no subqueries, no non-deterministic functions) and counts toward the table's column limit. A primary key cannot include one. You can get the same effect with a visible generated column and an ordinary index on it, which also lets queries read the column by name.

## Partial indexes

A **partial index** has a `WHERE` clause and holds entries only for the rows that match. It is smaller, cheaper to write and faster to search, which pays when queries care about a small, well-defined slice. In `shop`, about 1 percent of orders are `new`, and a monitoring query asks for the old ones that never got paid:

```
shop=# CREATE INDEX orders_new_idx ON orders (ordered_at) WHERE status = 'new';
CREATE INDEX
shop=# \di+ orders_*
 public | orders_new_idx        | index | postgres | orders | permanent | btree | 232 kB
 public | orders_ordered_at_idx | index | postgres | orders | permanent | btree | 21 MB
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id, customer_id FROM orders
shop-#   WHERE status = 'new' AND ordered_at < '2025-02-01+00';
 Index Scan using orders_new_idx on orders (actual time=0.005..0.518 rows=892.00 loops=1)
   Index Cond: (ordered_at < '2025-02-01 00:00:00+00'::timestamp with time zone)
 Execution Time: 0.538 ms
```

The index is about 90 times smaller than the full one. Writes that touch other statuses never update it. The same query for `status = 'paid'` cannot use it and falls back to the full index with a filter.

The planner uses a partial index only when it can see that the query's `WHERE` clause implies the index predicate. It recognizes a literal match (`status = 'new'`) and simple inequalities (`x < 1` implies `x < 2`), but it does no real theorem proving. Therefore:

- Write the predicate in the query the way it appears in the index.
- A parameter can break the proof. A plan for `WHERE status = $1` that is built without knowing the value cannot rely on an index defined for `status = 'new'`. For queries sent with parameters, test the plan, and put the literal in the query text if the index is not chosen.
- Do not build a family of partial indexes as a poor man's partitioning (`WHERE category = 1`, `WHERE category = 2` ...). One index with the category as its first column is better, and real partitioning better still when the table is huge.

A partial index can also enforce a rule on a subset. The shop must not have two active products with the same name, but retired ones may repeat:

```
shop=# CREATE UNIQUE INDEX products_active_name_idx ON products (name) WHERE active;
CREATE INDEX
shop=# INSERT INTO products (sku, name, price) VALUES ('KB-009', 'Wireless mouse', 19.90);
ERROR:  duplicate key value violates unique constraint "products_active_name_idx"
DETAIL:  Key (name)=(Wireless mouse) already exists.
shop=# UPDATE products SET active = false WHERE sku = 'MS-002';
UPDATE 1
shop=# INSERT INTO products (sku, name, price) VALUES ('MS-009', 'Wireless mouse', 19.90);
INSERT 0 1
```

### MySQL has no partial indexes

`CREATE INDEX ... WHERE` is a syntax error in MySQL. Two workarounds exist. For a rule on a subset, a generated column that is `NULL` outside the subset plus a unique index uses the fact that unique indexes allow many `NULL` values:

```
mysql> ALTER TABLE products
    ->   ADD COLUMN active_name VARCHAR(100) GENERATED ALWAYS AS (IF(active, name, NULL)) VIRTUAL,
    ->   ADD UNIQUE INDEX products_active_name_uq (active_name);
mysql> INSERT INTO products (sku, name, price) VALUES ('KB-009', 'Wireless mouse', 19.90);
ERROR 1062 (23000): Duplicate entry 'Wireless mouse' for key 'products.products_active_name_uq'
mysql> UPDATE products SET active = FALSE WHERE sku = 'MS-002';
mysql> INSERT INTO products (sku, name, price) VALUES ('MS-009', 'Wireless mouse', 19.90);
```

For a smaller index on a rare value, the usual answer is an ordinary index with the filter column first, such as `(status, ordered_at)`, which already makes `status = 'new'` one narrow slice of the index (see the previous lesson).

| Need | PostgreSQL | MySQL |
|---|---|---|
| enforce uniqueness | `UNIQUE` constraint or unique index | same |
| uniqueness on a subset | partial unique index | unique index on a generated column that is `NULL` outside the subset |
| search by `lower(col)` | `CREATE INDEX ... (lower(col))` | not needed with a `_ci` collation; otherwise a functional key part |
| search by another computed value | expression index | functional key part `((expr))` |
| index only rare rows | partial index | no equivalent; composite index with the filter first |

> **Key idea:** Shape the index to the query: unique to enforce a rule, an expression index (or MySQL functional key part) when the query filters on a computed value, and in PostgreSQL a partial index when only a small slice of the rows is ever searched.
