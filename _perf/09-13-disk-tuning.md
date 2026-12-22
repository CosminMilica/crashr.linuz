---
title: "Disk tuning"
order: 13
level: disks
summary: "Pick a blk-mq I/O scheduler, tune read-ahead and queue depth, share disks with ionice and cgroup v2 io.max and io.weight, and set device and controller options."
topics: ["I/O scheduler", "read_ahead_kb", "io.max", "ionice"]
takeaways:
  - "The best disk tuning is less I/O: a bigger cache, fewer `fsync` calls, larger and fewer I/O."
  - "Change one setting at a time, measure before and after, and write down what you changed."
  - "`read_ahead_kb` (default 128) goes up for streaming reads and down for random ones; `nr_requests` trades throughput for latency."
  - "`ionice` priorities only work when the scheduler enforces them: `bfq` does, and `none` ignores them."
  - "cgroup v2 `io.max` always works; `io.weight` needs `bfq` or `iocost` or it is ignored."
---

## Before you tune

The best disk tuning is less disk I/O: a bigger cache, fewer `fsync` calls, larger and fewer I/O, work that doesn't need doing. Those come from the methods earlier in this section. What's left are settings at three levels:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Processes and cgroups</span><span class="stack-mode">who gets the disk</span></div>
    <ul><li>ionice</li><li>io.max</li><li>io.weight</li><li>io.latency</li><li>systemd IO*=</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Block layer</span><span class="stack-mode">/sys/block/DEV/queue</span></div>
    <ul><li>scheduler</li><li>read_ahead_kb</li><li>nr_requests</li><li>max_sectors_kb</li><li>wbt_lat_usec</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Device and controller</span></div>
    <ul><li>queue depth</li><li>write cache</li><li>power states</li><li>RAID cache policy</li><li>background job rates</li></ul>
  </div>
  <figcaption>Where each setting acts on the I/O path</figcaption>
</figure>

The defaults are sensible. Change one setting at a time, measure before and after, and keep a note of what you changed.

## The I/O scheduler

Since Linux 5.0 every disk uses the multi-queue block layer (**blk-mq**), and only its schedulers exist. The book's older `noop`, `deadline` and `cfq` are gone; you will still see their names in old guides.

```
$ cat /sys/block/sda/queue/scheduler
none [mq-deadline] kyber bfq
# echo bfq > /sys/block/sda/queue/scheduler
```

The one in brackets is active. `kyber` and `bfq` are often modules: `modprobe bfq` if they are missing from the list.

| Scheduler | How it works | Good for |
|---|---|---|
| `none` | no reordering; I/O goes straight to the device queues. Lowest CPU cost | NVMe and fast SSDs. The default for devices with several hardware queues |
| `mq-deadline` | sorts by sector and gives each I/O a deadline (reads 500 ms, writes 5 s) so none starves | hard disks and SATA SSDs on servers. The default for single-queue devices |
| `bfq` | gives each process or cgroup a fair share of disk time and bandwidth, by weight. Highest CPU cost | desktops, slow disks, sharing one disk fairly between services |
| `kyber` | limits how many reads and writes go to the device to meet latency targets (reads 2 ms, sync writes 10 ms) | fast devices where reads must stay quick under mixed load |

Make the choice permanent with a udev rule, for example `/etc/udev/rules.d/60-iosched.rules`:

```
ACTION=="add|change", KERNEL=="sd[a-z]*", ATTR{queue/rotational}=="1", ATTR{queue/scheduler}="bfq"
```

Each scheduler has its own knobs in `/sys/block/DEV/queue/iosched/` (`read_expire` for mq-deadline, `read_lat_nsec` for kyber, `low_latency` for bfq).

## Block layer tunables

All in `/sys/block/DEV/queue/`:

| File | What it controls | When to change it |
|---|---|---|
| `read_ahead_kb` | how far ahead the kernel reads when it detects sequential reads (default 128) | raise (1024 or more) for large streaming reads; lower if random reads drag in data nobody uses |
| `nr_requests` | how many requests the scheduler may hold per hardware queue | raise for deep HDD arrays to give the scheduler more to sort; lower to cut queueing latency |
| `max_sectors_kb` | the largest I/O sent to the device (up to `max_hw_sectors_kb`) | lower if large I/O hurts the latency of small ones |
| `wbt_lat_usec` | write-back throttling: slows background writes when reads get slower than this | `0` turns it off, for example when a RAID cache already absorbs writes |
| `nomerges` | `1` or `2` turns off merging | debugging, or pure random I/O on very fast devices |
| `rq_affinity` | complete I/O on the CPU (group) that issued it | `2` forces the exact CPU, for cache locality |
| `rotational` | whether the kernel treats the device as a spinning disk | some virtual disks report the wrong value |

`blockdev --getra /dev/sda` shows read-ahead in 512-byte sectors (256 = 128 KiB); `blockdev --setra` sets it.

