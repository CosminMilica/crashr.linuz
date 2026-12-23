---
title: "Monitoring"
order: 7
level: rds
summary: "What to watch on an RDS database: CloudWatch metrics and the few worth alarming on, Enhanced Monitoring for the OS, Database Insights for load and SQL, exported logs, and event notifications."
topics: ["CloudWatch", "Enhanced Monitoring", "Database Insights", "events"]
takeaways:
  - "RDS sends metrics to CloudWatch every minute at no charge, but they come from outside the host: CPU is the hypervisor's view."
  - "Alarm on `FreeStorageSpace`, `FreeableMemory`, `CPUUtilization`, `DatabaseConnections`, `ReplicaLag` and the latency metrics first."
  - "Enhanced Monitoring runs an agent on the host (1 to 60 second intervals) and writes to the `RDSOSMetrics` log group; shorter intervals cost more."
  - "Database load is measured in average active sessions; if it stays above the vCPU count, sessions queue."
  - "Logs reach CloudWatch only if you export them, and RDS events (failover, low storage, maintenance) go to SNS through a subscription."
---

## Five sources of signal

RDS does not give you a shell, so the signals come from five places. Each answers a different question.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 290" role="img" aria-label="Five signals from an RDS instance. The hypervisor sends metrics every minute to CloudWatch metrics. An agent on the host sends OS metrics every 1 to 60 seconds to the RDSOSMetrics log group. Engine sessions are sampled every second into Database Insights. Engine log files go to CloudWatch Logs if exported. The RDS control plane sends events to SNS or EventBridge.">
    <defs><marker id="a1507-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="210" height="40" rx="8" /><text x="105" y="20">hypervisor</text></g>
    <path class="edge" d="M210 20H430" marker-end="url(#a1507-arrow)" />
    <text class="edge-label" x="320" y="10">every minute</text>
    <g class="node node--ok"><rect x="432" y="0" width="326" height="40" rx="8" /><text x="595" y="20">CloudWatch metrics</text></g>
    <g class="node node--muted"><rect x="0" y="62" width="210" height="40" rx="8" /><text x="105" y="82">agent on the host</text></g>
    <path class="edge" d="M210 82H430" marker-end="url(#a1507-arrow)" />
    <text class="edge-label" x="320" y="72">1 to 60 seconds</text>
    <g class="node node--ok"><rect x="432" y="62" width="326" height="40" rx="8" /><text x="595" y="82">RDSOSMetrics log group</text></g>
    <g class="node node--muted"><rect x="0" y="124" width="210" height="40" rx="8" /><text x="105" y="144">engine sessions</text></g>
    <path class="edge" d="M210 144H430" marker-end="url(#a1507-arrow)" />
    <text class="edge-label" x="320" y="134">sampled each second</text>
    <g class="node node--ok"><rect x="432" y="124" width="326" height="40" rx="8" /><text x="595" y="144">Database Insights</text></g>
    <g class="node node--muted"><rect x="0" y="186" width="210" height="40" rx="8" /><text x="105" y="206">engine log files</text></g>
    <path class="edge" d="M210 206H430" marker-end="url(#a1507-arrow)" />
    <text class="edge-label" x="320" y="196">if you export them</text>
    <g class="node node--ok"><rect x="432" y="186" width="326" height="40" rx="8" /><text x="595" y="206">CloudWatch Logs</text></g>
    <g class="node node--muted"><rect x="0" y="248" width="210" height="40" rx="8" /><text x="105" y="268">RDS control plane</text></g>
    <path class="edge" d="M210 268H430" marker-end="url(#a1507-arrow)" />
    <text class="edge-label" x="320" y="258">events</text>
    <g class="node node--ok"><rect x="432" y="248" width="326" height="40" rx="8" /><text x="595" y="268">SNS or EventBridge</text></g>
  </svg>
  <figcaption>Metrics say that something is wrong; the other four say what and why</figcaption>
</figure>

