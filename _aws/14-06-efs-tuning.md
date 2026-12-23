---
title: "EFS tuning"
order: 6
level: block-and-file
summary: "Choose EFS performance and throughput modes, tier cold files with lifecycle policies, set the NFS options and watch the metrics that tell you when it is the bottleneck."
topics: ["EFS throughput", "lifecycle policy", "PercentIOLimit", "replication"]
takeaways:
  - "Use General Purpose performance mode and Elastic throughput unless you know why not; Max I/O is a legacy mode with higher latency."
  - "Bursting throughput earns credits at 50 MiB/s per TiB stored, so a small file system runs dry fast."
  - "Raising Provisioned throughput, or switching to it, locks the mode and any decrease for 24 hours."
  - "Lifecycle policies move files unread for 30 days to IA and 90 days to Archive; Archive needs Elastic throughput."
  - "Alarm on `PercentIOLimit`, `BurstCreditBalance` and `PermittedThroughput` versus `MeteredIOBytes` before users feel it."
---

## Two settings, one that matters

EFS performance has two switches, and only one is a real choice today.

- **Performance mode** is `generalPurpose` or `maxIO`. General Purpose has the lowest latency per operation (about 1 ms for reads and 2.7 ms for writes at best) and is the default. Max I/O is an older mode for highly parallel work that tolerates more latency. It does not work with One Zone or with Elastic throughput, and AWS recommends General Purpose for every file system. The mode cannot be changed after creation, which is one more reason to leave it at the default.
- **Throughput mode** decides how much data per second the file system may move, and how you pay for it. This is the one you tune.

| Mode | Throughput comes from | You pay for | Choose when |
|---|---|---|---|
| **Elastic** (default, recommended) | scales up and down by itself | data read and written, plus storage | spiky or unpredictable load, or average use at 5% of peak or less |
| **Provisioned** | the MiB/s you set, independent of size | the throughput you set, plus storage | you know the number, or average use is above 5% of peak |
| **Bursting** | baseline grows with the data stored; credits allow bursts | storage only | the file system is large and idle most of the time |

Limits depend on the Region and mode, so check the quota page for yours. For orientation: a Regional file system on Elastic throughput can drive tens of GiB/s of reads in aggregate and a single client up to 1,500 MiB/s with a recent mount helper (500 MiB/s otherwise), while Provisioned and Bursting top out lower. Reads are metered at one third of the rate of writes, so the same MiB/s buys three times the read bandwidth.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 200" role="img" aria-label="Choosing an EFS throughput mode. If the load is spiky or hard to predict, choose Elastic. If not, and you know the MiB per second you need, choose Provisioned. If not, and throughput should simply scale with the data stored, choose Bursting.">
    <defs><marker id="a1406-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="320" height="44" rx="6" /><text x="160" y="22">spiky or hard to predict?</text></g>
    <g class="node node--call"><rect x="0" y="74" width="320" height="44" rx="6" /><text x="160" y="96">know the MiB/s you need?</text></g>
    <g class="node node--call"><rect x="0" y="148" width="320" height="44" rx="6" /><text x="160" y="170">should it follow data size?</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="200" height="44" rx="6" /><text x="640" y="22">Elastic</text></g>
    <g class="node node--proc"><rect x="540" y="74" width="200" height="44" rx="6" /><text x="640" y="96">Provisioned</text></g>
    <g class="node node--muted"><rect x="540" y="148" width="200" height="44" rx="6" /><text x="640" y="170">Bursting</text></g>
    <path class="edge" d="M320 22H540" marker-end="url(#a1406-arrow)" />
    <path class="edge" d="M320 96H540" marker-end="url(#a1406-arrow)" />
    <path class="edge" d="M320 170H540" marker-end="url(#a1406-arrow)" />
    <path class="edge" d="M160 44V74" marker-end="url(#a1406-arrow)" />
    <path class="edge" d="M160 118V148" marker-end="url(#a1406-arrow)" />
    <text class="edge-label" x="430" y="14">yes</text>
    <text class="edge-label" x="430" y="88">yes</text>
    <text class="edge-label" x="430" y="162">yes</text>
    <text class="edge-label" x="182" y="64">no</text>
    <text class="edge-label" x="182" y="138">no</text>
  </svg>
  <figcaption>Ask the questions in order: most file systems end at Elastic on the first one</figcaption>
</figure>

Switch modes with one call, without downtime:

```
aws efs update-file-system --file-system-id fs-0abc123def456789a --throughput-mode provisioned --provisioned-throughput-in-mibps 100
```

The catch: after you move to Provisioned or raise the provisioned amount, you wait **24 hours** before you can change the mode again or lower the number. Raise in steps you will not regret.

### How Bursting works

Bursting is the old default and still surprises people. The file system earns credits whenever it runs below its baseline, which is **50 MiB/s per TiB** stored in the Standard class (50 KiB/s per GiB). With credits it can burst to **100 MiB/s per TiB**, and never below a floor of 100 MiB/s while credits last. Without credits it falls back to the baseline, with a minimum of 1 MiB/s.

Take a file system holding 500 GiB: baseline about 25 MiB/s. A day of idling earns 25 x 86,400, about 2.1 million MiB of credit, which is six hours at 100 MiB/s. A nightly batch that streams for eight hours exhausts that, and from then on it crawls at 25 MiB/s. The symptoms are slow jobs and a falling `BurstCreditBalance`. The cure is Elastic or Provisioned. A file system that stores a lot of data and uses little of it is the only case where Bursting is cheapest.

