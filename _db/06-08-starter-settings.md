---
title: "Starter settings"
order: 8
level: configuration
summary: "A starter configuration for PostgreSQL and MySQL: what is fixed at initialization, a drop-in file for each engine, the defaults to leave alone, and how to verify the result."
topics: ["starter settings", "drop-in files", "initdb", "safe defaults"]
takeaways:
  - "Encoding, locale and checksums (PostgreSQL) and `lower_case_table_names` and `innodb_page_size` (MySQL) are fixed at initialization."
  - "Put your settings in one drop-in file per concern so the packaged defaults stay untouched and diffs stay small."
  - "Do not turn off the safe defaults: `fsync`, `synchronous_commit`, checksums, `sync_binlog`, strict `sql_mode`."
  - "Listen on a private address, log connections and slow statements, set timeouts, and keep time zones on UTC."
  - "Verify every change: `pg_file_settings` and `pending_restart` in PostgreSQL, `--validate-config` and `variables_info` in MySQL."
---

## Three bands of decisions

Not every setting is equally cheap to change later. Sort your first day by that.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 334" role="img" aria-label="Three bands of day-one decisions. Fixed at initialization: PostgreSQL encoding, locale and data checksums set with initdb, MySQL lower_case_table_names and innodb_page_size. Set before the first start, a restart to change: listen address, preloaded libraries, the logging collector. Changeable any time with a reload or SET: log thresholds, timeouts, per-role defaults.">
    <defs><marker id="a0608-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="740" height="90" rx="8" /><text x="370" y="23">decide at initialization</text><text x="370" y="45">PG: initdb encoding, locale, checksums</text><text x="370" y="67">MySQL: lower_case_table_names, innodb_page_size</text></g>
    <g class="node node--proc"><rect x="0" y="120" width="740" height="90" rx="8" /><text x="370" y="143">needs a restart</text><text x="370" y="165">PG: listen_addresses, shared_preload_libraries</text><text x="370" y="187">MySQL: bind_address, innodb_read_io_threads</text></g>
    <g class="node node--ok"><rect x="0" y="240" width="740" height="90" rx="8" /><text x="370" y="263">reload or SET</text><text x="370" y="285">PG: log_* thresholds, timeouts, role defaults</text><text x="370" y="307">MySQL: SET GLOBAL on dynamic variables</text></g>
    <path class="edge" d="M370 90V118" marker-end="url(#a0608-head)" />
    <path class="edge" d="M370 210V238" marker-end="url(#a0608-head)" />
  </svg>
  <figcaption>Get the top band right on day one: it is the only one you cannot change later</figcaption>
</figure>

**Initialization** happens once, when you create the data directory (`initdb`, `mysqld --initialize`). The Installing section shows the commands; the point here is to pick the values deliberately:

| Engine | Fixed at initialization | Advice |
|---|---|---|
| PostgreSQL | encoding and locale of the template databases (`initdb --encoding`, `--locale`), data checksums | `UTF8` encoding; checksums are on by default, keep them |
| MySQL | `lower_case_table_names`, `innodb_page_size` | leave `innodb_page_size` at 16 KB unless you have a measured reason; `lower_case_table_names` must be set **before** initializing, and the server refuses to start with a different value afterwards |

Changing any of these later means a dump and restore into a new instance, which is why they go first.

## PostgreSQL starter file

One drop-in file, loaded from `conf.d/`. Every line below was loaded by a PostgreSQL 19 server; the three marked `restart` need one.

```
# conf.d/00-starter.conf
listen_addresses = 'localhost'                          # restart; use the private address in production
max_connections = 100                                   # restart

idle_in_transaction_session_timeout = '10min'           # a forgotten transaction holds locks and blocks vacuum
log_connections = 'authentication,authorization'
log_disconnections = on
log_line_prefix = '%m [%p] %q%u@%d app=%a '
log_min_duration_statement = '500ms'                    # see the Monitoring section
log_temp_files = '10MB'
log_autovacuum_min_duration = '1min'
log_timezone = 'UTC'
timezone = 'UTC'

shared_preload_libraries = 'pg_stat_statements'         # restart; the Monitoring section uses it
track_io_timing = on
```

| Setting | Why |
|---|---|
| `listen_addresses` | the default is `localhost`. Name the private interface address when clients are remote, and never listen on a public one without a firewall |
| `max_connections` | 100 is the default; raise it only with a pooler in mind (the Tuning section) |
| `idle_in_transaction_session_timeout` | kills sessions that opened a transaction and went away; per-role values are often better |
| `log_*` | the connection and slow-statement lines of the previous lesson; `log_lock_waits` and `log_checkpoints` are already on |
| `timezone`, `log_timezone` | store and read time in UTC; convert at the edge |
| `shared_preload_libraries` | loads `pg_stat_statements`, which needs a restart, so decide now |
| `track_io_timing` | adds I/O timings to plans and statistics at a small cost |