Dashboards, alarm design and log queries in general are in the CloudWatch section; here we cover what is specific to RDS.

## CloudWatch metrics

RDS publishes metrics to the `AWS/RDS` namespace every minute for each instance, at no extra charge, with the `DBInstanceIdentifier` dimension (and others for clusters). Minute data is kept for 15 days at full resolution; CloudWatch rolls it up for longer retention.

One caveat shapes how you read them: these come from the hypervisor, not from inside the host. Small instance classes share a physical machine, so CPU can differ slightly from what the OS sees. For the real inside view use Enhanced Monitoring.

| Metric | Tells you | Alarm idea |
|---|---|---|
| `CPUUtilization` | share of vCPU in use | high for a sustained period; compare with Database Insights |
| `FreeableMemory` | RAM available (from `MemAvailable` on Linux engines) | low and falling; paired with swap use |
| `SwapUsage` | swapping | any sustained use on a database is a smell |
| `FreeStorageSpace` | free disk | a fixed floor, for example 20 percent of the volume, well above the autoscaling trigger |
| `DatabaseConnections` | client connections | near the engine's connection limit (the proxy module of the access section helps) |
| `ReadLatency`, `WriteLatency` | time per disk I/O | rising, or far above the usual |
| `DiskQueueDepth` | I/O requests waiting | persistently above a small number: storage is the limit |
| `ReadIOPS`, `WriteIOPS` | I/O rate | near the provisioned IOPS |
| `ReplicaLag` | seconds behind the primary | above what your application can stand; `-1` means broken |
| `CPUCreditBalance` | credits on a burstable class | trending to zero |
| `BurstBalance`, `EBSIOBalance%` | I/O credits (gp2, small classes) | trending to zero |
| `MaximumUsedTransactionIDs` | PostgreSQL transaction ID age | high: vacuum is behind and a wraparound halt is coming |
| `OldestReplicationSlotLag`, `TransactionLogsDiskUsage` | PostgreSQL log kept for slots | growing: a slot is stuck |
| `BinLogDiskUsage` | MySQL binary logs on disk | growing without bound |

There is no universal threshold: take a week of normal data and alarm outside it, with an alarm on `FreeStorageSpace` as the one exception that always applies. A storage alarm in the shop:

```
aws cloudwatch put-metric-alarm \
  --alarm-name shop-prod-db-free-storage \
  --namespace AWS/RDS --metric-name FreeStorageSpace \
  --dimensions Name=DBInstanceIdentifier,Value=shop-prod-db \
  --statistic Minimum --period 300 --evaluation-periods 3 \
  --comparison-operator LessThanThreshold --threshold 21474836480 \
  --treat-missing-data breaching \
  --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
```

The threshold is in bytes (20 GiB here). `breaching` for missing data makes a database that stopped reporting alert too.

## Enhanced Monitoring

**Enhanced Monitoring** puts an agent on the host that reports OS-level metrics: per-process CPU and memory, file system use, load and swap. They matter when you must know which process, not just how much.

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --monitoring-interval 15 --monitoring-role-arn arn:aws:iam::123456789012:role/rds-monitoring-role --apply-immediately
```

- The interval is in seconds: 0 (off), 1, 5, 10, 15, 30 or 60.
- The role must trust `monitoring.rds.amazonaws.com` and carry the `AmazonRDSEnhancedMonitoringRole` policy. The console can create `rds-monitoring-role` for you.
- Data goes to the `RDSOSMetrics` log group in CloudWatch Logs, kept 30 days by default. Change the retention on the log group.
- It is billed as log data, so cost scales with how short the interval is and with the number of instances. Common choice: 60 seconds everywhere, 5 or 15 seconds on the instances you chase problems on.

## Database Insights

**Database Insights** (which includes the older Performance Insights data) answers "what is the database busy with?". Its core measure is **database load**: the number of sessions active at once, averaged (**average active sessions**, AAS). A session is active when it runs on CPU or waits for something such as a disk read, a lock or a latch. The engine's sessions are sampled every second, and each sample records the SQL text, the session state, the host and the user.

How to read the chart:

- A line marks **max vCPU**. Load under it means sessions get a CPU when they want one. Load above it, with CPU as the main wait, means the instance is overloaded: tune the top SQL, throttle connections, or take a larger class.
- Slice the load by **wait event**, **SQL statement**, **host** and **user** to see what dominates. One query that accounts for most of the load is the usual finding.
- High load with I/O or lock waits points at storage or at transactions blocking each other rather than at CPU.

Two modes exist: the standard mode with a short history, and an advanced mode that keeps 15 months, adds lock diagnostics, execution plan capture and fleet-wide views. Advanced needs Performance Insights on with a retention of at least 465 days. Turning either mode on or off needs no downtime. Pricing is under CloudWatch.

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --database-insights-mode advanced --enable-performance-insights --performance-insights-retention-period 465 --apply-immediately
```

