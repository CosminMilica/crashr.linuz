---
title: "Exporters"
order: 7
level: monitoring
summary: "Getting database metrics into Prometheus and Grafana: the least-privilege monitoring user for each engine, how postgres_exporter and mysqld_exporter connect and what they collect, scrape configuration and the metrics that matter."
topics: ["postgres_exporter", "mysqld_exporter", "pg_monitor", "scrape config"]
takeaways:
  - "Neither engine speaks Prometheus: `postgres_exporter` (9187) and `mysqld_exporter` (9104) serve `/metrics`."
  - "PostgreSQL monitoring user: `LOGIN` plus `GRANT pg_monitor`, never a superuser; without it other sessions are hidden."
  - "MySQL monitoring user: `PROCESS, REPLICATION CLIENT, SELECT` on `*.*`, `MAX_USER_CONNECTIONS 3`; it can read data."
  - "Give the password through a file or environment variable, never on the command line, where other users can read it."
  - "Scrape cheap collectors often and expensive ones (`stat_statements`, per-table) in a separate job with a longer interval."
---

## The shape

Prometheus scrapes HTTP endpoints. A database server has none, so a small program called an **exporter** sits next to it: on each scrape it connects to the database with an ordinary client connection, runs the monitoring queries you saw in the last lessons, and returns the numbers as text on `/metrics`. Prometheus, scraping, `rate()`, alert rules and Grafana are covered in the Observability course: the [Prometheus architecture]({{ site.baseurl }}{% link _obs/07-01-prometheus-architecture.md %}), [scraping]({{ site.baseurl }}{% link _obs/07-05-scraping.md %}) and [exporters]({{ site.baseurl }}{% link _obs/07-08-exporters.md %}) lessons explain the general idea. This lesson covers what is specific to databases: the account, the collectors and the metrics.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 144" role="img" aria-label="Prometheus scrapes postgres_exporter on port 9187 and mysqld_exporter on port 9104. Each exporter connects to its database with SQL as the monitoring user: PostgreSQL on port 5432 and MySQL on port 3306.">
    <defs><marker id="a1207-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="45" width="150" height="50" rx="8" /><text x="75" y="70">Prometheus</text></g>
    <g class="node node--call"><rect x="250" y="0" width="190" height="50" rx="8" /><text x="345" y="18">postgres_exporter</text><text x="345" y="38">:9187</text></g>
    <g class="node node--call"><rect x="250" y="90" width="190" height="50" rx="8" /><text x="345" y="108">mysqld_exporter</text><text x="345" y="128">:9104</text></g>
    <g class="node node--proc"><rect x="540" y="0" width="180" height="50" rx="8" /><text x="630" y="18">PostgreSQL</text><text x="630" y="38">:5432</text></g>
    <g class="node node--proc"><rect x="540" y="90" width="180" height="50" rx="8" /><text x="630" y="108">MySQL</text><text x="630" y="128">:3306</text></g>
    <path class="edge" d="M150 60H200V25H250" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M150 80H200V115H250" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M440 25H540" marker-end="url(#a1207-arrow)" />
    <path class="edge" d="M440 115H540" marker-end="url(#a1207-arrow)" />
    <text class="edge-label" x="490" y="16">SQL</text>
    <text class="edge-label" x="490" y="106">SQL</text>
  </svg>
  <figcaption>Prometheus pulls from the exporter; the exporter pulls from the database with a limited account</figcaption>
</figure>

Run the exporter on the database host or next to it, never across the internet. Each scrape runs real queries, so a scrape every 15 to 60 seconds is the normal range, and the exporter needs its own account.

## The monitoring user

This account is the "monitoring user" from the standard set in Users & access. It should see statistics and nothing else.

### PostgreSQL

PostgreSQL has a predefined role for this. `pg_monitor` bundles `pg_read_all_settings`, `pg_read_all_stats` and `pg_stat_scan_tables`: it reads every `pg_stat_*` view in full, reads all settings and runs the monitoring functions, and it grants no access to table data. Create the role with a small connection limit:

