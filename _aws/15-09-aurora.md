---
title: "Aurora"
order: 9
level: rds
summary: "Aurora separates compute from a shared, self-healing cluster volume. Learn clusters and endpoints, failover tiers, Serverless v2, cloning and Global Database, and when Aurora is worth choosing over plain RDS."
topics: ["cluster volume", "endpoints", "Serverless v2", "Global Database"]
takeaways:
  - "An Aurora cluster is one shared volume (six copies in three AZs) plus one writer and up to 15 readers that all use that same storage."
  - "Use the cluster endpoint for writes and the reader endpoint for reads; the reader endpoint balances connections, not queries."
  - "Failover promotes a reader by priority tier and usually finishes in under a minute; with no reader the writer is rebuilt in place."
  - "A restored Aurora cluster has no instances until you create one with `create-db-instance --db-cluster-identifier`."
  - "Serverless v2 scales in ACU steps and can pause at zero; Global Database adds secondary Regions with replication lag under about a second."
---

## What Aurora changes

On plain RDS, each instance owns an EBS volume and replication copies data between them. **Aurora** is built differently. Storage is a separate, distributed layer, and database instances only run SQL on top of it.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 270" role="img" aria-label="An Aurora cluster. Three AZs each hold one instance: a writer in AZ a, readers in AZ b and AZ c. All three instances use one shared cluster volume below them, with two storage copies in each of the three AZs. The cluster endpoint points to the writer and the reader endpoint to the readers.">
    <defs><marker id="a1509-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="20" y="0" width="190" height="36" rx="8" /><text x="115" y="18">cluster endpoint</text></g>
    <g class="node node--call"><rect x="400" y="0" width="190" height="36" rx="8" /><text x="495" y="18">reader endpoint</text></g>
    <path class="edge" d="M115 36V68" marker-end="url(#a1509-arrow)" />
    <path class="edge" d="M420 36V68" marker-end="url(#a1509-arrow)" />
    <path class="edge" d="M560 36V68" marker-end="url(#a1509-arrow)" />
    <g class="node node--proc"><rect x="20" y="70" width="190" height="52" rx="8" /><text x="115" y="90">writer</text><text x="115" y="110">AZ a</text></g>
    <g class="node node--proc"><rect x="255" y="70" width="190" height="52" rx="8" /><text x="350" y="90">reader</text><text x="350" y="110">AZ b</text></g>
    <g class="node node--proc"><rect x="490" y="70" width="190" height="52" rx="8" /><text x="585" y="90">reader</text><text x="585" y="110">AZ c</text></g>
    <path class="edge" d="M115 122V160" marker-end="url(#a1509-arrow)" />
    <path class="edge" d="M350 122V160" marker-end="url(#a1509-arrow)" />
    <path class="edge" d="M585 122V160" marker-end="url(#a1509-arrow)" />
    <g class="node node--ok"><rect x="20" y="162" width="660" height="56" rx="8" /><text x="350" y="182">cluster volume, one logical disk</text><text x="350" y="204">2 copies in each of 3 AZs, grows by itself</text></g>
    <text class="edge-label" x="350" y="250">no replication between instances: all read the same storage</text>
  </svg>
  <figcaption>Instances are compute only; the volume is shared and spans three AZs</figcaption>
</figure>

What follows from that design:

- **Storage is not sized by you.** The volume grows as data grows and shrinks when you drop data. There is no instance-sized disk to provision.
- **Six copies, three AZs.** A write is acknowledged when enough copies have it, and a failed copy is rebuilt from the others in the background. Losing an AZ loses no committed data.
- **Readers need no copy.** A new reader attaches to the same volume, so adding one is quick and replica lag is small, typically well under 100 ms.
- **The cluster is the unit.** You create a cluster first, then instances inside it. Backups, encryption, parameters and the volume belong to the cluster.

Aurora comes in PostgreSQL-compatible and MySQL-compatible editions. It is a different product from the Multi-AZ DB cluster in RDS, even though both have a writer and readers. In Aurora the readers share storage; in an RDS Multi-AZ DB cluster each member has its own copy.

## Endpoints

| Endpoint | Points at | Use for |
|---|---|---|
| cluster (writer) | the current writer | all writes; follows the writer after failover |
| reader | all readers, round robin per connection | read-only traffic |
| instance | one specific instance | debugging, one-off work |
| custom (up to 5) | a group of instances you choose | analytics readers, bigger-class readers |

The reader endpoint balances **connections**, not queries. A client that opens one long connection stays on one reader, and a pool that never reconnects will not spread load. If the cluster has only a writer, the reader endpoint points to it.

Like the plain RDS endpoints, these are DNS names with a short TTL, so the same advice applies: keep the TTL low in the client and reconnect on errors.

## Failover

When the writer fails, Aurora promotes a reader. Each instance has a **promotion tier** from 0 to 15. Lower tiers are chosen first; ties go to the larger instance. The usual result is a new writer in under a minute, often under 30 seconds, and the cluster endpoint moves to it.

With no readers, Aurora starts a new writer, often in the same AZ, which can take several minutes. A reader in another AZ is the cheapest high availability you can buy for a cluster. Test it:

```
aws rds failover-db-cluster --db-cluster-identifier shop-aurora --target-db-instance-identifier shop-aurora-2
```

The old writer becomes a reader once it is back. Aurora Replicas can also be added and removed by **Replica Auto Scaling**, which uses Application Auto Scaling with a target metric such as reader CPU or connections, plus cooldowns so the cluster does not flap.

## Create a cluster

A cluster and then at least one instance:

