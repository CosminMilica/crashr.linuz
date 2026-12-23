---
title: "Managed database"
order: 1
level: rds
summary: "What Amazon RDS runs for you and what stays yours: engines, instance classes, gp3 and io2 storage with autoscaling, where the instance lives in the VPC, and a safe first create command."
topics: ["RDS", "instance class", "gp3", "DB subnet group"]
takeaways:
  - "RDS patches the host, installs the engine and replaces failed hardware; you still own schema, queries, parameters and restore tests."
  - "There is no SSH to an RDS instance: you reach the database port only, and change settings through the API."
  - "A class name such as `db.r8g.xlarge` says family (`r`), generation (`8`), processor (`g` is Graviton) and size."
  - "Pick `gp3` first; move to `io2` only when you need more than 64,000 IOPS or the lowest latency. Storage can grow but never shrink."
  - "Put the instance in a DB subnet group of private data subnets, use a security group as its only door, and turn on deletion protection."
---

## What you hand over

**Amazon RDS** runs a relational database engine on an EC2-like host that you cannot log in to. You send SQL to its port; AWS looks after everything below the engine's configuration.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Yours</span><span class="stack-mode">you decide</span></div>
    <ul><li>schema and queries</li><li>indexes and connection pools</li><li>instance class and storage size</li><li>parameter values</li><li>who can log in</li><li>when to upgrade</li><li>restore tests</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Run by RDS</span><span class="stack-mode">you schedule it</span></div>
    <ul><li>engine installation and patches</li><li>operating system updates</li><li>backups and log shipping</li><li>failover to the standby</li><li>replacing a failed host or disk</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Below the line</span><span class="stack-mode">not reachable</span></div>
    <ul><li>the host and its operating system</li><li>the hypervisor</li><li>the data centre</li></ul>
  </div>
  <figcaption>You get the database port and the RDS API, never a shell on the host</figcaption>
</figure>

Two consequences shape how you work:

- No SSH. You cannot edit `postgresql.conf` or read files on the host. Settings go through **parameter groups**, logs are published to the console and to CloudWatch Logs, and the OS is seen through Enhanced Monitoring (see the monitoring module).
- The master user is not a superuser. It holds a role that RDS defines (for PostgreSQL, `rds_superuser`), which can create roles and databases but cannot touch the host or the replication plumbing.

(One variant, RDS Custom, gives host access for Oracle and SQL Server apps that need it; the shop does not.)

The engines themselves, from installing them to tuning them, are in the SQL & Databases course: for example [connecting with psql and mysql]({{ site.baseurl }}{% link _db/01-03-connecting.md %}) and [roles and accounts]({{ site.baseurl }}{% link _db/07-01-roles-and-accounts.md %}). Replication, backups and tuning of the engines themselves are in that course too. This section covers what AWS adds around them.

## Engines and versions

RDS offers six engines, plus **Aurora**, a separate MySQL- and PostgreSQL-compatible family with its own storage layer (the last module of this section).

| Engine | Notes for a DevOps team |
|---|---|
| PostgreSQL | the shop's choice; the widest set of extensions |
| MySQL, MariaDB | same shape as PostgreSQL on RDS; `mysql` and `mariadb` are separate engine names |
| Oracle, SQL Server, Db2 | licence models (included or bring your own), extra editions, some features only here |

Each engine has **major versions** (a new one can break applications) and **minor versions** (bug and security fixes, backward compatible). RDS supports a major version until a published end-of-standard-support date; running past it costs extra (the Upgrades module has the details). For a new database choose the newest major version your drivers and extensions support. Ask the API what it offers instead of guessing:

```
aws rds describe-db-engine-versions --engine postgres --default-only --query "DBEngineVersions[0].[EngineVersion,DBParameterGroupFamily]" --output text
aws rds describe-orderable-db-instance-options --engine postgres --db-instance-class db.m8g.large --query "OrderableDBInstanceOptions[].AvailabilityZones[].Name" --output text
```

The first prints the default version and the parameter-group family that goes with it. The second tells you whether a class can be ordered in your Region and zones.

## Instance classes

A **DB instance class** fixes the vCPUs, memory and network of the host. The name is a code.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>db.</code><small>always</small></span>
    <span class="part part--1"><code>r</code><small>family</small></span>
    <span class="part part--2"><code>8</code><small>generation</small></span>
    <span class="part part--3"><code>g</code><small>processor</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--4"><code>xlarge</code><small>size</small></span>
  </div>
  <figcaption>db.r8g.xlarge: memory-optimized, generation 8, Graviton, size xlarge</figcaption>
