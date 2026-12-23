---
title: "Usual fixes"
order: 7
level: query-plans
summary: "The slow-query patterns you will meet most: a missing index, a function or type conversion on the indexed column, and deep OFFSET pages, each with the plan before and after in PostgreSQL and MySQL."
topics: ["missing index", "implicit cast", "keyset pagination", "sargable"]
takeaways:
  - "Looking up 5 orders by `customer_id` took 56 ms: PostgreSQL does not index foreign keys; an index made it 0.3 ms."
  - "A function on the column hides its index: `date_trunc('day', ordered_at) = ...` took 72 ms, the equivalent range took 0.4 ms."
  - "A type mismatch has the same effect: `customer_id = 12345.0` and `country = 'RO'::text` make PostgreSQL cast the column."
  - "MySQL warns about it: comparing the indexed `email` to the number 42 raised warning 1739 and scanned the whole index."
  - "`OFFSET 900000` read 900,020 rows (152 ms); `WHERE id > 900000 ... LIMIT 20` read 20 rows (0.045 ms)."
---

## Where to look first

When a query returns few rows and still takes long, the plan almost always shows one of these causes. The method is always the same: run `EXPLAIN ANALYZE`, find the node that reads far more rows than the query returns, and ask why the index did not serve it.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 244" role="img" aria-label="Decision flow for a slow query that returns few rows. The query reads many rows. Three causes: there is no index on the column, so create one; a function or cast wraps the column, so compare the bare column against a range or a value of the same type; a large OFFSET, so use keyset pagination with a WHERE on the last seen key.">
    <defs><marker id="a1107-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="214" y="10" width="316" height="40" rx="8" /><text x="372" y="34">few rows out, many rows read</text></g>
    <g class="node node--proc"><rect x="0" y="100" width="236" height="40" rx="8" /><text x="118" y="124">no usable index</text></g>
    <g class="node node--proc"><rect x="254" y="100" width="236" height="40" rx="8" /><text x="372" y="124">function or cast</text></g>
    <g class="node node--proc"><rect x="508" y="100" width="236" height="40" rx="8" /><text x="626" y="124">big OFFSET</text></g>
    <g class="node node--ok"><rect x="0" y="190" width="236" height="40" rx="8" /><text x="118" y="214">CREATE INDEX</text></g>
    <g class="node node--ok"><rect x="254" y="190" width="236" height="40" rx="8" /><text x="372" y="214">bare column, range</text></g>
    <g class="node node--ok"><rect x="508" y="190" width="236" height="40" rx="8" /><text x="626" y="214">keyset pagination</text></g>
    <path class="edge" d="M300 50V75H118V98" marker-end="url(#a1107-arrow)" />
    <path class="edge" d="M372 50V98" marker-end="url(#a1107-arrow)" />
    <path class="edge" d="M444 50V75H626V98" marker-end="url(#a1107-arrow)" />
    <path class="edge" d="M118 140V188" marker-end="url(#a1107-arrow)" />
    <path class="edge" d="M372 140V188" marker-end="url(#a1107-arrow)" />
    <path class="edge" d="M626 140V188" marker-end="url(#a1107-arrow)" />
  </svg>
  <figcaption>Three causes cover most slow queries that return few rows, and each has a standard fix</figcaption>
</figure>

## A missing index

PostgreSQL creates an index for a primary key and a unique constraint, not for a foreign key. `orders.customer_id` references `customers`, yet nothing helps a search by customer:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT * FROM orders WHERE customer_id = 12345;
 Seq Scan on orders  (cost=0.00..20817.18 rows=5 width=33) (actual time=3.134..56.295 rows=5.00 loops=1)
   Filter: (customer_id = 12345)
   Rows Removed by Filter: 1000009
 Execution Time: 56.339 ms
