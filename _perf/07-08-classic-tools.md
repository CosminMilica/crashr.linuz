---
title: "Classic tools"
order: 8
level: memory
summary: "The counter-based memory tools: /proc/meminfo, vmstat, PSI, swapon, sar, slabtop, numastat, ps, top and pmap."
topics: ["vmstat", "PSI", "sar -B", "pmap"]
takeaways:
  - "`MemAvailable` in `/proc/meminfo` is the number to watch; `MemFree` is just RAM nobody uses."
  - "`vmstat` columns `si` and `so` that stay non-zero mean memory pressure."
  - "`sar -B`: non-zero `pgscand/s` means threads block in direct reclaim; `%vmeff` below 30% means reclaim struggles."
  - "`/proc/pressure/memory` gives PSI: `some` is partial stalls, `full` is all non-idle tasks stalled."
  - "Summed RSS over-counts shared pages; use PSS from `pmap -X`, `smaps_rollup` or `smem`."
---

## Which tool for what

| Tool | Shows |
|---|---|
| `/proc/meminfo`, `free` | system-wide memory, every category |
| `vmstat` | free memory, cache and swapping per interval |
| PSI | time lost waiting for memory |
| `swapon` | swap devices and how full they are |
| `sar` | paging, reclaim, memory, swap and huge pages, now or in the past |
| `slabtop` | kernel slab caches |
| `numastat` | NUMA allocation hits and misses |
| `ps`, `top` | memory per process |
| `pmap` | the mappings inside one process |

These work from kernel counters and cost almost nothing to run. Start system-wide, then narrow down to processes.

## /proc/meminfo

`free` (shown in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})) summarizes `/proc/meminfo`. The fields worth knowing:

| Field | Meaning |
|---|---|
| `MemTotal`, `MemFree` | all usable RAM; RAM nobody uses at all |
| `MemAvailable` | what applications can still get without swapping. **Watch this one** |
| `Buffers`, `Cached` | block device buffers; the page cache |
| `Active`, `Inactive` | recently used and reclaim-candidate pages, each split into `(anon)` and `(file)` |
| `AnonPages`, `Shmem` | process anonymous memory; shared memory and tmpfs |
| `Slab`, `SReclaimable`, `SUnreclaim` | kernel slab caches, and how much of them can be freed |
| `PageTables` | memory used to map memory. Grows with many processes and large RSS |
| `Dirty`, `Writeback` | modified file pages waiting for, or being, written |
| `SwapTotal`, `SwapFree`, `SwapCached` | swap size, free swap, pages both in RAM and in swap |
| `CommitLimit`, `Committed_AS` | the overcommit limit; memory promised so far |
| `AnonHugePages`, `HugePages_*` | transparent huge pages in use; explicit huge pages |

## vmstat

`vmstat` basics are in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}). For memory, add units and the active/inactive split:

```
$ vmstat -S M -a 1
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free  inact active   si   so    bi    bo   in   cs us sy id wa st gu
 3  0    412    906  11204  45120    0    0    35    61 3122 5410 22  4 73  1  0  0
 4  1    418    611  11160  45397    0    6  1204   880 4410 7102 31  7 58  4  0  0
 5  2    437    598  11002  45622   12   19  3310  1650 5025 8231 30 10 51  9  0  0
```

| Column | Meaning |
|---|---|
| `swpd` | memory sitting in swap |
| `free` | completely unused memory (`MemFree`), **not** available memory |
| `buff`, `cache` | buffers and page cache (with `-a`: `inact` and `active` instead) |
| `si`, `so` | memory swapped in and out per second. Continuously non-zero = memory pressure |

`-S M` prints megabytes (`-S m` uses 1000000), `vmstat -s` lists every counter once, `vmstat -m` shows slab caches.

> **Note:** the book's era described `free` as available memory. It isn't: it excludes the reclaimable cache, so it is always low on a healthy system. Use `MemAvailable`.

## PSI

