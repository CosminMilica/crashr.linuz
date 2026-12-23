---
title: "Slow queries"
order: 6
level: monitoring
summary: "Using the logs to catch individual slow statements: log_min_duration_statement, temp files and checkpoints in PostgreSQL, the MySQL slow query log and its filters, and summarising both with grep, SQL and mysqldumpslow."
topics: ["log_min_duration_statement", "slow_query_log", "long_query_time", "mysqldumpslow"]
takeaways:
  - "Statistics tell you which statement is expensive in total; the slow log keeps the single bad execution, with its values."
  - "PostgreSQL: `log_min_duration_statement` is off (`-1`) by default, `0` logs every statement and `500ms` is a sane first value."
  - "MySQL's slow log is off by default: set `slow_query_log` and `long_query_time` (10 s by default), and optionally a row limit."
  - "A MySQL statement is logged after it finishes and the locks are released, so log order can differ from start order."
  - "Summarise before you read: group by statement shape and sort by total time, with awk, SQL on `mysql.slow_log` or `mysqldumpslow`."
---

## Totals and single events

`pg_stat_statements` and the digest tables answer "which statement costs the most overall". They average everything, so a query that normally takes 3 ms and once took 40 seconds hides in the mean. For that you need the other source: the **log**, where each slow execution is a line with its time and its values. You use the two together: statistics for ranking, logs for the individual bad run.

## PostgreSQL

Everything starts with one setting. After a reload (no restart) every statement that runs at least this long is logged when it finishes:

```
# postgresql.conf
log_min_duration_statement = 500ms
```

The default `-1` logs nothing, `0` logs every statement with its duration (a lot of data, and the log writes slow the server down), and a plain number is in milliseconds. Start high enough that you read the log in minutes, then lower it as you fix things. A superuser can set it for one session (`SET log_min_duration_statement = 0`), for a role or for a database with `ALTER ROLE ... SET`, which is the safe way to capture everything from one application user for ten minutes. The test server used `10ms` to get enough lines. What the log contains:

```
2026-12-23 13:02:43.272 UTC [131] LOG:  duration: 11.817 ms  statement: SELECT c.name, count(*) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'paid' GROUP BY c.name;
```

Prepared statements and the extended protocol, which most application drivers use, log the text with placeholders and the values on the next line:

```
2026-12-23 13:16:18.774 UTC [538] LOG:  duration: 3.828 ms  execute <unnamed>: SELECT count(*) FROM orders WHERE status = $1 
2026-12-23 13:16:18.774 UTC [538] DETAIL:  Parameters: $1 = 'paid'
```

`log_parameter_max_length` trims long values (`0` hides them, which also keeps secrets out of the log). The log line prefix is covered in [PostgreSQL logs]({{ site.baseurl }}{% link _db/06-06-postgresql-logs.md %}); with a prefix that has `%m [%p] %u@%d %a` you also learn who ran the statement.

On a busy system even a high threshold writes too much. `log_min_duration_sample` and `log_statement_sample_rate` log a random fraction of the statements that took at least the sample threshold, and statements over `log_min_duration_statement` are always logged:

```
log_min_duration_statement = 500ms
log_min_duration_sample = 50ms
log_statement_sample_rate = 0.1
```

Other log settings are slow-query tools too. Together they turn the log into a record of everything unusual:

| Setting | Default | Logs | Example line |
|---|---|---|---|
| `log_min_duration_statement` | `-1` | statements over the threshold | `duration: 11.817 ms  statement: ...` |
| `log_temp_files` | `-1` | each temporary file when it is removed; `0` logs all | `temporary file: path "base/pgsql_tmp/pgsql_tmp184.0", size 1212416` |
| `log_lock_waits` | `on` | a wait longer than `deadlock_timeout` | `process 357 still waiting for ShareLock ...` (the Lock waits lesson) |
| `log_checkpoints` | `on` | every checkpoint with its cost | `checkpoint complete: ... write=0.034 s ...` |
| `log_autovacuum_min_duration` | 10 min | autovacuum runs that take longer | see the Autovacuum lesson |

A temporary file means a sort or hash did not fit in `work_mem`. With `work_mem` at 64 kB and `log_temp_files = 0` in a test session, sorting the 55,000 rows of `order_items` wrote this, followed by the statement:

```
2026-12-23 13:04:17.341 UTC [184] LOG:  temporary file: path "base/pgsql_tmp/pgsql_tmp184.0", size 1212416
2026-12-23 13:04:17.341 UTC [184] STATEMENT:  SELECT count(*) FROM (SELECT * FROM order_items ORDER BY quantity, unit_price) s;
```

