---
title: "N+1 and auto_explain"
order: 8
level: query-plans
summary: "The N+1 pattern, where an application sends one query per row: why EXPLAIN cannot see it, how to find it with query statistics, how to fix it, and auto_explain to log slow plans in PostgreSQL."
topics: ["N+1", "pg_stat_statements", "auto_explain", "round trips"]
takeaways:
  - "N+1 is one query for a list plus one query per row; each is fast, so no single plan looks wrong."
  - "2,880 lookups ran in 5.6 ms on the server, but 2,881 statements took 45 ms from the client, against 15.5 ms for one join."
  - "Spot it by the call count: `calls = 2880` with a mean of 0.0019 ms in `pg_stat_statements`, `COUNT_STAR` in MySQL's digest table."
  - "Fix it with one `JOIN` or a batch (`= ANY($1)`, `IN (...)`); the server runs the same index lookups, minus the round trips."
  - "`auto_explain` logs plans slower than `log_min_duration`; `log_analyze` times every statement, so sample."
---

## One query per row

A page shows the orders of one day with their lines. The application code reads naturally: fetch the orders, then for each order fetch its lines.

```
SELECT id FROM orders WHERE ordered_at >= '2025-03-01 00:00+00' AND ordered_at < '2025-03-02 00:00+00';
SELECT product_id, quantity FROM order_items WHERE order_id = 15;
SELECT product_id, quantity FROM order_items WHERE order_id = 16;
... 2,878 more
```

That is **N+1**: one query for the list, then N queries, one for each row of the list. It comes from object-relational mappers that load related objects lazily (the line items are fetched when your loop first touches them), from hand-written loops, and from services that call each other once per id.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 174" role="img" aria-label="Two ways to load orders with their lines. N+1: the application sends one query for the orders, then one query per order, 2,880 more round trips, to the database. Fixed: the application sends one join query to the database, one round trip, and the database does the same index lookups itself.">
    <defs><marker id="a1108-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="10" width="140" height="40" rx="8" /><text x="70" y="34">N+1 app</text></g>
    <g class="node node--muted"><rect x="230" y="10" width="284" height="40" rx="8" /><text x="372" y="34">1 + 2,880 statements</text></g>
    <g class="node node--proc"><rect x="604" y="10" width="140" height="40" rx="8" /><text x="674" y="34">database</text></g>
    <path class="edge" d="M140 30H228" marker-end="url(#a1108-arrow)" />
    <path class="edge" d="M514 30H602" marker-end="url(#a1108-arrow)" />
    <text class="edge-label" x="372" y="78">each one waits for the network</text>
    <g class="node node--ok"><rect x="0" y="110" width="140" height="40" rx="8" /><text x="70" y="134">fixed app</text></g>
    <g class="node node--muted"><rect x="230" y="110" width="284" height="40" rx="8" /><text x="372" y="134">1 JOIN statement</text></g>
    <g class="node node--proc"><rect x="604" y="110" width="140" height="40" rx="8" /><text x="674" y="134">database</text></g>
    <path class="edge" d="M140 130H228" marker-end="url(#a1108-arrow)" />
    <path class="edge" d="M514 130H602" marker-end="url(#a1108-arrow)" />
  </svg>
  <figcaption>The database does the same lookups either way; what changes is how many times the application waits for the network</figcaption>
</figure>

## Why EXPLAIN cannot see it

Take any one of the 2,880 queries to `EXPLAIN ANALYZE`: an index scan on the primary key, a few buffers, a thousandth of a millisecond. The plan is perfect. The problem exists only in the sum, and mostly outside the server: every statement is a round trip over the network, a parse or a lookup in a cache, an answer to read.

Here are both versions on the course data, a day of orders (2,880) with their lines, sent through `psql` over a local socket:

| | statements | time in the server | time seen by the client |
|---|---|---|---|
| N+1 | 2,881 | 5.6 ms for the 2,880 lookups | 45 ms |
| one `JOIN` | 1 | 13.6 ms | 15.5 ms |

The server spent less time in the lookups alone than in the join. Even so, the client waited three times as long, and that is a socket on the same machine, 0.016 ms per statement. Over a real network every statement pays its round trip. If that were 1 ms, then 2,881 statements would wait 2.9 seconds on the network alone, while the join pays it once. The cost grows with N: a day of orders is slow, a month is a timeout.

