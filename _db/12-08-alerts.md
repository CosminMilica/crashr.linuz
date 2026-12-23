---
title: "Alerts"
order: 8
level: monitoring
summary: "Which database conditions deserve a page and which a ticket, with thresholds, PromQL rules for both engines, the checks behind them you can run by hand, and how to tune them against a baseline."
topics: ["alert rules", "page vs ticket", "thresholds", "baseline"]
takeaways:
  - "Page on what hurts users now or within hours: database down, connections near the limit, a filling disk, broken replication."
  - "Open a ticket for causes that need a fix this week: long transactions, deadlocks, a falling cache hit ratio, vacuum or purge lag."
  - "Always add `for:` so a spike does not page; connection use above 85 percent for five minutes is a better rule than one sample."
  - "An exporter that is down means you are blind, not that the database is fine: alert on `up == 0` separately from `pg_up == 0`."
  - "Set thresholds from four weeks of your own graphs: a number copied from a blog fits somebody else's database."
---

## Page or ticket

Alerts for databases fail in two ways. Too few, and you learn about the outage from a customer. Too many, and the on-call engineer learns to ignore them. The rule from the Observability course applies unchanged: **page on symptoms, ticket on causes** ([Symptoms vs causes]({{ site.baseurl }}{% link _obs/03-03-symptoms-vs-causes.md %}) and [Paging hygiene]({{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %}) explain why). The best page of all comes from the application: errors or latency over the objective, from your SLOs ([burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %})). Database alerts add the conditions that **will** hurt users soon, or that you cannot see from the application.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="Decision flow for a database alert. If users are hurt now or will be within hours, it pages someone. If not, and it needs a fix this week, it becomes a ticket. Otherwise it stays a graph or report.">
    <defs><marker id="a1208-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="150" height="50" rx="8" /><text x="75" y="32">database</text><text x="75" y="50">signal</text></g>
    <g class="node node--call"><rect x="190" y="10" width="200" height="50" rx="8" /><text x="290" y="32">users hurt now,</text><text x="290" y="50">or within hours?</text></g>
    <g class="node node--call"><rect x="190" y="100" width="200" height="50" rx="8" /><text x="290" y="122">needs a fix</text><text x="290" y="140">this week?</text></g>
    <g class="node node--ok"><rect x="440" y="10" width="150" height="50" rx="8" /><text x="515" y="32">page</text><text x="515" y="50">wake someone</text></g>
    <g class="node node--proc"><rect x="440" y="100" width="150" height="50" rx="8" /><text x="515" y="122">ticket</text><text x="515" y="140">work hours</text></g>
    <g class="node node--muted"><rect x="190" y="180" width="200" height="50" rx="8" /><text x="290" y="202">graph or</text><text x="290" y="220">weekly report</text></g>
    <path class="edge" d="M150 35H190" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M390 35H440" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M290 60V100" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M390 125H440" marker-end="url(#a1208-arrow)" />
    <path class="edge" d="M290 150V180" marker-end="url(#a1208-arrow)" />
    <text class="edge-label" x="415" y="27">yes</text>
    <text class="edge-label" x="312" y="84">no</text>
    <text class="edge-label" x="415" y="117">yes</text>
    <text class="edge-label" x="312" y="170">no</text>
  </svg>
  <figcaption>Ask the same two questions of every alert before you write the rule</figcaption>
</figure>

## The alerts worth having

Start with this list. Each row names the condition, a starting threshold, the severity and the lesson that explains the fix. The thresholds are starting points: see "Tune to a baseline" below.

| Condition | Starting threshold | Severity | When it fires, look at |
|---|---|---|---|
| Database down | `pg_up == 0` or `mysql_up == 0` for 2 minutes | page | the server log, the process, the disk |
| Exporter unreachable | `up == 0` for 5 minutes | page | the exporter, the network: you are blind |
| Connections near the limit | above 85 percent of `max_connections` for 5 minutes | page | the Live status and Statistics views lessons: who holds them, pooling in Tuning |
| Disk will fill | free space reaches 0 within 4 hours at the current slope | page | Disk space: WAL or binlog growth, a stuck slot |
| Disk getting full | above 80 percent used | ticket | Disk space and Maintenance |
| Replication broken or late | replica thread stopped, or lag above 5 minutes for 10 minutes | page | the Replication section |
| Transaction id age | `age(datfrozenxid)` above 1 billion | page | Wraparound: a vacuum that cannot finish |
| Long transaction | open for more than 5 minutes | ticket | Long transactions, Lock waits |
| Idle in transaction | more than 5 minutes | ticket | `idle_in_transaction_session_timeout`, the client code |
| Deadlocks | any increase in 15 minutes | ticket | Deadlocks: fix the lock order in the application |
| Cache hit ratio | drops well below its own baseline for 15 minutes | ticket | Tuning: memory, or a new scan-heavy query |
| Dead tuples / purge lag | dead share of a big table above 20 percent, or history list rising for hours | ticket | Autovacuum, Purge lag |
| Unused replication slot | slot inactive with growing retained WAL | ticket, page if disk is close | Disk space, Replication |
| Backups | no successful backup within 26 hours | ticket | the Backups section |

Notes on the choices:

- **Down and blind are different.** `pg_up` and `mysql_up` are produced by the exporter and say whether it could connect. If the exporter itself is gone, the series vanishes and `pg_up == 0` never fires. `up == 0` catches that.
- **Connections** are a symptom you can still act on: at 85 percent there is time to fix a leak or restart a pool. At 100 percent new clients get an error and it is an outage. MySQL reserves one extra connection for accounts with `CONNECTION_ADMIN`, so an administrator can still log in; keep that in mind when you plan the limit.
- **Disk** is the classic page, because a full disk stops a database and cannot be undone quickly. Two rules work together: a slope rule for "full in four hours" and a plain percentage for the slow creep. The WAL of PostgreSQL and the binary logs of MySQL both live on disks that you must watch separately if they are on their own volume.
- **Transaction id age** is the one alert that does not exist in the engine's defaults. The Wraparound lesson gives the thresholds: autovacuum is forced at 200 million, failsafe at 1.6 billion, and writes stop near 2 billion. One billion leaves a long margin to react.
- **Long and idle transactions** only matter once they last longer than your application's longest legitimate transaction: a nightly batch job may hold one for an hour, and you exclude it by user or label.
- **Cache hit ratio, dead tuples and purge lag** are causes that evolve slowly: a ticket and a graph on the dashboard are enough.

## Rules in Prometheus

A rule file for the alerts that have a metric name in the Exporters lesson. The `for:` clause is what keeps a spike from paging:

```
groups:
  - name: databases
    rules:
      - alert: DatabaseDown
        expr: pg_up == 0 or mysql_up == 0
        for: 2m
        labels: { severity: page }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: the exporter cannot connect to the database"
      - alert: ExporterDown
        expr: up{job=~"postgres|mysql"} == 0
        for: 5m
        labels: { severity: page }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: no metrics, monitoring is blind"
      - alert: PostgresConnectionsHigh
        expr: sum by (instance) (pg_stat_activity_count) / max by (instance) (pg_settings_max_connections) > 0.85
        for: 5m
        labels: { severity: page }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: more than 85 percent of max_connections in use"
      - alert: MysqlConnectionsHigh
        expr: mysql_global_status_threads_connected / mysql_global_variables_max_connections > 0.85
        for: 5m
        labels: { severity: page }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: more than 85 percent of max_connections in use"
      - alert: MysqlLongTransaction
        expr: max by (instance) (mysql_info_schema_innodb_trx_oldest_transaction_age_seconds) > 300
        for: 5m
        labels: { severity: ticket }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: a transaction has been open for more than 5 minutes"
      - alert: PostgresDeadlocks
        expr: increase(pg_stat_database_deadlocks[15m]) > 0
        labels: { severity: ticket }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: deadlocks in database {% raw %}{{ $labels.datname }}{% endraw %}"
      - alert: DatabaseDiskFillsSoon
        expr: predict_linear(node_filesystem_avail_bytes{mountpoint=~"/var/lib/(postgresql|mysql)"}[6h], 4 * 3600) < 0
        for: 30m
        labels: { severity: page }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: the data disk is predicted to fill within 4 hours"
      - alert: ReplicaLagging
        expr: pg_replication_lag_seconds > 300 or mysql_slave_status_seconds_behind_master > 300
        for: 10m
        labels: { severity: page }
        annotations:
          summary: "{% raw %}{{ $labels.instance }}{% endraw %}: replica is more than 5 minutes behind"
```

Alert rules, `for:`, `labels` and Alertmanager routing (the `severity` label above is what a route would match to choose a pager or a ticket queue) are explained in [alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) and [the routing tree]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %}); [testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %}) shows how to check a rule against fake data before it goes live. Disk space comes from `node_exporter`, not from the database exporters. The `mountpoint` pattern is an example: use the mount points of your own data and log volumes. The metric names come from the exporters' defaults, so compare them with your `/metrics` output first: an alert on a name that does not exist never fires, and nothing tells you.

