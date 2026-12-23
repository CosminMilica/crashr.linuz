---
title: "Covering"
order: 3
level: indexes
summary: "Answering a query from the index alone: PostgreSQL index-only scans, INCLUDE columns and the visibility map, and how InnoDB secondary indexes carry the primary key."
topics: ["index-only scan", "INCLUDE", "visibility map", "InnoDB secondary index"]
takeaways:
  - "A covering index holds every column a query reads, so the engine never visits the table."
  - "PostgreSQL `INCLUDE (status)` adds a payload column that is stored but not searchable and does not take part in uniqueness."
  - "An index-only scan still checks the visibility map: `Heap Fetches: 20493` fell to 129 after `VACUUM`, and buffers from 926 to 329."
  - "Every InnoDB secondary index entry carries the primary key, so `(ordered_at, status)` already covers `id` too."
  - "A short primary key keeps every secondary index small; a long one is copied into all of them."
---

## Skip the table

A normal index lookup is two steps: find the entry in the index, then jump to the table row for the columns that are not in the index. When the query needs only columns that the index already holds, the second step is unnecessary. Such an index **covers** the query.

In PostgreSQL the plan node is `Index Only Scan`. In MySQL, `EXPLAIN` says `Using index` in the `Extra` column, and the tree format says `Covering index`. The gain is largest when the matching rows are scattered over many table pages, because each avoided jump is a random page read.

The query for this lesson (scale data from the first lesson, no indexes except the keys) lists the status of every order in a week:

```sql
SELECT ordered_at, status FROM orders
WHERE ordered_at >= '2025-03-01+00' AND ordered_at < '2025-03-08+00';
```

## INCLUDE in PostgreSQL

An index on `(ordered_at)` finds the 20,160 rows but must still fetch `status` from the table. You could add `status` as a second key column, but then it is part of the sort order and of uniqueness checks. PostgreSQL has a better way: `INCLUDE` stores extra columns in the index entries as pure payload.

```
shop=# CREATE INDEX orders_ordered_at_incl_idx ON orders (ordered_at) INCLUDE (status);
CREATE INDEX
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT ordered_at, status FROM orders
shop-#   WHERE ordered_at >= '2025-03-01+00' AND ordered_at < '2025-03-08+00';
                                  QUERY PLAN
-----------------------------------------------------------------------------
 Index Only Scan using orders_ordered_at_incl_idx on orders (actual time=0.006..0.790 rows=20160.00 loops=1)
   Index Cond: (...)
   Heap Fetches: 0
   Index Searches: 1
   Buffers: shared hit=102
 Execution Time: 1.126 ms
```

With the plain `(ordered_at)` index the same query was an `Index Scan` with 226 buffers and 1.8 ms. The included column makes the index larger: 38 MB here against 21 MB.

| | key column `(a, b)` | `(a) INCLUDE (b)` |
|---|---|---|
| `b` is searchable and sorted | yes | no, payload only |
| `b` can be any data type | only types the index method can sort | any type |
| unique index checks | `a` and `b` together | `a` alone |
| `b` is stored in upper tree levels | possibly | never, so they stay small |

Use `INCLUDE` for columns you only read, and key columns for columns you filter or sort by. Add payload sparingly: it copies table data into the index, makes writes more expensive, and an entry that grows past the size limit makes inserts fail.

Only B-tree indexes always support index-only scans. A GIN index cannot, because it stores pieces of a value rather than the value.

### The visibility map

An index-only scan has one more requirement, and it is the one that surprises people. Index entries carry no information on whether a row version is visible to your transaction; only the table does. PostgreSQL keeps a bit per table page, the **visibility map**, saying "every row on this page is visible to everyone". For an entry whose page has the bit set, the row comes straight from the index. For the others the scan still has to visit the table page, and `EXPLAIN ANALYZE` counts those visits as `Heap Fetches`.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 164" role="img" aria-label="Flow of an index-only scan. For each index entry the scan checks the visibility map bit of the table page. If the page is all-visible, the row is returned straight from the index. If not, the scan reads the table row and checks visibility there, which is a heap fetch, then returns the row.">
    <defs><marker id="a1003-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="2" y="4" width="300" height="38" rx="8" /><text x="152" y="23">index entry holds both columns</text></g>
    <g class="node node--call"><rect x="350" y="4" width="190" height="38" rx="8" /><text x="445" y="23">all-visible page?</text></g>
    <g class="node node--ok"><rect x="580" y="4" width="120" height="38" rx="8" /><text x="640" y="23">return row</text></g>
    <g class="node node--muted"><rect x="350" y="110" width="190" height="38" rx="8" /><text x="445" y="129">read table row</text></g>
    <path class="edge" d="M302 23H350" marker-end="url(#a1003-head)" />
    <path class="edge" d="M540 23H580" marker-end="url(#a1003-head)" />
    <path class="edge" d="M445 42V110" marker-end="url(#a1003-head)" />
    <path class="edge" d="M540 129H640V42" marker-end="url(#a1003-head)" />
    <text class="edge-label" x="560" y="14">yes</text>
    <text class="edge-label" x="525" y="80">no: heap fetch</text>
  </svg>
  <figcaption>VACUUM sets the visibility bits; a recently changed page keeps costing a table visit</figcaption>
