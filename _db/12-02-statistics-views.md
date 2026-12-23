---
title: "Statistics views"
order: 2
level: monitoring
summary: "The PostgreSQL cumulative statistics system: how it collects and caches, then pg_stat_activity, pg_stat_database, pg_stat_user_tables, pg_stat_io, the cluster-wide views, the progress views and the settings behind them."
topics: ["pg_stat_activity", "pg_stat_database", "pg_stat_io", "pg_stat_progress"]
takeaways:
  - "Statistics are counters in shared memory, flushed about once a second, saved on a clean shutdown and zeroed after a crash."
  - "Inside one transaction the views show cached numbers; `pg_stat_clear_snapshot()` or a new transaction refreshes them."
  - "Count only `backend_type = 'client backend'` rows in `pg_stat_activity`; the rest are background processes."
  - "`seq_tup_read` in `pg_stat_user_tables` finds the table that is scanned instead of indexed."
  - "`pg_stat_progress_create_index` and its siblings show how far a long `CREATE INDEX` or `VACUUM` has got."
---

## How the statistics system works

PostgreSQL counts what it does as it does it. Every server process keeps its own counts and copies them to a shared memory area just before it goes idle, at most once a second. The views you query read that shared area. Four facts follow from this, and they explain most of the surprises:

- **The numbers lag by about a second**, and a query or transaction in progress does not show in the totals yet. The text of a running query in `pg_stat_activity` is the exception: it is always current.
- **Inside a transaction the numbers stand still.** By default (`stats_fetch_consistency = cache`) the first read of a statistic is remembered until the transaction ends, so two queries in one transaction agree with each other. If you sample in a loop inside one `BEGIN`, you will see the same number every time. Run each sample in its own transaction, or call `pg_stat_clear_snapshot()`. Setting `snapshot` makes a whole transaction see one consistent picture at the price of memory, and `none` is for tools that read each value once.
- **A clean shutdown keeps the statistics**, written to the `pg_stat` directory. After a crash or an immediate shutdown, and after a restore from a base backup or a point-in-time recovery, every counter starts again from zero. A restarted server therefore has a young `stats_reset` and small counters, and a rate graph restarts with it.
- **You can reset them by hand**: `pg_stat_reset()` for the current database, `pg_stat_reset_shared('io')` and friends for the cluster-wide views, `pg_stat_reset_single_table_counters(oid)` for one table. Resets are a superuser action by default and hide history from everybody, so use them in tests and after a change you want to measure, not in production.

Four settings decide what is collected:

| Setting | Default | What it does | Change it when |
|---|---|---|---|
| `track_activities` | `on` | shows the current command of every session | never turn it off |
| `track_counts` | `on` | table and index access counters; autovacuum needs them | never turn it off |
| `track_io_timing` | `off` | adds read and write times to `pg_stat_io`, `pg_stat_database` and `EXPLAIN (BUFFERS)` | the clock is cheap on your platform: measure with `pg_test_timing` first |
| `track_activity_query_size` | `1024` bytes | how much query text is kept per session | long generated queries are cut off |

`track_wal_io_timing` is the same idea for WAL writes, and `track_functions` (default `none`) adds call counts for functions you wrote.

The views fall into four groups, from "right now" to "since the beginning":

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Right now</span><span class="stack-mode">one row per session or job</span></div>
    <ul><li>pg_stat_activity</li><li>pg_locks</li><li>pg_stat_progress_*</li><li>pg_stat_replication</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Per database</span><span class="stack-mode">counters</span></div>
    <ul><li>pg_stat_database</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Per table and index</span><span class="stack-mode">counters</span></div>
    <ul><li>pg_stat_user_tables</li><li>pg_stat_user_indexes</li><li>pg_statio_user_tables</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Whole cluster</span><span class="stack-mode">counters</span></div>
    <ul><li>pg_stat_io</li><li>pg_stat_checkpointer</li><li>pg_stat_wal</li><li>pg_stat_lock</li><li>pg_stat_archiver</li></ul>
  </div>
  <figcaption>Pick the group by the question: who is doing what now, which database, which table, or the server as a whole</figcaption>