**Device queue depth** limits the I/O in flight inside the device: `/sys/block/sdX/device/queue_depth` for SATA and SAS (32 is the SATA maximum), the `nvme` driver's `io_queue_depth` parameter for NVMe (default 1024 per queue). Lower it if a device's internal reordering starves some I/O; raise it only if the device supports more.

## ionice: I/O priority per process

```
# ionice -c 3 -p 4120                  # PID 4120 gets the disk only when it's idle
$ ionice -c 2 -n 7 tar czf /backup/home.tgz /home     # best effort, lowest level
$ ionice -p 4120                       # show it
```

| Class | Name | Meaning |
|---|---|---|
| 0 | none | the default: best effort, level derived from the nice value |
| 1 | realtime | served first, levels 0 to 7. Can starve everyone else. Root only |
| 2 | best-effort | levels 0 (highest) to 7 |
| 3 | idle | only when no one else needs the disk |

> **Note:** only the scheduler enforces priorities. `bfq` honors classes and levels; `mq-deadline` honors the class (since 5.14); `none` and `kyber` ignore them. On NVMe with `none`, `ionice` does nothing.

## cgroup v2: limits and weights

The cgroup v2 **io** controller (it replaced v1's `blkio`) shares disks between services and containers. See [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) for how cgroups work. Disks are named by major:minor number (`lsblk -d -o NAME,MAJ:MIN`):

| File | Does |
|---|---|
| `io.max` | hard limits per device: `rbps`, `wbps` (bytes/s), `riops`, `wiops` |
| `io.weight` | proportional share when the disk is contended: `default 100`, range 1 to 10000 |
| `io.latency` | latency target: protects this group by throttling its siblings |
| `io.stat` | bytes and I/O per device for the group |
| `io.pressure` | PSI for the group: how much its tasks stall on I/O |

```
# echo "8:16 rbps=52428800 wiops=500" > /sys/fs/cgroup/backup.slice/io.max
# cat /sys/fs/cgroup/backup.slice/io.stat
8:16 rbytes=1903165440 wbytes=73400320 rios=14520 wios=8960 dbytes=0 dios=0
```

With systemd, set them on the unit instead: `IOReadBandwidthMax=/dev/sdb 50M`, `IOWriteIOPSMax=`, `IOWeight=`, `IODeviceLatencyTargetSec=`. For a one-off command:

```
# systemd-run --scope -p IOReadBandwidthMax="/dev/sdb 50M" -p IOWeight=50 tar czf /backup/home.tgz /home
```

> **Note:** `io.weight` only works when something enforces it: the `bfq` scheduler (which reads `io.bfq.weight`) or the `iocost` controller, turned on per device in `io.cost.qos` at the root cgroup. Otherwise weights are ignored. `io.max` always works.

Unlike v1, cgroup v2 also charges **buffered writes** to the cgroup that dirtied the pages, so limits hold for normal file writes, not only direct I/O. A group held at its `io.max` shows up in its `io.pressure`: check there before blaming the disk.

## Device tunables

| Setting | Tool | Watch out |
|---|---|---|
| volatile write cache | `cat /sys/block/DEV/queue/write_cache`; `hdparm -W` (SATA); `nvme get-feature /dev/nvme0 -f 0x06` | turning it off makes writes much slower. Keep it on; the kernel flushes it when data must be safe |
| power saving and spin-down | `hdparm -B`, `hdparm -S` (SATA); `nvme get-feature -f 0x0c` (NVMe APST) | waking from a deep state adds milliseconds to seconds. `nvme_core.default_ps_max_latency_us=0` on the kernel command line keeps NVMe drives awake |
| sector size | `nvme id-ns -H /dev/nvme0n1` lists formats; `nvme format --lbaf=N` switches to 4 KiB | formatting **erases the whole drive** |

> **Note:** `hdparm` marks several options as DANGEROUS: they can lose data or brick a drive. Read the man page before you change anything with it.

## Controller tunables

Hardware RAID controllers have their own settings, viewed and changed with the vendor CLI (`storcli64`, `perccli`, `ssacli`):

| Setting | Example | Effect |
|---|---|---|
| write cache policy | `storcli64 /c0/v0 set wrcache=wb` | write-back acknowledges writes from cache: fast, safe only with a healthy battery or flash backup |
| cache backup state | `storcli64 /c0/bbu show` or `/c0/cv show` | with a failed battery the controller silently falls back to write-through and write latency jumps |
| read-ahead | `storcli64 /c0/v0 set rdcache=ra` | helps sequential reads, wastes cache on random ones |
| background job rates | `storcli64 /c0 set rebuildrate=30` | rebuild, patrol read and consistency checks compete with your I/O |
| stripe size | chosen when the volume is created | should match the typical I/O size; can't change it later |

Check these whenever a RAID volume's latency changes with no change in workload.

> **Key idea:** first remove I/O, then tune. Use `none` for NVMe and `mq-deadline` or `bfq` for disks that benefit from sorting, size read-ahead to the access pattern, and share disks with cgroup v2 `io.max` (always enforced) or `io.weight` (only with bfq or iocost). Below the OS, the write cache and its battery matter most.
