---
title: "Index basics"
order: 1
level: indexes
summary: "What a B-tree index is, a real before and after on a million-row table in PostgreSQL and MySQL, and what every index costs in disk space and write time."
topics: ["B-tree", "CREATE INDEX", "write cost", "foreign keys"]
takeaways:
  - "An index is a sorted copy of some columns with pointers to the rows; both engines build a B-tree unless told otherwise."
  - "On 1,000,014 orders an index turned a full scan of 8,317 buffers into 5 buffers, from 17 ms to 0.05 ms."
  - "Every index is paid on each write: 300,000 inserts took 85 ms with no index and 790 ms with four."
  - "PostgreSQL indexes only primary and unique keys by itself; MySQL also adds an index on every foreign key column."
  - "The planner skips an index when a query reads most of the table, so an unused index is not always a bug."
---

## What an index is

A table is a pile of rows in no useful order. To find the orders of one customer the server has to read every row. An **index** is a second, smaller structure that keeps the values of one or more columns in sorted order, each with a pointer to its row. It works like the index at the back of a book: find the term in a short sorted list, then jump to the page.

Both engines build a **B-tree** by default. A B-tree is a shallow tree of fixed-size pages: you start at the root, follow one branch page per level, and land on a leaf page that holds the sorted keys and the row pointers. A million rows need only three or four levels, so a lookup touches three or four pages instead of the whole table. Leaf pages are chained in key order, which is why the same index also serves ranges (`BETWEEN`, `<`, `>`) and `ORDER BY`.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 304" role="img" aria-label="A B-tree lookup. One root page points to three branch pages, each branch page points to a leaf page holding sorted keys and row pointers, and the leaf pages point to the table rows, which are stored in no particular order.">
    <defs><marker id="a1001-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="250" y="4" width="200" height="38" rx="8" /><text x="350" y="23">root page</text></g>
    <g class="node node--proc"><rect x="50" y="94" width="190" height="38" rx="8" /><text x="145" y="113">branch page</text></g>
    <g class="node node--proc"><rect x="255" y="94" width="190" height="38" rx="8" /><text x="350" y="113">branch page</text></g>
    <g class="node node--proc"><rect x="460" y="94" width="190" height="38" rx="8" /><text x="555" y="113">branch page</text></g>
    <g class="node node--ok"><rect x="50" y="184" width="190" height="38" rx="8" /><text x="145" y="203">leaf: key, row id</text></g>
    <g class="node node--ok"><rect x="255" y="184" width="190" height="38" rx="8" /><text x="350" y="203">leaf: key, row id</text></g>
    <g class="node node--ok"><rect x="460" y="184" width="190" height="38" rx="8" /><text x="555" y="203">leaf: key, row id</text></g>
    <g class="node node--muted"><rect x="50" y="262" width="600" height="38" rx="8" /><text x="350" y="281">table rows, stored in no particular order</text></g>
    <path class="edge" d="M300 42L170 94" marker-end="url(#a1001-head)" />
    <path class="edge" d="M350 42V94" marker-end="url(#a1001-head)" />
    <path class="edge" d="M400 42L530 94" marker-end="url(#a1001-head)" />
    <path class="edge" d="M145 132V184" marker-end="url(#a1001-head)" />
    <path class="edge" d="M350 132V184" marker-end="url(#a1001-head)" />
    <path class="edge" d="M555 132V184" marker-end="url(#a1001-head)" />
    <path class="edge" d="M145 222V262" marker-end="url(#a1001-head)" />
    <path class="edge" d="M350 222V262" marker-end="url(#a1001-head)" />
    <path class="edge" d="M555 222V262" marker-end="url(#a1001-head)" />
    <text class="edge-label" x="610" y="244">pointers</text>
  </svg>
  <figcaption>A lookup walks root, branch and leaf, then jumps to the row; the sorted leaves also answer ranges and ORDER BY</figcaption>
</figure>

## The scale data

The `shop` tables hold a few dozen rows, and a table that small is always faster to scan than to index. To see index effects you need volume. This section adds rows to `shop`: customers grow from 8 to 200,008 and orders from 14 to 1,000,014. The new orders cover 2025, one every 30 seconds, so `ordered_at` rises with `id`. Statuses are skewed: 88 percent `delivered`, 1 percent `new`. Load `shop` first (see [The shop schema]({{ site.baseurl }}{% link _db/01-06-the-shop-schema.md %})), then run the script for your engine.