</figure>

## Who is doing what

`pg_stat_activity` has one row per server process. Your question is almost always "how many sessions are in which state, and what are they waiting for":

```
shop=# SELECT state, wait_event_type, wait_event, count(*)
shop-# FROM pg_stat_activity
shop-# WHERE backend_type = 'client backend' AND pid <> pg_backend_pid()
shop-# GROUP BY 1, 2, 3 ORDER BY 4 DESC;
        state        | wait_event_type | wait_event | count 
---------------------+-----------------+------------+-------
 active              |                 |            |     4
 idle in transaction | Client          | ClientRead |     2
 idle                | Client          | ClientRead |     1
(3 rows)
```

Four sessions are running on the CPU (an active session with no wait event is doing work, not waiting). Two sit in a transaction without running anything: one is a session that forgot to commit, the other a `pgbench` client between two statements of its transaction, which is normal for a few milliseconds and a problem at a few minutes. The columns to know:

| Column | Meaning |
|---|---|
| `backend_type` | `client backend` for real connections; also `autovacuum worker`, `checkpointer`, `walwriter` and so on |
| `state` | `active`, `idle`, `idle in transaction`, `idle in transaction (aborted)` (an error happened and the client still has not rolled back) |
| `wait_event_type`, `wait_event` | what the session waits for right now; empty while it runs |
| `xact_start`, `query_start`, `state_change` | when the transaction, the query and the current state began |
| `query`, `query_id` | the running query, or the **last** one if the session is idle |
| `application_name`, `client_addr`, `usename` | who it is; make your applications set `application_name` |
| `backend_xid`, `backend_xmin` | the transaction id the session holds and the oldest snapshot it needs; a very old `backend_xmin` holds back vacuum |

The wait event types worth recognising: `Lock` (a heavyweight lock, the blocking case from the Lock waits lesson), `LWLock` (an internal lock, a sign of contention inside the server), `IO` (waiting for a disk read or write), `Client` (waiting for the application, so the database is not the slow part), `IPC` and `Timeout` (internal waits), and `Activity` for idle background processes. Sampling `wait_event` a few times a second over a minute is a cheap way to find what the server spends its time on; Prometheus exporters do the coarse version of this when they count sessions by state.

Ordinary users see all columns of their own sessions only, and `NULL`s or `<insufficient privilege>` for the others. Superusers and members of `pg_read_all_stats` (and so of `pg_monitor`) see everything: the monitoring user in the Exporters lesson gets it that way.

Two companions deserve a pointer: `pg_locks` and `pg_blocking_pids()` find who blocks whom, covered in the [Lock waits]({{ site.baseurl }}{% link _db/04-07-lock-waits.md %}) lesson, and the age of the oldest `xact_start` is covered in [Long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %}). Setting `idle_in_transaction_session_timeout` is the fix for the idle-in-transaction row above.

## Per database

`pg_stat_database` has a row per database (and one with a `NULL` name for the shared catalogs). It holds the throughput, error and cache counters of the first lesson, plus session accounting:

```
shop=# SELECT datname, numbackends, xact_commit, xact_rollback, deadlocks, temp_files, sessions, sessions_abandoned, stats_reset
shop-# FROM pg_stat_database WHERE datname = 'shop';
 datname | numbackends | xact_commit | xact_rollback | deadlocks | temp_files | sessions | sessions_abandoned | stats_reset 
---------+-------------+-------------+---------------+-----------+------------+----------+--------------------+-------------
 shop    |           8 |      176495 |             2 |         0 |          1 |       38 |                  0 | 
(1 row)
```

`stats_reset` is empty because nobody has reset this database's counters. The columns:

