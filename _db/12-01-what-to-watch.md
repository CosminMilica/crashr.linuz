---
title: "What to watch"
order: 1
level: monitoring
summary: "The dozen signals that tell you a PostgreSQL or MySQL server is healthy, where each one lives in the two engines, and why most of them are counters that you must sample twice."
topics: ["connections", "TPS", "cache hit ratio", "counters"]
takeaways:
  - "Watch eight things: connections, throughput, latency, cache hit ratio, locks, old transactions, disk growth and replication lag."
  - "Most statistics are counters since start or reset: take two samples and divide the difference by the seconds between them."
  - "Connection use is `connections / max_connections`: 8 of 100 in PostgreSQL, 10 of 151 in MySQL during the tests."
  - "A hit ratio near 100 percent is normal for a small data set; judge it against your own baseline, not a fixed number."
  - "An old open transaction is the cheapest early warning: it blocks writers, holds back cleanup and shows up in both engines."
---

## Symptoms first

A database server can go wrong in a small number of ways, and every way has a number you can read. Before you learn the views and tables that hold the numbers, fix the list in your head. It follows the same logic as the golden signals in [The four golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}): latency, traffic, errors and saturation, applied to a database.

| Question | Signal | PostgreSQL | MySQL |
|---|---|---|---|
| Can clients still connect? | connections used against the limit | `pg_stat_activity`, `max_connections` | `Threads_connected`, `max_connections` |
| How busy is it? | transactions or statements per second | `pg_stat_database` | `Questions`, `Com_*` status counters |
| How slow is it? | time per statement, slowest statements | `pg_stat_statements` | `performance_schema` digests, `sys` views |
| Is the cache enough? | buffer cache hit ratio, disk reads | `blks_hit`, `blks_read`, `pg_stat_io` | `Innodb_buffer_pool_reads`, `Innodb_buffer_pool_read_requests` |
| Is anyone stuck? | lock waits, deadlocks | `pg_locks`, `pg_stat_lock` | `Innodb_row_lock_waits`, `sys.innodb_lock_waits` |
| Is something open too long? | the oldest open transaction | `xact_start` in `pg_stat_activity` | `trx_started` in `information_schema.innodb_trx` |
| Is cleanup keeping up? | dead tuples, autovacuum, purge lag | `pg_stat_user_tables` | history list length |
| Are we running out of room? | data, WAL or binary log size | `pg_database_size()`, `pg_wal` | table sizes, `SHOW BINARY LOGS` |
| Is the replica current? | replication lag | `pg_stat_replication` | `SHOW REPLICA STATUS` |

The rows for locks, long transactions, cleanup and disk have lessons of their own: [Lock waits]({{ site.baseurl }}{% link _db/04-07-lock-waits.md %}), [Long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %}), [Autovacuum]({{ site.baseurl }}{% link _db/09-02-autovacuum.md %}), [Purge lag]({{ site.baseurl }}{% link _db/09-07-purge-lag.md %}) and [Disk space]({{ site.baseurl }}{% link _db/09-08-disk-space.md %}). This section shows how to see them all in one place and how to be told when one goes wrong. Replication lag belongs to the Replication section.

## Where the numbers live