</figure>

| Family | For | Remarks |
|---|---|---|
| `t` (`db.t4g`, `db.t3`) | development, small or spiky workloads | burstable: runs on CPU credits and bursts above the baseline in unlimited mode, with an extra charge when it does ([burstable CPU]({{ site.baseurl }}{% link _aws/09-02-burstable-cpu.md %}) explains the credit model) |
| `m` (`db.m8g`, `db.m8i`) | general purpose production | balanced vCPU and memory |
| `r`, `x`, `z` | databases that want their working set in RAM | `r` is the usual choice; `x` and `z` for very large memory |
| names ending in `d` (`db.r8gd`) | read-heavy work that profits from local disk | add NVMe SSD on the host; **Optimized Reads** uses it for temporary objects |

The letter after the generation names the processor: `g` is AWS Graviton (Arm), `i` Intel, `a` AMD. AWS positions Graviton classes as the better price for the performance, and moving between classes is an ordinary modify operation. Old generations (`db.m4`, `db.m3`, `db.t2` and others) are being retired, so do not start on them.

Sizing rules for the shop: production on `m` or `r`; staging on `t` is fine; watch `CPUUtilization` and `FreeableMemory` for a week and resize from data. Changing the class restarts the instance (a Multi-AZ instance fails over once), so do it in the maintenance window.

## Storage

RDS database files live on EBS volumes that you never attach yourself. You pick a **storage type**, a size and, for some types, IOPS.

| Type | What it is | Choose it when |
|---|---|---|
| `gp3` | general purpose SSD; performance is set apart from size | the default for almost everything |
| `io2` (Block Express) | provisioned IOPS SSD, sub-millisecond latency | busy OLTP that must not wobble, or more than 64,000 IOPS |
| `gp2`, `io1` | previous generations | only on instances you already have; move them to `gp3` and `io2` |

Numbers for PostgreSQL, MySQL and MariaDB:

| | `gp3` | `io2` |
|---|---|---|
| Size | 20 GiB to 64 TiB | 100 GiB to 64 TiB |
| Included speed | 3,000 IOPS and 125 MiB/s below 400 GiB; 12,000 IOPS and 500 MiB/s from 400 GiB up | none: you provision IOPS |
| Extra speed | from 400 GiB, 12,000 to 64,000 IOPS and 500 to 4,000 MiB/s, paid separately | 1,000 to 256,000 IOPS |

The 12,000 figure appears because RDS stripes larger gp3 volumes across four volumes. Provisioned IOPS are billed whether you use them or not. Backups, the standby and replicas each have their own storage.

**Dedicated log volume.** On `io2` (and `io1`) instances you can split the write-ahead or redo log onto its own small volume. It helps big, busy or latency-sensitive databases; the docs recommend it from about 5 TiB.

### Storage autoscaling

Set `--max-allocated-storage` and RDS grows the volume for you. It starts a change when free space is at or below 10 percent of the allocation for at least five minutes, and adds the largest of 10 GiB, 10 percent of the current size, or the growth it predicts for the next hours. Limits to remember:

- Storage never shrinks, autoscaled or not. To make it smaller you migrate to a new, smaller instance.
- After one change, further changes wait until the volume finishes optimizing, with at most four changes in 24 hours. A giant data load can outrun autoscaling and leave the instance in the `storage-full` state.
- The maximum must be at least 10 percent above the current size; the documentation suggests 26 percent to avoid a warning event.
- Autoscaling events are not recorded in CloudTrail.

> **Note:** Autoscaling is a safety net, not capacity planning. Alarm on `FreeStorageSpace` (the monitoring module) well before the 10 percent line, and size the initial volume for the load you expect.

## Where it lives

An RDS instance sits in your VPC on a network interface in one of your subnets, and you decide which subnets are allowed.