```
postgres=# CREATE ROLE exporter LOGIN PASSWORD 'secret' CONNECTION LIMIT 3;
CREATE ROLE
postgres=# GRANT pg_monitor TO exporter;
GRANT ROLE
```

The difference it makes, with another session (`pg_sleep(10)`) running at the time. First the role without `pg_monitor`, then with it, each time reading `pg_stat_activity` and `pg_stat_statements`:

```
shop=> SELECT pid, usename, state, left(query, 24) AS query FROM pg_stat_activity WHERE datname = 'shop' AND pid <> pg_backend_pid();
 pid | usename  | state |          query           
-----+----------+-------+--------------------------
 237 | postgres |       | <insufficient privilege>
(1 row)

shop=> SELECT left(query, 24) AS query, calls FROM pg_stat_statements ORDER BY calls DESC LIMIT 1;
          query           | calls 
--------------------------+-------
 <insufficient privilege> | 55281
(1 row)
```

```
shop=> SELECT pid, usename, state, left(query, 24) AS query FROM pg_stat_activity WHERE datname = 'shop' AND pid <> pg_backend_pid();
 pid | usename  | state  |        query         
-----+----------+--------+----------------------
 237 | postgres | active | SELECT pg_sleep(10); 
(1 row)

shop=> SELECT left(query, 24) AS query, calls FROM pg_stat_statements ORDER BY calls DESC LIMIT 1;
 query | calls 
-------+-------
 BEGIN | 55281
(1 row)
```

And the point of the exercise, that the account cannot read the data:

```
shop=> SELECT count(*) FROM orders;
ERROR:  permission denied for table orders
```

Allow the role in `pg_hba.conf` from the exporter's address only (a `host ... exporter ... scram-sha-256` line, see [Authentication]({{ site.baseurl }}{% link _db/07-04-authentication.md %})). Statement statistics need `CREATE EXTENSION pg_stat_statements` in the database the exporter connects to.

### MySQL

The `mysqld_exporter` project documents the grants it needs: `PROCESS` (to see all threads and read `SHOW ENGINE INNODB STATUS`), `REPLICATION CLIENT` (to read replica and binary log status) and `SELECT` (to read `performance_schema`, `information_schema` and `sys`). They are global grants, and MySQL accounts include the host, so match the host the exporter connects from:

```
mysql> CREATE USER 'exporter'@'127.0.0.1' IDENTIFIED BY 'secret' WITH MAX_USER_CONNECTIONS 3;
mysql> GRANT PROCESS, REPLICATION CLIENT, SELECT ON *.* TO 'exporter'@'127.0.0.1';
mysql> SHOW GRANTS FOR 'exporter'@'127.0.0.1';
+----------------------------------------------------------------------------+
| Grants for exporter@127.0.0.1                                              |
+----------------------------------------------------------------------------+
| GRANT SELECT, PROCESS, REPLICATION CLIENT ON *.* TO `exporter`@`127.0.0.1` |
+----------------------------------------------------------------------------+
```

`MAX_USER_CONNECTIONS 3` keeps a stuck scrape from using up the server's connections. The README notes that `localhost` may mean `127.0.0.1` or `::1` for a TCP connection and that a Unix socket connection needs an account at `localhost`, so choose one form and use it on both sides. Connected as that user, the monitoring views work and other users' statements are visible:

```
mysql> SELECT USER, COMMAND, LEFT(INFO, 20) AS info FROM performance_schema.processlist WHERE USER = 'root';
+------+---------+-----------------+
| USER | COMMAND | info            |
+------+---------+-----------------+
| root | Query   | SELECT SLEEP(8) |
+------+---------+-----------------+
mysql> SHOW GLOBAL STATUS LIKE 'Threads_connected';
+-------------------+-------+
| Variable_name     | Value |
+-------------------+-------+
| Threads_connected | 2     |
+-------------------+-------+
```

