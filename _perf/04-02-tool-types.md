---
title: "Tool types"
order: 2
level: observability
summary: "Sort tools by what they read (counters or events) and what they see (the whole system or one process), and know what monitoring adds."
topics: ["counters", "profiling", "tracing", "monitoring"]
takeaways:
  - "Ask of any tool: counters or events, whole system or one process."
  - "Counters are always on and nearly free; read count and total time twice and subtract for rate and average latency."
  - "Profile at 99 Hz, not 100, so the timer does not tick in step with the workload."
  - "Tracers catch every event, so cost grows with event rate; `strace` and `gdb` stop the target at each one."
  - "Dashboards graph the same counters `vmstat` and `iostat` print."
---

## Two questions about any tool

Ask two things about any observability tool: does it read **counters** or watch **events**, and does it see the **whole system** or **one process**?

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 300" role="img" aria-label="A two by two grid. System-wide counter tools: vmstat, mpstat, iostat, nstat, sar. System-wide event tools: perf, Ftrace, BCC, bpftrace, tcpdump. Per-process counter tools: ps, top, pmap, pidstat. Per-process event tools: strace, gdb, and perf with a PID filter.">
    <rect class="band" x="0" y="40" width="720" height="120" rx="10" />
    <rect class="band" x="0" y="170" width="720" height="120" rx="10" />
    <text class="band-label" x="16" y="100">System-wide</text>
    <text class="band-label" x="16" y="230">Per process</text>
    <text class="edge-label" x="280" y="24">counters: always on</text>
    <text class="edge-label" x="570" y="24">events: on demand</text>
    <g class="node node--ok"><rect x="150" y="52" width="260" height="96" rx="8" /><text x="280" y="76">vmstat  mpstat</text><text x="280" y="100">iostat  nstat</text><text x="280" y="124">sar</text></g>
    <g class="node node--call"><rect x="440" y="52" width="260" height="96" rx="8" /><text x="570" y="76">perf  Ftrace</text><text x="570" y="100">BCC  bpftrace</text><text x="570" y="124">tcpdump</text></g>
    <g class="node node--ok"><rect x="150" y="182" width="260" height="96" rx="8" /><text x="280" y="212">ps  top</text><text x="280" y="248">pmap  pidstat</text></g>
    <g class="node node--call"><rect x="440" y="182" width="260" height="96" rx="8" /><text x="570" y="212">strace  gdb</text><text x="570" y="248">perf -p PID</text></g>
  </svg>
  <figcaption>Counter tools cost almost nothing; event tools cost something per event</figcaption>
</figure>

The lines blur: `top` prints a system-wide summary above its process list, and most system-wide event tools take `-p PID` to focus on one process. Event tools come in two kinds: **profilers** take samples, **tracers** record every event.

## Fixed counters

The kernel keeps counters as plain integers it bumps when something happens: a packet arrives, a disk I/O is issued, an interrupt fires. They are always on, so reading them is close to free.

Often the kernel keeps them in pairs, a **count** and a **total time**. Read both twice, one second apart, and subtract:

| From the deltas | You get |
|---|---|
| count₂ − count₁ | events per second |
| (time₂ − time₁) / (count₂ − count₁) | average latency per event |

Most counter tools take an **interval** and a **count**:

```
$ vmstat 1 3
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
 2  0      0 5302188 204616 8846120    0    0     9    41  512  890  7  2 91  0  0
 3  0      0 5301420 204616 8846204    0    0     0   156 6120 9874 22  4 74  0  0
 2  0      0 5300916 204624 8846210    0    0     0    88 5893 9512 21  4 75  0  0
```

The first line mostly averages everything since boot (the memory columns are current); the lines after it are the live intervals. Columns are explained in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

| Scope | Tools | Data from |
|---|---|---|
| System-wide | `vmstat`, `mpstat` (per CPU), `iostat` (per disk), `nstat` (TCP/IP), `sar` | `/proc`, `/sys` |
| Per process | `ps`, `top`, `pmap` (memory map), `pidstat` | `/proc/PID/` |