Both engines count what they do in memory, and both can write a log line for the slow or unusual. A monitoring setup reads both, and an exporter turns the first kind into a Prometheus scrape.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Where database monitoring data comes from. The database server keeps statistics views in memory; an exporter on port 9187 or 9104 reads them, Prometheus scrapes the exporter, and Grafana and alert rules use Prometheus. The server also writes slow query and error logs, which you read with grep and scripts.">
    <defs><marker id="a1201-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="140" height="50" rx="8" /><text x="70" y="32">database</text><text x="70" y="50">server</text></g>
    <g class="node node--proc"><rect x="180" y="10" width="200" height="50" rx="8" /><text x="280" y="32">statistics views</text><text x="280" y="50">(in memory)</text></g>
    <g class="node node--call"><rect x="420" y="10" width="130" height="50" rx="8" /><text x="485" y="32">exporter</text><text x="485" y="50">9187 / 9104</text></g>
    <g class="node node--ok"><rect x="590" y="10" width="140" height="50" rx="8" /><text x="660" y="32">Prometheus</text><text x="660" y="50">scrapes it</text></g>
    <g class="node node--muted"><rect x="180" y="100" width="200" height="50" rx="8" /><text x="280" y="122">slow and error</text><text x="280" y="140">logs (files)</text></g>
    <g class="node node--muted"><rect x="420" y="100" width="130" height="50" rx="8" /><text x="485" y="122">grep and</text><text x="485" y="140">scripts</text></g>
    <g class="node node--ok"><rect x="590" y="100" width="140" height="50" rx="8" /><text x="660" y="122">Grafana</text><text x="660" y="140">and alerts</text></g>
    <path class="edge" d="M140 35H180" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M380 35H420" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M550 35H590" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M660 60V100" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M70 60V125H180" marker-end="url(#a1201-arrow)" />
    <path class="edge" d="M380 125H420" marker-end="url(#a1201-arrow)" />
  </svg>
  <figcaption>Statistics views feed dashboards and alerts; logs answer "what exactly happened"</figcaption>
</figure>

The next lessons follow this picture from the left: PostgreSQL views and `pg_stat_statements`, then MySQL `performance_schema`, status variables and the slow query log, then the exporters and the alerts worth having.

## Counters, not gauges

Most of what the engines report is a **counter**: a number that only grows, since the server started or since the last reset. A counter on its own says little: 176,495 committed transactions could be a busy day or a year of quiet. What you want is the **rate**: take the counter twice, subtract, and divide by the seconds between the samples. Prometheus does this for you with `rate()`; by hand it looks like this in PostgreSQL:

```
shop=# SELECT xact_commit + xact_rollback AS txns FROM pg_stat_database WHERE datname = 'shop' \gset first_
shop=# SELECT pg_sleep(5) \gset
shop=# SELECT round((xact_commit + xact_rollback - :first_txns) / 5.0) AS tps
shop-# FROM pg_stat_database WHERE datname = 'shop';
 tps  
------
 2743
(1 row)
```

`\gset` stores the first sample in a `psql` variable. The load was a `pgbench` run with six clients, so about 2,700 transactions per second. The MySQL version samples the `Questions` counter, which counts the statements clients send:

```
mysql> SELECT VARIABLE_VALUE INTO @q1 FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Questions';
mysql> DO SLEEP(5);
mysql> SELECT ROUND((VARIABLE_VALUE - @q1) / 5) AS queries_per_second
    -> FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Questions';
+--------------------+
| queries_per_second |
+--------------------+
|                574 |
+--------------------+
```

A **gauge** is a value that goes up and down: connections now, size now, the age of the oldest transaction. Gauges you read once; counters you always read as a rate. A counter that suddenly drops means the server restarted, or someone called a reset function: PostgreSQL also zeroes its statistics after a crash, so a rate graph with a gap and a restart is normal after an incident.

## A first health check

These queries answer the table at the top for one server, and every one has a counterpart in an exporter dashboard later. First the connections against the limit, in PostgreSQL:

```
shop=# SELECT count(*) AS connections, current_setting('max_connections')::int AS max_connections
shop-# FROM pg_stat_activity WHERE backend_type = 'client backend';
 connections | max_connections 
-------------+-----------------
           8 |             100
(1 row)
```

Only `client backend` rows are real client sessions; the same view also lists the checkpointer, the WAL writer and the autovacuum workers. In MySQL the same number comes from the status counters:

```
mysql> SHOW GLOBAL STATUS WHERE Variable_name IN ('Threads_connected', 'Threads_running', 'Max_used_connections');
+----------------------+-------+
| Variable_name        | Value |
+----------------------+-------+
| Max_used_connections | 10    |
| Threads_connected    | 10    |
| Threads_running      | 11    |
+----------------------+-------+
mysql> SELECT @@max_connections;
+-------------------+
| @@max_connections |
+-------------------+
|               151 |
+-------------------+
```

