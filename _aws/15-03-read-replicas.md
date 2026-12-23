---
title: "Read replicas"
order: 3
level: rds
summary: "Asynchronous read-only copies of an RDS instance: when they help, how to create one in the same or another Region, watch ReplicaLag, route reads, and promote a replica for disaster recovery."
topics: ["read replica", "ReplicaLag", "promotion", "cross-Region"]
takeaways:
  - "A read replica copies changes asynchronously and serves reads; unlike a Multi-AZ standby it can be behind the primary."
  - "The source needs automated backups on (retention above 0), and replicas are billed as ordinary instances."
  - "Watch `ReplicaLag`: `-1` means replication is not running, and a replica stopped for more than 30 days is terminated."
  - "RDS never adds or removes replicas for you; your application must send reads to them and tolerate stale data."
  - "Promoting a replica reboots it and cuts replication for good, so it is a one-way step used for recovery or migration."
---

## What a replica is

A **read replica** is a second DB instance that RDS fills from a snapshot of the source and then keeps current with the engine's own replication. Writes go to the source (the *primary*). Applications may send `SELECT` queries to the replica's own endpoint. Replication is **asynchronous**: the primary does not wait, so a replica can be a little behind, sometimes a lot.

| | Multi-AZ standby | Read replica |
|---|---|---|
| Purpose | survive a failure | scale reads, reporting, disaster recovery |
| Replication | synchronous | asynchronous |
| Serves queries | no (instance form) | yes |
| Failover | automatic | manual: you promote it |
| Own endpoint | no | yes |
| Can be another Region | no | yes |

You can have both: a Multi-AZ primary with one or more replicas. The replicas can be Multi-AZ themselves.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 222" role="img" aria-label="Read replicas of shop-prod-db. The API sends writes to the primary in eu-central-1. The primary sends changes asynchronously to a replica in the same Region, used for reads and reports, and to a replica in eu-west-1, used for disaster recovery.">
    <defs><marker id="a1503-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="40" width="120" height="44" rx="8" /><text x="60" y="62">API</text></g>
    <rect class="band" x="190" y="0" width="570" height="104" rx="10" />
    <text class="band-label" x="206" y="14">eu-central-1</text>
    <rect class="band" x="190" y="116" width="570" height="104" rx="10" />
    <text class="band-label" x="206" y="130">eu-west-1</text>
    <g class="node node--ok"><rect x="206" y="40" width="190" height="52" rx="8" /><text x="301" y="58">shop-prod-db</text><text x="301" y="78">primary</text></g>
    <g class="node node--proc"><rect x="520" y="40" width="226" height="52" rx="8" /><text x="633" y="58">shop-prod-db-r1</text><text x="633" y="78">reads, reports</text></g>
    <g class="node node--muted"><rect x="520" y="152" width="226" height="52" rx="8" /><text x="633" y="170">shop-dr-db</text><text x="633" y="190">disaster recovery</text></g>
    <path class="edge" d="M120 62H204" marker-end="url(#a1503-arrow)" />
    <text class="edge-label" x="162" y="50">writes</text>
    <path class="edge" d="M396 66H518" marker-end="url(#a1503-arrow)" />
    <text class="edge-label" x="457" y="56">async</text>
    <path class="edge" d="M301 92V178H518" marker-end="url(#a1503-arrow)" />
    <text class="edge-label" x="410" y="168">async</text>
  </svg>
  <figcaption>Replicas get changes after the primary commits; the one in another Region is the recovery copy</figcaption>
</figure>

Use replicas for:

- **Read scaling**: product search, dashboards, an API that is 90 percent reads.
- **Reporting** that would disturb the primary with long queries.
- **Disaster recovery** across Regions (a promoted replica is far quicker than a restore).
- **Serving reads during primary maintenance**, accepting that the data may be stale.

## Create one

```
aws rds create-db-instance-read-replica \
  --db-instance-identifier shop-prod-db-r1 \
  --source-db-instance-identifier shop-prod-db \
  --db-instance-class db.m8g.large

aws rds wait db-instance-available --db-instance-identifier shop-prod-db-r1
```

What to know first:

