---
title: "Volume types"
order: 1
level: block-and-file
summary: "What an EBS volume is, the SSD and HDD types, how IOPS and throughput are set on gp3 and io2, and a short rule for choosing."
topics: ["EBS", "gp3", "io2", "IOPS"]
takeaways:
  - "An EBS volume is a network disk that lives in one Availability Zone and outlives the instance it is attached to."
  - "`gp3` includes 3,000 IOPS and 125 MiB/s at any size; you buy more of each separately, up to 80,000 IOPS and 2,000 MiB/s."
  - "`gp2` ties speed to size at 3 IOPS per GiB and bursts on credits, so move it to `gp3` in place with no downtime."
  - "`io2` is for latency-critical or very busy databases: up to 256,000 IOPS, 4,000 MiB/s and 99.999% durability."
  - "`st1` and `sc1` are HDDs for large sequential work, cannot be boot volumes, and are slow at small random I/O."
---

## What an EBS volume is

**Amazon Elastic Block Store (EBS)** gives an instance disks that are not part of the host. A volume is a block device reached over the network (NVMe on current instance types), replicated inside one Availability Zone, and kept when you stop or terminate the instance (unless the attachment says delete on termination, covered in the EC2 section). That makes it the right place for data you cannot lose: a database directory, a queue's spool, an AMI's root disk.

Four facts decide most designs:

- A volume lives in **one AZ**. It attaches only to instances in the same AZ, and to move it you take a snapshot and create a new volume elsewhere.
- Normally **one volume, one instance**. Sharing one volume between instances is a special case for clustered file systems (see the next module).
- Speed has two numbers: **IOPS** (operations per second) and **throughput** (MiB/s). Each volume type sets how you get them. The instance has its own EBS limit too, and the lower of the two wins, so a fast volume on a small instance is wasted. How to read disk behavior is in the [disk chapters of the Systems Performance course]({{ site.baseurl }}{% link _perf/09-01-disk-vocabulary.md %}).
- EBS is not the only disk an instance can have. Instance store is local and fast but dies with the host, as the [AMI module]({{ site.baseurl }}{% link _aws/09-03-amis.md %}) explained.

## The types

EBS has SSD types for random I/O and HDD types for streaming. Only the SSD types can be boot volumes.

| Type | Family | Size | Max IOPS | Max throughput | Use for |
|---|---|---|---|---|---|
| `gp3` | General Purpose SSD | 1 GiB to 64 TiB | 80,000 | 2,000 MiB/s | boot disks and most data; the default |
| `gp2` | General Purpose SSD | 1 GiB to 16 TiB | 16,000 | 250 MiB/s | old volumes only |
| `io2` | Provisioned IOPS SSD | 4 GiB to 64 TiB | 256,000 | 4,000 MiB/s | busy or latency-critical databases |
| `io1` | Provisioned IOPS SSD | 4 GiB to 16 TiB | 64,000 | 1,000 MiB/s | old volumes only |
| `st1` | Throughput Optimized HDD | 125 GiB to 16 TiB | 500 | 500 MiB/s | logs, ETL, data warehouse scans |
| `sc1` | Cold HDD | 125 GiB to 16 TiB | 250 | 250 MiB/s | rarely read data, lowest price |

The IOPS ceilings of `gp3` and `io2` need a Nitro instance: other instance types reach about 32,000 IOPS even if the volume is provisioned higher. The HDD IOPS figures count 1 MiB operations, which is why they look small: HDDs are for big sequential streams, and small random reads on them are slow. The old `standard` magnetic type is a previous generation you may still see on very old volumes.

Durability is about 99.8% to 99.9% (an annual failure rate of 0.1% to 0.2%) for most types and 99.999% for `io2`. A volume failure is rare, but over a fleet it happens, so the snapshot modules that follow matter more than trusting the disk.

## gp3: size and speed are separate

Every `gp3` volume includes **3,000 IOPS and 125 MiB/s**, whatever its size, and it does not burst: it sustains that all day. You raise either number on its own for an extra fee, and there are two ratio rules:

- IOPS up to **500 per GiB** of size, to a maximum of 80,000 (reached at 160 GiB).
- Throughput up to **0.25 MiB/s per provisioned IOPS**, to a maximum of 2,000 MiB/s (reached at 8,000 IOPS).

So a small database volume of 100 GiB can run at 12,000 IOPS and 500 MiB/s without growing to a terabyte. Create one with the numbers you need and tags from the start:

```
aws ec2 create-volume --availability-zone eu-central-1a --volume-type gp3 --size 100 --iops 12000 --throughput 500 --encrypted --tag-specifications 'ResourceType=volume,Tags=[{Key=Name,Value=shop-worker-data},{Key=backup,Value=daily}]'
aws ec2 wait volume-available --volume-ids vol-0abc123def456789a
```

The first command prints the new volume ID. The wait returns when the volume is ready to attach. Encryption is on here on purpose; the Guardrails module shows how to make it the default.

## gp2: speed that depends on size

`gp2` is the older general type. Its baseline is **3 IOPS per GiB** (minimum 100, maximum 16,000), so a 100 GiB volume has only 300 IOPS. Volumes under 1 TiB can **burst** to 3,000 IOPS while they have credits. A volume starts with 5.4 million credits, spends them above its baseline and earns them back below it. Once the balance is empty, the volume drops to its baseline and the application slows down with no error. The CloudWatch metric `BurstBalance` shows the percentage left, and an alarm on it is the usual warning.

