---
title: "Memory tuning"
order: 10
level: memory
summary: "Kernel tunables such as swappiness and overcommit, huge pages and THP, swapping allocators, NUMA binding, and memory limits with cgroup v2."
topics: ["sysctl vm.*", "huge pages", "numactl", "memory.max"]
takeaways:
  - "The best tuning is keeping applications in RAM: size their own caches and heap to the memory you have."
  - "Lower `vm.swappiness` (e.g. 10) to keep application memory in RAM; raise `vm.min_free_kbytes` so kswapd starts earlier."
  - "Explicit huge pages are reserved up front; THP is automatic but can stall on compaction, so databases often want `madvise`."
  - "`numactl --membind` and `--cpunodebind` keep a new process on one node; it cannot bind a running PID."
  - "In cgroup v2, `memory.high` slows and reclaims, `memory.max` is the hard limit, and `memory.events` is the first place to look."
---

## The first rule

The tuning that matters most is keeping applications in main memory, so that paging and swapping stay rare. Size the application's own caches and heap to the RAM you have; find the problem with [Memory methods]({{ site.baseurl }}{% link _perf/07-07-memory-methods.md %}) before changing kernel settings. What follows are the knobs, and when they help.

## Kernel tunables

Set them with `sysctl` (persist them in `/etc/sysctl.d/`). They are documented in the kernel's `Documentation/admin-guide/sysctl/vm.rst`.

| Tunable | Default | What it does |
|---|---|---|
| `vm.dirty_background_ratio` | `10` | % of memory dirty before the flusher threads start writing back in the background |
| `vm.dirty_ratio` | `20` | % of memory dirty before a writing process must write back itself, and blocks |
| `vm.dirty_background_bytes`, `vm.dirty_bytes` | `0` | the same in bytes. Setting one overrides its `_ratio` twin |
| `vm.dirty_expire_centisecs` | `3000` | how old dirty data must be (30 s) before it is written back |
| `vm.dirty_writeback_centisecs` | `500` | how often the flusher threads wake up (5 s); `0` disables |
| `vm.min_free_kbytes` | set at boot from RAM size | the free memory the kernel keeps in reserve: the **min** watermark |
| `vm.watermark_scale_factor` | `10` | the gap between the min, low and high watermarks, in units of 0.01% of memory (10 = 0.1%) |
| `vm.watermark_boost_factor` | `15000` | after fragmentation events, how far past high kswapd reclaims, in units of 0.01% of the high mark (15000 = 150%); `0` disables |
| `vm.overcommit_memory` | `0` | `0` heuristic, `1` always allow, `2` strict limit |
| `vm.overcommit_ratio` | `50` | in mode `2`, the share of RAM counted in `CommitLimit` (plus swap) |
| `vm.swappiness` | `60` | `0` to `200`: higher prefers swapping anonymous memory over dropping page cache |
| `vm.vfs_cache_pressure` | `100` | how hard to reclaim the dentry and inode caches. Lower keeps them longer; `0` never reclaims and can lead to OOM |
| `kernel.numa_balancing` | `1` on NUMA systems | automatic NUMA balancing: moves pages and tasks closer together |
| `kernel.numa_balancing_scan_size_mb` | `256` | MB scanned per balancing pass |

| Goal | Knob |
|---|---|
| fewer OOM kills from sudden bursts | raise `vm.min_free_kbytes` or `vm.watermark_scale_factor`, so kswapd starts earlier. Lowering `min_free_kbytes` frees a little memory but makes OOM more likely |
| no OOM kills from overcommit | `vm.overcommit_memory=2`: allocations fail with `ENOMEM` instead. Make sure your applications handle that |
| keep application memory in RAM | lower `vm.swappiness` (e.g. `10`, or `0`). The kernel still swaps under real shortage |
| protect or sacrifice a process | `/proc/PID/oom_score_adj` from `-1000` (never kill) to `1000`; in a systemd unit, `OOMScoreAdjust=` |

