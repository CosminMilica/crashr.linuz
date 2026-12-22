---
title: "Linux block stack"
order: 7
level: disks
summary: "The path of an I/O from read() down to the device: page cache, device mapper, the block layer with merging, blk-mq queues and I/O schedulers, and the drivers."
topics: ["blk-mq", "I/O scheduler", "O_DIRECT", "/sys/block"]
takeaways:
  - "An I/O passes VFS, file system, page cache, optional device mapper or md, block layer, then the driver."
  - "The block layer merges neighbors (`rrqm/s`, `wrqm/s`) and splits big requests at `max_sectors_kb`."
  - "blk-mq gives each CPU its own queue mapped onto the device's hardware queues, and is the only path since kernel 5.0."
  - "Use scheduler `none` for NVMe, `mq-deadline` for HDDs and SATA SSDs, and `bfq` when fairness matters."
  - "`cat /sys/block/DEV/queue/scheduler` shows the active one in brackets; a change via `/sys` is lost at reboot."
---

## From read() to the disk

[Who does what]({{ site.baseurl }}{% link _modules/04-05-who-does-what.md %}) showed the two ways a process reaches a disk. Here is the same path with the layers that matter for performance:

<figure class="flow flow--layers" style="--w: 760px">
  <svg viewBox="0 0 760 612" role="img" aria-label="An application in user space calls read, write or io_uring. In the kernel the call goes through the VFS to the filesystem. Buffered I/O goes through the page cache; direct I/O skips it. Misses and writeback go on to the optional device mapper or md layer, then to the block layer, blk-mq, where I/O is plugged and merged, passed through an I/O scheduler and placed on hardware queues. Drivers take it from there: nvme for NVMe SSDs, sd with libata or a SAS driver for SATA and SAS disks, and virtio-blk for virtual disks.">
    <defs><marker id="stack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="8" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="80" width="760" height="452" rx="10" />
    <rect class="band" x="0" y="546" width="760" height="60" rx="10" />
    <text class="band-label" x="16" y="36">User space</text>
    <text class="band-label" x="16" y="306">Kernel</text>
    <text class="band-label" x="16" y="576">Hardware</text>
    <path class="edge" d="M450 56V90" marker-end="url(#stack-head)" />
    <path class="edge" d="M450 128V152" marker-end="url(#stack-head)" />
    <path class="edge" d="M280 190V224" marker-end="url(#stack-head)" />
    <path class="edge" d="M650 190V286" marker-end="url(#stack-head)" />
    <path class="edge" d="M280 262V286" marker-end="url(#stack-head)" />
    <path class="edge" d="M450 324V348" marker-end="url(#stack-head)" />
    <path class="edge" d="M235 450V474M455 450V474M670 450V474" />
    <path class="edge" d="M235 516V554" marker-end="url(#stack-head)" />
    <path class="edge" d="M455 516V554" marker-end="url(#stack-head)" />
    <path class="edge" d="M670 516V554" marker-end="url(#stack-head)" />
    <text class="edge-label" x="330" y="212">buffered</text>
    <text class="edge-label" x="700" y="242">O_DIRECT</text>
    <text class="edge-label" x="380" y="279">misses, writeback</text>
    <g class="node node--proc"><rect x="150" y="16" width="600" height="40" rx="8" /><text x="450" y="36">application: read, write, io_uring</text></g>
    <g class="node node--call"><rect x="150" y="92" width="600" height="36" rx="8" /><text x="450" y="110">VFS</text></g>
    <g class="node node--call"><rect x="150" y="154" width="600" height="36" rx="8" /><text x="450" y="172">filesystem: ext4, XFS, btrfs</text></g>
    <g class="node node--ok"><rect x="150" y="226" width="260" height="36" rx="8" /><text x="280" y="244">page cache</text></g>
    <g class="node node--muted"><rect x="150" y="288" width="600" height="36" rx="8" /><text x="450" y="306">device mapper, md: LVM, RAID, dm-crypt</text></g>
    <g class="node node--muted"><rect x="150" y="350" width="600" height="100" rx="10" /><text x="450" y="369">block layer (blk-mq)</text></g>
    <path class="edge" d="M320 408H353" marker-end="url(#stack-head)" />
    <path class="edge" d="M525 408H558" marker-end="url(#stack-head)" />
    <g class="node node--call"><rect x="170" y="388" width="150" height="40" rx="8" /><text x="245" y="408">plug, merge</text></g>
    <g class="node node--call"><rect x="355" y="388" width="170" height="40" rx="8" /><text x="440" y="408">I/O scheduler</text></g>
    <g class="node node--call"><rect x="560" y="388" width="170" height="40" rx="8" /><text x="645" y="408">hw queues</text></g>
    <g class="node node--call"><rect x="150" y="476" width="170" height="40" rx="8" /><text x="235" y="496">nvme</text></g>
    <g class="node node--call"><rect x="340" y="476" width="230" height="40" rx="8" /><text x="455" y="496">sd + libata/SAS</text></g>
    <g class="node node--call"><rect x="590" y="476" width="160" height="40" rx="8" /><text x="670" y="496">virtio-blk</text></g>
    <g class="node node--muted"><rect x="150" y="556" width="170" height="40" rx="8" /><text x="235" y="576">NVMe SSD</text></g>
    <g class="node node--muted"><rect x="340" y="556" width="230" height="40" rx="8" /><text x="455" y="576">SATA / SAS disk</text></g>
    <g class="node node--muted"><rect x="590" y="556" width="160" height="40" rx="8" /><text x="670" y="576">virtual disk</text></g>
  </svg>
  <figcaption>The device mapper layer is optional; every I/O to a disk passes through the block layer</figcaption>