```

The signature is a `Seq Scan` with a huge `Rows Removed by Filter` and a tiny result. Create the index and look again:

```
shop=# CREATE INDEX orders_customer_id_idx ON orders (customer_id);
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT * FROM orders WHERE customer_id = 12345;
 Bitmap Heap Scan on orders  (cost=4.46..24.16 rows=5 width=33) (actual time=0.159..0.319 rows=5.00 loops=1)
   Recheck Cond: (customer_id = 12345)
   Heap Blocks: exact=5
   ->  Bitmap Index Scan on orders_customer_id_idx  (cost=0.00..4.46 rows=5 width=0) (actual time=0.037..0.037 rows=5.00 loops=1)
 Execution Time: 0.334 ms
```

56 ms became 0.3 ms. The same query also decides the cascade speed: deleting a customer's orders checks `order_items` through its primary key, and deleting a `customers` row checks `orders` through this index; without it every delete of a customer scans all orders.

MySQL builds an index on every foreign key column by itself, so this lookup is already a `ref` there. A column that is not a foreign key gets no such help. Searching customers by name:

```
mysql> EXPLAIN ANALYZE SELECT * FROM customers WHERE name = 'User 4242'\G
EXPLAIN: -> Filter: (customers.`name` = 'User 4242')  (cost=20463 rows=19975) (actual time=1.01..38.5 rows=1 loops=1)
    -> Table scan on customers  (cost=20463 rows=199751) (actual time=0.103..29.3 rows=200008 loops=1)

mysql> ALTER TABLE customers ADD INDEX customers_name_idx (name);
mysql> EXPLAIN ANALYZE SELECT * FROM customers WHERE name = 'User 4242'\G
EXPLAIN: -> Index lookup on customers using customers_name_idx (name='User 4242')  (cost=0.35 rows=1) (actual time=0.0187..0.0192 rows=1 loops=1)
```

Before you create an index, check what it costs. Every index slows each write, takes disk space and memory, and PostgreSQL blocks writes while a plain `CREATE INDEX` runs; the Indexes section covers the [cost of an index]({{ site.baseurl }}{% link _db/10-01-index-basics.md %}) and building one online.

## A function or a cast on the column

An index is sorted by the column's raw values. The moment the query wraps the column in a function, the server would have to compute the function for every row to compare, so it reads the whole table (or, in MySQL, the whole index). The test is simple: the bare column must stand alone on one side of the comparison.

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT count(*) FROM orders
shop-#   WHERE date_trunc('day', ordered_at) = '2025-03-01+00';
 Aggregate  (cost=23329.71..23329.72 rows=1 width=8) (actual time=71.996..71.997 rows=1.00 loops=1)
   ->  Seq Scan on orders  (cost=0.00..23317.21 rows=5000 width=0) (actual time=13.255..71.924 rows=2880.00 loops=1)
         Filter: (date_trunc('day'::text, ordered_at) = '2025-03-01 00:00:00+00'::timestamp with time zone)
         Rows Removed by Filter: 997134
 Execution Time: 72.008 ms

shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT count(*) FROM orders
shop-#   WHERE ordered_at >= '2025-03-01+00' AND ordered_at < '2025-03-02+00';
 Aggregate  (cost=96.86..96.87 rows=1 width=8) (actual time=0.389..0.389 rows=1.00 loops=1)
   ->  Index Only Scan using orders_ordered_at_idx on orders  (cost=0.42..90.14 rows=2686 width=0) (actual time=0.057..0.315 rows=2880.00 loops=1)
         Index Cond: (...)
 Execution Time: 0.397 ms
```

Note the estimate too: `rows=5000` for the first query, a fixed guess for a condition on an expression, against 2,880 real. The same happens in MySQL with `DATE()`:

