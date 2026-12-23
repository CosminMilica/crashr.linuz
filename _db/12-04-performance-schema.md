---
title: "Performance Schema"
order: 4
level: monitoring
summary: "How the MySQL Performance Schema and the sys schema work: instruments and consumers, the statement digest table, the sys views for slow statements, full scans, table I/O and memory, and how to reset them."
topics: ["performance_schema", "sys schema", "statement digest", "x$ views"]
takeaways:
  - "The Performance Schema is on by default, lives in memory, can only be set at startup and is empty after a restart."
  - "`events_statements_summary_by_digest` is MySQL's `pg_stat_statements`; times are in picoseconds, divide by `1e9` for ms."
  - "The `sys` schema wraps it in readable views: `statement_analysis`, `statements_with_full_table_scans`, `schema_table_statistics`."
  - "Each `sys` view has an `x$` twin with raw numbers for scripts; the plain view formats times and bytes for people."
  - "Clear a summary with `TRUNCATE TABLE`, for example before a test; a full digest table collects the rest in a `NULL` row."
---

## Two layers

MySQL keeps a second set of statistics beside the status variables: the **Performance Schema**. It instruments the server code itself, so it can tell you which statement took the time, which table was read, which file was written and how much memory a connection holds. The **sys schema** sits on top and turns the raw tables into views you can read without a manual.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">sys schema</span><span class="stack-mode">views and procedures for people</span></div>
    <ul><li>statement_analysis</li><li>schema_table_statistics</li><li>session</li><li>memory_global_by_current_bytes</li><li>x$ twins</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">performance_schema</span><span class="stack-mode">tables in memory</span></div>
    <ul><li>events_statements_summary_by_digest</li><li>table_io_waits_summary_by_table</li><li>threads</li><li>global_status</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Instruments in the server</span><span class="stack-mode">switches in the code</span></div>
    <ul><li>statements</li><li>table I/O</li><li>file I/O</li><li>locks</li><li>memory</li></ul>
  </div>
  <figcaption>Instruments produce events, summary tables count them, sys views make them readable</figcaption>
</figure>

The rules to remember:

- It is **on by default** and cannot be switched at runtime: `performance_schema` is a startup variable, and `SET GLOBAL performance_schema = OFF` fails with "read only variable". Leave it on; the `sys` schema does not work without it.
- Everything is **in memory**. A restart empties all of it, and the size of the tables is fixed at startup (the digest table holds 10,000 statement shapes by default).
- Reading it costs the privilege `SELECT` on `performance_schema` and on `sys` (the `sys` objects belong to the account `mysql.sys`).
- Every instrument costs some time per event, so enable extra ones only for a diagnosis and switch them off again.

## Instruments and consumers

Two settings tables decide what happens. An **instrument** is a point in the code that can time an event; a **consumer** is a destination that stores events.

```
mysql> SELECT NAME, ENABLED FROM performance_schema.setup_consumers
    -> WHERE NAME LIKE 'statements_digest' OR NAME LIKE 'events_statements_%' OR NAME = 'global_instrumentation';
+--------------------------------+---------+
| NAME                           | ENABLED |
+--------------------------------+---------+
| events_statements_cpu          | NO      |
| events_statements_current      | YES     |
| events_statements_history      | YES     |
| events_statements_history_long | NO      |
| global_instrumentation         | YES     |
| statements_digest              | YES     |
+--------------------------------+---------+
mysql> SELECT ENABLED, COUNT(*) AS instruments FROM performance_schema.setup_instruments GROUP BY ENABLED;
+---------+-------------+
| ENABLED | instruments |
+---------+-------------+
| NO      |         480 |
| YES     |         780 |
+---------+-------------+
```

`statements_digest` is the consumer behind the most useful table. `events_statements_current` and `events_statements_history` keep the running statement and the last ten per connection; `events_statements_history_long` keeps the last 10,000 for the whole server and is off. To turn a consumer on for a while, update the table (it takes effect at once and is lost at restart):

```
mysql> UPDATE performance_schema.setup_consumers SET ENABLED = 'YES' WHERE NAME = 'events_statements_history_long';
```

The tables you will use, besides the digests below:

| Table | Holds |
|---|---|
| `threads`, `processlist` | one row per connection and background thread |
| `global_status`, `session_status` | the status variables as a table, so you can join and sample them with SQL |
| `table_io_waits_summary_by_table`, `..._by_index_usage` | rows read and changed per table and per index |
| `file_summary_by_instance` | file I/O per file |
| `memory_summary_global_by_event_name` | memory use by component |
| `data_locks`, `data_lock_waits` | the lock view behind `sys.innodb_lock_waits` (the Lock waits lesson) |
| `replication_*` | replication state (the Replication section) |