</figure>

| Layer | Job | Performance angle |
|---|---|---|
| **VFS** | one interface for every filesystem | |
| **filesystem** | maps files to blocks, adds metadata and journal I/O | inflates or shrinks I/O (file systems section) |
| **page cache** | keeps file data in memory, delays writes | turns reads into hits and many writes into few |
| **device mapper, md** | virtual devices: [LVM]({{ site.baseurl }}{% link _modules/04-04-lvm.md %}), software RAID, encryption | each can split I/O and add its own queueing; shows up as `dm-0`, `md0` in tools |
| **block layer** | turns requests into device commands: merging, scheduling, queueing | where `iostat` gets its numbers (`/proc/diskstats`) and where block tracepoints fire |
| **drivers** | `nvme`, `sd` (SCSI disks, with `libata` for SATA or an HBA driver for SAS), `virtio-blk` | may queue again, inside the driver or the controller |

## Block devices and direct I/O

A **block device** reads and writes in fixed-size blocks. Linux keeps the old Unix interface, but its role changed: the old **buffer cache** is now part of the page cache.

- Opening `/dev/sdb` directly skips the filesystem, but its I/O still goes through the page cache.
- To skip the cache, open with `O_DIRECT` (files or devices). Databases do this to manage their own cache.
- Old Unix systems had separate "raw" character devices for uncached disk I/O. Linux removed its last raw driver in kernel 5.14; `O_DIRECT` replaced it.

## Merging

Before I/O reaches the device, the block layer tries to combine neighbors into one request. A task can also **plug** its queue for a moment while it issues a batch, which gives merges a chance:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="A queued request covers sectors 100 to 107. A new I/O for sectors 92 to 99 joins it at the front, a front merge. A new I/O for sectors 108 to 115 joins it at the back, a back merge. The result is one request for sectors 92 to 115.">
    <defs><marker id="stack-merge-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 50V120H198" marker-end="url(#stack-merge-head)" />
    <path class="edge" d="M600 50V120H522" marker-end="url(#stack-merge-head)" />
    <path class="edge" d="M360 50V98" marker-end="url(#stack-merge-head)" />
    <text class="edge-label" x="190" y="88">front merge</text>
    <text class="edge-label" x="530" y="88">back merge</text>
    <g class="node node--ok"><rect x="20" y="10" width="200" height="40" rx="8" /><text x="120" y="30">new: 92–99</text></g>
    <g class="node node--call"><rect x="260" y="10" width="200" height="40" rx="8" /><text x="360" y="30">queued: 100–107</text></g>
    <g class="node node--ok"><rect x="500" y="10" width="200" height="40" rx="8" /><text x="600" y="30">new: 108–115</text></g>
    <g class="node node--call"><rect x="200" y="100" width="320" height="40" rx="8" /><text x="360" y="120">one request: 92–115</text></g>
  </svg>
  <figcaption>Three I/O become one: less CPU in the kernel and less overhead on the device</figcaption>
</figure>

`iostat -x` counts merges per second (`rrqm/s`, `wrqm/s`). Large requests are also **split** to fit the device's limit, `/sys/block/DEV/queue/max_sectors_kb`.

## Multi-queue (blk-mq)

