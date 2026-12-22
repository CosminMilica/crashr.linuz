---
title: "Memory methods"
order: 7
level: memory
summary: "How to analyze memory: the tools method, USE, characterizing usage, cycle analysis, monitoring, leaks versus growth, static tuning, limits, micro-benchmarks and memory shrinking."
topics: ["USE method", "memory leak", "memleak", "WSS"]
takeaways:
  - "When memory looks wrong, start with monitoring, then the USE method, then characterizing usage."
  - "Check saturation first: `sar -B` scanning over about 10 s, `si`/`so` in `vmstat`, PSI, or OOM lines in `dmesg`."
  - "Low `free` alone means little; look at `available`, and inside a container compare with `memory.max`."
  - "A leak is a bug to fix in code; growth is by design but too big, so check the app's config first."
  - "`memleak` shows unfreed allocations with stacks; `valgrind` is exact but 20 to 30 times slower, so test systems only."
---

## Where to start

This module covers ten methods: tools method, USE, characterizing usage, cycle analysis, monitoring, leak detection, static tuning, resource controls, micro-benchmarking and memory shrinking. Micro-benchmarking and memory shrinking are experiments, resource controls are tuning, the rest are observation.

When something is wrong, start with three, in this order: **monitoring** (what changed and when), the **USE method**, then **characterizing usage**.

## Tools method

Run through the tools you have and check one thing in each:

| Tool | Look for |
|---|---|
| `sar -B` | page scanning (`pgscank/s`, `pgscand/s`) that lasts more than about 10 seconds: memory pressure |
| `cat /proc/pressure/memory` | PSI: how much time tasks lose waiting for memory, and the trend |
| `vmstat 1` | `si` and `so` non-zero: swapping. Low `free` alone means little |
| `free -h` | the `available` column |
| `journalctl -k` or `dmesg` | `Out of memory` lines from the OOM killer |
| `top`, `ps` | the processes with the largest resident and virtual memory |
| `perf`, BCC, bpftrace | allocation stack traces, to see *why* memory is used. Costly: try CPU profiling first and look for allocation paths |

The tools are covered in [Classic tools]({{ site.baseurl }}{% link _perf/07-08-classic-tools.md %}) and [Tracing memory]({{ site.baseurl }}{% link _perf/07-09-tracing-memory.md %}).

## USE method

| | What to check | How |
|---|---|---|
| **utilization** | physical memory used and available; virtual memory committed, if overcommit is off | `free`, `/proc/meminfo`, `sar -r` |
| **saturation** | page scanning, swapping, OOM kills, time stalled on memory | `sar -B`, `vmstat` (`si`, `so`), `dmesg`, PSI |
| **errors** | failed allocations (`ENOMEM`), OOM kills, hardware ECC errors | application logs, `dmesg`, `ras-mc-ctl --summary` (rasdaemon), `edac-util` |

Check saturation first: continuous saturation is the clearest sign of a memory problem.

> **Note:** tools disagree about "used" memory depending on whether they count the page cache. A box can show 100 MB free and still have 10 GB available in cache. In a container, compare usage with the cgroup limit (`memory.max`), not with the host: a container can be swapping or OOM killed while the host has memory to spare.

Correctable ECC errors are worth counting: they often come before uncorrectable ones, which show up as random, unreproducible crashes (segfaults, bus errors) in unrelated programs.

## Characterizing usage

Answer: where is memory used, and how much?

- system-wide physical and virtual memory utilization
- saturation: swapping, OOM kills, PSI
- kernel memory (slabs) and file system cache
- per process: resident and virtual memory
- usage against memory limits, if any

Together, for example: *"64 GB of RAM: 18% used by processes, 60% page cache. The largest process is PostgreSQL at 9 GB RSS, of which 8 GB is its configured shared buffers. No swapping, PSI near zero."*

For a deeper look:

| Question | Helps with |
|---|---|
| what is the working set size of the applications? | sizing caches and instances |
| which slab caches use the kernel's memory? | kernel growth |
| how much of the page cache is active? | how much cache is really needed |
| which code paths allocate, in the apps and in the kernel? | why memory grows |
| which processes are swapped out now, or were before? | who pays for paging |
| is memory spread well across NUMA nodes, local versus remote? | NUMA placement |
| what are IPC and memory stall cycles? | whether the CPUs wait on memory |

## Cycle analysis

CPU hardware counters (PMCs) count memory stall cycles and memory bus traffic. Start with **IPC** (instructions per cycle): a low IPC often means the CPUs are waiting on memory. The CPUs section shows how to read it with `perf stat`.

## Performance monitoring

Record these over time:

| Metric | Source |
|---|---|
| utilization: % used, from available memory | `/proc/meminfo`, node exporter, `sar -r` |
| saturation: swapping, OOM kills, PSI | `/proc/vmstat` (`pswpout`, `oom_kill`), `/proc/pressure/memory` |
| limits: usage, throttling and OOM events per cgroup | `memory.current`, `memory.events`, `memory.pressure` |
| per-process RSS | for spotting the slow climb of a leak |

## Leak or growth?

Endless growth eats free memory, then the page cache, then other processes' memory, until swapping or an OOM kill gives it away. It has two causes:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Memory keeps growing. Ask whether it is supposed to. If yes, such as a cache warming up or a configured size, it is growth: tune the configuration. If no, it is a leak: find the allocation code path with memleak or a heap profiler and fix the code.">
    <defs><marker id="methods-leak-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M182 50H232" marker-end="url(#methods-leak-head)" />
    <path class="edge" d="M442 40H500V30H526" marker-end="url(#methods-leak-head)" />
    <path class="edge" d="M442 60H500V110H526" marker-end="url(#methods-leak-head)" />
    <text class="edge-label" x="476" y="20">yes</text>
    <text class="edge-label" x="476" y="130">no</text>
    <g class="node node--muted"><rect x="1" y="30" width="180" height="40" rx="8" /><text x="91" y="50">RSS grows</text></g>
    <g class="node node--muted"><rect x="234" y="30" width="206" height="40" rx="8" /><text x="337" y="50">supposed to?</text></g>
    <g class="node node--ok"><rect x="528" y="10" width="230" height="40" rx="8" /><text x="643" y="30">growth: config</text></g>
    <g class="node node--call"><rect x="528" y="90" width="230" height="40" rx="8" /><text x="643" y="110">leak: fix code</text></g>
  </svg>
  <figcaption>Cache warmup and configured buffers look exactly like a leak at first</figcaption>
</figure>

| | Memory leak | Memory growth |
|---|---|---|
| what | memory no longer used but never freed: a bug | memory used as designed, but more than the system can afford |
| fix | change the code, or upgrade to a fixed version | change the configuration, or how the application uses memory |

First ask whether it is *supposed* to do that: check the application's config (cache sizes, buffer pools) and its allocator. Then find the code paths:

| Tool | Notes |
|---|---|
| `memleak` (BCC) | lists allocations not freed during an interval, with their stack traces. It can't tell a leak from growth: you read the code paths. High overhead at high allocation rates |
| allocator profiling | jemalloc and tcmalloc heap profiles, or `heaptrack` for glibc programs |
| runtime tools | heap dumps for Java, Go's `pprof`, and so on |
| `valgrind --tool=memcheck` | exact, but runs the program 20 to 30 times slower: test systems only |

```
# memleak-bpfcc -p 4120 30          # Ubuntu name; /usr/share/bcc/tools/memleak on Fedora
```

## Static performance tuning

Check the configuration at rest:

| Area | Questions |
|---|---|
| capacity | how much RAM? How much are applications configured to use? Which allocators do they use? |
| hardware | memory type and speed (DDR5?), all channels populated, ever tested (`memtester`)? CPU cache and TLB sizes? BIOS settings? |
| topology | NUMA or UMA? Is memory split evenly across sockets? Is the OS NUMA-aware? |
| kernel | huge pages configured and used? Overcommit mode? Other `vm.*` tunables changed? |
| limits | cgroup memory limits, `ulimit` settings? |

## Resource controls

The kernel can cap memory per process (`ulimit`) and per group of processes (cgroups): hard limits, soft limits, swap limits. See [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) for the basics and [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}) for the memory controls.

## Micro-benchmarking

Measure main memory and cache latency and bandwidth to compare systems. For some workloads memory speed matters more than CPU clock rate.

| Tool | Measures |
|---|---|
| `lat_mem_rd` (lmbench) | latency across growing buffer sizes: the steps show each cache level |
| Intel MLC (`mlc`) | latency and bandwidth, idle and loaded, local and remote NUMA |
| STREAM | sustained memory bandwidth |
| `sysbench memory` | a quick read and write throughput test |

## Memory shrinking

A negative experiment to estimate the working set size: give an application less and less memory while you measure its performance and its paging. Where performance falls off a cliff and paging jumps, the working set no longer fits.

With cgroup v2 you can do this gently by lowering `memory.high` step by step and watching `memory.pressure` and major faults. Tools such as Meta's senpai automate exactly that. It still hurts performance by design, so don't run it on production systems you care about.

> **Key idea:** start with monitoring, saturation and the USE method; then characterize who uses memory and why. Before calling it a leak, ask whether the growth is expected.