## Storage classes and lifecycle policies

EFS has three storage classes inside one file system:

| Class | For | Latency | Notes |
|---|---|---|---|
| **Standard** | active files | about 1 ms read, 2.7 ms write | SSD; new data always lands here |
| **Infrequent Access (IA)** | touched a few times a quarter | tens of ms | lower storage price, per-GB cost to read |
| **Archive** | touched a few times a year or less | tens of ms | lowest price; needs Elastic throughput |

**Lifecycle policies** apply to the whole file system and move files by time since last access in Standard. The defaults of a console-created file system are 30 days to IA, 90 days to Archive and **no** move back. Reading a cold file does not warm it up unless you ask: the third policy, "transition into Standard", can be set to move a file back **on first access**, which suits many small files that must be fast when they are used.

```
aws efs put-lifecycle-configuration --file-system-id fs-0abc123def456789a --lifecycle-policies '[{"TransitionToIA":"AFTER_30_DAYS"},{"TransitionToArchive":"AFTER_90_DAYS"},{"TransitionToPrimaryStorageClass":"AFTER_1_ACCESS"}]'
```

Details: file names, owners and directory structure always stay in Standard. Listing a directory is not an access. A write to an IA or Archive file lands in Standard first and becomes eligible to move again after 24 hours, so rewritten files never settle in the cold classes. If a policy moves data to Archive you cannot go back to Provisioned or Bursting throughput.

## Client side

The server-side mode only sets the ceiling. Most slow EFS mounts are client problems:

- **Use the recommended mount options** (the mount helper sets them): NFS 4.1, `rsize` and `wsize` of 1 MiB, `hard`, `timeo=600`, `retrans=2`, `noresvport`. Do not use `noac`, `actimeo=0` or `lookupcache=none`, which switch off caches and cost a lot of speed. EFS does not support `nconnect` or Kerberos.
- **Parallelize.** One thread is bound by per-operation latency. To reach high totals, spread work over many threads (64 or more per client) and many clients (10 or more), each working on its own files or directories.
- **Bigger I/O is faster per byte.** Every request has a fixed latency cost, so larger reads and writes move more data per second.
- **Keep files open.** Each open and close is a network round trip. A job that opens, writes and closes ten thousand small files spends most of its time waiting; open once and keep it, or bundle small files.
- **Asynchronous writes** are faster but buffer in the client; synchronous writes or `O_DIRECT` give each write a full round trip, which is safer for consistency between clients.

The general disk and I/O model in the [Systems Performance course]({{ site.baseurl }}{% link _perf/09-03-io-time.md %}) applies unchanged: look for queueing before you buy throughput.

## Watching it

EFS publishes metrics to CloudWatch, namespace `AWS/EFS`, dimension `FileSystemId`. A short list to alarm on (the CloudWatch section covers alarms in general):

| Metric | Means | Alarm when |
|---|---|---|
| `PercentIOLimit` | how close General Purpose mode is to its operations limit | sustained above 80% |
| `BurstCreditBalance` | credits left (Bursting mode) | trending to zero |
| `PermittedThroughput` and `MeteredIOBytes` | the current ceiling versus actual metered use | use stays near the ceiling |
| `ClientConnections` | mounted clients | drops to zero unexpectedly |
| `StorageBytes` | size by storage class | grows past a budget |

On Elastic throughput there is no ceiling to hit, so alarm on `MeteredIOBytes` as a cost guard instead: you pay for what is read and written, and a runaway job runs up a bill rather than slowing down.

```
aws cloudwatch put-metric-alarm --alarm-name shop-efs-io-limit --namespace AWS/EFS --metric-name PercentIOLimit --dimensions Name=FileSystemId,Value=fs-0abc123def456789a --statistic Average --period 300 --evaluation-periods 3 --threshold 80 --comparison-operator GreaterThanThreshold --alarm-actions arn:aws:sns:eu-central-1:123456789012:ops-alerts
```

## Backup and replication

EFS has no snapshots you manage by hand; its protection runs through **AWS Backup** and **replication**.

- **Automatic backups** are on by default for a file system created in the console, and off for one created with the API or CLI. Turn them on with `aws efs put-backup-policy --file-system-id fs-0abc123def456789a --backup-policy Status=ENABLED`. They use a default plan; for your own schedules and retention, put the file system in a backup plan (the AWS Backup modules). A restore never overwrites the live file system: it writes into a new directory under the root named `aws-backup-restore_` plus a timestamp, and you copy files back yourself.
- **Replication** keeps a second, read-only copy in another Region or AZ, in the same or another account. After the first sync, the recovery point objective is 15 minutes for most file systems (longer with 100 million files or very large, busy ones). Watch `TimeSinceLastSync`. To fail over you delete the replication configuration, which makes the replica writable; failing back means replicating in the other direction. Replication is also the way to turn an unencrypted old file system into an encrypted new one.

```
aws efs create-replication-configuration --source-file-system-id fs-0abc123def456789a --destinations Region=eu-west-1
```

> **Key idea:** Keep General Purpose with Elastic throughput, let lifecycle policies tier cold files, tune the client for parallel and larger I/O, and alarm on the I/O limit before a slowdown shows up as a user ticket.