```sql
-- PostgreSQL
INSERT INTO customers (email, name, country, created_at)
SELECT 'user' || n || '@example.com', 'User ' || n,
       (ARRAY['RO','US','DE','IT','GB','FR','PT','ES','NL','PL'])[1 + n % 10],
       timestamptz '2024-01-01 00:00:00+00' + n * interval '3 minutes'
FROM generate_series(1, 200000) AS n;

INSERT INTO orders (customer_id, status, ordered_at)
SELECT 1 + (n::bigint * 7919) % 200008,
       CASE WHEN n % 100 < 88 THEN 'delivered'
            WHEN n % 100 < 93 THEN 'cancelled'
            WHEN n % 100 < 97 THEN 'shipped'
            WHEN n % 100 < 99 THEN 'paid'
            ELSE 'new' END,
       timestamptz '2025-01-01 00:00:00+00' + n * interval '30 seconds'
FROM generate_series(1, 1000000) AS n;
ANALYZE;
```

```sql
-- MySQL
SET SESSION cte_max_recursion_depth = 1100000;
INSERT INTO customers (email, name, country, created_at)
WITH RECURSIVE s (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 200000)
SELECT CONCAT('user', n, '@example.com'), CONCAT('User ', n),
       ELT(1 + n % 10, 'RO','US','DE','IT','GB','FR','PT','ES','NL','PL'),
       TIMESTAMP('2024-01-01 00:00:00') + INTERVAL (n * 3) MINUTE
FROM s;

INSERT INTO orders (customer_id, status, ordered_at)
WITH RECURSIVE s (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < 1000000)
SELECT 1 + (n * 7919) % 200008,
       CASE WHEN n % 100 < 88 THEN 'delivered'
            WHEN n % 100 < 93 THEN 'cancelled'
            WHEN n % 100 < 97 THEN 'shipped'
            WHEN n % 100 < 99 THEN 'paid'
            ELSE 'new' END,
       TIMESTAMP('2025-01-01 00:00:00') + INTERVAL (n * 30) SECOND
FROM s;
ANALYZE TABLE customers, orders;
```

Timings below come from a small container on a laptop with everything in memory. Your absolute numbers will differ; compare the ratios and the buffer counts. The Query plans section explains how to read the plans in full; here we only use them to prove that an index is, or is not, used.

## Before and after

Task: list the orders placed in one hour, a query a report or support page might run. With no index on `ordered_at`, PostgreSQL reads the whole table:

```
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT * FROM orders
shop-#   WHERE ordered_at >= '2025-03-01 12:00+00' AND ordered_at < '2025-03-01 13:00+00';
                         QUERY PLAN
------------------------------------------------------------
 Gather (actual time=15.555..17.164 rows=120.00 loops=1)
   Workers Planned: 2
   Workers Launched: 2
   Buffers: shared hit=2495 read=5822
   ->  Parallel Seq Scan on orders (actual time=9.978..13.843 rows=40.00 loops=3)
         Filter: (...)
         Rows Removed by Filter: 333298
         Buffers: shared hit=2495 read=5822
 Planning Time: 0.218 ms
 Execution Time: 17.204 ms
```

It touched 8,317 table pages (buffers) and threw away almost a million rows to return 120. Now create the index and run the same query:

```
shop=# CREATE INDEX orders_ordered_at_idx ON orders (ordered_at);
CREATE INDEX
Time: 91.406 ms
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT * FROM orders WHERE ...;
                         QUERY PLAN
------------------------------------------------------------
 Index Scan using orders_ordered_at_idx on orders (actual time=0.033..0.039 rows=120.00 loops=1)
   Index Cond: (...)
   Index Searches: 1
   Buffers: shared hit=2 read=3
 Planning Time: 0.102 ms
 Execution Time: 0.054 ms
```

Five buffers instead of 8,317, and 0.054 ms instead of 17 ms. The plan node changed from `Seq Scan` to `Index Scan`, and `Rows Removed by Filter` is gone. That is the whole proof you need that an index is used. In MySQL the same test reads a full table scan first and an index range scan after:

```
mysql> EXPLAIN ANALYZE SELECT * FROM orders
    ->   WHERE ordered_at >= '2025-03-01 12:00' AND ordered_at < '2025-03-01 13:00'\G
EXPLAIN: -> Filter: (...)  (cost=101088 rows=110755) (actual time=22.7..121 rows=120 loops=1)
    -> Table scan on orders  (cost=101088 rows=996996) (actual time=0.124..85.5 rows=1e+6 loops=1)

mysql> ALTER TABLE orders ADD INDEX orders_ordered_at_idx (ordered_at);
mysql> EXPLAIN ANALYZE SELECT * FROM orders WHERE ...\G
EXPLAIN: -> Index range scan on orders using orders_ordered_at_idx over (...)  (cost=63.8 rows=120) (actual time=0.0343..0.0728 rows=120 loops=1)
```

`Table scan` became `Index range scan`: 121 ms became 0.07 ms.