`gp3` is up to 20% cheaper per GiB and has no credits, so converting is almost always right. The change is an online modification with no detach and no restart (see the next module). Find the volumes still on `gp2` with:

```
aws ec2 describe-volumes --filters Name=volume-type,Values=gp2 --query 'Volumes[].[VolumeId,Size,Attachments[0].InstanceId]' --output text
```

> **Note:** When you change `gp2` to `gp3` without giving IOPS or throughput, EBS keeps whichever is higher: the old volume's equivalent performance or the `gp3` baseline. A `gp2` volume of 500 GiB has 1,500 IOPS, so it becomes a `gp3` with the 3,000 IOPS baseline.

## io2: when the disk is the bottleneck

**Provisioned IOPS** volumes are for workloads where storage latency or consistency sets the pace, typically a large OLTP database that you run yourself (the managed alternative is in the RDS section).

- `io2` reaches 256,000 IOPS (at up to **1,000 IOPS per GiB**) and 4,000 MiB/s, throughput growing by 0.256 MiB/s per IOPS.
- Average latency is under 500 microseconds for 16 KiB operations on Nitro instances, and outliers are rarer than on General Purpose.
- It delivers the provisioned numbers 99.9% of the time, against 99% for General Purpose, and has the 99.999% durability.
- It supports **Multi-Attach**, and `io1` (up to 50 IOPS per GiB, 64,000 IOPS) does too.

Price grows with provisioned IOPS, so measure first: a `gp3` at 16,000 IOPS is often enough, and the other 90% of volumes belong on `gp3`.

## Adaptive and multi-AZ variants

Two newer options change the billing or the failure domain rather than the basic speed.

| Option | What changes | Watch for |
|---|---|---|
| `gp3a`, `io2a` (Adaptive) | you pay for the data stored, not the provisioned size, so you can size for the peak | needs TRIM to release deleted blocks; no included baseline on `gp3a` (minimum 1,000 IOPS and 125 MiB/s billed); not available as Multi-AZ |
| Multi-AZ volume (`gp3` or `io2`) | writes are copied synchronously to a second AZ for higher durability | write latency adds the cross-AZ round trip; no Multi-Attach |

AWS's rule of thumb for the Adaptive type: use `gp3` for volumes under 250 GiB provisioned, `gp3a` for volumes above 1.5 TiB or with more than 250 GiB of usually unused space, and `gp3` otherwise. You can switch between them with an online modification.

## Choosing

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 240" role="img" aria-label="A decision from workload to volume type. Boot disk, app data and most databases go to gp3, the default. A latency-critical database or one needing over 80,000 IOPS goes to io2, the premium choice. Large sequential reads and writes go to st1, an HDD. Rarely read data at the lowest cost goes to sc1, a cold HDD.">
    <defs><marker id="a1401-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="400" height="44" rx="6" /><text x="200" y="22">boot disk, app data, most databases</text></g>
    <g class="node node--muted"><rect x="0" y="62" width="400" height="44" rx="6" /><text x="200" y="84">critical DB, over 80,000 IOPS</text></g>
    <g class="node node--muted"><rect x="0" y="124" width="400" height="44" rx="6" /><text x="200" y="146">large sequential reads and writes</text></g>
    <g class="node node--muted"><rect x="0" y="186" width="400" height="44" rx="6" /><text x="200" y="208">rarely read, lowest cost per GiB</text></g>
    <g class="node node--ok"><rect x="560" y="0" width="180" height="44" rx="6" /><text x="650" y="22">gp3</text></g>
    <g class="node node--call"><rect x="560" y="62" width="180" height="44" rx="6" /><text x="650" y="84">io2</text></g>
    <g class="node node--proc"><rect x="560" y="124" width="180" height="44" rx="6" /><text x="650" y="146">st1</text></g>
    <g class="node node--proc"><rect x="560" y="186" width="180" height="44" rx="6" /><text x="650" y="208">sc1</text></g>
    <path class="edge" d="M400 22H560" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M400 84H560" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M400 146H560" marker-end="url(#a1401-arrow)" />
    <path class="edge" d="M400 208H560" marker-end="url(#a1401-arrow)" />
    <text class="edge-label" x="480" y="14">default</text>
    <text class="edge-label" x="480" y="76">premium</text>
    <text class="edge-label" x="480" y="138">HDD</text>
    <text class="edge-label" x="480" y="200">HDD</text>
  </svg>
  <figcaption>Start from gp3 and move up only when a measurement shows the disk is the limit</figcaption>
</figure>

The shop's own hosts follow this: root and data disks on `gp3`, the log archive on `st1` if it is large and read in sequence, and nothing on `io2` until the numbers ask for it. Watch `VolumeQueueLength` and the latency metrics in CloudWatch (the CloudWatch section) before and after a change, and read it together with `iostat` on the host as shown in the [Systems Performance course]({{ site.baseurl }}{% link _perf/09-09-iostat-and-friends.md %}).

> **Key idea:** Pick `gp3` and set IOPS and throughput to what the workload needs, move old `gp2` to it, and reach for `io2` only when a measured latency or IOPS limit justifies the price.
