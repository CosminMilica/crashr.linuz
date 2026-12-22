---
title: "Digging deeper"
order: 8
level: methods
summary: "Workload characterization, drill-down and latency analysis, event tracing, baselines, static and cache tuning, micro-benchmarks and the performance mantras."
topics: ["workload characterization", "drill-down", "latency analysis", "mantras"]
takeaways:
  - "Characterize the load first: who, why, what and how it changes over time."
  - "Drill down from monitoring to identification to analysis, asking why at least five times."
  - "Latency analysis splits an operation in two and keeps splitting the bigger part, like a binary search on time."
  - "Save a baseline of metrics under normal load, so an unfamiliar number can be compared."
  - "Mantras from best to worst: do not do it, do not do it again, do it less, later, when not looked at, concurrently, more cheaply."
---

## Workload characterization

Look at the **input** to the system, not at how well it copes. A system with no design flaw can still be slow because it gets more load than it can handle. Answer four questions:

| Question | Look for | Linux examples |
|---|---|---|
| **who** causes the load? | PID, user, remote IP | `pidstat 1`, `ss -tn`, `iotop` |
| **why** is it called? | code path, stack trace | `perf record -g`, profilers |
| **what** is it like? | IOPS, throughput, read/write, size, type, and their spread | `iostat -x`, `biosnoop`, application logs |
| **how** does it change over time? | daily or weekly pattern | monitoring history, `sar` |

Check all four even when you think you know the answers. A database team may be sure its only clients are its own web servers, check anyway, and find thousands of unknown addresses: an attack.

- **The biggest wins come from removing unnecessary work**: a thread stuck in a loop, a backup running at peak hours, bad traffic.
- If the work can't go away, **throttle** it with resource controls (for example, limit the backup's CPU and network so production keeps running).
- The result also separates load problems from architecture problems, and feeds realistic benchmarks. Record the distribution, not only the average.

## Drill-down analysis

Start wide, then narrow down step by step, dropping what looks fine and digging into what doesn't, down through the software stack to the hardware if needed. Three stages:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 116" role="img" aria-label="Three stages: monitoring, which records metrics over time and alerts, for example with Prometheus and Grafana; identification, which narrows to a resource on one server with vmstat, iostat, mpstat or USE dashboards; and analysis, which finds the root cause with perf, bpftrace, BCC, strace or Ftrace.">
    <defs><marker id="deeper-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M212 32H276" marker-end="url(#deeper-head)" />
    <path class="edge" d="M482 32H546" marker-end="url(#deeper-head)" />
    <text class="edge-label" x="244" y="22">alert</text>
    <text class="edge-label" x="514" y="22">suspect</text>
    <g class="node node--muted"><rect x="10" y="10" width="200" height="44" rx="8" /><text x="110" y="32">monitoring</text></g>
    <g class="node node--proc"><rect x="278" y="10" width="202" height="44" rx="8" /><text x="379" y="32">identification</text></g>
    <g class="node node--call"><rect x="548" y="10" width="202" height="44" rx="8" /><text x="649" y="32">analysis</text></g>
    <text class="edge-label" x="110" y="80">Prometheus, Grafana</text>
    <text class="edge-label" x="110" y="100">all servers, history</text>
    <text class="edge-label" x="379" y="80">vmstat, iostat, mpstat</text>
    <text class="edge-label" x="379" y="100">one server, dashboards</text>
    <text class="edge-label" x="649" y="80">perf, bpftrace, BCC</text>
    <text class="edge-label" x="649" y="100">strace, Ftrace</text>
  </svg>
  <figcaption>Each stage hands a narrower question to the next</figcaption>
</figure>

- **Monitoring:** agents (exporters) on every host publish metrics; a central system stores, graphs and alerts. It shows long-term patterns that short command-line sessions miss.
- **Identification:** on the suspect server, check CPUs, disks, memory and so on to find the likely bottleneck.
- **Analysis:** trace and profile the suspect area, read source code if needed, and peel off layers until the root cause is found and quantified.

**Five whys:** during analysis, keep asking "why?" and answer with data, at least five times:

1. API responses are slow. Why? They spend most of their time waiting for the database.
2. Why? The database reads from disk far more than last week.
3. Why? Its hot data no longer fits in the page cache.
4. Why? A new report query scans a huge table and pushes the hot pages out.
5. Why? The report was scheduled for business hours by mistake.

## Latency analysis

Take the time of one operation, split it into two parts, then keep splitting the **bigger** part until you reach the root cause. It is a binary search on time:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 360" role="img" aria-label="Splitting a slow query's latency. Query latency splits into on-CPU and off-CPU time; off-CPU is bigger. Off-CPU splits into lock wait and file system I/O; file system I/O is bigger. That splits into cache hits and disk I/O; disk I/O is bigger. Disk I/O splits into queueing and service; service is bigger. Service splits into setup and data transfer; data transfer is the answer.">
    <path class="edge" d="M180 42L90 68M180 42L270 68" />
    <path class="edge" d="M270 104L180 130M270 104L360 130" />
    <path class="edge" d="M360 166L270 192M360 166L450 192" />
    <path class="edge" d="M450 228L360 254M450 228L540 254" />
    <path class="edge" d="M540 290L450 316M540 290L630 316" />
    <g class="node node--proc"><rect x="95" y="6" width="170" height="36" rx="8" /><text x="180" y="24">query latency</text></g>
    <g class="node node--muted"><rect x="10" y="68" width="160" height="36" rx="8" /><text x="90" y="86">on-CPU</text></g>
    <g class="node node--call"><rect x="190" y="68" width="160" height="36" rx="8" /><text x="270" y="86">off-CPU</text></g>
    <g class="node node--muted"><rect x="100" y="130" width="160" height="36" rx="8" /><text x="180" y="148">lock wait</text></g>
    <g class="node node--call"><rect x="280" y="130" width="160" height="36" rx="8" /><text x="360" y="148">file system I/O</text></g>
    <g class="node node--muted"><rect x="190" y="192" width="160" height="36" rx="8" /><text x="270" y="210">cache hits</text></g>
    <g class="node node--call"><rect x="370" y="192" width="160" height="36" rx="8" /><text x="450" y="210">disk I/O</text></g>
    <g class="node node--muted"><rect x="280" y="254" width="160" height="36" rx="8" /><text x="360" y="272">queueing</text></g>
    <g class="node node--call"><rect x="460" y="254" width="160" height="36" rx="8" /><text x="540" y="272">service</text></g>
    <g class="node node--muted"><rect x="370" y="316" width="160" height="36" rx="8" /><text x="450" y="334">setup</text></g>
    <g class="node node--ok"><rect x="550" y="316" width="160" height="36" rx="8" /><text x="630" y="334">data transfer</text></g>
  </svg>
  <figcaption>At every split, follow the larger share of the time (amber)</figcaption>
</figure>

Each step is a question with two answers: is the query time mostly on-CPU or off-CPU? Off-CPU waiting for what? Is the disk time queueing or service? Like drill-down, it goes from the application through libraries and system calls down to the kernel and drivers, but it always measures in time, so each finding comes with its size.

**Method R** is the same idea formalized for Oracle databases: measure where a query's response time goes (from trace events) and fix the biggest part first. It works for any system.

## Event tracing

Metrics are summaries: ops per second, average latency. Sometimes the detail you need is lost in the summary, and you have to look at **individual events**: packets, disk I/Os, system calls, queries.

| Layer | Tool |
|---|---|
| network packets | `tcpdump` (see [Probing the network]({{ site.baseurl }}{% link _modules/10-05-probing.md %})) |
| block device I/O | `biosnoop` (BCC; `biosnoop-bpfcc` on Debian and Ubuntu) |
| system calls | `strace`, `perf trace` (see [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %})) |

```
# biosnoop
TIME(s)     COMM           PID     DISK      T SECTOR      BYTES   LAT(ms)
0.000000    postgres       2310    nvme0n1   R 81920256    8192       0.09
0.000412    postgres       2310    nvme0n1   R 81920272    8192       0.08
0.001907    jbd2/nvme0n1   412     nvme0n1   W 2310144     4096       0.03
0.002211    kworker/u16:2  9811    nvme0n1   W 50331648    131072     1.84
```