> **Note:** `SELECT ON *.*` is the grant the project documents, and it is wider than monitoring needs: the same account can run `SELECT COUNT(*) FROM shop.orders` and read every table. Treat the exporter's password like a read-only application credential: keep it in a file or a secret store, restrict where the account may connect from, and require TLS where the exporter and the database are on different hosts. MySQL has no built-in role like `pg_monitor` for this.

## postgres_exporter

The exporter is one Go binary (or the image `quay.io/prometheuscommunity/postgres-exporter`) and its README lists the ways to point it at a server. The username and password have deliberately no flags: command-line arguments are readable by other users of the host through `/proc`. Pass them in the environment or in files:

```
$ DATA_SOURCE_USER=exporter postgres_exporter \
    --datasource.uri="localhost:5432/shop?sslmode=disable" \
    --datasource.pass-file=/run/secrets/pg_password
```

It listens on `:9187` and serves `/metrics`. The URI names one database, and that is the database it reads the per-database views from (tables, indexes, statement statistics), so the table metrics describe that database. The README describes a **multi-target** mode too: one exporter serves many servers through `/probe?target=host:5432`, with credentials stored as `auth_modules` in its config file instead of in the URL, which suits managed databases where you cannot install a sidecar.

Which collectors run is decided by flags, `--collector.NAME` and `--no-collector.NAME`. The README gives these defaults:

| State | Collectors |
|---|---|
| on by default | `database`, `locks`, `replication`, `replication_slots`, `settings`, `stat_activity`, `stat_archiver`, `stat_bgwriter`, `stat_database`, `stat_progress_vacuum`, `stat_replication`, `stat_user_tables`, `stat_wal`, `statio_user_tables`, `version`, `wal` |
| off by default | `stat_statements`, `stat_io`, `stat_checkpointer`, `database_wraparound`, `long_running_transactions`, `process_idle`, `postmaster`, `stat_activity_autovacuum`, `stat_wal_receiver`, `statio_user_indexes`, `xlog_location` |

Turn on the ones the earlier lessons rely on: `--collector.database_wraparound` (the transaction-id age from the Wraparound lesson), `--collector.long_running_transactions`, `--collector.stat_io` and `--collector.stat_checkpointer`. The statement collector, `--collector.stat_statements`, reports at most 100 statements by default (`--collector.stat_statements.limit`) and cuts the text at 120 characters; query text is off unless you add `--collector.stat_statements.include_query`. Think before you enable it: each statement is a set of series, and the series count grows with whatever the application generates.

## mysqld_exporter

It reads credentials from a client option file, `~/.my.cnf` by default or the file named by `--config.my-cnf`, or the password from the environment variable `MYSQLD_EXPORTER_PASSWORD`. It supports MySQL 5.6 and later and MariaDB 10.3 and later:

```
# /etc/mysqld_exporter/exporter.cnf
[client]
user = exporter
password = secret
```

```
$ mysqld_exporter --config.my-cnf=/etc/mysqld_exporter/exporter.cnf --mysqld.address=127.0.0.1:3306
```

Non-empty `host`, `port` and `user` values in the option file win over the flags, which surprises people who pass `--mysqld.address` and find it ignored. TLS is configured in the same file (`ssl-ca`, `ssl-cert`, `ssl-key`, `tls-min-version`), and `--web.config.file` puts TLS and basic authentication on the exporter's own endpoint. The README shows Docker with the image `prom/mysqld-exporter` and port 9104.

`SHOW GLOBAL STATUS`, `SHOW GLOBAL VARIABLES` and the replica status collectors are on by default. The others are flags you add, each with a cost:

| Flag | Adds | Note |
|---|---|---|
| `--collect.info_schema.innodb_trx` | count and age of the oldest transaction per state | off by default; needs `PROCESS` |
| `--collect.engine_innodb_status` | values from `SHOW ENGINE INNODB STATUS` | |
| `--collect.info_schema.processlist` | thread counts per state | |
| `--collect.perf_schema.eventsstatements` | digest statistics, limited by `...limit` (250) and `...timelimit` | many series |
| `--collect.info_schema.tables`, `...schema_size` | table and schema sizes | the second is one series per schema |
| `--collect.binlog_size` | total size of the binary logs | |