The old block layer had one request queue per device behind one lock. At hundreds of thousands of IOPS, CPUs fought over that lock. **blk-mq** (kernel 3.13) gives every CPU its own software queue and maps those onto the device's hardware queues:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 310" role="img" aria-label="Four CPUs each put I/O on their own software queue. An optional I/O scheduler sits below them. The I/O is then placed on two hardware dispatch queues, which feed the device in parallel.">
    <defs><marker id="stack-mq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M95 44V70" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M270 44V70" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M445 44V70" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M620 44V70" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M95 108V134" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M270 108V134" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M445 108V134" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M620 108V134" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M182 172V198" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M532 172V198" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M182 236V262" marker-end="url(#stack-mq-head)" />
    <path class="edge" d="M532 236V262" marker-end="url(#stack-mq-head)" />
    <g class="node node--proc"><rect x="20" y="8" width="150" height="36" rx="8" /><text x="95" y="26">CPU 0</text></g>
    <g class="node node--proc"><rect x="195" y="8" width="150" height="36" rx="8" /><text x="270" y="26">CPU 1</text></g>
    <g class="node node--proc"><rect x="370" y="8" width="150" height="36" rx="8" /><text x="445" y="26">CPU 2</text></g>
    <g class="node node--proc"><rect x="545" y="8" width="150" height="36" rx="8" /><text x="620" y="26">CPU 3</text></g>
    <g class="node node--call"><rect x="20" y="72" width="150" height="36" rx="8" /><text x="95" y="90">sw queue</text></g>
    <g class="node node--call"><rect x="195" y="72" width="150" height="36" rx="8" /><text x="270" y="90">sw queue</text></g>
    <g class="node node--call"><rect x="370" y="72" width="150" height="36" rx="8" /><text x="445" y="90">sw queue</text></g>
    <g class="node node--call"><rect x="545" y="72" width="150" height="36" rx="8" /><text x="620" y="90">sw queue</text></g>
    <g class="node node--muted"><rect x="20" y="136" width="675" height="36" rx="8" /><text x="357" y="154">I/O scheduler (optional)</text></g>
    <g class="node node--call"><rect x="20" y="200" width="325" height="36" rx="8" /><text x="182" y="218">hw queue 0</text></g>
    <g class="node node--call"><rect x="370" y="200" width="325" height="36" rx="8" /><text x="532" y="218">hw queue 1</text></g>
    <g class="node node--muted"><rect x="20" y="264" width="675" height="36" rx="8" /><text x="357" y="282">device</text></g>
  </svg>
  <figcaption>With an NVMe drive and no scheduler, each CPU often gets its own hardware queue and shares nothing</figcaption>
</figure>

Since kernel 5.0, blk-mq is the only path: SCSI and SATA disks use it too, even with a single hardware queue. To see a device's hardware queues and settings:

```
$ ls /sys/block/nvme0n1/mq/
0  1  2  3  4  5  6  7
$ lsblk -t
NAME    ALIGNMENT MIN-IO OPT-IO PHY-SEC LOG-SEC ROTA SCHED       RQ-SIZE  RA WSAME
sda             0   4096      0    4096     512    1 mq-deadline      64 128    0B
nvme0n1         0    512      0     512     512    0 none           1023 128    0B
```

`SCHED` is the scheduler, `RQ-SIZE` how many requests the kernel queues per hardware queue, `RA` the read-ahead in KB.

## I/O schedulers

A scheduler reorders and holds back I/O to cut seeks, stop starvation or share the device fairly. The classic single-queue schedulers (`noop`, `deadline`, `cfq`) were removed in kernel 5.0. Today's choice:

| Scheduler | How it works | Good for |
|---|---|---|
| **none** | no reordering: I/O goes straight to the hardware queues | NVMe and fast SSDs, which reorder better themselves. The kernel default for multi-queue devices |
| **mq-deadline** | separate read and write FIFOs with expiry times (reads 500 ms, writes 5 s by default), otherwise dispatches sorted by sector; prevents starvation | HDDs and SATA SSDs. The kernel default for single-queue devices |
| **bfq** | a queue per process with a budget of sectors; supports `ionice` priorities and cgroup `io.weight` | desktops and slow disks where fairness and responsiveness matter. Costs more CPU per I/O, so not for fast NVMe |
| **kyber** | shrinks or grows dispatch queue depths to hit target latencies (`read_lat_nsec`, `write_lat_nsec`) | fast devices where you want latency targets with little overhead |

```
$ cat /sys/block/sda/queue/scheduler
[mq-deadline] kyber bfq none
# echo bfq > /sys/block/sda/queue/scheduler
```

The brackets mark the active one. A change through `/sys` is lost at reboot; make it permanent with a udev rule, as some distributions already do for rotational disks. The tunables of the active scheduler live in `/sys/block/DEV/queue/iosched/`. Starvation is the reason deadline-style schedulers exist: a disk reordering by position can leave an I/O far from the busy area waiting a long time.

> **Key idea:** an I/O passes the VFS, the filesystem and page cache, optional mappers, then the block layer, where it is merged, maybe scheduled, and spread over per-CPU and hardware queues before a driver sends it. Use `none` for NVMe, `mq-deadline` for disks, `bfq` when fairness matters.