For each event, read the **input** (type, direction, size), the **times** (start, end, latency) and the **result** (error status, bytes transferred).

Timestamps let you study **earlier** events too. A latency outlier is often not slow on its own: it waited behind the events queued before it. `tcpdump -ttt` prints the time between packets for exactly this.

## Baseline statistics

You see an unfamiliar number and wonder: is that normal for this server? Answer it ahead of time with a **baseline**:

- Collect the system's metrics under normal load, with a script that runs the observability tools and reads `/proc`, and save the output.
- Do it regularly (daily) and before and after every change, so you can diff.
- Profiles and traces can be part of it, but mind their overhead in production.

Dashboards do this for the metrics they store (some draw last week's line next to today's); a baseline also covers the many metrics nobody graphs. With neither, tools that report averages since boot (the first line of `vmstat 1`, the first report of `iostat`) are a rough fallback.

## Static performance tuning

Check the **configuration** itself, with the system at rest. For each component, ask: does it make sense (not outdated or undersized)? Is it configured for this workload? Did auto-configuration choose well? Is it running degraded after an error?

| Issue | How to spot it |
|---|---|
| NIC negotiated 1 Gbit/s instead of 10 or 25 | `ethtool eth0` |
| failed disk in a RAID set | `cat /proc/mdstat`, controller tools |
| old kernel, OS, application or firmware | `uname -r`, package versions |
| file system nearly full | `df -h` |
| file system record size doesn't match the workload's I/O size | file system settings vs `iostat` request size |
| debug mode left enabled | application config |
| server routing packets by accident | `sysctl net.ipv4.ip_forward` |
| using a service (DNS, auth) from a remote data center | `/etc/resolv.conf`, app config |

These are easy to check; the hard part is remembering to.

## Cache tuning

Systems have caches from the application down to the disk. For each one:

1. **Cache as high in the stack as you can**, close to where the work is done: a hit is cheapest there, and more is known about the data.
2. Check the cache is **enabled and working**.
3. Check its **hit ratio and miss rate**.
4. If its size is dynamic, check its **current size**.
5. **Tune the cache** to the workload, with whatever tunables it has.
6. **Tune the workload** to the cache: remove consumers that waste cache space.

> **Note:** watch for **double caching**: two layers keeping the same data in memory, such as a database buffer pool on top of the page cache.

Also weigh the payoff: fewer misses in a cache whose misses are cheap gains little. Avoiding trips to a much slower tier (CPU L3 misses that go to DRAM, page cache misses that go to disk) gains a lot.

## Micro-benchmarking

A **micro-benchmark** tests one simple, artificial operation; a macro-benchmark simulates a whole real-world workload. With fewer moving parts, micro-benchmarks are easier to run and to understand.

| Target | Vary | Tool |
|---|---|---|
| system call time (`read`, `open`, `fork`) | the call | custom loop, `perf bench` |
| file system reads from cache | read size, 1 byte to 1 MB | `fio` |
| TCP throughput between two hosts | socket buffer size | `iperf3` |

The tool runs the operation as fast as it can, many times, and divides: average time = run time / number of operations. Double-check the result with other observability tools while it runs; benchmarking gets its own section later in the course.

## Performance mantras

A tuning checklist, ordered from the most effective to the least:

| # | Mantra | Example |
|---|---|---|
| 1 | **Don't do it.** | remove unnecessary work |
| 2 | **Do it, but don't do it again.** | cache the result |
| 3 | **Do it less.** | poll or refresh less often |
| 4 | **Do it later.** | write-back caching |
| 5 | **Do it when they're not looking.** | run batch work off-peak |
| 6 | **Do it concurrently.** | go from one thread to many |
| 7 | **Do it more cheaply.** | faster hardware |

> **Key idea:** characterize the load before blaming the system, split latency until the biggest part has a name, and look at single events when summaries hide the cause. When tuning, start with "don't do it".