## Find it with the statistics

The query statistics of each engine group statements by their text with the constants removed, and count the calls. N+1 shows as one statement with a huge number of calls, a tiny mean time, and a handful of rows per call:

```
shop=# SELECT calls, round(total_exec_time::numeric,1) AS total_ms,
shop-#        round(mean_exec_time::numeric,4) AS mean_ms, rows, left(query,60) AS query
shop-#   FROM pg_stat_statements WHERE query ILIKE '%order_items%' ORDER BY calls DESC;
 calls | total_ms | mean_ms | rows |                            query
-------+----------+---------+------+--------------------------------------------------------------
  2880 |      5.6 |  0.0019 | 5760 | SELECT product_id, quantity FROM order_items WHERE order_id
     1 |     13.6 | 13.6082 | 5760 | SELECT o.id, i.product_id, i.quantity FROM orders o JOIN ord
```

```
mysql> SELECT COUNT_STAR AS calls, ROUND(SUM_TIMER_WAIT/1e9,1) AS total_ms,
    ->        ROUND(AVG_TIMER_WAIT/1e9,4) AS avg_ms, SUM_ROWS_SENT AS rows_sent, LEFT(DIGEST_TEXT, 64) AS query
    -> FROM performance_schema.events_statements_summary_by_digest
    -> WHERE DIGEST_TEXT LIKE '%order_items%' ORDER BY COUNT_STAR DESC LIMIT 3;
+-------+----------+--------+-----------+------------------------------------------------------------------+
| calls | total_ms | avg_ms | rows_sent | query                                                            |
+-------+----------+--------+-----------+------------------------------------------------------------------+
|  2880 |     52.9 | 0.0184 |      5760 | SELECT `product_id` , `quantity` FROM `order_items` WHERE `order |
+-------+----------+--------+-----------+------------------------------------------------------------------+
```

Sort that view by `calls`, not by time, and read down the top: a statement called thousands of times per page view is the usual sign. (`pg_stat_statements` needs the extension in the database and `shared_preload_libraries`; the Monitoring section covers both views and the slow query log.) Application-side tools help too, because they know which request issued which queries: many ORMs and APM agents can count statements per request, and a test that fails above a fixed statement count catches a regression before release.

## Fix it with a join or a batch

Ask for the whole set in one statement. A join returns the lines together with their order:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT o.id, i.product_id, i.quantity
shop-#   FROM orders o JOIN order_items i ON i.order_id = o.id
shop-#   WHERE o.ordered_at >= '2025-03-01 00:00+00' AND o.ordered_at < '2025-03-02 00:00+00' ORDER BY o.id;
 Sort  (cost=24390.41..24403.84 rows=5372 width=20) (actual time=2.993..3.114 rows=5760.00 loops=1)
   Sort Key: o.id
   Sort Method: quicksort  Memory: 418kB
   ->  Nested Loop  (cost=0.85..24057.58 rows=5372 width=20) (actual time=0.059..2.512 rows=5760.00 loops=1)
         ->  Index Scan using orders_ordered_at_idx on orders o  (...) (actual time=0.040..0.238 rows=2880.00 loops=1)
         ->  Index Scan using order_items_pkey on order_items i  (...) (actual time=0.000..0.001 rows=2.00 loops=2880)
               Index Cond: (order_id = o.id)
 Execution Time: 3.256 ms
```

Look at the inner node: `loops=2880`, the same 2,880 index lookups as before, now run inside the server in 3.3 ms in total with no round trips. MySQL does the same (`Index lookup on i using PRIMARY (order_id=o.id) ... loops=2880`).

When the ids come from somewhere else (a cache, another service, a page of an API), send them as one batch:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF, COSTS OFF) SELECT order_id, product_id, quantity
shop-#   FROM order_items WHERE order_id = ANY ('{15,16,17}'::bigint[]);
 Index Scan using order_items_pkey on order_items (actual time=0.089..0.089 rows=6.00 loops=1)
   Index Cond: (order_id = ANY ('{15,16,17}'::bigint[]))
   Index Searches: 1