| | PostgreSQL | MySQL (InnoDB) |
|---|---|---|
| default index type | B-tree | B-tree |
| create | `CREATE INDEX name ON table (col)` | `CREATE INDEX name ON table (col)` or `ALTER TABLE table ADD INDEX name (col)` |
| drop | `DROP INDEX name` | `DROP INDEX name ON table` or `ALTER TABLE table DROP INDEX name` |
| list the indexes of a table | `\d table` or `\di+ table*` | `SHOW INDEX FROM table` |
| name when you leave it out | table, column and `idx`, for example `orders_ordered_at_idx` | the first column name, for example `ordered_at` (`ALTER TABLE ... ADD INDEX (col)` only) |

## What an index costs

An index is not free. It is a real structure on disk that the server must keep correct on every change.

**Disk space.** The `ordered_at` index on a million rows is 21 MB next to a 65 MB table in PostgreSQL (in MySQL the 52 MB table already carries 38 MB of index before you add one: the automatic foreign key index described below). Wider keys and more columns grow it. Indexes also compete with the table for memory, so a large set of rarely used indexes pushes useful pages out of the cache.

**Write time.** Every `INSERT` adds an entry to each index, every `DELETE` marks entries, and an `UPDATE` of an indexed column moves an entry. This is the same 300,000 rows copied into tables with none, one and four indexes in PostgreSQL:

| Table | Insert 300,000 rows | Update 30,000 rows (changing `status`) | Total size |
|---|---|---|---|
| no index | 85 ms | 34 ms | 21 MB |
| 1 index (`customer_id`) | 294 ms | 54 ms | 30 MB |
| 4 indexes (one of them on `status`) | 790 ms | 163 ms | 51 MB |

In MySQL the same copy took 459 ms with only a primary key and 1,614 ms with four secondary indexes. The update row shows a second cost in PostgreSQL: when an `UPDATE` changes no indexed column, the new row version can stay on the same page and the indexes need no new entry (a HOT update). Changing an indexed column rules that out, so the `status` index makes every such update more expensive. The Maintenance section covers the bloat that dead versions leave.

The rule that follows: index for the queries you actually run, and remove the rest. A read-mostly reporting table can carry many indexes. A busy table that takes thousands of writes a second should carry few.

## Which columns get an index without you asking

| Index | PostgreSQL | MySQL |
|---|---|---|
| primary key | yes, unique | yes, and it is the table itself (the Storage section explains the clustered index) |
| `UNIQUE` constraint | yes, unique | yes, unique |
| foreign key column | **no** | **yes**, created for you if none usable exists |

The last row is a classic trap. In PostgreSQL `orders.customer_id` has a foreign key but no index, so deleting a customer, or joining orders to customers from the customer side, scans the whole `orders` table unless you add one. MySQL did it for you: after loading `shop`, `SHOW CREATE TABLE orders` lists `KEY customer_id (customer_id)` that you never wrote. MySQL may silently drop that automatic index later if you create another index that can do the same job.

```
shop=# CREATE INDEX orders_customer_id_idx ON orders (customer_id);
```

Always index foreign key columns in PostgreSQL unless the child table is tiny.

## When the index is not used

An index is a choice offered to the planner, not an order. The planner compares the estimated cost of each way to run the query and picks the cheapest. Reading a few rows through an index is cheap. Reading most of the table through an index is expensive, because every row costs a jump to a random page, while a sequential scan reads pages in order.

With an index on `status` (88 percent of rows are `delivered`, 1 percent `new`), PostgreSQL treats the two values differently:

```
shop=# EXPLAIN SELECT id, customer_id FROM orders WHERE status = 'delivered';
                           QUERY PLAN
----------------------------------------------------------------
 Seq Scan on orders  (cost=0.00..21925.19 rows=913619 width=16)
   Filter: (status = 'delivered'::text)

shop=# EXPLAIN SELECT id, customer_id FROM orders WHERE status = 'new';
                                      QUERY PLAN
--------------------------------------------------------------------------------------
 Bitmap Heap Scan on orders  (cost=123.71..9643.71 rows=10747 width=16)
   Recheck Cond: (status = 'new'::text)
   ->  Bitmap Index Scan on orders_status_idx  (cost=0.00..121.03 rows=10747 width=0)
         Index Cond: (status = 'new'::text)
```

So a low-selectivity index (few distinct values, queried for the common one) is not worth much on its own. The planner also needs fresh statistics to choose well: run `ANALYZE` after a big load in PostgreSQL (MySQL has `ANALYZE TABLE`), and test on realistic data, because on a table of 100 rows no plan beats reading one page.

> **Note:** `CREATE INDEX` on a big table has a price too. In PostgreSQL it blocks writes to the table for the whole build, in MySQL it does not. Building without blocking, in both engines, is the last lesson of this section.

> **Key idea:** An index is a sorted B-tree copy of some columns that turns a scan of every page into a walk of a few, in return for disk space and slower writes on every change, so add the ones your queries use and drop the ones they do not.