```
mysql> EXPLAIN ANALYZE SELECT COUNT(*) FROM orders WHERE DATE(ordered_at) = '2025-03-01'\G
EXPLAIN: -> Aggregate: count(0)  (cost=200224 rows=1) (actual time=124..124 rows=1 loops=1)
    -> Filter: (cast(orders.ordered_at as date) = '2025-03-01')  (cost=100525 rows=996996) (actual time=20.9..124 rows=2880 loops=1)
        -> Covering index scan on orders using orders_ordered_at_idx  (cost=100525 rows=996996) (actual time=0.196..85.6 rows=1e+6 loops=1)

mysql> EXPLAIN ANALYZE SELECT COUNT(*) FROM orders WHERE ordered_at >= '2025-03-01' AND ordered_at < '2025-03-02'\G
EXPLAIN: -> Aggregate: count(0)  (cost=870 rows=1) (actual time=0.766..0.766 rows=1 loops=1)
    -> Filter: (...)  (cost=582 rows=2880) (actual time=0.243..0.696 rows=2880 loops=1)
        -> Covering index range scan on orders using orders_ordered_at_idx over ('2025-03-01 00:00:00' <= ordered_at < '2025-03-02 00:00:00')  (cost=582 rows=2880) (actual time=0.12..0.399 rows=2880 loops=1)
```

124 ms against 0.8 ms. The rewrite turns the day into a half-open range: `>= start` and `< next start`. It works for any date or time function, and for arithmetic: `WHERE price * 100 = 2450` hides the index on `price`, `WHERE price = 24.50` does not. When the expression cannot be moved, the [Shaped indexes]({{ site.baseurl }}{% link _db/10-04-shaped-indexes.md %}) lesson shows an index on the expression itself.

### Types that do not match

A conversion is a function the server adds for you. If it lands on the column, you get the same result as above, without having written a function.

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT * FROM orders WHERE customer_id = 12345.0::numeric;
 Seq Scan on orders  (cost=0.00..23317.21 rows=5000 width=33) (actual time=1.899..44.700 rows=5.00 loops=1)
   Filter: ((customer_id)::numeric = 12345.0)
   Rows Removed by Filter: 1000009
```

A `bigint` column compared with a `numeric` value is converted to `numeric`, row by row; the index on `customer_id` is unusable. This is what happens when a driver or an ORM sends a parameter as a decimal or as `double precision`. The plan line `(customer_id)::numeric` is the tell: **a cast applied to a column in a `Filter:` line**. A second, quieter case is text against a fixed-length column. With an index on `customers (country)`, which is `char(2)`:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT count(*) FROM customers WHERE country = 'RO';
   ->  Bitmap Heap Scan on customers  (cost=367.60..2883.44 rows=19507 width=0) (actual time=2.940..9.278 rows=20002.00 loops=1)
         Recheck Cond: (country = 'RO'::bpchar)
 Execution Time: 9.825 ms

shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT count(*) FROM customers WHERE country = 'RO'::text;
   ->  Seq Scan on customers  (cost=0.00..5272.12 rows=1000 width=0) (actual time=0.080..13.485 rows=20002.00 loops=1)
         Filter: ((country)::text = 'RO'::text)
 Execution Time: 14.017 ms
```

The first uses the index. The second passes the value as typed `text`, so the column is cast to `text` and the index on `char(2)` cannot be used. The gap is small on 200,008 rows, but the index lookup reads only the matches and the scan reads everything, so it widens with the table. Fix the type at the source: declare the parameter with the column's type, or change the column to `text` for good.

In MySQL the dangerous direction is a number against a string column. Comparing a string column with a number converts every string to a number, so the index is useless, and the server tells you in a warning:

```
mysql> EXPLAIN SELECT id FROM customers WHERE email = 42;
+----+-------------+-----------+------------+-------+---------------+-------+---------+------+--------+----------+--------------------------+
| id | select_type | table     | partitions | type  | possible_keys | key   | key_len | ref  | rows   | filtered | Extra                    |
+----+-------------+-----------+------------+-------+---------------+-------+---------+------+--------+----------+--------------------------+
|  1 | SIMPLE      | customers | NULL       | index | email         | email | 1022    | NULL | 197890 |    10.00 | Using where; Using index |
+----+-------------+-----------+------------+-------+---------------+-------+---------+------+--------+----------+--------------------------+
mysql> SHOW WARNINGS\G
*************************** 1. row ***************************
  Level: Warning
   Code: 1739
Message: Cannot use ref access on index 'email' due to type or collation conversion on field 'email'
*************************** 2. row ***************************
  Level: Warning
   Code: 1739
Message: Cannot use range access on index 'email' due to type or collation conversion on field 'email'
```