## Checks you can run by hand

Every alert above is a query you can run in a session. That is how you decide whether a threshold fits, and how you check an alert that fired. On the test servers:

```
shop=# SELECT round(100.0 * count(*) / current_setting('max_connections')::int, 1) AS connections_pct
shop-# FROM pg_stat_activity WHERE backend_type = 'client backend';
 connections_pct 
-----------------
             1.0
(1 row)

shop=# SELECT datname, age(datfrozenxid) AS xid_age FROM pg_database ORDER BY 2 DESC LIMIT 2;
 datname  | xid_age 
----------+---------
 postgres |   55320
 shop     |   55320
(2 rows)

shop=# SELECT max(extract(epoch FROM now() - xact_start))::int AS oldest_xact_seconds
shop-# FROM pg_stat_activity WHERE xact_start IS NOT NULL AND backend_type = 'client backend';
 oldest_xact_seconds 
---------------------
                   0
(1 row)

shop=# SELECT slot_name, active, wal_status FROM pg_replication_slots;
 slot_name | active | wal_status 
-----------+--------+------------
(0 rows)
```

The ages are tiny on a young test server, and the last check is empty because there are no slots. For MySQL:

```
mysql> SELECT NAME, COUNT FROM information_schema.innodb_metrics WHERE NAME = 'trx_rseg_history_len';
+----------------------+-------+
| NAME                 | COUNT |
+----------------------+-------+
| trx_rseg_history_len |     1 |
+----------------------+-------+
mysql> SHOW BINARY LOGS;
+---------------+-----------+-----------+
| Log_name      | File_size | Encrypted |
+---------------+-----------+-----------+
| binlog.000001 |   2981297 | No        |
| binlog.000002 |  17557110 | No        |
+---------------+-----------+-----------+
```