`--exporter.lock_wait_timeout` (2 seconds by default) stops a scrape from queueing behind a metadata lock, `--exporter.query_timeout` limits each collector (off by default) and `--exporter.max_open_connections` (2 by default) must stay within the account's `MAX_USER_CONNECTIONS`.

## Scrape configuration

Prometheus needs one job per exporter, and a separate job when a collector deserves its own interval:

```
scrape_configs:
  - job_name: postgres
    scrape_interval: 30s
    params:
      exclude[]: [stat_statements]
    static_configs:
      - targets: ['db1.internal:9187']
        labels: { env: prod, role: primary }
  - job_name: postgres-statements
    scrape_interval: 120s
    params:
      collect[]: [stat_statements]
    static_configs:
      - targets: ['db1.internal:9187']
  - job_name: mysql
    scrape_interval: 30s
    static_configs:
      - targets: ['db2.internal:9104']
        labels: { env: prod, role: primary }
```

The README describes the URL parameters `collect[]` and `exclude[]`, which narrow one scrape to some of the enabled collectors. Start the exporter with `--collector.stat_statements`, let the second job ask for only that collector so it can run every two minutes, and give the first job `exclude[]: [stat_statements]` so the statements are not collected twice. The labels `env` and `role` are yours: put them on every target, because every dashboard and alert that follows filters by them.

## The metrics that matter

Metric names are the engine's own column names with a prefix: `pg_stat_database_xact_commit` is the `xact_commit` column of `pg_stat_database`, and `mysql_global_status_threads_connected` is the status variable. These cover the signals of the first lesson:

| Signal | PostgreSQL (`postgres_exporter`) | MySQL (`mysqld_exporter`) |
|---|---|---|
| is it up | `pg_up` | `mysql_up` |
| connections | `pg_stat_activity_count`, `pg_settings_max_connections` | `mysql_global_status_threads_connected`, `mysql_global_variables_max_connections` |
| throughput | `rate(pg_stat_database_xact_commit[5m])` | `rate(mysql_global_status_questions[5m])` |
| cache | `pg_stat_database_blks_hit`, `pg_stat_database_blks_read` | `mysql_global_status_innodb_buffer_pool_reads`, `..._read_requests` |
| locks | `pg_locks_count`, `pg_stat_database_deadlocks` | `mysql_global_status_innodb_row_lock_waits` |
| oldest transaction | `long_running_transactions` collector, `pg_stat_activity_max_tx_duration` | `mysql_info_schema_innodb_trx_oldest_transaction_age_seconds` |
| slow queries | statement collector, `pg_stat_statements_*` | `mysql_global_status_slow_queries` |
| replication | `pg_replication_lag_seconds`, `pg_stat_replication_*` | `mysql_slave_status_seconds_behind_master`, `mysql_slave_status_slave_sql_running` |

A cache hit ratio over five minutes, from the two counters, in PromQL:

```
sum by (instance) (rate(pg_stat_database_blks_hit[5m]))
  / (sum by (instance) (rate(pg_stat_database_blks_hit[5m])) + sum by (instance) (rate(pg_stat_database_blks_read[5m])))
```

Check the exact names on your version by opening `/metrics` (`curl -s localhost:9187/metrics | grep xact_commit`) before you build a dashboard, because exporters add and rename series over time. Starting points exist: both projects ship a **mixin** (`postgres_mixin` and `mysqld-mixin` in their repositories) with ready-made dashboards and alert rules. Import them, then cut them down to the panels you will actually read; [dashboard design]({{ site.baseurl }}{% link _obs/10-05-dashboard-design.md %}) in the Observability course explains why a short dashboard works better than a complete one.

> **Key idea:** Run one exporter per database server with a least-privilege account (`pg_monitor` in PostgreSQL, `PROCESS`, `REPLICATION CLIENT` and `SELECT` in MySQL), pass secrets by file, and scrape the expensive collectors less often.