| Column | Alert or look when |
|---|---|
| `xact_rollback` against `xact_commit` | the share of rollbacks jumps: a deploy broke something, or the app retries |
| `deadlocks` | it rises at all; each one is an application ordering bug (see the Deadlocks lesson) |
| `temp_files`, `temp_bytes` | queries spill sorts and hashes to disk: `work_mem` is too small for them, or a query is wrong |
| `blks_read`, `blks_hit` | the hit ratio falls against its baseline |
| `sessions_abandoned`, `sessions_fatal`, `sessions_killed` | clients vanish, crash or are terminated by an administrator |
| `active_time`, `idle_in_transaction_time`, `session_time` | total milliseconds per state, for sizing connection pools |
| `tup_returned`, `tup_fetched` | rows read by scans against rows fetched by index; a huge gap says scans |
| `stats_reset` | when the counters were last zeroed; every rate you compute is since that time |

## Per table

`pg_stat_user_tables` answers "which table is read the wrong way" and "is maintenance keeping up". Sorted by rows read by sequential scans:

```
shop=# SELECT relname, seq_scan, seq_tup_read, idx_scan, n_live_tup, n_dead_tup, last_autovacuum
shop-# FROM pg_stat_user_tables ORDER BY seq_tup_read DESC;
   relname   | seq_scan | seq_tup_read | idx_scan | n_live_tup | n_dead_tup |        last_autovacuum        
-------------+----------+--------------+----------+------------+------------+-------------------------------
 orders      |    58797 |   1729343538 |   117617 |      58810 |       3515 | 2026-12-23 13:04:01.310136+00
 customers   |    38449 |       307576 |   280390 |          8 |          0 | 
 order_items |        3 |       110612 |    58791 |      58821 |          0 | 2026-12-23 13:04:01.343102+00
 products    |        2 |            0 |    58821 |          6 |          0 | 
(4 rows)
```

`orders` stands out. It was scanned 58,797 times and 1.7 billion rows were read that way, about 29,000 per scan while the table grew to 58,000 rows: nearly every query that touches it reads it from start to end. Small tables such as `customers` are scanned on purpose, because reading eight rows is cheaper than going through an index. The pattern to look for is a **large table** with many scans and a large `seq_tup_read`. The next lessons show which statement causes it, and the Indexes and Query plans sections fix it.

The other columns of the view feed the maintenance lessons: `n_dead_tup`, `last_autovacuum`, `autovacuum_count` and `total_autovacuum_time` say whether autovacuum keeps up ([Autovacuum]({{ site.baseurl }}{% link _db/09-02-autovacuum.md %})), and `n_tup_hot_upd` against `n_tup_upd` shows how many updates avoided touching indexes. `pg_stat_user_indexes` has `idx_scan` per index, which finds the unused ones ([Unused indexes]({{ site.baseurl }}{% link _db/10-06-unused-indexes.md %})), and `pg_statio_user_tables` has the hit and read counts per table.

## The server as a whole

Four views have a single row, or a few, for the whole cluster:

```
shop=# SELECT backend_type, object, context, reads, writes, hits, evictions
shop-# FROM pg_stat_io WHERE reads + writes + hits > 0 ORDER BY hits DESC LIMIT 5;
    backend_type    |  object  | context | reads | writes |   hits   | evictions 
--------------------+----------+---------+-------+--------+----------+-----------
 client backend     | relation | normal  |   162 |      0 | 27422216 |         0
 standalone backend | relation | normal  |   471 |  1036 |    93715 |         0
 autovacuum worker  | relation | normal  |     2 |      0 |    13402 |         0
 autovacuum worker  | relation | vacuum  |     0 |      0 |     3805 |         0
 standalone backend | relation | vacuum  |     9 |      0 |      930 |         0
(5 rows)
```

`pg_stat_io` splits all I/O by who does it (`backend_type`), what it touches (`object`) and how (`context`: `normal`, `vacuum`, `bulkread`, `bulkwrite`). It answers "who is reading from disk": here client backends found 27 million blocks in memory and read only 162 from disk. (`standalone backend` is `initdb` setting the cluster up.) `evictions` counts buffers pushed out to make room: a high value next to many `reads` says the cache is too small for the work. With `track_io_timing` on, the `*_time` columns add milliseconds, which turns block counts into waiting time.