The other direction is harmless: `WHERE customer_id = '777'` converts the constant, not the column, and gives a normal `Index lookup`. Remember the asymmetry: the conversion goes to the side that the server can convert once. It is the column side that is expensive. In joins, the same warning appears when two columns have different character sets or collations.

## Deep pages with OFFSET

`LIMIT 20 OFFSET 900000` does not jump to row 900,000. The server produces 900,020 rows in order and throws away the first 900,000:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT * FROM orders ORDER BY id LIMIT 20 OFFSET 900000;
 Limit  (cost=30866.58..30867.27 rows=20 width=33) (actual time=152.399..152.401 rows=20.00 loops=1)
   ->  Index Scan using orders_pkey on orders  (cost=0.42..34296.64 rows=1000014 width=33) (actual time=0.019..135.873 rows=900020.00 loops=1)
 Execution Time: 152.408 ms
```

Page 1 is fast, page 45,000 is slow, and the cost grows with every page, plus when rows are added between requests, pages shift and show duplicates or gaps. The fix is **keyset pagination**: remember the last key you showed and ask for the rows after it. The index finds the start directly:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT * FROM orders WHERE id > 900000 ORDER BY id LIMIT 20;
 Limit  (cost=0.42..1.16 rows=20 width=33) (actual time=0.037..0.039 rows=20.00 loops=1)
   ->  Index Scan using orders_pkey on orders  (cost=0.42..3634.12 rows=98611 width=33) (actual time=0.037..0.038 rows=20.00 loops=1)
         Index Cond: (id > 900000)
 Execution Time: 0.045 ms
```

152 ms against 0.045 ms, whatever the page. MySQL shows the same two plans (`Limit/Offset: 20/900000 row(s)` reading 900,020 rows in 157 ms, then an `Index range scan ... over (900000 < id)` reading 20 rows in 0.08 ms).

For a sort on a column that is not unique, such as `ordered_at`, add the primary key as a tie-breaker. PostgreSQL compares both columns as a row, and with an index on `(ordered_at, id)` the first page after the cursor takes 0.09 ms:

```sql
-- PostgreSQL
SELECT * FROM orders
WHERE (ordered_at, id) > ('2025-03-01 12:00:00+00', 345678)
ORDER BY ordered_at, id
LIMIT 20;
```

MySQL accepts the same row comparison but does not turn it into an index range: it scanned the index from the start and filtered 171,380 entries (77 ms). Write the comparison out instead. InnoDB secondary indexes already carry the primary key, so the existing index on `ordered_at` serves it, and the query ran in 0.6 ms:

```sql
-- MySQL
SELECT * FROM orders
WHERE ordered_at > '2025-03-01 12:00:00'
   OR (ordered_at = '2025-03-01 12:00:00' AND id > 345678)
ORDER BY ordered_at, id
LIMIT 20;
```

What you give up with keyset pagination is random jumps to page N and a total page count. For an API or an infinite scroll that is no loss. For a "page 7 of 40" screen, cap the number of pages or show an approximate total.

## Other patterns on a list

| Pattern | Why it is slow | Direction |
|---|---|---|
| `LIKE '%text'` or `LIKE '%text%'` | a B-tree is sorted from the left, so a leading wildcard cannot use it | PostgreSQL: a trigram index with the `pg_trgm` extension; MySQL: a `FULLTEXT` index and `MATCH ... AGAINST`, or a different search design |
| `OR` over different columns | one index cannot serve both sides | an index on each column, which both engines can combine, or a `UNION` of two queries |
| `SELECT *` | wide rows, large values fetched for nothing, no index-only scan | name the columns you need |
| `COUNT(*)` of a whole big table, run often | both engines count the rows; neither stores a quick total | keep a counter, or use an estimate such as `reltuples` |
| the same lookup repeated thousands of times | not one slow query, many fast ones | the next lesson |

> **Key idea:** Slow queries that return few rows usually read far too many: look for a `Seq Scan` or `type: ALL`, a function or a cast on the column, or a deep `OFFSET`, and fix the query so a bare, correctly typed column meets an index.