```
aws rds create-db-cluster --db-cluster-identifier shop-aurora --engine aurora-postgresql --engine-version 17.7 \
  --master-username shop_admin --manage-master-user-password \
  --db-subnet-group-name shop-db-subnets --vpc-security-group-ids sg-0abc123def456789a \
  --storage-encrypted --backup-retention-period 14 --deletion-protection
aws rds create-db-instance --db-instance-identifier shop-aurora-1 --db-cluster-identifier shop-aurora --engine aurora-postgresql --db-instance-class db.r8g.large
aws rds create-db-instance --db-instance-identifier shop-aurora-2 --db-cluster-identifier shop-aurora --engine aurora-postgresql --db-instance-class db.r8g.large --promotion-tier 1
aws rds wait db-instance-available --db-instance-identifier shop-aurora-2
```

The first instance created in a cluster becomes the writer. The engine version you may use is whatever `describe-db-engine-versions --engine aurora-postgresql` lists for your Region. Subnet group, security group and encryption work as in the first module. The instance has no storage options: the volume belongs to the cluster.

## Storage configuration

A cluster uses one of two billing models for its volume.

| | Aurora Standard | Aurora I/O-Optimized |
|---|---|---|
| I/O requests | billed per request | included |
| compute and storage rates | lower | higher |
| good for | light or moderate I/O | I/O heavy workloads |

You can switch from Standard to I/O-Optimized at any time, and back to Standard only after 30 days. Compare the two with a month of I/O numbers from CloudWatch before moving.

## Serverless v2

**Serverless v2** replaces fixed instance sizes with capacity that follows load. The instance class is `db.serverless`. Capacity is counted in **ACUs** (Aurora capacity units); one ACU is about 2 GiB of memory with matching CPU. You set a range for the cluster and Aurora scales instances inside it in small steps, within seconds, without dropping connections.

```
aws rds modify-db-cluster --db-cluster-identifier shop-aurora --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=8,SecondsUntilAutoPause=600 --apply-immediately
aws rds create-db-instance --db-instance-identifier shop-aurora-s1 --db-cluster-identifier shop-aurora --engine aurora-postgresql --db-instance-class db.serverless
```

- `MinCapacity=0` allows **auto-pause**: after the idle time in `SecondsUntilAutoPause` the instance stops using compute. The next connection resumes it, which takes some seconds. It needs recent engine versions (for example PostgreSQL 16.3, 15.7, 14.12 or 13.15 and later, or Aurora MySQL 3.08.0 and later). It suits dev and test, not a shop front end.
- Readers in tiers 0 and 1 scale with the writer so they are ready to take over. Readers in tiers 2 to 15 scale on their own load.
- Watch `ServerlessDatabaseCapacity` and `ACUUtilization`. If utilization sits at the maximum, raise `MaxCapacity`.
- Provisioned and serverless instances can live in the same cluster, for example a provisioned writer and serverless readers.

Serverless is a good match for spiky, unknown or many small databases. A steady, predictable load is cheaper on provisioned instances.

## Backups, restore and clones

Backups are continuous to S3 and cannot be turned off. Retention is 1 to 35 days (the console proposes 7, the CLI default is 1, so set it). Point-in-time restore works to any second in the window, like on plain RDS.

A restore always creates a new cluster, and that cluster **has no instances** yet. Add one yourself, or the cluster has no compute:

```
aws rds restore-db-cluster-to-point-in-time --db-cluster-identifier shop-aurora-restored --source-db-cluster-identifier shop-aurora --use-latest-restorable-time
aws rds create-db-instance --db-instance-identifier shop-aurora-restored-1 --db-cluster-identifier shop-aurora-restored --engine aurora-postgresql --db-instance-class db.r8g.large
```

The same command with `--restore-type copy-on-write` makes a **clone**. A clone shares the source's volume pages and only stores what changes afterwards, so it appears in minutes even for a large database. Clones are for tests, migrations rehearsals and reporting on realistic data. Limits: same Region, the source needs at least one instance, and you can have up to 15 copy-on-write clones of a volume.

**Backtrack** rewinds an Aurora MySQL cluster in place to an earlier time without restoring. It exists only for Aurora MySQL.

## Global Database

A **global database** has one primary cluster in a Region and up to 10 secondary clusters in other Regions. Replication runs in the storage layer, with lag typically under a second, and the secondaries are read-only.

| Action | When | Effect |
|---|---|---|
| switchover | planned, both Regions healthy | roles swap with no data loss |
| failover | primary Region lost | a secondary is promoted; recent writes may be lost |

The metric `AuroraGlobalDBRPOLag` shows the recovery point lag. Global Database fits two goals: low-latency reads near users abroad, and disaster recovery with a recovery point of seconds. Compare that with the cross-Region read replica from the read replicas module, which is slower and manual to promote. Aurora also supports blue/green deployments for upgrades, as in the upgrades module.

## Aurora or plain RDS

| Pick | When |
|---|---|
| RDS Multi-AZ instance | a modest database, simple and predictable, any of the six engines |
| RDS Multi-AZ DB cluster | PostgreSQL or MySQL, fast failover and readable standbys without Aurora |
| Aurora | many readers, storage that grows unpredictably, sub-minute failover, clones, global reach, Serverless v2 |
| Aurora Serverless v2 | variable load or many small environments |

Aurora supports only its two engines, and its version list trails the community releases. For the shop, plain Multi-AZ RDS is enough on day one, and Aurora is a move you can make later by restoring from a snapshot or by adding an Aurora read replica to an RDS PostgreSQL or MySQL database and promoting it.

> **Key idea:** Aurora keeps data in one shared six-copy volume and runs the writer and readers on top, so failover, new readers and clones are fast; add a reader in a second AZ, use the right endpoint for each kind of traffic, and remember that a restored cluster needs an instance.