Time and memory limits that depend on the workload go on roles and databases, as the Reload or restart lesson showed:

```
ALTER ROLE shop_app SET statement_timeout = '30s';
ALTER ROLE shop_report SET statement_timeout = '5min';
```

The memory settings (`shared_buffers`, `effective_cache_size`, `work_mem`, `maintenance_work_mem`) and WAL sizing are deliberately missing from the file. The built-in defaults are small (for example `shared_buffers` is 128 MB and `work_mem` is 4 MB); the Tuning section explains how to size them.

## MySQL starter file

```
# /etc/mysql/conf.d/50-shop.cnf
[mysqld]
bind_address = 127.0.0.1                  # the private address in production
skip_name_resolve = ON
max_connections = 200
default_time_zone = '+00:00'
binlog_expire_logs_seconds = 604800
sql_require_primary_key = ON
log_error_verbosity = 2
slow_query_log = ON                       # see the Monitoring section
long_query_time = 1
local_infile = OFF
```

`mysqld --validate-config` accepted it, and after a restart this is what the server reported:

```
SELECT @@bind_address, @@skip_name_resolve, @@max_connections, @@global.time_zone,
       @@binlog_expire_logs_seconds, @@sql_require_primary_key, @@slow_query_log,
       @@long_query_time, @@local_infile;
```

```
+----------------+---------------------+-------------------+--------------------+------------------------------+---------------------------+------------------+-------------------+----------------+
| @@bind_address | @@skip_name_resolve | @@max_connections | @@global.time_zone | @@binlog_expire_logs_seconds | @@sql_require_primary_key | @@slow_query_log | @@long_query_time | @@local_infile |
+----------------+---------------------+-------------------+--------------------+------------------------------+---------------------------+------------------+-------------------+----------------+
| 127.0.0.1      |                   1 |               200 |       +00:00       |                       604800 |                         1 |                1 |          1.000000 |              0 |
+----------------+---------------------+-------------------+--------------------+------------------------------+---------------------------+------------------+-------------------+----------------+
```

| Setting | Why |
|---|---|
| `bind_address` | the default `*` listens on every interface; name the private address |
| `skip_name_resolve` | connections no longer wait for reverse DNS; the official image already sets it. With it on, the host part of every account must be an IP address (or a pattern of one) or `localhost`, not a host name |
| `max_connections` | the default is 151; every connection costs memory, so raise it with care |
| `default_time_zone` | an offset such as `'+00:00'` needs nothing else; a named zone only works after the time zone tables are loaded with `mysql_tzinfo_to_sql` |
| `binlog_expire_logs_seconds` | the binary log is on by default and kept for 30 days (`2592000`); 7 days here. Size it to your backup and replica needs, and the disk |
| `sql_require_primary_key` | refuses tables without a primary key, which would be slow to replicate with row-based replication |
| `local_infile` | already `OFF`; keep it that way unless a loader needs it |

`innodb_buffer_pool_size` (128 MB by default), `innodb_dedicated_server` and the redo log size belong to the Tuning section.

## Defaults to leave alone

Most of the safety already comes built in. These are the values that you should be suspicious of any time someone proposes to change them:

| PostgreSQL | MySQL |
|---|---|
| `fsync = on`, `full_page_writes = on`, `synchronous_commit = on`: turning them off trades crash safety for speed | `innodb_flush_log_at_trx_commit = 1` and `sync_binlog = 1`: the durable settings |
| data checksums on (the `initdb` default) | strict `sql_mode` (`STRICT_TRANS_TABLES` and friends): bad data is rejected, not truncated |
| `password_encryption = scram-sha-256` | `utf8mb4` as the server character set |
| `autovacuum = on` | `performance_schema = ON` and the binary log on |

If a benchmark or a bulk load needs durability relaxed, do it on a throwaway server or for that one load, and never leave it relaxed in production.

## Verify, every time

Treat configuration like code: a change is finished when a check says it took effect.

| Step | PostgreSQL | MySQL |
|---|---|---|
| Syntax | `pg_file_settings` shows no `error`; `postgres -C name` | `mysqld --validate-config` |
| Read the plan | `pg_file_settings.applied` | `mysqld --print-defaults` |
| Apply | `pg_reload_conf()` or restart | `SET GLOBAL` or restart |
| Pending | `SELECT name FROM pg_settings WHERE pending_restart` | the restart reads files and `mysqld-auto.cnf` |
| Confirm | `pg_settings.source`, `sourcefile` | `variables_info.VARIABLE_SOURCE`, `persisted_variables` |
| Watch | the server log after the reload | the error log after the restart |

> **Key idea:** Fix initialization choices first, put the rest in small drop-in files, keep the safe defaults, and finish every change with a check that the server really took it.
