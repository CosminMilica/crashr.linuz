---
title: "Reading plans"
order: 3
level: query-plans
summary: "How to read a PostgreSQL EXPLAIN ANALYZE tree: the order of execution, estimated against actual rows, loops, scan and sort nodes, buffers, and where to look first."
topics: ["plan tree", "Seq Scan", "Bitmap Heap Scan", "Sort Method"]
takeaways:
  - "A plan is a tree: the deepest node runs first, so read from the bottom and compare `rows=` with `actual rows=`."
  - "With `loops=N` the `actual time` and `rows` are per loop; multiply by `loops` to get the node's real total."
  - "For `delivered` (88% of the table) the planner chose a Seq Scan despite an index on `status`, which is correct."
  - "`Rows Removed by Filter: 87495` next to 1,784 rows kept shows work an index condition could have saved."
  - "Sorting 1,000,014 rows spilled 48 MB to disk at `work_mem` 4 MB; with `LIMIT 10` it was a 26 kB top-N sort."
---

## A tree, read from the bottom

Every statement becomes a tree of **nodes**. Each node is one operation (scan a table, sort, join, aggregate). A node reads rows from its children, does its work and passes rows up to its parent. The deepest, most indented node runs first. The top node produces the result.

This query lists the five customers with the most orders in March 2025:

```
shop=# EXPLAIN (ANALYZE) SELECT customer_id, count(*) FROM orders
shop-#   WHERE ordered_at >= '2025-03-01+00' AND ordered_at < '2025-04-01+00'
shop-#   GROUP BY customer_id ORDER BY 2 DESC LIMIT 5;
 Limit  (cost=5998.77..5998.78 rows=5 width=16) (actual time=28.454..28.455 rows=5.00 loops=1)
   Buffers: shared hit=138 read=852
   ->  Sort  (cost=5998.77..6186.96 rows=75276 width=16) (actual time=28.454..28.454 rows=5.00 loops=1)
         Sort Key: (count(*)) DESC
         Sort Method: top-N heapsort  Memory: 25kB
         Buffers: shared hit=138 read=852
         ->  HashAggregate  (cost=3995.70..4748.46 rows=75276 width=16) (actual time=18.337..24.346 rows=89280.00 loops=1)
               Group Key: customer_id
               Batches: 1  Memory Usage: 5657kB
               Buffers: shared hit=138 read=852
               ->  Index Scan using orders_ordered_at_idx on orders  (cost=0.42..3545.45 rows=90051 width=8) (actual time=0.020..8.950 rows=89280.00 loops=1)
                     Index Cond: ((ordered_at >= '2025-03-01 00:00:00+00'::timestamp with time zone) AND (ordered_at < '2025-04-01 00:00:00+00'::timestamp with time zone))
                     Index Searches: 1
                     Buffers: shared hit=138 read=852
 Planning Time: 0.055 ms
 Execution Time: 28.488 ms
```

The `->` arrows mark children, and the indentation shows depth. The lines below a node without an arrow (`Sort Key`, `Group Key`, `Index Cond`, `Buffers`) are details of that node.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 254" role="img" aria-label="The plan as a stack of four nodes, read from the bottom. The Index Scan on orders at the bottom expected 90,051 rows and returned 89,280. It feeds the HashAggregate, which expected 75,276 groups and made 89,280. That feeds the Sort, a top-N heapsort that keeps five rows, which feeds the Limit that returns 5 rows. Arrows point upward: rows flow from the deepest node to the top.">
    <defs><marker id="a1103-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="10" width="320" height="40" rx="8" /><text x="160" y="34">4  Limit</text></g>
    <g class="node node--proc"><rect x="0" y="80" width="320" height="40" rx="8" /><text x="160" y="104">3  Sort</text></g>
    <g class="node node--proc"><rect x="0" y="150" width="320" height="40" rx="8" /><text x="160" y="174">2  HashAggregate</text></g>
    <g class="node node--call"><rect x="0" y="210" width="320" height="40" rx="8" /><text x="160" y="234">1  Index Scan, orders</text></g>
    <path class="edge" d="M160 80V52" marker-end="url(#a1103-arrow)" />
    <path class="edge" d="M160 150V122" marker-end="url(#a1103-arrow)" />
    <path class="edge" d="M160 210V192" marker-end="url(#a1103-arrow)" />
    <g class="node node--muted"><rect x="360" y="10" width="384" height="40" rx="8" /><text x="552" y="34">returns 5 rows</text></g>
    <g class="node node--muted"><rect x="360" y="80" width="384" height="40" rx="8" /><text x="552" y="104">top-N heapsort, keeps 5, 25kB</text></g>
    <g class="node node--muted"><rect x="360" y="150" width="384" height="40" rx="8" /><text x="552" y="174">est 75,276 groups, real 89,280</text></g>
    <g class="node node--muted"><rect x="360" y="210" width="384" height="40" rx="8" /><text x="552" y="234">est 90,051 rows, real 89,280</text></g>
  </svg>
  <figcaption>Execution starts at node 1 and rows flow upward; the numbers on the right are the estimate against the actual rows</figcaption>