- The source must keep automated backups (`--backup-retention-period` above 0); the same applies to a replica that is itself a source.
- RDS snapshots the source to build the replica. A Single-AZ source freezes I/O for about a second at the start; a Multi-AZ source does not, because the snapshot comes from the standby. Wait for long transactions to finish, as they slow creation.
- The replica's class and storage type may differ from the source's. Give it at least the same size if it must keep up with the write rate, or if you may promote it to take over.
- Create replicas in the same VPC as the source inside a Region.
- Creating a replica of an encrypted source in the same Region keeps the encryption. A cross-Region replica of an encrypted source needs a key in the destination Region.

### Another Region

Run the command in the destination Region and name the source by its ARN:

```
aws rds create-db-instance-read-replica \
  --region eu-west-1 \
  --db-instance-identifier shop-dr-db \
  --source-db-instance-identifier arn:aws:rds:eu-central-1:123456789012:db:shop-prod-db \
  --kms-key-id alias/shop-dr-db
```

RDS opens the secure channel between Regions, including security group entries it needs. You pay data transfer out of the source Region for the first copy and for every change. Within a Region, replication traffic is free. For MySQL and MariaDB you can cut that bill by making one cross-Region replica and creating further ones in the same destination Region from it.

> **Note:** There is no direct way to create a replica in a different account. For that, share a snapshot and restore it there.

## How each engine replicates

| Engine | Method | Writes on the replica | Automated backups of the replica |
|---|---|---|---|
| PostgreSQL | physical (write-ahead log) | never | version 14.1 and later; older versions take snapshots |
| MySQL, MariaDB | logical (binary log) | can be allowed | yes |
| Oracle, Db2 | physical | no | yes |

Details a PostgreSQL operator should know: one process applies the log, so a very busy primary can outrun a replica; and a lagging replica can make the primary hold on to more log files. A cross-Region replica uses a replication slot, so a stuck one makes `OldestReplicationSlotLag` and `TransactionLogsDiskUsage` grow. Alarm on both. How logical and physical replication work in the engines themselves is in the SQL & Databases course.

## Lag and health

The `ReplicaLag` CloudWatch metric, in seconds, is the number to watch.

| Value or status | Meaning |
|---|---|
| `ReplicaLag` near 0 | caught up |
| growing | the replica cannot keep up: bigger class, fewer long queries on it, or less write volume |
| `-1` | replication is not active or the lag cannot be measured (setup, or error state) |
| status `replicating` | healthy |
| status `error` | read the replication error field and the events |
| status `terminated` | replication stayed stopped or broken too long (30 days for MySQL, MariaDB and PostgreSQL), and RDS ended it |

For MySQL the metric reflects `Seconds_Behind_Master`. Common causes of lag: network trouble, writing to indexed tables directly on a writable replica, and non-InnoDB tables. For PostgreSQL it is the time since the last replayed transaction, so on an idle primary it can climb without any real problem.

## Using replicas in the application

RDS does not balance reads for you and does not add or remove replicas as load changes: both jobs are yours (Aurora's reader endpoint, in the last module, does the first).

1. Keep two connection pools or two DSNs: `primary` for writes and read-your-writes, `replica` for everything that can tolerate delay.
2. After a user changes something, read the result from the primary for a short time, or the page shows the old state.
3. Give reports their own replica so that nobody mistakes slow report queries for a primary problem.
4. If you need to spread reads across several replicas, put a proxy or DNS weighting (see [routing policies]({{ site.baseurl }}{% link _aws/08-03-routing-policies.md %})) in front of them.

## Promotion

**Promote** turns a replica into an independent instance. RDS reboots it first, which takes some minutes depending on size, and replication from the old primary ends for good. Use it for:

- **Disaster recovery**: the primary or its Region is lost. The runbook is: promote, point the application at the new endpoint, create new replicas from it.
- **Migration or cloning**: build a replica, let it catch up, then cut over.
- **Splitting**: cutting off a copy to become a separate database.

```
aws rds promote-read-replica --db-instance-identifier shop-dr-db
aws rds wait db-instance-available --db-instance-identifier shop-dr-db
```

Because replication is asynchronous, a promotion can lose the latest commits. If you can tolerate no loss, rely on Multi-AZ for local failures.

Deleting a source instance does not delete its replicas in the same Region: each one is promoted to a standalone database, a surprise for people who assumed they would go away. Delete replicas first. For MySQL and MariaDB (and some PostgreSQL versions) a replica can have its own replicas.

> **Key idea:** Read replicas copy asynchronously, so use them for read scaling, reports and cross-Region recovery, send only stale-tolerant reads to them, alarm on `ReplicaLag`, and treat promotion as the one-way step in a disaster runbook.