## The statement digest table

`events_statements_summary_by_digest` is MySQL's counterpart of `pg_stat_statements`. It keeps one row per **digest**: a hash of the statement with its constants replaced by `?`, per schema. The same query with a thousand different `id` values is one row. Rank by total time:

```
mysql> SELECT LEFT(DIGEST_TEXT, 52) AS digest_text, COUNT_STAR AS calls,
    ->        ROUND(SUM_TIMER_WAIT / 1e9) AS total_ms, ROUND(AVG_TIMER_WAIT / 1e9, 2) AS avg_ms,
    ->        SUM_ROWS_EXAMINED AS rows_examined, SUM_NO_INDEX_USED AS no_index
    -> FROM performance_schema.events_statements_summary_by_digest ORDER BY SUM_TIMER_WAIT DESC LIMIT 3;
+------------------------------------------------------+-------+----------+--------+---------------+----------+
| digest_text                                          | calls | total_ms | avg_ms | rows_examined | no_index |
+------------------------------------------------------+-------+----------+--------+---------------+----------+
| SELECT `c` . `name` , COUNT ( * ) FROM `orders` `o`  |  9000 |   415926 |  46.21 |     405172769 |     9000 |
| UPDATE `orders` SET STATUS = ? WHERE `id` = @?       |  9000 |      947 |   0.11 |          9000 |        0 |
| INSERT INTO `orders` ( `customer_id` , STATUS ) VALU |  9000 |      945 |    0.1 |             0 |        0 |
+------------------------------------------------------+-------+----------+--------+---------------+----------+
```

It is the same story as in PostgreSQL: one statement, the paid-orders count, takes nearly all the time, examined 405 million rows for 9,000 calls (45,000 per call) and used no index on any of them. Notes on reading the table:

- **Timers are in picoseconds.** `SUM_TIMER_WAIT / 1e9` gives milliseconds, `/ 1e12` seconds. The `sys` views do this for you.
- `SUM_ROWS_EXAMINED` against `SUM_ROWS_SENT` is the waste: rows read against rows returned. `SUM_NO_INDEX_USED` and `SUM_NO_GOOD_INDEX_USED` count executions without a usable index, `SUM_CREATED_TMP_DISK_TABLES` and `SUM_SORT_MERGE_PASSES` count spills, `SUM_ERRORS` and `SUM_WARNINGS` count failures. `QUANTILE_95`, `QUANTILE_99` and `QUANTILE_999` give the tail latency, and `QUERY_SAMPLE_TEXT` holds one real statement with its values, the one to paste into `EXPLAIN`.
- **The text is normalized and shortened.** Only the first `performance_schema_max_digest_length` bytes (1024) of a statement go into the digest, so two huge statements with the same start become one row.
- When the digest table is full (`performance_schema_digests_size`, 10,000 here), statements that match no row go into one catch-all row where `DIGEST` is `NULL`. If that row holds a large share of `COUNT_STAR`, the table is too small to be representative.
- `FIRST_SEEN` and `LAST_SEEN` say when a shape appeared and when it last ran.
- The numbers start at server start. To make a clean measurement, empty the table (the `TRUNCATE` is allowed on summary tables) and wait for a busy period:

```
mysql> TRUNCATE TABLE performance_schema.events_statements_summary_by_digest;
```

`CALL sys.ps_truncate_all_tables(FALSE)` empties all the summary tables at once.

## The sys schema

`sys` is installed when the data directory is created. Its views read the Performance Schema and format the numbers, so a latency is `46.21 ms` instead of a count of picoseconds:

```
mysql> SELECT query, exec_count, total_latency, avg_latency, rows_examined_avg, full_scan FROM sys.statement_analysis LIMIT 3;
+-------------------------------------------------------------------+------------+---------------+-------------+-------------------+-----------+
| query                                                             | exec_count | total_latency | avg_latency | rows_examined_avg | full_scan |
+-------------------------------------------------------------------+------------+---------------+-------------+-------------------+-----------+
| SELECT `c` . `name` , COUNT (  ... tus` = ? GROUP BY `c` . `name` |       9000 | 6.93 min      | 46.21 ms    |             45019 | *         |
| UPDATE `orders` SET STATUS = ? WHERE `id` = @?                    |       9000 | 946.93 ms     | 105.21 us   |                 1 |           |
| INSERT INTO `orders` ( `customer_id` , STATUS ) VALUES (...)      |       9000 | 944.61 ms     | 104.96 us   |                 0 |           |
+-------------------------------------------------------------------+------------+---------------+-------------+-------------------+-----------+
```

`statement_analysis` is sorted by total latency and marks full scans with `*`: the one view to look at first. The formatted views are for people. Each has an `x$` twin (`sys.x$statement_analysis`) with raw picoseconds and bytes, which is the one to use in a script or an exporter, because a number such as `6.93 min` cannot be graphed.

The views you will use most:

| View | Answers |
|---|---|
| `statement_analysis` | which statement shapes take the time (the digest table, formatted) |
| `statements_with_full_table_scans` | which shapes read a table without an index |
| `statements_with_runtimes_in_95th_percentile` | the slow tail: statements whose latency is in the top 5 percent |
| `statements_with_temp_tables`, `statements_with_sorting` | which shapes build temporary tables or sort on disk |
| `statements_with_errors_or_warnings` | which shapes fail |
| `schema_table_statistics` | rows read, inserted, updated per table, with latencies |
| `schema_tables_with_full_table_scans` | tables scanned without an index, and how many rows |
| `schema_index_statistics`, `schema_unused_indexes` | per-index use; the second finds indexes nobody reads ([Unused indexes]({{ site.baseurl }}{% link _db/10-06-unused-indexes.md %})) |
| `session`, `processlist` | the live connections with their statement, transaction and lock state |
| `innodb_lock_waits` | who blocks whom ([Lock waits]({{ site.baseurl }}{% link _db/04-07-lock-waits.md %})) |
| `memory_global_by_current_bytes` | memory by component, biggest first |
| `host_summary`, `user_summary` | statements, latency, connections and memory per client host or user |
| `io_global_by_file_by_bytes`, `innodb_buffer_stats_by_table` | the files with the most I/O; what the buffer pool holds |
| `metrics` | status variables, InnoDB counters and more in one table |

Two more of these, run on the same load:

```
mysql> SELECT object_name, rows_full_scanned, latency FROM sys.schema_tables_with_full_table_scans WHERE object_schema = 'shop';
+-------------+-------------------+----------+
| object_name | rows_full_scanned | latency  |
+-------------+-------------------+----------+
| orders      |         324716274 | 21.12 s  |
| customers   |             72783 | 54.21 ms |
+-------------+-------------------+----------+
mysql> SELECT table_name, rows_fetched, rows_inserted, rows_updated, fetch_latency
    -> FROM sys.schema_table_statistics WHERE table_schema = 'shop' ORDER BY rows_fetched DESC LIMIT 3;
+-------------+--------------+---------------+--------------+---------------+
| table_name  | rows_fetched | rows_inserted | rows_updated | fetch_latency |
+-------------+--------------+---------------+--------------+---------------+
| orders      |    364970975 |         27014 |        27003 | 2.27 min      |
| customers   |    265821168 |             8 |            0 | 7.51 min      |
| order_items |        48762 |         27025 |            0 | 128.20 ms     |
+-------------+--------------+---------------+--------------+---------------+
```

The first is the MySQL form of the `seq_tup_read` check from the PostgreSQL lessons: 324 million rows read from `orders` without an index. The second shows table traffic: `orders` is read far more than it is written, and `customers` is read 265 million times although it has eight rows, because the join looks it up once for every matching `orders` row. Both tables lead to the same fix, an index, and the Indexes section shows how.

```
mysql> SELECT event_name, current_alloc FROM sys.memory_global_by_current_bytes LIMIT 3;
+---------------------------------------------------------------+---------------+
| event_name                                                    | current_alloc |
+---------------------------------------------------------------+---------------+
| memory/innodb/buf_buf_pool                                    | 130.88 MiB    |
| memory/innodb/log_buffer_memory                               | 64.00 MiB     |
| memory/performance_schema/events_statements_summary_by_digest | 40.28 MiB     |
+---------------------------------------------------------------+---------------+
```

The buffer pool is the biggest consumer, as it should be; the Performance Schema itself holds 40 MiB for its digest table, which is its own price. If a server's memory grows over days, this view names the component that grows.

## PostgreSQL and MySQL side by side

| Need | PostgreSQL | MySQL |
|---|---|---|
| statements ranked by time | `pg_stat_statements` (extension, restart to load) | `events_statements_summary_by_digest` (built in, on by default) |
| time unit | milliseconds | picoseconds (the `sys` views format them) |
| waste per statement | `rows`, `shared_blks_read` | `SUM_ROWS_EXAMINED`, `SUM_NO_INDEX_USED` |
| scans by table | `seq_scan`, `seq_tup_read` | `sys.schema_tables_with_full_table_scans` |
| reset | `pg_stat_statements_reset()` | `TRUNCATE TABLE` on the summary table |
| survives a restart | yes, after a clean shutdown | no, everything is in memory |

> **Key idea:** In MySQL the Performance Schema counts everything and the `sys` schema makes it readable: start with `sys.statement_analysis`, remember that raw times are picoseconds, and expect the data to vanish at a restart.