</figure>

`VACUUM` (usually autovacuum) sets the bits and any write to a page clears its bit. So index-only scans pay off on tables that change slowly, and fade on tables that change constantly. You can watch it. Here 20,160 recently updated rows are read with autovacuum switched off for the table, then again after a manual `VACUUM`:

```
shop=# ALTER TABLE orders SET (autovacuum_enabled = off);
shop=# UPDATE orders SET status = 'paid' WHERE ordered_at >= '2025-06-01+00' AND ordered_at < '2025-06-08+00';
UPDATE 20160
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT ordered_at, status FROM orders
shop-#   WHERE ordered_at >= '2025-06-01+00' AND ordered_at < '2025-06-08+00';
 Index Only Scan using orders_ordered_at_incl_idx on orders (actual time=0.013..2.486 rows=20160.00 loops=1)
   Heap Fetches: 20493
   Buffers: shared hit=926
 Execution Time: 2.843 ms

shop=# VACUUM orders;
shop=# EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT ... ;
 Index Only Scan using orders_ordered_at_incl_idx on orders (actual time=0.007..0.907 rows=20160.00 loops=1)
   Heap Fetches: 129
   Buffers: shared hit=329
 Execution Time: 1.264 ms
shop=# ALTER TABLE orders RESET (autovacuum_enabled);
```

Before the vacuum the "index-only" scan made about as many table visits as it returned rows; afterwards only a handful of pages were left to visit. Turning autovacuum off was only for the demonstration; on a real table it does this work for you, and the Maintenance section covers tuning it. If a query that should be index-only shows many heap fetches, vacuum is behind.

If the query asks for one more column that the index does not hold, for example `customer_id`, the plan goes back to `Index Scan`: covering is all or nothing per query.

## InnoDB: the primary key is in every index

MySQL has no `INCLUDE`. It does not need it for the primary key, because of how InnoDB stores data. The table itself is a B-tree keyed by the primary key, called the **clustered index**, and its leaf pages hold the full rows. Every other index, a **secondary index**, stores its own key columns plus the primary key columns of the row. A lookup through a secondary index therefore ends in a second lookup in the clustered index, unless the secondary index already has everything the query needs. The Storage section explains the clustered index in detail.

Two things follow for covering:

- The primary key is free in every secondary index. An index on `(ordered_at, status)` covers `SELECT id, ordered_at, status` without naming `id`.
- Any other extra column must be a real key column, there is no payload-only option.

```
mysql> ALTER TABLE orders ADD INDEX orders_ordered_status_idx (ordered_at, status);
mysql> EXPLAIN SELECT id, ordered_at, status FROM orders
    ->   WHERE ordered_at >= '2025-03-01' AND ordered_at < '2025-03-08'\G
          type: range
           key: orders_ordered_status_idx
         Extra: Using where; Using index

mysql> EXPLAIN SELECT id, ordered_at, status, customer_id FROM orders
    ->   WHERE ordered_at >= '2025-03-01' AND ordered_at < '2025-03-08'\G
          type: range
           key: orders_ordered_status_idx
         Extra: Using index condition
```

The first query is covered (`Using index`). The second also needs `customer_id`, which is not in this index, so every row costs a lookup in the clustered index; the `Extra` column loses `Using index`.

A consequence worth remembering: the primary key is copied into every secondary index. A short integer key keeps all indexes small, and a long key, such as a UUID stored as text or a wide composite, bloats every one of them. In PostgreSQL an index entry points to its row with a small fixed-size pointer, so the width of the primary key does not spread into other indexes.

## When to build a covering index

| Situation | Choose |
|---|---|
| hot query, few selected columns, table changes slowly | covering index (PostgreSQL: `INCLUDE`) |
| the query selects many or wide columns | do not: the index would copy half the table |
| the table is updated all the time | think twice: PostgreSQL keeps falling back to heap fetches |
| you want the extra column to enforce uniqueness together | a key column, not `INCLUDE` |

Measure before and after, and keep the ones that change the plan and the buffers. An index that only looks tidy still slows every write.

> **Key idea:** A covering index answers a query from the index alone, with `INCLUDE` columns in PostgreSQL (kept honest by the visibility map and `VACUUM`) and with extra key columns plus the free primary key in InnoDB.