</figure>

One thing about the order: a node does not always finish before its parent starts. A scan under a `Limit` stops as soon as the limit has enough rows, and a `Sort` can start returning only after it has read everything below it. The two time numbers, below, show this.

## What the numbers mean

Every node line has two groups of numbers:

```
Index Scan ...  (cost=0.42..3545.45 rows=90051 width=8) (actual time=0.020..8.950 rows=89280.00 loops=1)
```

| Part | Meaning |
|---|---|
| `cost=a..b`, `rows`, `width` | the planner's estimate, as in the first lesson |
| `actual time=a..b` | milliseconds until the first row and until the last row, children included |
| `rows=` after `actual` | rows really returned, as an average over the loops (PostgreSQL 18 and later print decimals) |
| `loops=` | how often the node ran |

Three rules for reading them:

1. **Times include the children.** A node's own time is its total minus the time of its children. The `HashAggregate` above ends at 24.3 ms and its child at 9.0 ms, so about 15 ms went into hashing 89,280 rows.
2. **Per-loop numbers.** When `loops` is more than 1, time and rows are averages for one loop. A node with `actual time=0.050..0.060 rows=1 loops=20000` took 20,000 × 0.06 = 1,200 ms in total. This is how a harmless-looking inner node of a join turns out to be the whole bill (see the Join methods lesson).
3. **Estimate against actual.** Put `rows=` and `actual rows=` side by side. Within a factor of 2 or 3 is normal. A factor of 10 or more means the planner chose the plan on a wrong belief, which is the subject of the Estimates lesson. Here the estimate of 75,276 groups for 89,280 is fine.

Below the node line you will see `Buffers:`, counting 8 kB pages. `shared hit` pages were found in PostgreSQL's cache, `shared read` pages came from outside it. The numbers of an upper node include its children. Compare the count of pages with the count of rows: reading 989 pages to return 1,784 rows is not a bad ratio; reading 8,317 pages to return 5 is.

## Scan nodes

How a table is read is the first thing to check. The five forms you will meet:

| Node | What it does | Typical when |
|---|---|---|
| `Seq Scan` | reads every page of the table | no useful index, or the query needs a large share of the rows |
| `Index Scan` | walks the index, then fetches each row from the table | few rows, or rows wanted in index order |
| `Index Only Scan` | answers from the index alone | every needed column is in the index and the pages are marked all-visible |
| `Bitmap Index Scan` + `Bitmap Heap Scan` | collects all matching row addresses, sorts them by page, then reads each page once | a medium share of the rows (a few percent), or `OR` over indexes |
| `Gather` over `Parallel Seq Scan` | several worker processes scan parts of the table | a big scan; see below |

The planner picks by cost, not by habit. A table with an index on `status` is still read in full for `delivered`, which is 88% of the rows:

```
shop=# EXPLAIN (ANALYZE) SELECT * FROM orders WHERE status = 'delivered';
 Seq Scan on orders  (cost=0.00..20817.18 rows=877346 width=33) (actual time=0.010..40.922 rows=880006.00 loops=1)
   Filter: (status = 'delivered'::text)
   Rows Removed by Filter: 120008
```

Fetching 880,000 rows one by one through an index would touch the same pages again and again. A Seq Scan on a query that returns most of the table is correct, and the index is not "ignored" by a bug.

For `paid` (about 2%) the planner chooses a bitmap scan:

```
 Bitmap Heap Scan on orders  (cost=255.32..8854.41 rows=22567 width=33) (actual time=1.842..32.205 rows=20003.00 loops=1)
   Recheck Cond: (status = 'paid'::text)
   Heap Blocks: exact=8317
   ->  Bitmap Index Scan on orders_status_idx  (cost=0.00..249.68 rows=22567 width=0) (actual time=1.191..1.192 rows=20003.00 loops=1)
         Index Cond: (status = 'paid'::text)
```

The matches are spread over all 8,317 pages (`Heap Blocks: exact=8317`), so a bitmap that reads each page once beats 20,000 random fetches. If a bitmap does not fit in `work_mem` it becomes `lossy`: it remembers pages, not rows, and the `Recheck Cond` filters the rows again.

