---
title: "Column order"
order: 2
level: indexes
summary: "How a multi-column index is sorted, why equality columns go first, which queries can use it, PostgreSQL and MySQL skip scans, and sort direction."
topics: ["composite index", "leftmost prefix", "skip scan", "ORDER BY"]
takeaways:
  - "A multi-column index is sorted by the first column, then the second inside it, so the first column matters most."
  - "Put equality columns first and the range or ORDER BY column last: `(status, ordered_at)`, not `(ordered_at, status)`."
  - "`ORDER BY ... LIMIT 10` on `(status, ordered_at)` read 10 index entries and no sort: 0.04 ms against 9.6 ms with `(status)` alone."
  - "PostgreSQL 18 and later can skip scan a leading column with few values; MySQL does it only when the index covers the query."
  - "A mixed `ORDER BY status, ordered_at DESC` needs `(status, ordered_at DESC)` in both engines."
---

## One index, two columns

An index can list more than one column. It is then sorted by the first column, and rows with the same first value are sorted by the second, and so on. Think of a phone book sorted by last name and then first name: finding "Pop, Ana" is quick, finding every "Ana" is not.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 310" role="img" aria-label="Leaf entries of an index on status and ordered_at, in order: two cancelled, two delivered, three new and one paid, each group sorted by time. The three new entries form one contiguous slice, which answers WHERE status equals new with ORDER BY ordered_at DESC LIMIT 10 by reading entries from the end of the slice.">
    <defs><marker id="a1002-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="170" y="12">index on (status, ordered_at)</text>
    <g class="node node--muted"><rect x="10" y="26" width="320" height="28" rx="6" /><text x="170" y="40">cancelled  2025-01-01 00:44:00</text></g>
    <g class="node node--muted"><rect x="10" y="60" width="320" height="28" rx="6" /><text x="170" y="74">cancelled  2025-01-01 00:44:30</text></g>
    <g class="node node--muted"><rect x="10" y="94" width="320" height="28" rx="6" /><text x="170" y="108">delivered  2025-01-01 00:00:30</text></g>
    <g class="node node--muted"><rect x="10" y="128" width="320" height="28" rx="6" /><text x="170" y="142">delivered  2025-01-01 00:01:00</text></g>
    <g class="node node--ok"><rect x="10" y="162" width="320" height="28" rx="6" /><text x="170" y="176">new        2025-01-01 00:49:30</text></g>
    <g class="node node--ok"><rect x="10" y="196" width="320" height="28" rx="6" /><text x="170" y="210">new        2025-01-01 01:39:30</text></g>
    <g class="node node--ok"><rect x="10" y="230" width="320" height="28" rx="6" /><text x="170" y="244">new        2025-01-01 02:29:30</text></g>
    <g class="node node--muted"><rect x="10" y="264" width="320" height="28" rx="6" /><text x="170" y="278">paid       2025-01-01 00:48:30</text></g>
    <g class="node node--call"><rect x="400" y="148" width="290" height="132" rx="8" />
      <text x="545" y="170">status = 'new' is one</text>
      <text x="545" y="194">slice, already sorted by</text>
      <text x="545" y="218">ordered_at, so DESC</text>
      <text x="545" y="242">LIMIT 10 reads 10 entries</text>
      <text x="545" y="266">from the end of the slice</text>
    </g>
    <path class="edge" d="M398 214H334" marker-end="url(#a1002-head)" />
  </svg>
  <figcaption>Equal first values sit together, sorted by the second column inside each group</figcaption>
</figure>

The practical consequences follow from that sort order. This lesson uses the scale data from the previous lesson (1,000,014 orders). If you still have indexes from it, drop them first: PostgreSQL keeps only `orders_pkey`, and MySQL keeps `PRIMARY` and its automatic `customer_id` key.

## Equality first, then range or sort

The question: show the ten most recent `new` orders. The filter is an equality on `status`, the order is by `ordered_at`.

```sql
SELECT id, ordered_at FROM orders
WHERE status = 'new' ORDER BY ordered_at DESC LIMIT 10;
```

PostgreSQL with different indexes (the numbers come from `EXPLAIN (ANALYZE, BUFFERS)`):

| Index | Plan | Execution time |
|---|---|---|
| none | parallel sequential scan, top-N sort of 10,002 rows | 16.6 ms |
| `(status)` | bitmap scan reads all 10,002 matching rows, then sorts them | 9.6 ms |
| `(status, ordered_at)` | index scan backward, no sort, 10 rows | 0.039 ms |

```
shop=# CREATE INDEX orders_status_ordered_idx ON orders (status, ordered_at);
CREATE INDEX
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id, ordered_at FROM orders
shop-#   WHERE status = 'new' ORDER BY ordered_at DESC LIMIT 10;
                                           QUERY PLAN
-------------------------------------------------------------------------------------------------
 Limit (actual time=0.023..0.031 rows=10.00 loops=1)
   Buffers: shared hit=7 read=3
   ->  Index Scan Backward using orders_status_ordered_idx on orders (actual time=0.023..0.029 rows=10.00 loops=1)
         Index Cond: (status = 'new'::text)
         Index Searches: 1
         Buffers: shared hit=7 read=3
 Execution Time: 0.039 ms
```

There is no `Sort` node and only ten index entries were read, because the entries for `new` are already in `ordered_at` order and the scan can walk them from the end. The cost no longer grows with the number of `new` orders. MySQL does the same, and because the index holds `status`, `ordered_at` and the primary key `id`, it never touches the table:

