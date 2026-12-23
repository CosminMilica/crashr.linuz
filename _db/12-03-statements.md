---
title: "Statements"
order: 3
level: monitoring
summary: "pg_stat_statements: turning it on, reading total and mean time per normalized statement, the columns and rankings that find slow, chatty and wasteful queries, its limits and how to reset it."
topics: ["pg_stat_statements", "queryid", "total_exec_time", "normalization"]
takeaways:
  - "Rank by `total_exec_time`, not by mean: one 3.7 ms statement took 98.6 percent of the time because it ran 55,281 times."
  - "`pg_stat_statements` needs `shared_preload_libraries` and a restart, then `CREATE EXTENSION` in the database you query from."
  - "Statements are normalized: constants become `$1`, and one `queryid` covers all values of the same query."
  - "Counters are since `stats_since`; reset after a change with `pg_stat_statements_reset()` to compare before and after."
  - "Sort by other columns for other problems: `calls` for chatty code, `temp_blks_written` for spills, `wal_bytes` for writes."
---

## One row per query shape

The views from the last lesson count things per table or per database. When the server is slow, you need counts per **statement**: which query runs a million times, which one is slow, which one reads the most blocks. PostgreSQL ships that as an extension, `pg_stat_statements`, in the standard packages and in the official image. It normalizes every statement (the constants are replaced by `$1`, `$2` and so on), gives each shape a `queryid`, and keeps counters per shape, per user and database.

Turning it on has three steps, and the first needs a restart because the module allocates shared memory:

```
# postgresql.conf
shared_preload_libraries = 'pg_stat_statements'
pg_stat_statements.max = 10000
pg_stat_statements.track = all
```

```
shop=# SHOW shared_preload_libraries;
 shared_preload_libraries 
--------------------------
 pg_stat_statements
(1 row)

shop=# CREATE EXTENSION pg_stat_statements;
CREATE EXTENSION
```

| Setting | Default | What it does |
|---|---|---|
| `shared_preload_libraries` | empty | loads the module at start: restart needed to add or remove it |
| `compute_query_id` | `auto` | the module turns query id computation on by itself; leave it |
| `pg_stat_statements.max` | `5000` | how many distinct statements are kept; the least-executed are dropped when full (restart) |
| `pg_stat_statements.track` | `top` | `top` counts statements sent by clients, `all` also those run inside functions, `none` stops counting |
| `pg_stat_statements.track_utility` | `on` | also count `CREATE`, `VACUUM`, `COPY` and other non-`SELECT`/DML commands |
| `pg_stat_statements.track_planning` | `off` | adds planning time; costs noticeably when many sessions run the same shape at once |
| `pg_stat_statements.save` | `on` | keep the counters across a clean restart |

`CREATE EXTENSION` is needed in each database where you want to **query** the view, but the module collects for the whole server, all databases together. The 5000-entry default is generous for a web application with few query shapes and too small for one that builds SQL with changing column lists or table names: watch `dealloc` in `pg_stat_statements_info`, which counts how many entries were thrown away, and raise `max` if it grows.

## Rank by total time

The first question is always: where does the server spend its time? Multiply it out, because time is calls times mean:

```
shop=# SELECT left(query, 58) AS query, calls, round(total_exec_time) AS total_ms,
shop-#        round(mean_exec_time::numeric, 2) AS mean_ms,
shop-#        round((100 * total_exec_time / sum(total_exec_time) OVER ())::numeric, 1) AS pct
shop-# FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;
                           query                            | calls | total_ms | mean_ms | pct  
------------------------------------------------------------+-------+----------+---------+------
 SELECT c.name, count(*) FROM orders o JOIN customers c ON  | 55281 |   206606 |    3.74 |  98.6
 INSERT INTO orders (customer_id, status) VALUES ($1, $2) R | 55281 |      943 |    0.02 |   0.4
 INSERT INTO order_items (order_id, product_id, quantity, u | 55281 |      777 |    0.01 |   0.4
 UPDATE orders SET status = $1 WHERE id = $2                | 55281 |      638 |    0.01 |   0.3
 SELECT sum(quantity * unit_price) FROM order_items WHERE o | 55281 |      430 |    0.01 |   0.2
(5 rows)
```

One statement used 98.6 percent of all execution time, although at 3.74 ms it looks harmless. Sorting by mean would have hidden it behind one-off administration commands. This is the statement behind the 1.7 billion rows read by sequential scans in the last lesson: it counts paid orders and no index serves the filter on `status`. The fix belongs to the Indexes and Query plans sections; the monitoring job is to name the statement, with numbers, in a ticket.

The detail view of the same row says more about it:

```
shop=# SELECT queryid, left(query, 50) AS query, calls, rows, round(mean_exec_time::numeric, 2) AS mean_ms,
shop-#        round(stddev_exec_time::numeric, 2) AS stddev_ms, round(max_exec_time::numeric, 2) AS max_ms,
shop-#        shared_blks_hit, shared_blks_read, temp_blks_written, wal_bytes
shop-# FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 1;
-[ RECORD 1 ]-----+---------------------------------------------------
queryid           | -3971391894400941928
query             | SELECT c.name, count(*) FROM orders o JOIN custome
calls             | 55281
rows              | 442226
mean_ms           | 3.74
stddev_ms         | 2.55
max_ms            | 121.77
shared_blks_hit   | 12568680
shared_blks_read  | 0
temp_blks_written | 0
wal_bytes         | 472953
```

It returns eight rows per call (`rows` over `calls`), reads 227 buffers per call, all from memory (`shared_blks_read` is 0), spills nothing and has a worst case of 122 ms against a mean of 3.7: the spread is the `stddev_ms`. A `SELECT` shows some `wal_bytes` too: with data checksums on, the first read of freshly written rows can set hint bits, and those changes are logged.