- A **DB subnet group** is the list of subnets RDS may use. It needs subnets in at least two AZs, even for a Single-AZ database, so you can add a standby later. Use the private data subnets from [the shop network]({{ site.baseurl }}{% link _aws/06-08-shop-network.md %}) (see [subnets]({{ site.baseurl }}{% link _aws/06-02-subnets.md %}) for how to carve them).
- Leave a few spare addresses in each subnet: RDS needs them during failover, class changes and maintenance.
- **Public access** is a yes or no switch. With `no`, the endpoint resolves only to a private address. With `yes` it also gets a public address, but nothing reaches it until a security group and the subnet routes allow it. Keep it `no`; for admin work use a bastion or [Session Manager]({{ site.baseurl }}{% link _aws/10-06-session-manager.md %}) port forwarding.
- A [security group]({{ site.baseurl }}{% link _aws/07-01-security-groups.md %}) is the door. The shop's `shop-db` group allows port 5432 from `shop-app` and nothing else.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="The shop database in the VPC. The shop-app security group, in the app subnets, connects on port 5432 to the DNS endpoint of shop-prod-db. The endpoint points at the instance in data subnet a; a standby in data subnet b is shown dashed. Both sit in the DB subnet group shop-data and behind the shop-db security group.">
    <defs><marker id="a1501-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="86" width="150" height="56" rx="8" /><text x="75" y="104">shop-app</text><text x="75" y="126">API tasks</text></g>
    <path class="edge" d="M150 114H212" marker-end="url(#a1501-arrow)" />
    <text class="edge-label" x="181" y="100">5432</text>
    <g class="node node--call"><rect x="214" y="86" width="190" height="56" rx="8" /><text x="309" y="104">endpoint (DNS)</text><text x="309" y="126">shop-prod-db...</text></g>
    <rect class="band" x="440" y="0" width="320" height="230" rx="10" />
    <text class="band-label" x="456" y="16">DB subnet group shop-data</text>
    <path class="edge" d="M404 114H470" marker-end="url(#a1501-arrow)" />
    <g class="node node--ok"><rect x="472" y="40" width="270" height="64" rx="8" /><text x="607" y="62">data subnet a</text><text x="607" y="84">instance (primary)</text></g>
    <g class="node node--muted"><rect x="472" y="140" width="270" height="64" rx="8" /><text x="607" y="162">data subnet b</text><text x="607" y="184">standby (Multi-AZ)</text></g>
    <path class="edge" d="M607 104V140" stroke-dasharray="6 5" />
    <text class="edge-label" x="660" y="126">sync copy</text>
  </svg>
  <figcaption>The app talks to a DNS name; which subnet answers behind it can change at failover</figcaption>
</figure>

Never store the instance's IP address anywhere: it changes on failover and on some maintenance. The endpoint name does not change. It looks like `shop-prod-db.abcdefghijkl.eu-central-1.rds.amazonaws.com`, where the middle part is fixed for your account and Region, so a deleted and re-created instance of the same name keeps the same endpoint.

## A first safe create

The commands below build the shop's production database: encrypted, private, Multi-AZ, with a managed master password (the access module covers that flag) and protection against deletion.

```
aws rds create-db-subnet-group --db-subnet-group-name shop-data --db-subnet-group-description "Shop data subnets" --subnet-ids subnet-0abc123def456789a subnet-0abc123def456789b

PG_VERSION=$(aws rds describe-db-engine-versions --engine postgres --default-only --query "DBEngineVersions[0].EngineVersion" --output text)

aws rds create-db-instance \
  --db-instance-identifier shop-prod-db \
  --engine postgres --engine-version "$PG_VERSION" \
  --db-instance-class db.m8g.large \
  --storage-type gp3 --allocated-storage 100 --max-allocated-storage 500 \
  --storage-encrypted \
  --master-username shop_admin --manage-master-user-password \
  --db-subnet-group-name shop-data \
  --vpc-security-group-ids sg-0abc123def456789a \
  --no-publicly-accessible \
  --multi-az \
  --backup-retention-period 14 \
  --deletion-protection \
  --copy-tags-to-snapshot

aws rds wait db-instance-available --db-instance-identifier shop-prod-db
```

Creating a Multi-AZ instance takes many minutes; the waiter polls until the status is `available`. Choices worth defending in review:

| Flag | Reason |
|---|---|
| `--storage-encrypted` | an unencrypted instance cannot be switched to encrypted in place; backups, snapshots and replicas inherit the encryption |
| `--backup-retention-period 14` | the API default is one day; the console suggests seven |
| `--deletion-protection` | a delete is refused until someone turns the flag off |
| `--copy-tags-to-snapshot` | snapshots keep the cost tags, so they show up in cost reports |

Deleting is a decision too. `delete-db-instance` asks whether to take a **final snapshot** and whether to keep the automated backups; without either, recovery after a mistake is not guaranteed. The Backups module has the details.

> **Note:** Instances can be stopped for up to seven days to save compute cost (storage is still billed), but RDS starts them again after that. Do not use stop as a way to park a database for months; take a snapshot and delete it instead.

> **Key idea:** RDS gives you the engine's port, not the host, so everything is done through the API: choose a class and a `gp3` volume from measurements, place the instance in private data subnets behind a security group, encrypt it at creation, and delete only on purpose.