> **Note:** the 2020 book named the write-back threads `pdflush`; Linux replaced them long ago with per-device flusher threads (`kworker/u*:*-flush-*`). It also gave `watermark_boost_factor` as 5000; the upstream default is 15000.

## Huge pages

Bigger pages extend the TLB's reach (see [Memory hardware]({{ site.baseurl }}{% link _perf/07-04-memory-hardware.md %})), which helps programs with large working sets. Linux has two mechanisms:

| | Explicit huge pages (hugetlbfs) | Transparent huge pages (THP) |
|---|---|---|
| set up by | you: reserve a pool in advance | the kernel, automatically |
| used by | applications that ask for them: `mmap(MAP_HUGETLB)`, `shmget(SHM_HUGETLB)`, files on a `hugetlbfs` mount | any anonymous memory, if the mode allows |
| memory | reserved, never swapped, unavailable to others | normal memory, split back to 4 KB pages when needed |
| catch | wasted if unused | compaction stalls and `khugepaged` CPU use; memory bloat when a 2 MB page is barely used |

Explicit huge pages:

```
# sysctl vm.nr_hugepages=512
# grep Huge /proc/meminfo
AnonHugePages:    401408 kB
ShmemHugePages:        0 kB
FileHugePages:         0 kB
HugePages_Total:     512
HugePages_Free:      512
HugePages_Rsvd:        0
HugePages_Surp:        0
Hugepagesize:       2048 kB
Hugetlb:         1048576 kB
# mkdir -p /mnt/huge
# mount -t hugetlbfs -o pagesize=2M none /mnt/huge
```

Reserve them early: later, memory may be too fragmented to find contiguous 2 MB blocks. 1 GB pages are best reserved on the kernel command line: `hugepagesz=1G hugepages=16`.

THP has a global mode:

```
$ cat /sys/kernel/mm/transparent_hugepage/enabled
always [madvise] never
```

| Mode | Meaning |
|---|---|
| `always` | every large enough anonymous region may get huge pages |
| `madvise` | only regions the application marks with `madvise(MADV_HUGEPAGE)` |
| `never` | off |

Distributions differ on the default. Some databases recommend `madvise` or `never` because of latency spikes from compaction; check your application's documentation and measure. `/sys/kernel/mm/transparent_hugepage/defrag` controls how hard the kernel tries to build huge pages at fault time.

## Allocators

A different user-space allocator can help multithreaded programs. Pick one at build time, or at start time with `LD_PRELOAD`:

```
# apt install libjemalloc2
$ LD_PRELOAD=/usr/lib/x86_64-linux-gnu/libjemalloc.so.2 ./myserver
$ LD_PRELOAD=/usr/lib/x86_64-linux-gnu/libtcmalloc_minimal.so.4 ./myserver
```

Put the variable in the service's environment (`Environment=` in a systemd unit) to make it stick. Before switching, try glibc's own knobs: `MALLOC_ARENA_MAX=2` or `GLIBC_TUNABLES=glibc.malloc.arena_max=2` cuts the memory of programs with many threads.

## NUMA binding

`numactl` starts a command with a NUMA policy:

```
# numactl --membind=0 --cpunodebind=0 ./myserver
# numactl --interleave=all ./bigcache
```

| Option | Effect |
|---|---|
| `--membind=N` | allocate only from node N. Allocations **fail** when it is full |
| `--cpunodebind=N` | run only on node N's CPUs. Combine with `--membind` to keep a process on one socket |
| `--physcpubind=CPUs` | run only on these CPUs |
| `--preferred=N` | prefer node N, fall back to others |
| `--interleave=all` | spread pages over all nodes: even bandwidth for large shared data |

This pays off for applications that fit in one node's memory. `numastat -p PID` shows where a process's memory ended up.

> **Note:** the book shows `numactl --membind=0 3161` as if it could bind a running PID. It can't: `numactl` only launches commands. For a running process use `migratepages PID from to` (memory) and `taskset -p` (CPUs), or put it in a cgroup with `cpuset.mems`.