An index-only scan needs the visibility map to be current. `Heap Fetches` counts the rows for which it still had to visit the table:

```
 Index Only Scan using orders_pkey on orders  (cost=0.42..31.75 rows=876 width=8) (actual time=0.005..0.061 rows=999.00 loops=1)
   Index Cond: (id < 1000)
   Heap Fetches: 0
```

After a recent bulk write and before `VACUUM`, `Heap Fetches` is large and the node behaves like an ordinary index scan. A line `Index Searches: 1` appears on every index node in PostgreSQL 18 and later; a number well above 1 means a skip scan or an `IN` list, one search per value.

### Index Cond or Filter

A node can show both, and the difference matters. `Index Cond` is used to find the entries, so it limits the pages read. `Filter` is applied to each row after it was fetched, so it limits only what comes out.

```
shop=# EXPLAIN (ANALYZE) SELECT * FROM orders WHERE status = 'paid' AND ordered_at < '2025-02-01+00';
 Index Scan using orders_ordered_at_idx on orders  (cost=0.42..3448.19 rows=1977 width=33) (actual time=0.042..10.107 rows=1784.00 loops=1)
   Index Cond: (ordered_at < '2025-02-01 00:00:00+00'::timestamp with time zone)
   Filter: (status = 'paid'::text)
   Rows Removed by Filter: 87495
   Buffers: shared hit=1 read=988 written=70
```

The index found 89,279 rows by date, and 87,495 of them were thrown away for the wrong status. A composite index on `(status, ordered_at)` would put both tests in the index condition (see the Column order lesson in the Indexes section). **A large `Rows Removed by Filter` next to a small result is the most common sign of a missing or badly ordered index.**

## Sort, hash and memory

Sorts, hash joins and aggregates work in memory up to `work_mem` (default 4 MB) **per node**, and then spill to temporary files on disk. A query with three sorts can use three times the setting, and so can every concurrent session, which is why you do not raise it server-wide without thought. The plan says what happened:

| Line | Meaning |
|---|---|
| `Sort Method: quicksort  Memory: 78718kB` | sorted in memory |
| `Sort Method: top-N heapsort  Memory: 26kB` | a `LIMIT` needed only the first N, so only N rows were kept |
| `Sort Method: external merge  Disk: 48400kB` | spilled to disk; `Buffers: temp read=... written=...` shows the traffic |
| `Batches: 1  Memory Usage: 5657kB` (hash) | the hash table fit in memory |
| `Batches: 4` or more (hash) | the hash was split into pieces on disk |

The same sort of 1,000,014 orders by `customer_id`, three ways:

```
 Sort Method: external merge  Disk: 48400kB     -- work_mem = 4MB, execution 261 ms
 Sort Method: quicksort  Memory: 78718kB        -- work_mem = 256MB, execution 153 ms
 Sort Method: top-N heapsort  Memory: 26kB      -- with LIMIT 10, execution 67 ms
```

The third is the real lesson. Giving the sort more memory saved 40%, while asking for only ten rows cut the work to a quarter. Fix the query before the settings. The size of the data also matters: the 48 MB on disk became 78 MB in memory, so a spill of N MB needs more than N MB of `work_mem` to avoid.

## Parallel plans

On large scans the planner starts worker processes. The plan has a `Gather` node, with `Workers Planned` and `Workers Launched`, and the scan below it says `Parallel`:

```
 ->  Parallel Seq Scan on orders o  (cost=0.00..13525.38 rows=236015 width=17) (actual time=8.333..30.927 rows=188378.33 loops=3)
```

`loops=3` is the two workers plus the leader process, and the rows are the average of the three: about 565,000 rows in total. If `Workers Launched` is lower than planned, the server ran out of worker slots (`max_parallel_workers`), and the query is slower than the plan promised.

## Where to look first

1. **The top line.** `Execution Time` against `Planning Time`. A slow planning time with a fast execution points at statements with many partitions or joins.
2. **The node with the largest own time**, total minus children, times its loops.
3. **Any node where `rows` and `actual rows` differ by 10x or more.** The nodes above it are chosen on bad information.
4. **A large `Rows Removed by Filter`** compared with the rows kept.
5. **A `Seq Scan` that returns very few rows**, or a scan on the inside of a join that runs thousands of times.
6. **`Disk:` or `Batches` above 1**, and `temp` buffers.
7. **`Buffers` far higher than the rows suggest**, a sign of reading much to return little.

> **Key idea:** Read the tree bottom up and at each node compare the estimate with the actual rows, multiply per-loop numbers by `loops`, and treat a big `Rows Removed by Filter` or a spilled sort as the first thing to fix.