The history list length of 1 is a healthy purge; the binary logs show the size that must stay below the disk, and `binlog_expire_logs_seconds` trims them.

## Tune to a baseline

A threshold is a statement about normal. Before you trust one, look at four weeks of the metric:

1. **Find the usual range and the peaks.** If connections peak at 40 percent on the busiest day, 85 percent is far from normal and means something. If they sit at 80 percent every noon, the alert fires daily and the real fix is a pooler or a higher limit.
2. **Set `for:` by how long a condition must last to matter.** Two minutes for "down", five for connections, fifteen for ratios.
3. **Count the pages for a month.** Every page that needed no action is a threshold to raise, a `for:` to lengthen or a rule to turn into a ticket.
4. **Write the action next to the alert.** The `summary` says what is wrong; a link to the runbook says what to do first. For databases, that is usually one of the queries from the earlier lessons.

Two habits keep the list short. First, alert per **cluster** or per role, not per table or per query: a query that is slow is a ticket from the statistics, not a page. Second, silence deliberately: a planned migration or a heavy batch job gets a silence with an end time, not a rule that is permanently off.

> **Key idea:** Page for a down database, a full or filling disk, exhausted connections, broken replication and a transaction-id age near the limit; send everything slower to a ticket, and tune each threshold against your own baseline.