`Threads_connected` is every open connection, idle ones included; `Threads_running` counts those executing right now, which includes the session that asks. The three values are read one after the other on a busy server, so they can disagree by one. `Max_used_connections` is the high-water mark since start: if it ever came near `max_connections`, you have had an incident you did not see.

The cache hit ratio is the share of block reads served from memory. PostgreSQL keeps `blks_hit` and `blks_read` per database; InnoDB has `Innodb_buffer_pool_read_requests` (logical reads) and `Innodb_buffer_pool_reads` (reads that had to go to disk):

```
shop=# SELECT round(100.0 * blks_hit / nullif(blks_hit + blks_read, 0), 2) AS cache_hit_pct
shop-# FROM pg_stat_database WHERE datname = 'shop';
 cache_hit_pct 
---------------
         99.65
(1 row)
```

```
mysql> SELECT ROUND(100 * (1 - (SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Innodb_buffer_pool_reads')
    ->   / (SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Innodb_buffer_pool_read_requests')), 2) AS buffer_pool_hit_pct;
+---------------------+
| buffer_pool_hit_pct |
+---------------------+
|                 100 |
+---------------------+
```

The shop is tiny and fits in memory, so both are near 100. On a real server a ratio below about 99 percent for a busy OLTP database is worth a look, but the number to alert on is its **change** against your own baseline; the Tuning section explains what to change when the data no longer fits. Both ratios are lifetime averages when computed from raw counters: for a trend, compute them from the rate of the two counters over five minutes.

Last, the oldest open transaction. This is the signal that predicts blocked writers, bloat and purge lag at the same time:

```
shop=# SELECT pid, state, now() - xact_start AS open_for, left(query, 36) AS last_query
shop-# FROM pg_stat_activity
shop-# WHERE xact_start IS NOT NULL AND pid <> pg_backend_pid()
shop-# ORDER BY xact_start LIMIT 2;
 pid |        state        |    open_for     |              last_query              
-----+---------------------+-----------------+--------------------------------------
 295 | idle in transaction | 00:00:08.961745 | UPDATE products SET price = price WH
 299 | active              | 00:00:00.004718 | SELECT c.name, count(*) FROM orders 
(2 rows)
```

```
mysql> SELECT trx_mysql_thread_id AS thread, trx_state, TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS open_seconds,
    ->        LEFT(trx_query, 36) AS trx_query
    -> FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 2;
+--------+-----------+--------------+--------------------------------------+
| thread | trx_state | open_seconds | trx_query                            |
+--------+-----------+--------------+--------------------------------------+
|     45 | RUNNING   |            8 | SELECT SLEEP(14)                     |
|     38 | RUNNING   |            0 | SELECT c.name, COUNT(*) FROM orders  |
+--------+-----------+--------------+--------------------------------------+
```

Healthy servers show transactions that are milliseconds old. A row that is seconds old and `idle in transaction` is a client that opened a transaction and forgot it; at minutes it is an incident in the making.

## How often, and how much

Reading statistics is cheap: the views are memory structures and the engines keep them up to date as a by-product of normal work. Cost comes from the queries you add on top, so keep these habits:

- Scrape every 15 to 60 seconds. Counters make a slower interval safe, because a rate over a minute does not need a sample every second.
- Keep expensive reads (table sizes, per-table statistics, statement lists) on a longer interval than the cheap ones, in a separate scrape job.
- Keep the monitoring user's connection limit small, so that a stuck scrape cannot use up the server's connections.
- Keep history: an alert needs a threshold, but a graph of the last four weeks tells you what normal is.

> **Key idea:** Watch connections, throughput, latency, cache hits, locks, old transactions, disk and lag; read counters as rates, and know each number's normal before an alert needs it.