```
mysql> ALTER TABLE orders ADD INDEX orders_status_ordered_idx (status, ordered_at);
mysql> EXPLAIN ANALYZE SELECT id, ordered_at FROM orders
    ->   WHERE status = 'new' ORDER BY ordered_at DESC LIMIT 10\G
EXPLAIN: -> Limit: 10 row(s)  (cost=2063 rows=10) (actual time=0.141..0.149 rows=10 loops=1)
    -> Covering index lookup on orders using orders_status_ordered_idx (status='new') (reverse)  (cost=2063 rows=18492) (actual time=0.134..0.142 rows=10 loops=1)
```

The same two columns in the other order are a different index with different uses. With `(ordered_at, status)`, a query for `new` orders in a three-month range has to walk the entire range of entries, because within a range the status values are mixed and cannot be jumped over. With `(status, ordered_at)` the engine goes straight to the `new` block and reads only the three-month part of it. In PostgreSQL the same query took 15.8 ms with `(ordered_at, status)` and 1.5 ms with `(status, ordered_at)`.

The rule of thumb:

1. Columns compared with `=` (or `IN` with a few values) come first.
2. Then the one column used for a range (`<`, `>`, `BETWEEN`) or for `ORDER BY`.
3. Among the equality columns, put the one most queries have alone first, because of the prefix rule below.

## Which queries can use it

A B-tree index on `(a, b, c)` helps most when the query constrains the leading columns:

| Query filters on | Uses the index well? |
|---|---|
| `a` | yes |
| `a` and `b` | yes |
| `a`, `b` and `c` | yes |
| `a` and `c` | partly: `a` narrows the scan, `c` is only checked inside the index |
| `b` alone | not as a normal lookup (see skip scan below) |
| `a OR b` | no single index scan; PostgreSQL can combine two indexes with a bitmap, MySQL with an index merge |

MySQL calls this the **leftmost prefix** rule: any leading run of the index columns can be used. PostgreSQL has the same behaviour with one addition. Since version 18 a B-tree scan can use a **skip scan**: when the leading column has few distinct values, it runs one short search per value instead of giving up. With the `(status, ordered_at)` index and a query that ignores `status`:

```
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT * FROM orders
shop-#   WHERE ordered_at >= '2025-03-01 12:00+00' AND ordered_at < '2025-03-01 13:00+00';
                                    QUERY PLAN
------------------------------------------------------------------------------------
 Index Scan using orders_status_ordered_idx on orders (actual time=0.028..0.103 rows=120.00 loops=1)
   Index Cond: (...)
   Index Searches: 11
   Buffers: shared hit=23 read=15
 Execution Time: 0.111 ms
```

`Index Searches: 11` is the sign of a skip scan: the index was searched several times, not once. With only five statuses that is cheap. With a leading column of thousands of distinct values the planner chooses a full scan instead, so do not count on it, and put the column you filter by alone first when you can.

MySQL 8.4 has a skip scan as well, with stricter conditions: the query must read only columns that are in the index. With the same index, `SELECT id, ordered_at ...` shows `Using index for skip scan`, while `SELECT *` falls back to a table scan:

```
mysql> EXPLAIN SELECT id, ordered_at FROM orders
    ->   WHERE ordered_at >= '2025-03-01 12:00' AND ordered_at < '2025-03-01 13:00'\G
          type: range
           key: orders_status_ordered_idx
         Extra: Using where; Using index for skip scan
```

## Sort direction

An index can serve an `ORDER BY` only if the sort directions match the index, scanned forward or backward as a whole. `ORDER BY status, ordered_at DESC` mixes directions: a plain `(status, ordered_at)` index runs forward for the first and backward for the second, which no single scan does. Declare the mix in the index:

```
shop=# CREATE INDEX orders_status_desc_idx ON orders (status, ordered_at DESC);
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT id FROM orders
shop-#   ORDER BY status, ordered_at DESC LIMIT 10;
 Limit (actual time=0.024..0.027 rows=10.00 loops=1)
   ->  Index Scan using orders_status_desc_idx on orders (actual time=0.023..0.025 rows=10.00 loops=1)
 Execution Time: 0.036 ms
```

With only the plain `(status, ordered_at)` index PostgreSQL read 50,002 entries into an incremental sort first (19.4 ms). MySQL 8 stores `DESC` key parts descending too: the same query went from a full index scan and a sort (134 ms) to a covering index scan of 10 rows.

```
mysql> ALTER TABLE orders ADD INDEX orders_status_desc_idx (status, ordered_at DESC);
```

PostgreSQL also has `NULLS FIRST` and `NULLS LAST` for the same purpose.

## How many columns

| | PostgreSQL | MySQL (InnoDB) |
|---|---|---|
| most columns in one index | 32, counting `INCLUDE` columns | 16 |
| separate single-column indexes combined | bitmap AND and OR | index merge |

More columns make the index bigger and slower to maintain, and a column nobody filters on adds only cost. Past three columns an index rarely pays unless the workload is very uniform. Two single-column indexes can answer an `AND` of both columns through a bitmap or an index merge, but a matching composite index is faster for that exact query, and PostgreSQL's skip scan makes a composite index on `(x, y)` serve `y` alone when `x` has only a few hundred values.

> **Note:** An index on `(a)` is redundant when an index on `(a, b)` exists: the longer one serves every query the shorter one does. The lesson on unused and duplicate indexes shows how to find these. The reverse is not true. `(a, b)` cannot replace `(b)`.

> **Key idea:** A multi-column index is sorted left to right, so put the equality columns first and the range or sort column last, and a query like "latest ten orders of one status" reads ten entries and no sort.