Any user can usually run these; root isn't needed. See [top]({{ site.baseurl }}{% link _modules/08-01-top.md %}) for reading the process view.

## Profiling

A **profiler** takes snapshots of the target and builds a picture from them. The usual target is the CPU: a timer fires on every CPU, say 99 times a second, and the profiler records the running stack each time.

- **99 Hz, not 100 Hz**: a round rate can tick in step with something periodic in the workload and over- or undercount it.
- Profiles can also be driven by hardware events (every N cache misses) to show which code causes them.
- **Overhead** is predictable: you choose the rate, so you choose the cost.

| Scope | Profilers |
|---|---|
| System-wide (can also target one PID) | `perf record`, BCC `profile`, Intel VTune |
| One program | `gprof` (`gcc -pg`), valgrind's `cachegrind`, language profilers such as Java Flight Recorder or `py-spy` |

## Tracing

A **tracer** instruments **every** event of a kind, then prints each one, saves it or summarizes it. That is more complete than sampling, and can cost more: the cost grows with the event rate, and it can skew the timings you are measuring. Turn it on only when you need it. Logs are tracing too: a slow trickle of events (errors, warnings) that is always on.

| Scope | Tracers |
|---|---|
| System-wide | `tcpdump` (packets), `perf`, `perf trace` (system calls), Ftrace, BCC tools like `execsnoop` and `biosnoop`, bpftrace |
| One process | `strace` (system calls), `gdb` (debugger) |

> **Note:** `strace` and `gdb` stop the target at each event, which can slow it many times over. On production systems prefer `perf trace` or a BPF tool filtered to the PID. See [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}) for `strace` basics.

## Monitoring

Monitoring keeps recording, all the time, so the data is there when you need it later. It is mostly counters.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 160" role="img" aria-label="Agents on three hosts send their metrics to a metrics database. A dashboard reads the database and draws graphs.">
    <defs><marker id="types-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 30L288 70" marker-end="url(#types-head)" />
    <path class="edge" d="M181 80H288" marker-end="url(#types-head)" />
    <path class="edge" d="M181 130L288 90" marker-end="url(#types-head)" />
    <path class="edge" d="M470 80H548" marker-end="url(#types-head)" />
    <text class="edge-label" x="509" y="70">query</text>
    <g class="node node--muted"><rect x="1" y="10" width="178" height="40" rx="8" /><text x="90" y="30">host 1: agent</text></g>
    <g class="node node--muted"><rect x="1" y="60" width="178" height="40" rx="8" /><text x="90" y="80">host 2: agent</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="178" height="40" rx="8" /><text x="90" y="130">host 3: agent</text></g>
    <g class="node node--proc"><rect x="290" y="60" width="178" height="40" rx="8" /><text x="379" y="80">metrics DB</text></g>
    <g class="node node--ok"><rect x="550" y="60" width="168" height="40" rx="8" /><text x="634" y="80">dashboard</text></g>
  </svg>
  <figcaption>For example: node_exporter agents, Prometheus as the database, Grafana for dashboards</figcaption>
</figure>

| Approach | What it is |
|---|---|
| `sar` | the classic single-host recorder: saves system counters every few minutes (see [sar]({{ site.baseurl }}{% link _perf/04-05-sar.md %})) |
| SNMP | old network-management protocol; basic OS metrics, little for modern apps |
| Agents | a small program per host, also called an **exporter** or plugin: Prometheus exporters, Performance Co-Pilot (PCP), collectd. App-specific agents (MySQL, nginx, Redis) add request metrics the kernel can't see |

Whatever the product, the system metrics it graphs are the same counters `vmstat` and `iostat` print. Learn the command-line tools and you can read any dashboard.

> **Note:** agents that run a tool and parse its text output waste CPU and break when the format changes. Good agents read the kernel interfaces directly.

> **Key idea:** counters are free and always on; profilers sample at a rate you pick; tracers catch every event and cost per event. Monitoring just records counters over time.