To see the plan of a slow statement at the moment it was slow, load the `auto_explain` module; the Query plans section covers it.

### Summarise the log

A log of a thousand lines is not a report. Group the duration lines by statement and add up the time:

```
$ grep 'duration:.*statement:' postgresql.log | awk '{ k = $10" "$11" "$12" "$13; n[k]++; t[k] += $7 }
>   END { for (k in n) printf "%6d %10.1f ms  %s\n", n[k], t[k], k }' | sort -k2 -nr | head -4
  1305    17657.9 ms  SELECT c.name, count(*) FROM
     1    10010.5 ms  SELECT pg_sleep(10);  
     1     8008.3 ms  SELECT pg_sleep(8);  
     3     7829.3 ms  CREATE INDEX events_payload_idx ON
```

It finds the same culprit as the statistics, which is the point: log and counters agree. The command reads the standard log format with the default prefix (the date, time and zone are the first three fields); with another prefix the field numbers change. It groups by the first four words, which is crude but good enough to spot a pattern. A dedicated log analyser does this better, and for long-term use `pg_stat_statements` is the better source for totals.

## MySQL

The slow query log is off by default and has one more filter than PostgreSQL. It can go to a file, to a table or both, chosen by `log_output`:

| Setting | Default | What it does |
|---|---|---|
| `slow_query_log` | `OFF` | turns the log on; dynamic |
| `slow_query_log_file` | `host_name-slow.log` in the data directory | the file |
| `log_output` | `FILE` | `FILE`, `TABLE` (`mysql.slow_log`), both, or `NONE` |
| `long_query_time` | `10` (seconds) | the threshold; microsecond precision, so `0.01` is 10 ms |
| `min_examined_row_limit` | `0` | only log statements that examined at least this many rows |
| `log_queries_not_using_indexes` | `OFF` | also log statements that read a table without an index, however fast |
| `log_throttle_queries_not_using_indexes` | `0` | at most this many no-index lines per minute (then a summary line) |
| `log_slow_admin_statements` | `OFF` | include `ALTER TABLE`, `ANALYZE TABLE`, `CREATE INDEX`, `OPTIMIZE TABLE` and similar |
| `log_slow_extra` | `OFF` | adds many per-statement counters to the file |

All of them can be set at runtime with `SET GLOBAL`; put the lasting values in the option file:

```
[mysqld]
slow_query_log = ON
slow_query_log_file = /var/log/mysql/slow.log
long_query_time = 0.5
log_slow_extra = ON
min_examined_row_limit = 100
log_slow_admin_statements = ON
```

`log_queries_not_using_indexes` is tempting and noisy: every small lookup table is read in full on purpose. Use it for a short audit with the throttle set, not as a permanent setting.