```

In MySQL, `WHERE order_id IN (15,16,17)` runs as one `Index range scan` over the three values. A few hundred ids per batch is fine; for tens of thousands, load them into a temporary table and join. Drivers have a form for the array parameter (`= ANY($1)` with an array in PostgreSQL drivers, a generated `IN (?, ?, ...)` list in MySQL).

An ORM usually has one switch for this: eager loading (`select_related`, `joinedload`, `includes`, `Include` and similar names) joins the relation, or issues one `IN` query for all parents, instead of one per row. Turn it on where the code reads the relation in a loop; do not turn it on everywhere, since it fetches data you never read.

## auto_explain: plans of slow queries, from the server

`EXPLAIN` is something you run after you found a slow query. `auto_explain` (PostgreSQL only) is how you get the plan of a slow query at the moment it happens, with the real parameters, in the server log. It is a module that is loaded into sessions. In your own session, as superuser, you can try it. With `client_min_messages = log` the plan also shows in your terminal:

```
shop=# LOAD 'auto_explain';
shop=# SET auto_explain.log_min_duration = '20ms';
shop=# SET auto_explain.log_analyze = on;
shop=# SET auto_explain.log_buffers = on;
shop=# SET client_min_messages = log;
shop=# SELECT count(*) FROM orders WHERE customer_id::text = '12345';
LOG:  duration: 90.471 ms  plan:
Query Text: SELECT count(*) FROM orders WHERE customer_id::text = '12345';
Aggregate  (cost=25829.75..25829.76 rows=1 width=8) (actual time=90.451..90.452 rows=1.00 loops=1)
  Buffers: shared hit=8317
  ->  Seq Scan on orders  (cost=0.00..25817.25 rows=5000 width=0) (actual time=8.566..90.432 rows=5.00 loops=1)
        Filter: ((customer_id)::text = '12345'::text)
        Rows Removed by Filter: 1000009
        Buffers: shared hit=8317
```

On a server you put it in `postgresql.conf`; the Configuration section explains reload and restart:

```
session_preload_libraries = 'auto_explain'
auto_explain.log_min_duration = '3s'
```

`session_preload_libraries` loads it in each new connection without a restart (existing connections do not get it); `shared_preload_libraries` needs one.

| Setting | What it does | Default |
|---|---|---|
| `auto_explain.log_min_duration` | log the plan of statements at least this slow; `0` logs all | `-1`: off |
| `auto_explain.log_analyze` | actual rows and times, like `EXPLAIN ANALYZE` | off |
| `auto_explain.log_buffers` | buffer counts; needs `log_analyze` | off |
| `auto_explain.log_timing` | per-node timing; turn off to cut the cost of `log_analyze` | on |
| `auto_explain.log_nested_statements` | also log statements run inside functions | off |
| `auto_explain.sample_rate` | explain only this fraction of statements | 1 (all) |
| `auto_explain.log_format` | `text`, `json`, `xml` or `yaml` | `text` |

The price: with `log_analyze` on, **every** statement is timed per node, not only the slow ones, and the documentation warns of an extremely negative impact. Start with `log_min_duration` alone, which logs the estimated plan only, and add `log_analyze` for a time, a `sample_rate` below 1, or `log_timing = off`. MySQL has no equivalent: there you take the statement from the slow query log (Monitoring section) and run `EXPLAIN ANALYZE` on it, or `EXPLAIN FOR CONNECTION` while it runs.

## The routine

1. Get the real statement, with real parameter values, from the slow log, `pg_stat_statements` or `auto_explain`.
2. Run `EXPLAIN (ANALYZE)` on the same data volume, inside a transaction if it writes.
3. Walk the tree bottom up: the node with the most time, the biggest gap between estimated and actual rows, the large `Rows Removed by Filter`, the spill to disk.
4. Fix the cause: an index, the predicate, the estimate, the statement count.
5. Run it again and compare the buffers and the rows read, not only the time.
6. Check the price: write cost of a new index, the other queries on the table, the plan on a table of production size.

> **Key idea:** A slow page is often a thousand fast queries: sort the statistics by call count, send the whole set in one join or batch, and use `auto_explain` to catch the plans of the slow ones as they happen.