Some small classes (for MySQL and MariaDB, the `micro` and `small` sizes of `db.t2`, `db.t3` and `db.t4g`) do not support it.

## Logs

Engine logs are files you cannot open. **Export** them to CloudWatch Logs, one log group per type, named `/aws/rds/instance/<instance>/<type>`.

```
aws rds modify-db-instance --db-instance-identifier shop-prod-db --cloudwatch-logs-export-configuration '{"EnableLogTypes":["postgresql","upgrade"]}'
aws logs put-retention-policy --log-group-name /aws/rds/instance/shop-prod-db/postgresql --retention-in-days 30
```

Logs live forever unless you set retention, so set it. The settings that decide what is written are parameters in the parameter group: `log_min_duration_statement` on PostgreSQL, and `slow_query_log` with `long_query_time` on MySQL (off and 10 seconds by default). More logging uses CPU on the instance. What the logs contain is covered in the SQL & Databases course: [PostgreSQL logs]({{ site.baseurl }}{% link _db/06-06-postgresql-logs.md %}) and the [MySQL error log]({{ site.baseurl }}{% link _db/06-07-mysql-error-log.md %}).

## Events and notifications

RDS records an **event** for state changes. Categories include `failover`, `failure`, `maintenance`, `low storage`, `availability`, `backup`, `recovery`, `configuration change`, `read replica` and `notification`. Send the important ones to people:

```
aws rds describe-event-categories --source-type db-instance --query "EventCategoriesMapList[0].EventCategories" --output text
aws rds create-event-subscription --subscription-name shop-db-critical --sns-topic-arn arn:aws:sns:eu-central-1:123456789012:shop-alerts --source-type db-instance --event-categories failover failure "low storage" maintenance
```

The same events also reach EventBridge, so a rule can trigger a Lambda function or a runbook. To read past events, use `describe-events --duration 1440` (minutes, up to 14 days).

## Slow database: where to look

| Symptom | Look at | Typical cause and action |
|---|---|---|
| errors at one time of day | events, `DatabaseConnections` | connection storm: pool sizing or RDS Proxy |
| high CPU | Database Insights top SQL | one bad query or a missing index: fix it, not the class |
| high latency, low CPU | `ReadLatency`, `DiskQueueDepth`, IOPS vs provisioned | storage limit: raise gp3 IOPS or move to io2 |
| memory low, swap rising | `FreeableMemory`, Enhanced Monitoring process list | too many connections or oversized work memory |
| stale reads | `ReplicaLag` | replica too small or a long query on it |
| disk filling fast | `FreeStorageSpace`, logs, `TransactionLogsDiskUsage` | runaway table, stuck slot, binary logs |

Tuning the queries themselves is in the SQL & Databases course; sizing the host is in the first module of this section.

> **Key idea:** Alarm on a handful of CloudWatch metrics, add Enhanced Monitoring for the OS view, read Database Insights for what the sessions are doing, export logs with a retention, and route RDS events to people; when load stays above the vCPU line, fix the top query before buying a bigger class.