**Pressure stall information** (kernel 4.20 and later) measures saturation directly: the share of time tasks were stalled waiting for memory (reclaim, swap-in, thrashing).

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>some </code><small>who stalled</small></span>
    <span class="part part--2"><code>avg10=4.12 </code><small>last 10 s</small></span>
    <span class="part part--3"><code>avg60=1.87 </code><small>last 60 s</small></span>
    <span class="part part--4"><code>avg300=0.41 </code><small>last 300 s</small></span>
    <span class="part part--plain"><code>total=2985412</code><small>µs since boot</small></span>
  </div>
  <figcaption>Averages are percentages of wall-clock time; avg10 above avg300 means pressure is rising</figcaption>
</figure>

```
$ cat /proc/pressure/memory
some avg10=4.12 avg60=1.87 avg300=0.41 total=2985412
full avg10=2.05 avg60=0.92 avg300=0.19 total=1410237
```

| Line | Meaning |
|---|---|
| `some` | at least one task was stalled on memory: some work was delayed |
| `full` | all non-idle tasks were stalled at once: the CPU's time was simply lost |

Every cgroup v2 group has its own `memory.pressure` file in the same format, which is what systemd-oomd watches. Some distributions build PSI disabled by default; boot with `psi=1` to turn it on.

## swapon

```
$ swapon
NAME       TYPE      SIZE   USED PRIO
/dev/zram0 partition   8G 914.2M  100
/swap.img  file        4G     0B   -2
```

Higher `PRIO` is used first: here the compressed zram device, then a swap file. No output means no swap at all. Active swap I/O shows up in `vmstat` (`si`, `so`) and, for disk swap, in `iostat`. Setup is in [Swap]({{ site.baseurl }}{% link _modules/04-03-swap.md %}).

## sar

`sar` (package `sysstat`) shows the same counters now (`sar -B 1`) or from its archive (`sar -B -f /var/log/sysstat/sa21`):

| Option | Statistic | Meaning |
|---|---|---|
| `-B` | `fault/s`, `majflt/s` | page faults, all and major only |
| `-B` | `pgscank/s` | pages scanned by kswapd (background reclaim) |
| `-B` | `pgscand/s` | pages scanned by **direct** reclaim: applications are blocking on memory |
| `-B` | `pgsteal/s` | pages actually reclaimed |
| `-B` | `%vmeff` | `pgsteal` / `pgscan`: reclaim efficiency. Near 100% healthy, below 30% struggling |
| `-r` | `kbmemfree`, `kbavail`, `%memused` | free, available and used memory |
| `-r` | `kbcommit`, `%commit` | committed memory, against RAM + swap |
| `-r ALL` | `kbanonpg`, `kbslab`, `kbkstack`, `kbpgtbl` | anonymous memory, slab, kernel stacks, page tables |
| `-S` | `kbswpused`, `%swpused`, `kbswpcad` | swap used, and swap also cached in RAM |
| `-W` | `pswpin/s`, `pswpout/s` | pages swapped in and out |
| `-H` | `kbhugfree`, `kbhugused`, `%hugused` | explicit huge pages |

```
$ sar -B 1 3
Linux 6.8.0-49-generic (db1)   12/21/2026   _x86_64_   (64 CPU)

10:14:01 AM  pgpgin/s pgpgout/s   fault/s  majflt/s  pgfree/s pgscank/s pgscand/s pgsteal/s    %vmeff
10:14:02 AM   8213.00   1520.00  40312.00     41.00  55201.00  21044.00   3310.00  23580.00     96.82
10:14:03 AM   9020.00   1488.00  39870.00     57.00  60114.00  24710.00   5112.00  27961.00     93.77
10:14:04 AM   7612.00   1610.00  41203.00     33.00  52980.00  19882.00      0.00  19404.00     97.60
```

Non-zero `pgscand/s` means threads are stalling in direct reclaim; `drsnoop` measures how long (see [Tracing memory]({{ site.baseurl }}{% link _perf/07-09-tracing-memory.md %})). The deeper truth is in the kernel source, `mm/vmscan.c`.

## slabtop

`slabtop` is `top` for the kernel's slab caches (from `/proc/slabinfo`). `-s c` sorts by cache size:

