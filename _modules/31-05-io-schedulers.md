---
title: "I/O schedulers"
order: 5
level: block-io
summary: "What an I/O scheduler is for, the book's five and what replaced them, and how to choose between none, mq-deadline, bfq and kyber."
topics: ["I/O scheduler", "mq-deadline", "bfq", "kyber"]
takeaways:
  - "In blk-mq an I/O scheduler is optional; it merges, sorts, limits latency and shares bandwidth, at a CPU cost."
  - "`none` suits NVMe and virtual disks, since the device or host already schedules."
  - "`mq-deadline` sorts by sector but serves any request past its deadline first: reads 0.5 s, writes 5 s."
  - "`bfq` gives each process a budgeted queue with `ionice` and cgroup weights; it fits slow disks and desktops."
  - "`kyber` throttles per-domain queue depth to hit latency targets; switch with `echo NAME > /sys/block/DEV/queue/scheduler`."
---

## What a scheduler decides

A scheduler sits between the software queues and the hardware queue. It doesn't have to be there: it is an option. When present, it holds requests back for a moment and chooses what goes to the device next. It tries to:

| Goal | How |
|---|---|
| **merge** | join adjacent requests into bigger ones (fewer commands) |
| **sort** | on a spinning disk, order by sector so the head sweeps once instead of seeking back and forth |
| **limit latency** | stop a stream of requests for one place from starving a request for another |
| **share fairly** | give each process or cgroup its part of the bandwidth |

Each goal costs CPU and a lock. On a disk that takes 10 ms per seek, that is cheap. On a drive that answers in 80 microseconds, it can cost more than it saves.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Requests leave the per-CPU software queues. With the scheduler set to none, they go straight to the hardware queue. With a scheduler such as mq-deadline, bfq or kyber, they first go into the scheduler's own queues, and the scheduler picks which to dispatch to the hardware queue.">
    <defs><marker id="bio-sched-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 40H498" marker-end="url(#bio-sched-head)" />
    <path class="edge" d="M106 60V130H268" marker-end="url(#bio-sched-head)" />
    <path class="edge" d="M440 130H619V62" marker-end="url(#bio-sched-head)" />
    <text class="edge-label" x="355" y="30">scheduler = none</text>
    <text class="edge-label" x="190" y="122">scheduler set</text>
    <g class="node node--proc"><rect x="1" y="20" width="210" height="40" rx="8" /><text x="106" y="40">software queues</text></g>
    <g class="node node--call"><rect x="270" y="110" width="170" height="40" rx="8" /><text x="355" y="130">scheduler</text></g>
    <g class="node node--ok"><rect x="500" y="20" width="238" height="40" rx="8" /><text x="619" y="40">hardware queue, driver</text></g>
  </svg>
  <figcaption>With <code>none</code> the middle box disappears</figcaption>
</figure>

## The book's five, and what happened to them

The book describes the single-queue schedulers of 2.6. They all went away when the single-queue block layer did. What exists now (`block/Kconfig.iosched`):

| Book | Today | Notes |
|---|---|---|
| Linus Elevator | gone | merge and sort only; no fairness |
| noop | **`none`** | no scheduler at all, not even a sorter |
| deadline | **`mq-deadline`** (`block/mq-deadline.c`) | same idea, ported to blk-mq |
| anticipatory | gone | its "wait for the next nearby read" idea lives on inside bfq |
| CFQ | gone, **`bfq`** (`block/bfq-iosched.c`) fills its role | per-process queues, weights, cgroups |
| - | **`kyber`** (`block/kyber-iosched.c`) | new: made for fast multi-queue devices |

## The three that exist

**`none`** hands requests to the hardware queue as they come (after merging in the software queue). No sorting, no fairness: the device does it. This is what you want when the drive is fast and does its own reordering.

**`mq-deadline`** keeps each request in two orders: sorted by sector, and by arrival time. It normally serves them in sector order, in batches. Each request has a deadline: `fifo_expire`, 0.5 s for reads and 5 s for writes. When one expires, it is served first. Reads are preferred over writes, but `writes_starved` (default 2) caps how many times reads may go first before a write must. It is small, predictable and the default for single-queue devices. Its tunables are in `/sys/block/<dev>/queue/iosched/`.

**`bfq`** (Budget Fair Queueing) gives each process its own queue and a **budget** of sectors. It serves one queue for a while, idling briefly if the process is likely to ask for the next nearby sector. This restores the fairness of the old CFQ and the anticipation of the old anticipatory scheduler. It also supports I/O priorities (`ionice`) and cgroup weights, and has a `low_latency` mode that favours interactive tasks. Cost: more CPU per request, so it is for devices with moderate speed and many competing users: spinning disks, USB drives, desktops. Enable it with `CONFIG_IOSCHED_BFQ`; many distributions build it as a module.

**`kyber`** (`block/kyber-iosched.c`) does almost no ordering. It splits requests into domains (reads, writes, discards...) and **throttles the queue depth** of each so that reads and sync writes meet a latency target: `read_lat_nsec` (default 2 ms) and `write_lat_nsec`. It adapts by measuring completion times. It is meant for fast flash where the problem is not seeks but a flood of writes ahead of a read.

## Which one

| Device | Pick | Why |
|---|---|---|
| NVMe SSD | `none` | many queues, device schedules internally, any scheduler is overhead |
| SATA SSD | `none` or `mq-deadline` | no seeks; deadline only bounds latency |
| hard disk, server | `mq-deadline` | sorting helps, deadlines stop starvation |
| hard disk, desktop or USB | `bfq` | interactive tasks stay responsive during a big copy |
| virtual disk in a VM | `none` | the host already schedules |

The kernel chooses a default in `elevator_set_default()` (`block/elevator.c`): `mq-deadline` for a device with a single hardware queue, `none` for multi-queue devices, unless the driver opted out of schedulers. Change it live:

```
# echo bfq > /sys/block/sda/queue/scheduler
```

It lasts until reboot. To make it permanent use a udev rule (set `ATTR{queue/scheduler}`). See `Documentation/block/switching-sched.rst`. Per-cgroup limits (`io.max`, built on `CONFIG_BLK_DEV_THROTTLING`) work with any scheduler; see the I/O controller in [Cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) and `Documentation/admin-guide/cgroup-v2.rst`.

> **Note:** when the scheduler is switched, the queue is frozen briefly: I/O stalls for a moment, then continues. Don't do it in the middle of a latency test unless you want to measure that.

## Try it

Which scheduler each disk uses; the one in brackets is active:

```
$ cat /sys/block/vda/queue/scheduler
none [mq-deadline] kyber
$ lsblk -d -o NAME,ROTA,SCHED
NAME ROTA SCHED
vda     1 mq-deadline
```

`bfq` is missing in this container's kernel because it was built without it; yours may list it. The tunables of the active scheduler:

```
$ ls /sys/block/vda/queue/iosched/
fifo_batch  front_merges  prio_aging_expire  read_expire  write_expire  writes_starved
$ cat /sys/block/vda/queue/iosched/read_expire
500
```

Switch and measure on a test disk in your [lab VM]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %}), not on a disk you care about. The tools for the measurement are in [Disk tuning]({{ site.baseurl }}{% link _perf/09-13-disk-tuning.md %}).

> **Key idea:** a scheduler is optional in blk-mq. `none` suits fast multi-queue devices, `mq-deadline` bounds latency on simple ones, `bfq` shares a slow disk fairly among users, and `kyber` throttles queue depth to hit latency targets; all four are switched through `/sys/block/<dev>/queue/scheduler`.