## Resource controls

| Control | Scope |
|---|---|
| `ulimit -v` | the virtual memory of a shell and its children (`RLIMIT_AS`). Persistent limits go in `/etc/security/limits.conf` |
| **cgroup v2 memory controller** | the real memory of a group of processes: anonymous, page cache and kernel memory together |

cgroups themselves are covered in [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}). The memory files form a ladder:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="As a cgroup's memory use grows: below memory.min it is never reclaimed; up to memory.low it is protected if possible; up to memory.high it is normal; between memory.high and memory.max it is throttled and reclaimed hard; at memory.max the OOM killer runs inside the cgroup.">
    <defs><marker id="tune-cg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M146 8V72M296 8V72M454 8V72M612 8V72" />
    <text class="edge-label" x="146" y="88">min</text>
    <text class="edge-label" x="296" y="88">low</text>
    <text class="edge-label" x="454" y="88">high</text>
    <text class="edge-label" x="612" y="88">max</text>
    <g class="node node--ok"><rect x="1" y="20" width="141" height="44" rx="8" /><text x="71" y="42">guaranteed</text></g>
    <g class="node node--ok"><rect x="150" y="20" width="142" height="44" rx="8" /><text x="221" y="42">protected</text></g>
    <g class="node node--muted"><rect x="300" y="20" width="150" height="44" rx="8" /><text x="375" y="42">normal</text></g>
    <g class="node node--call"><rect x="458" y="20" width="150" height="44" rx="8" /><text x="533" y="42">throttled</text></g>
    <g class="node node--call"><rect x="616" y="20" width="143" height="44" rx="8" /><text x="687" y="42">OOM kill</text></g>
    <path class="edge" d="M20 128H740" marker-end="url(#tune-cg-head)" />
    <text class="edge-label" x="380" y="118">more memory used by the cgroup</text>
  </svg>
  <figcaption>memory.high slows a cgroup down; memory.max is the hard wall</figcaption>
</figure>

| File (cgroup v2) | Meaning |
|---|---|
| `memory.min` | memory never reclaimed from this cgroup |
| `memory.low` | best-effort protection: reclaimed only if there is nothing else |
| `memory.high` | above it, the cgroup is reclaimed hard and its tasks are slowed down. No kill |
| `memory.max` | hard limit. If reclaim can't stay under it, the OOM killer runs inside the cgroup |
| `memory.swap.max` | swap the cgroup may use; `0` disables swap for it |
| `memory.oom.group` | `1`: an OOM kill takes the whole cgroup, not one process |
| `memory.current`, `memory.stat` | usage now, and its breakdown |
| `memory.events` | counters: `low`, `high`, `max`, `oom`, `oom_kill`. The first place to look when a container misbehaves |
| `memory.pressure` | PSI for this cgroup |

You rarely write these by hand:

```
# systemctl set-property myapp.service MemoryHigh=6G MemoryMax=8G
# systemd-run --scope -p MemoryMax=2G -p MemorySwapMax=0 ./batch-job
$ docker run --memory=8g --memory-swap=8g myimage
```

Container runtimes and Kubernetes translate a container's memory limit into `memory.max`.

> **Note:** the book lists the cgroup v1 files. Current distributions use cgroup v2 only: `memory.limit_in_bytes` became `memory.max`, `memory.memsw.limit_in_bytes` became `memory.swap.max` (which counts swap alone, not memory plus swap), and there is no per-cgroup `memory.swappiness` or `memory.oom_control` any more. Kernel memory is always counted, so `memory.kmem.*` is gone too.

> **Key idea:** first keep the working set in RAM. Then tune with care: swappiness and watermarks for reclaim, huge pages for TLB reach, an allocator for threaded programs, NUMA binding for locality, and cgroup v2 `memory.high` and `memory.max` to contain whoever misbehaves.