The server decides in a fixed order whether a finished statement is written:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 84" role="img" aria-label="The checks MySQL applies before writing a statement to the slow query log: the statement finishes; an administrative statement is logged only if log_slow_admin_statements is on; it must be slower than long_query_time or use no index with log_queries_not_using_indexes on; it must have examined at least min_examined_row_limit rows; a no-index statement may be suppressed by the throttle; then it is written.">
    <defs><marker id="a1206-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="105" height="50" rx="8" /><text x="52" y="32">statement</text><text x="52" y="50">finishes</text></g>
    <g class="node node--call"><rect x="127" y="10" width="105" height="50" rx="8" /><text x="180" y="32">admin?</text><text x="180" y="50">opt-in</text></g>
    <g class="node node--call"><rect x="254" y="10" width="105" height="50" rx="8" /><text x="307" y="32">slow or</text><text x="307" y="50">no index?</text></g>
    <g class="node node--call"><rect x="381" y="10" width="105" height="50" rx="8" /><text x="434" y="32">enough</text><text x="434" y="50">rows?</text></g>
    <g class="node node--call"><rect x="508" y="10" width="105" height="50" rx="8" /><text x="561" y="32">throttle</text><text x="561" y="50">limit?</text></g>
    <g class="node node--ok"><rect x="635" y="10" width="105" height="50" rx="8" /><text x="688" y="32">written</text><text x="688" y="50">to the log</text></g>
    <path class="edge" d="M105 35H127" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M232 35H254" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M359 35H381" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M486 35H508" marker-end="url(#a1206-arrow)" />
    <path class="edge" d="M613 35H635" marker-end="url(#a1206-arrow)" />
  </svg>
  <figcaption>Each box is a filter: log_slow_admin_statements, long_query_time, min_examined_row_limit, then the throttle</figcaption>
</figure>

Two details from the manual explain surprises. The log line is written **after** the statement finished and its locks were released, so the order in the file is the order of completion, not of start. And the time spent waiting for the initial locks is **not** part of the execution time that is compared with `long_query_time`: it is reported separately as `Lock_time`. A statement that waited ten seconds for a lock and ran for one millisecond is not slow in this sense. Use `Innodb_row_lock_time` and the Lock waits lesson for those.

An entry in the file, with `log_slow_extra` on, shortened:

```
# Time: 2026-12-23T13:02:42.437787Z
# User@Host: root[root] @ localhost []  Id:    11
# Query_time: 0.013138  Lock_time: 0.000000 Rows_sent: 8  Rows_examined: 1812 Thread_id: 11 Errno: 0 Killed: 0 Bytes_received: 125 Bytes_sent: 248 Read_first: 1 Read_last: 0 Read_key: 1801 Read_next: 1804 ... Created_tmp_disk_tables: 0 Created_tmp_tables: 1 Start: 2026-12-23T13:02:42.424649Z End: 2026-12-23T13:02:42.437787Z
use shop;
SET timestamp=1798030962;
SELECT c.name, COUNT(*) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'paid' GROUP BY c.name;
```

Read it by the numbers: `Rows_examined` against `Rows_sent` is the waste (1,812 read to return 8), `Created_tmp_tables` and `Sort_merge_passes` show temporary work, `Lock_time` the lock wait. The text is the real statement with its values, ready to paste into `EXPLAIN`. `FLUSH SLOW LOGS` closes and reopens the file, which rotation does after it renames the file (see [Disk space]({{ site.baseurl }}{% link _db/09-08-disk-space.md %}) for the full routine).

### Summarise the log

`mysqldumpslow` reads the file and groups statements that differ only in their constants:

```
$ mysqldumpslow -s t -t 5 /var/log/mysql/slow.log
```

`-s t` sorts by total time (`at`, the default, sorts by the average), `-t 5` shows the top five, `-g PATTERN` keeps only statements that match, and `-a` stops it replacing numbers and strings with `N` and `'S'`. Each group is printed as `Count`, `Time` (average, with the total in parentheses), `Lock`, `Rows` and the user, followed by the abstracted statement. The script is part of the MySQL server packages on Linux; the official container image does not include it.

With `log_output = TABLE` the same information is in `mysql.slow_log`, and SQL can do the grouping. `STATEMENT_DIGEST_TEXT()` produces the same normalized text as the Performance Schema (it needs a default database):

```
mysql> SET GLOBAL log_output = 'TABLE';
mysql> SELECT LEFT(STATEMENT_DIGEST_TEXT(CONVERT(sql_text USING utf8mb4)), 46) AS digest_text,
    ->        COUNT(*) AS calls,
    ->        ROUND(SUM(TIME_TO_SEC(query_time) + MICROSECOND(query_time) / 1e6), 1) AS total_s,
    ->        ROUND(AVG(TIME_TO_SEC(query_time) + MICROSECOND(query_time) / 1e6), 3) AS avg_s,
    ->        MAX(rows_examined) AS max_rows_examined
    -> FROM mysql.slow_log GROUP BY digest_text ORDER BY total_s DESC LIMIT 5;
+------------------------------------------------+-------+---------+-------+-------------------+
| digest_text                                    | calls | total_s | avg_s | max_rows_examined |
+------------------------------------------------+-------+---------+-------+-------------------+
| SELECT `c` . `name` , COUNT ( * ) FROM `orders |  4488 |    82.1 | 0.018 |             36014 |
+------------------------------------------------+-------+---------+-------+-------------------+
```

The table is convenient for a short capture and expensive for a permanent log: the table uses the `CSV` engine by default, which has no indexes. Use the file for production and the table for a quick look. Switch back with `SET GLOBAL log_output = 'FILE'`.

## PostgreSQL and MySQL side by side

| | PostgreSQL | MySQL |
|---|---|---|
| default | off | off |
| threshold | `log_min_duration_statement` (ms) | `long_query_time` (s) |
| log every statement | `0` | `long_query_time = 0` |
| extra filter | sampling | `min_examined_row_limit`, no-index option |
| time that counts | total statement time, including lock waits | execution time without the initial lock wait |
| lock waits | `log_lock_waits` | `Lock_time` in the entry, `sys.innodb_lock_waits` |
| spills | `log_temp_files` | `Created_tmp_disk_tables` in the entry |
| summary tool | grep and awk | `mysqldumpslow`, `mysql.slow_log` |

> **Key idea:** Turn on the slow log with a threshold you can read in minutes, keep the values in each entry for `EXPLAIN`, and group the log by statement shape before you trust any single line.