```
shop=# SELECT num_timed, num_requested, num_done, round(write_time) AS write_ms, buffers_written FROM pg_stat_checkpointer;
 num_timed | num_requested | num_done | write_ms | buffers_written 
-----------+---------------+----------+----------+-----------------
         0 |             2 |        1 |       35 |            2270
(1 row)
```

`pg_stat_checkpointer` counts checkpoints: **timed** ones start because `checkpoint_timeout` ran out, **requested** ones because the WAL reached `max_wal_size` or someone ran `CHECKPOINT`. A healthy server has mostly timed checkpoints. Here a young test server has had two requested ones (a `CHECKPOINT` command counts as a request) and no timed one yet. `num_timed` and `num_requested` count skipped checkpoints too, which is why they can be larger than `num_done`. The log line from `log_checkpoints` tells the same story with times (Slow queries lesson), and the Tuning section covers what to change when requested ones dominate.

```
shop=# SELECT wal_records, wal_fpi, pg_size_pretty(wal_bytes) AS wal_bytes, wal_buffers_full FROM pg_stat_wal;
 wal_records | wal_fpi | wal_bytes | wal_buffers_full 
-------------+---------+-----------+------------------
      736098 |    2169 | 59 MB     |               41
(1 row)
```

`pg_stat_wal` is the WAL write rate: sample `wal_bytes` twice for bytes per second, the number that sizes archive storage and the bandwidth to replicas. `wal_fpi` counts full-page images, which spike right after each checkpoint, and `wal_buffers_full` counts writes forced because the WAL buffer filled, a sign that `wal_buffers` is small for a write-heavy server.

New in PostgreSQL 19 is `pg_stat_lock`, a row per lock type that counts the waits longer than `deadlock_timeout` and the total time spent in them:

```
shop=# SELECT locktype, waits, round(wait_time) AS wait_ms, fastpath_exceeded FROM pg_stat_lock ORDER BY waits DESC LIMIT 3;
   locktype    | waits | wait_ms | fastpath_exceeded 
---------------+-------+---------+-------------------
 transactionid |     1 |    1953 |                 0
 frozenid      |     0 |       0 |                 0
 extend        |     0 |       0 |                 0
(3 rows)
```

One session held a row lock for three seconds and a second waited for it: one `transactionid` wait and 1.95 seconds, the same event `log_lock_waits` writes to the log. The counters accumulate for the life of the server, so a graph of their rate shows lock trouble that has already ended, which `pg_locks` cannot do.

## Long jobs report progress

Commands that run for minutes publish how far they are. The view for each command is `pg_stat_progress_` followed by `analyze`, `basebackup`, `cluster`, `copy`, `create_index`, `repack` or `vacuum`. A `CREATE INDEX` on a table of three and a half million rows, watched from a second session:

```
shop=# SELECT pid, relid::regclass AS table_name, phase,
shop-#        round(100.0 * blocks_done / nullif(blocks_total, 0)) AS blocks_pct,
shop-#        round(100.0 * tuples_done / nullif(tuples_total, 0)) AS tuples_pct
shop-# FROM pg_stat_progress_create_index;
 pid | table_name |             phase              | blocks_pct | tuples_pct 
-----+------------+--------------------------------+------------+------------
 472 | events     | building index: scanning table |         52 |           
(1 row)
```

A build goes through phases: scanning the table (the `blocks_*` columns move), sorting, then loading tuples into the tree (the `tuples_*` columns move). For `VACUUM` the view shows `heap_blks_scanned` against `heap_blks_total`, which tells you whether the run that has been going for an hour is near the end. A progress view has a row only while the job runs, and an empty result means it finished or never started.

> **Key idea:** PostgreSQL keeps counters in memory; read `pg_stat_activity` for now, `pg_stat_database` and `pg_stat_user_tables` for totals, `pg_stat_io` for the server, and remember that every counter is since the last reset.