## Rankings for other problems

`ORDER BY total_exec_time` finds the biggest consumer. Other sort columns find other problems:

| Sort by | Finds | Typical cause and next step |
|---|---|---|
| `total_exec_time` | the statements that use the most server time | missing index, bad plan: `EXPLAIN` it |
| `mean_exec_time` (with `calls > 100`) | the slow single statements users feel | the same, or a lock wait |
| `calls` | chatty code: millions of tiny queries | the N+1 pattern in the application: batch or join |
| `rows / calls` | statements that return a lot | missing `LIMIT`, an `OFFSET` pagination that grows |
| `shared_blks_read` | the statements that go to disk | cold or large scans; also an undersized cache |
| `temp_blks_written` | sorts and hashes that spill | `work_mem` too small for that query, or a wrong query |
| `wal_bytes` | the heaviest writers | big updates, many indexes, full-page images |
| `stddev_exec_time` | statements with unstable timing | plan flips, lock waits, cache misses |

Other columns to know: `min_exec_time` and `max_exec_time`; `plans` and the `*_plan_time` columns, which stay at zero unless `track_planning` is on; `local_blks_*` for temporary tables; `shared_blk_read_time` and `shared_blk_write_time`, filled only when `track_io_timing` is on; `jit_*` for compilation time; `parallel_workers_launched` against `parallel_workers_to_launch`, which shows when a parallel plan did not get its workers; and `generic_plan_calls` against `custom_plan_calls` for prepared statements.

Two more columns tell you how fresh a row is: `stats_since` (when the entry was created) and `minmax_stats_since` (when `min` and `max` were last reset). A statement with a recent `stats_since` is either new or was pushed out and came back.

## What counts as the same statement

Constants are replaced, so `WHERE id = 1` and `WHERE id = 2` are one entry. Lists of constants are collapsed as well:

```
shop=# SELECT query, calls FROM pg_stat_statements WHERE query LIKE 'SELECT name FROM customers%' ORDER BY query;
                         query                          | calls 
--------------------------------------------------------+-------
 SELECT name FROM customers WHERE id = $1               |     2
 SELECT name FROM customers WHERE id IN ($1 /*, ... */) |     2
(2 rows)
```

The `IN (1, 2, 3)` and `IN (4, 5, 6, 7)` queries share one row. The hash is computed from the parsed query, not from its text, which has consequences:

- A different table alias or a different `search_path` makes a different entry for text that looks identical.
- A table or function that was dropped and recreated changes the identity of queries that use it.
- `queryid` is not stable across major versions or platforms, so keep it out of long-term records; store the normalized text next to it.

The query text lives in a file outside shared memory, so long queries cost no shared memory. If that file grows too large the module may discard the texts and the `query` column turns `NULL`; the numbers stay. Reduce `pg_stat_statements.max` if that happens.

Who may read what: the counters are visible to everybody, but the query text of other users shows as `<insufficient privilege>` unless you are a superuser or a member of `pg_read_all_stats` (and so of `pg_monitor`). The Exporters lesson shows the effect.

## Measure, change, measure again

The counters only grow, so a long-running server buries today's problem in last month's totals. Use the view in a loop:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 126" role="img" aria-label="The tuning loop with pg_stat_statements: reset the counters, rank statements by total time, run EXPLAIN on the top statement, make the fix and compare, then repeat from the reset.">
    <defs><marker id="a1203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="150" height="50" rx="8" /><text x="75" y="32">reset the</text><text x="75" y="50">counters</text></g>
    <g class="node node--proc"><rect x="190" y="10" width="150" height="50" rx="8" /><text x="265" y="32">rank by</text><text x="265" y="50">total time</text></g>
    <g class="node node--call"><rect x="380" y="10" width="150" height="50" rx="8" /><text x="455" y="32">EXPLAIN the</text><text x="455" y="50">top statement</text></g>
    <g class="node node--ok"><rect x="570" y="10" width="150" height="50" rx="8" /><text x="645" y="32">fix, then</text><text x="645" y="50">compare</text></g>
    <path class="edge" d="M150 35H190" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M340 35H380" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M530 35H570" marker-end="url(#a1203-arrow)" />
    <path class="edge" d="M645 60V100H75V60" marker-end="url(#a1203-arrow)" />
    <text class="edge-label" x="360" y="92">repeat</text>
  </svg>
  <figcaption>Reset, let a normal busy period pass, read the top, fix one thing, compare</figcaption>
</figure>

`pg_stat_statements_reset()` discards everything and returns the time of the reset; give it a `userid`, a `dbid` or a `queryid` to reset only those entries, and `minmax_only => true` to reset only the min and max times:

```
shop=# SELECT pg_stat_statements_reset();
   pg_stat_statements_reset    
-------------------------------
 2026-12-23 13:10:07.662797+00
(1 row)
```

By default only a superuser can call it. Take a few minutes of real traffic before you read the result: right after a reset the table holds the statements of the last second, and the biggest consumer may not be among them yet. Also copy the top of the view to a table or to your monitoring before a reset, if the "before" numbers matter for the ticket. An exporter can do that continuously (see the Exporters lesson), and then you do not need to reset at all: the rate of `calls` and `total_exec_time` over a window is the answer.

The module has a cost of its own, mostly in `track_planning`: many sessions that run one cheap query all update the same entry, and the contention shows in throughput.

The MySQL counterpart is covered in the next lessons: the `performance_schema` statement digest tables and the `sys` views built on them do the same job.

> **Key idea:** Rank statements by total time to find where the server's time goes, name the culprit by its `queryid`, and reset the counters around each fix so the next reading shows the effect.