```
# slabtop -s c -o | head -12
 Active / Total Objects (% used)    : 3954120 / 4210334 (93.9%)
 Active / Total Slabs (% used)      : 118230 / 118230 (100.0%)
 Active / Total Caches (% used)     : 131 / 189 (69.3%)
 Active / Total Size (% used)       : 1342207.44K / 1415830.12K (94.8%)
 Minimum / Average / Maximum Object : 0.01K / 0.34K / 16.00K

  OBJS ACTIVE  USE OBJ SIZE  SLABS OBJ/SLAB CACHE SIZE NAME
1122048 1120934  99%    0.19K  53431       21    213724K dentry
 210924 210710  99%    1.16K   7812       27    249984K ext4_inode_cache
 398720 377415  94%    0.57K  14240       28    227840K radix_tree_node
  92448  91872  99%    1.00K   2889       32     92448K kmalloc-1k
```

A cache that grows without end (high `SUnreclaim` in `/proc/meminfo`) points to a kernel leak or a workload that creates huge numbers of objects, such as files.

## numastat

```
# numastat
                           node0           node1
numa_hit             48211330210     45102344871
numa_miss               40213551        61200893
numa_foreign            61200893        40213551
interleave_hit             87210           87011
local_node           48200112004     45091235100
other_node              51431757        72310664
```

| Counter | Meaning |
|---|---|
| `numa_hit` | allocated on the node that was asked for |
| `numa_miss` | allocated here although another node was preferred |
| `numa_foreign` | meant for here but placed on another node |
| `other_node` | allocated here for a process running on another node |

Here more than 99.8% are hits: fine. A low hit ratio explains poor memory performance and calls for NUMA tuning or binding. `numastat -p PID` shows one process per node, `-m` gives a per-node `/proc/meminfo`. It comes with the `numactl` package.

## ps and top

[Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %}) and [top]({{ site.baseurl }}{% link _modules/08-01-top.md %}) cover the basics. The memory columns:

| `ps` | `top` | Meaning |
|---|---|---|
| `RSS` | `RES` | resident memory, in KB |
| `VSZ` | `VIRT` | virtual memory size |
| `%MEM` | `%MEM` | RSS as a share of RAM |
| | `SHR` | shared part of `RES` |
| `maj_flt`, `min_flt` | `nMaj`, `nMin` | page faults |

```
$ ps -eo pid,rss,vsz,pmem,comm --sort=-rss | head -4
    PID   RSS    VSZ %MEM COMMAND
   4120 7342080 12582912 11.1 java
   2231 1840212 4521880  2.8 postgres
   2240  412980 4520104  0.6 postgres
```

Summing `RSS` over all processes over-counts shared pages (libraries, shared memory), so the total can exceed RAM. In `top`, press `M` or run `top -o %MEM` to sort by memory.

## pmap

`pmap` lists the mappings of one process:

```
# pmap -x 2231
2231:   /usr/lib/postgresql/16/bin/postgres -D /var/lib/postgresql/16/main
Address           Kbytes     RSS   Dirty Mode  Mapping
000055d1c2a00000    1024     932       0 r---- postgres
000055d1c2b00000    6400    5212       0 r-x-- postgres
000055d1c4f00000      96      96      84 rw--- postgres
000055d1c6a1e000    3872    3612    3612 rw---   [ anon ]
00007f6c1e000000 1105920 1052160  410432 rw-s- zero (deleted)
00007f6c64e00000    1956    1712       0 r-x-- libc.so.6
[...]
00007ffd71b9c000     132      48      48 rw---   [ stack ]
---------------- ------- ------- -------
total kB         1210636 1081932  415140
```

`Mode` shows permissions; `s` marks shared memory, here PostgreSQL's shared buffers. Read-only and executable mappings (code, libraries) are usually shared with other processes; `[ anon ]` regions are the heap and other private memory.

| Option | Shows |
|---|---|
| `-x` | extended: RSS and dirty pages per mapping |
| `-X` | adds `Pss`, `Anonymous`, `Swap`, `Referenced`, `THPeligible` |
| `-XX` | everything the kernel provides (it reads `/proc/PID/smaps`) |

**PSS** is the honest figure for shared memory. For one process's totals, `cat /proc/PID/smaps_rollup` is cheaper than walking every mapping; for all processes, `smem` prints USS, PSS and RSS side by side.

> **Key idea:** `MemAvailable`, PSI and `sar -B` scanning tell you whether memory is short; `slabtop` and `numastat` cover the kernel and NUMA; `ps`, `top` and `pmap` find the process and the mapping.
