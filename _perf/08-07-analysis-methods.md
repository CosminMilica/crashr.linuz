---
title: "Analysis methods"
order: 7
level: file-systems
summary: "Measure file system latency at the right layer, express it as a share of request time, characterize the workload, and check the static setup."
topics: ["latency analysis", "workload characterization", "WSS"]
takeaways:
  - "Start with latency analysis, then monitoring and workload characterization; looking only at `iostat` misses file system problems."
  - "File system latency is bimodal: cache hits in microseconds, disk misses in milliseconds, and the average hides the slow 1%."
  - "Percent time in file system = 100 times blocking file system latency divided by request time."
  - "At 1% of request time the file system and disks are innocent; at 90%, dig into storage."
  - "The working set size decides what a benchmark measures: if it fits in RAM you test the page cache, not the disk."
---

## Where to start

| Method | Type |
|---|---|
| disk analysis | observational |
| latency analysis | observational |
| workload characterization | observational, capacity planning |
| performance monitoring | observational, capacity planning |
| static performance tuning | observational, capacity planning |
| cache tuning | observational, tuning |
| workload separation | tuning |
| micro-benchmarking | experimental |

A good default order: **latency analysis**, then **monitoring**, **workload characterization**, **micro-benchmarking** and **static tuning**. The tools for each are in [Classic tools]({{ site.baseurl }}{% link _perf/08-08-classic-tools.md %}) and [Tracing tools]({{ site.baseurl }}{% link _perf/08-09-tracing-tools.md %}).

## Disk analysis is not enough

The old habit is to skip the file system and look only at the disks (`iostat`), on the theory that disk I/O is where the slowness lives. With small caches and simple file systems that mostly worked. Today it misses whole classes of problems: an application waiting on lock contention inside the file system, on a cache miss that was hidden in an average, or on a synchronous write that looks tiny at the disk. And it raises false alarms, like flush bursts nobody waits for. See [Logical vs physical]({{ site.baseurl }}{% link _perf/08-04-logical-vs-physical.md %}).

## Latency analysis

Measure how long file system operations take, all of them, not only reads and writes (`open`, `stat`, `fsync` too):

```
operation latency = completion time - request time
```

You can measure it at four layers:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 236" role="img" aria-label="Four layers where file system latency can be measured, from top to bottom: the application, using its own metrics; the system call interface, using strace, perf trace or syscall tracepoints; the VFS, using kprobes on vfs functions; and the top of the file system, using ext4dist, ext4slower and similar tools.">
    <defs><marker id="fslat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 46V60" marker-end="url(#fslat-head)" />
    <path class="edge" d="M130 106V120" marker-end="url(#fslat-head)" />
    <path class="edge" d="M130 166V180" marker-end="url(#fslat-head)" />
    <path class="edge" d="M260 26H340M260 84H340M260 144H340M260 204H340" style="stroke-dasharray: 5 4" />
    <g class="node node--proc"><rect x="1" y="6" width="258" height="40" rx="8" /><text x="130" y="26">application</text></g>
    <g class="node node--call"><rect x="1" y="62" width="258" height="44" rx="8" /><text x="130" y="84">system calls</text></g>
    <g class="node node--call"><rect x="1" y="122" width="258" height="44" rx="8" /><text x="130" y="144">VFS</text></g>
    <g class="node node--call"><rect x="1" y="182" width="258" height="44" rx="8" /><text x="130" y="204">file system</text></g>
    <g class="node node--muted"><rect x="342" y="6" width="416" height="40" rx="8" /><text x="550" y="26">app metrics, logs, uprobes</text></g>
    <g class="node node--muted"><rect x="342" y="62" width="416" height="44" rx="8" /><text x="550" y="84">strace, perf trace, syscount</text></g>
    <g class="node node--muted"><rect x="342" y="122" width="416" height="44" rx="8" /><text x="550" y="144">bpftrace kprobe:vfs_*</text></g>
    <g class="node node--muted"><rect x="342" y="182" width="416" height="44" rx="8" /><text x="550" y="204">ext4dist, ext4slower</text></g>
  </svg>
  <figcaption>Higher layers show the application's view, lower layers show only real file system work</figcaption>
</figure>

| Layer | Good | Bad |
|---|---|---|
| **application** | closest to what users feel; can tell whether the wait was in a request or in background work | every application does it differently, if at all |
| **syscalls** | stable, documented, easy to trace | sees sockets, pipes and `/proc` too; one job has many syscalls (`read`, `pread64`, `readv`, `preadv2`, ...) |
| **VFS** | one function per operation for every file system | also sees non-storage file systems unless you filter |
| **top of the file system** | only the file system you care about, with internal details | specific to that file system, and its functions change between kernel versions |

Use what the application already offers first, then OS tools, then dynamic tracing (kprobes, uprobes), which reaches every layer without restarting anything.

### Show the distribution

File system latency is usually **bimodal**: a fast mode of cache hits (microseconds) and a slow mode of disk I/O (hundreds of microseconds to milliseconds). With a 99% hit rate the **average** is dominated by hits and hides the slow 1% completely. Look at histograms, heat maps or per-event lists, then drill down into the slow mode.

### Transaction cost

The question that matters is how much of a request's time is spent waiting on the file system:

```
percent time in file system = 100 × blocking file system latency / request time
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="A 200 millisecond request on one thread: 10 milliseconds on CPU, 70 milliseconds blocked on a file system read, 5 milliseconds on CPU, 110 milliseconds blocked on another file system read, and 5 milliseconds on CPU. 180 of the 200 milliseconds, 90 percent, are file system waits.">
    <path class="edge" d="M30 22V14H730V22" />
    <text class="edge-label" x="380" y="10">request: 200 ms</text>
    <g class="node node--proc"><rect x="30" y="30" width="35" height="40" rx="4" /></g>
    <g class="node node--call"><rect x="65" y="30" width="245" height="40" rx="4" /><text x="187" y="50">fs read 70 ms</text></g>
    <g class="node node--proc"><rect x="310" y="30" width="18" height="40" rx="4" /></g>
    <g class="node node--call"><rect x="328" y="30" width="385" height="40" rx="4" /><text x="520" y="50">fs read 110 ms</text></g>
    <g class="node node--proc"><rect x="713" y="30" width="17" height="40" rx="4" /></g>
    <path class="edge" d="M65 80V88H713V80" />
    <text class="edge-label" x="389" y="108">blocked on the file system: 180 ms = 90%</text>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>on CPU <span class="flow-key flow-key--call"></span>blocked on file system I/O</figcaption>
</figure>

| Result | What it tells you |
|---|---|
| 180 ms of 200 ms (90%) | the file system is the problem; removing its latency could make requests up to 10× faster |
| 2 ms of 200 ms (1%) | the file system and everything below it are innocent: look elsewhere |

Count only time the thread was **blocked**. Non-blocking or asynchronous I/O that overlaps with CPU work costs the request nothing.

## Workload characterization

Describe the load applied, before judging the performance. Basic attributes:

- operation rate and types (reads, writes, opens, stats, fsyncs)
- throughput, I/O size, read/write ratio
- share of synchronous writes
- random versus sequential offsets

Capture peaks and distributions, not just averages: many workloads run in bursts. A description looks like this:

> A product catalog service reads its index files randomly, about 12,000 reads/s of 8 KB, peaking at 30,000 during the morning import. Total operations are 15,000/s including `stat` and `open`, plus a steady 300 synchronous writes/s to its write-ahead log.

### Checklist

| Question | Why |
|---|---|
| cache hit and miss rates? | misses are where the disk latency comes from |
| cache size and usage? dentry and inode cache stats? | is the cache big enough for the working set |
| any non-default tunables? | someone may have "tuned" it already |
| which applications, users and files? which are created and deleted? | find unexpected or unnecessary work |
| errors? | failing calls can be retried in a loop |
| why is the I/O issued (user stack)? | ties I/O to code |
| how much of it is synchronous to the application? | only that part adds latency |
| how are arrivals distributed over time? | bursts cause queues |

Then characterize the **performance** that results: average latency per operation type, outliers, the full distribution, and whether cgroup I/O limits are throttling anything.

Tracing every operation to a log is the ultimate characterization, but at tens of thousands of operations per second the overhead is real. Filter hard, for example to slow operations only.

## Performance monitoring

Two key metrics over time, ideally per operation type: **operation rate** (the load) and **operation latency** (the result). Keep the distribution or at least percentiles, not only the average.

Linux has no standard per-file-system operation counters (NFS has `nfsstat`). Useful stand-ins:

| Source | What it gives |
|---|---|
| `/proc/PID/io` | `rchar`, `wchar`: bytes through read/write syscalls (logical, including sockets); `read_bytes`, `write_bytes`: bytes that reached the storage layer (physical) |
| `/proc/pressure/io` | pressure stall information: share of time tasks were stalled on I/O, system-wide and per cgroup |
| BPF tools and exporters | per-operation counts and latency histograms (`vfsstat`, `ext4dist`) |

## Static performance tuning

Check the configuration, not the load:

- which file systems are mounted and used, with which types and versions
- record size, atime setting, compression, encryption and other options
- cache configuration: maximum sizes, a second-level cache?
- storage devices: how many, which RAID layout
- known bugs in this kernel or file system version
- I/O limits from cgroups

Systems often get repurposed; settings chosen for the old workload stay behind.

## Cache tuning, separation, micro-benchmarks

| Method | Idea |
|---|---|
| **cache tuning** | check hit rates and sizes of the page, dentry and inode caches (and the ARC on ZFS), then tune what the file system allows. See [FS tuning]({{ site.baseurl }}{% link _perf/08-11-fs-tuning.md %}) |
| **workload separation** | give workloads that interfere their own file systems and disks, e.g. a database's log and its data files. Matters most on spinning disks |
| **micro-benchmarking** | test operation types, I/O sizes, random or sequential offsets, sync or async writes, concurrency, `mmap`, cold or warm cache, against a known **working set size** (WSS). See [FS benchmarks]({{ site.baseurl }}{% link _perf/08-10-fs-benchmarks.md %}) |

The working set size decides what you measure: if it fits in RAM you benchmark the page cache, not the disk.

> **Key idea:** start with file system latency, measured where the application feels it, and express it as a share of request time. That number tells you at once whether to dig into storage or look somewhere else.
