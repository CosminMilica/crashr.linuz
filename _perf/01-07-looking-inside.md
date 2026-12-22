---
title: "Looking inside"
order: 7
level: introduction
summary: "Observability: counters and metrics, CPU profiles and flame graphs, tracing with static and dynamic probes, and BPF."
topics: ["perf", "flame graphs", "tracepoints", "BPF"]
takeaways:
  - "Observability tools only read what the system already does; benchmarks add load, so start with observability in production."
  - "Counters give totals, profiling samples at a fixed rate, and tracing records every event."
  - "In a flame graph, width is time on CPU and the order left to right is by name, not time."
  - "Prefer a tracepoint to a kprobe; kprobes can break when the kernel changes."
  - "BPF runs small programs in the kernel and keeps summaries in maps, so overhead stays low in production."
---

## Watch before you poke

**Observability** means understanding a system by watching it. Observability tools read what the system already does; they don't add work. **Benchmarks** are not observability tools: they run an experiment by putting load on the system (see [Benchmarks]({{ site.baseurl }}{% link _perf/01-08-benchmarks.md %})).

- **In production**, start with observability tools. A benchmark competes with real users for the same resources.
- **On an idle test system**, you can start with benchmarks to learn what the hardware can do.

There are three families of observability tools:

| Family | How it collects data | Overhead | Examples |
|---|---|---|---|
| Counters | the kernel and applications keep running totals | almost none | `vmstat`, `iostat`, `sar`, `/proc` |
| Profiling | takes samples at a fixed rate | low, set by the rate | `perf record`, BCC `profile` |
| Tracing | records every event of a kind | low to high, depends on event rate | `strace`, `tcpdump`, `bpftrace` |

## Counters, statistics and metrics

The kernel and applications count things as they go: operations, bytes, errors, time spent. These **counters** are plain integers in the code, and most only ever go up. A tool reads them twice and divides by the time in between to get a rate.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="Counters are read and computed into statistics. Some statistics are selected and stored as metrics. Metrics that cross a threshold raise alerts.">
    <defs><marker id="obs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 55H205" marker-end="url(#obs-head)" />
    <path class="edge" d="M347 55H411" marker-end="url(#obs-head)" />
    <path class="edge" d="M553 55H617" marker-end="url(#obs-head)" />
    <text class="edge-label" x="174" y="20">compute</text>
    <text class="edge-label" x="380" y="20">select, store</text>
    <text class="edge-label" x="586" y="20">threshold</text>
    <g class="node node--muted"><rect x="1" y="35" width="140" height="40" rx="8" /><text x="71" y="55">counters</text></g>
    <g class="node node--proc"><rect x="207" y="35" width="140" height="40" rx="8" /><text x="277" y="55">statistics</text></g>
    <g class="node node--proc"><rect x="413" y="35" width="140" height="40" rx="8" /><text x="483" y="55">metrics</text></g>
    <g class="node node--call"><rect x="619" y="35" width="140" height="40" rx="8" /><text x="689" y="55">alerts</text></g>
  </svg>
  <figcaption>From raw counts to a page in the night</figcaption>
</figure>

| Term | Meaning | Example |
|---|---|---|
| **Counter** | a running total kept by the software | disk reads since boot |
| **Statistic** | a value computed from counters | reads per second, average, 99th percentile |
| **Metric** | a statistic chosen to watch a target, recorded over time | disk reads/s per server, every 15 s |
| **Alert** | a notification when a metric crosses a limit | page someone when reads/s stays above 5000 |

In practice people use these words loosely, and alerts can come from any layer.

`vmstat` turns kernel counters from `/proc` into system-wide statistics. On a 16-CPU web server:

```
$ vmstat 1 4
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
11  0      0 2817364 120548 9413220    0    0    14    52 2310 4102 41  6 52  1  0
 9  0      0 2816980 120548 9413300    0    0     0   212 18650 31220 44  7 48  1  0
12  1      0 2815012 120552 9413388    0    0     0    96 19102 32850 46  6 47  1  0
10  0      0 2815460 120552 9413390    0    0     0    44 18877 32014 45  6 48  1  0
```

CPU use is `us` + `sy`, about 51%. The first line is an average since boot; read the lines after it. The columns are explained in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

Monitoring systems (Prometheus with Grafana, for example) record metrics over time and draw them as graphs. Graphs help with capacity planning and often solve problems on their own: if latency jumped at 14:05 and a deploy went out at 14:04, roll it back. Often, though, a metric only says *where* (the CPUs are busy) and not *why*. For the why, profile or trace.

## Profiling

**Profiling** here means **sampling**: take a measurement every so often and build a rough picture from the samples. The classic target is the CPU: many times a second, record which code path each CPU is running.

```
# perf record -F 99 -a -g -- sleep 30     # 99 samples/s on every CPU, with stacks, for 30 s
# perf report --stdio                     # text summary of the hottest code paths
```

The best way to read a CPU profile is a **flame graph**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 244" role="img" aria-label="A small flame graph. main is the full width at the bottom. Above it handle_request takes most of the width and gc the rest. Above handle_request are parse_json and db_query; above parse_json is malloc. Above db_query are the kernel functions write and read, and above write is tcp_sendmsg. Above gc is mark_sweep.">
    <g class="node node--call"><rect x="214" y="28" width="140" height="34" rx="4" /><text x="284" y="45">tcp_sendmsg</text></g>
    <g class="node node--proc"><rect x="10" y="66" width="120" height="34" rx="4" /><text x="70" y="83">malloc</text></g>
    <g class="node node--call"><rect x="214" y="66" width="140" height="34" rx="4" /><text x="284" y="83">write</text></g>
    <g class="node node--call"><rect x="358" y="66" width="132" height="34" rx="4" /><text x="424" y="83">read</text></g>
    <g class="node node--proc"><rect x="10" y="104" width="200" height="34" rx="4" /><text x="110" y="121">parse_json</text></g>
    <g class="node node--proc"><rect x="214" y="104" width="276" height="34" rx="4" /><text x="352" y="121">db_query</text></g>
    <g class="node node--proc"><rect x="494" y="104" width="150" height="34" rx="4" /><text x="569" y="121">mark_sweep</text></g>
    <g class="node node--proc"><rect x="10" y="142" width="480" height="34" rx="4" /><text x="250" y="159">handle_request</text></g>
    <g class="node node--proc"><rect x="494" y="142" width="216" height="34" rx="4" /><text x="602" y="159">gc</text></g>
    <g class="node node--proc"><rect x="10" y="180" width="700" height="34" rx="4" /><text x="360" y="197">main</text></g>
    <text class="edge-label" x="360" y="236">width = share of CPU samples; each box sits on the function that called it</text>
  </svg>
  <figcaption>Blue boxes are application code, amber boxes are kernel code</figcaption>
</figure>

| Part | Meaning |
|---|---|
| a box | one function |
| width | how often it was on CPU (itself or what it called) |
| vertical axis | the call stack: callers below, callees above |
| left to right | sorted by name, **not** time |
| top edge of a box | time spent in that function itself |

Look for the widest boxes. Flame graphs show more than CPU problems, because other problems leave CPU traces too:

- lock contention: wide boxes in spin-lock functions
- memory problems: lots of time in `malloc()` and the paths that call it
- a bad network setting: time in a slow or legacy kernel path

To draw one from `perf` data, use the scripts from github.com/brendangregg/FlameGraph:

```
# perf script > out.stacks
$ ./stackcollapse-perf.pl out.stacks | ./flamegraph.pl > cpu.svg
```

> **Note:** broken or one-frame stacks usually mean the code was built without frame pointers. Fedora 38+ and Ubuntu 24.04+ build their packages with frame pointers; for your own code, compile with `-fno-omit-frame-pointer`.

## Tracing

**Tracing** records events one by one. The data is saved for later or summarized on the fly.

| Kind | Tools | Sees |
|---|---|---|
| Special purpose | `strace` | system calls of one process |
| | `tcpdump` | network packets |
| General purpose | Ftrace, `perf` | any kernel event, built into the kernel |
| | BCC, bpftrace | any kernel or user event, programmable with BPF |

You met `strace` in [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}).

> **Note:** `strace` can slow its target a lot, because it stops the process at every system call. The BPF tools below summarize in the kernel and cost far less.

General-purpose tracers get their events from two kinds of instrumentation: static and dynamic.

## Static instrumentation

**Static** probes are points written into the source code by its developers. They have stable names and arguments.

| Name | Where | Examples |
|---|---|---|
| **tracepoints** | the Linux kernel; there are thousands | `syscalls:sys_enter_openat`, `sched:sched_switch`, `block:block_rq_issue` |
| **USDT** (user statically defined tracing) | applications and libraries | libc, the JVM, PostgreSQL, Node.js |

```
# bpftrace -l 'tracepoint:sched:*'       # list scheduler tracepoints
# perf list tracepoint                   # all tracepoints, with perf
```

`execsnoop` uses the tracepoint for the `execve()` system call to print every new process. Here it catches a backup cron job:

```
# execsnoop-bpfcc
PCOMM            PID     PPID    RET ARGS
sh               48211   48190     0 /bin/sh -c /usr/local/bin/backup.sh
backup.sh        48212   48211     0 /usr/local/bin/backup.sh
date             48213   48212     0 /usr/bin/date +%F
tar              48214   48212     0 /usr/bin/tar czf /backup/www-2026-12-21.tgz /var/www
gzip             48215   48214     0 /usr/bin/gzip
```

Processes that live for a few milliseconds come and go between `top` refreshes, so `top` never shows them. Hundreds of them per second can still eat a lot of CPU; `execsnoop` makes them visible.

## Dynamic instrumentation

**Dynamic** probes are created while the software runs. The tracer patches the instructions in memory at the point you choose, runs a small routine there, and lets the program carry on. It is like a debugger breakpoint that doesn't stop the program.

Counters and tracepoints are lights the developers put where they thought you would need them. Dynamic instrumentation is a torch you can point at any function.

| | Static | Dynamic |
|---|---|---|
| Kernel | tracepoints | **kprobes** (function entry), kretprobes (return) |
| User space | USDT probes | **uprobes**, uretprobes |
| Where | only where developers added them | almost any function |
| Stable across versions | yes | no: functions get renamed, changed or inlined |

```
# bpftrace -e 'kprobe:vfs_read { @[comm] = count(); }'                        # who calls vfs_read
# bpftrace -e 'uretprobe:/bin/bash:readline { printf("%s\n", str(retval)); }'  # lines typed into bash
```

> **Note:** prefer a tracepoint when one exists. A tool built on kprobes may break on the next kernel version.

## BPF

**BPF** lets you load small programs into the kernel and run them safely when an event fires. It began as the Berkeley Packet Filter, used to make `tcpdump` filters fast, and was extended into a general-purpose engine (hence "extended BPF", **eBPF**). Both names are in use today; they mean the same thing.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 300" role="img" aria-label="In user space, a BCC or bpftrace tool loads a BPF program into the kernel. The kernel verifier checks it, then it is attached to an event. When tracepoints or probes fire, the program runs and updates BPF maps. The tool reads the maps and prints the result.">
    <defs><marker id="bpf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="10" width="760" height="80" rx="10" />
    <rect class="band" x="0" y="110" width="760" height="180" rx="10" />
    <text class="band-label" x="16" y="50">User space</text>
    <text class="band-label" x="16" y="200">Kernel</text>
    <path class="edge" d="M250 70V128" marker-end="url(#bpf-head)" />
    <path class="edge" d="M250 170V228" marker-end="url(#bpf-head)" />
    <path class="edge" d="M518 250H352" marker-end="url(#bpf-head)" />
    <path class="edge" d="M350 236L518 162" marker-end="url(#bpf-head)" />
    <path class="edge" d="M620 128V50H352" marker-end="url(#bpf-head)" />
    <text class="edge-label" x="282" y="104">load</text>
    <text class="edge-label" x="290" y="204">attach</text>
    <text class="edge-label" x="435" y="270">event fires</text>
    <text class="edge-label" x="400" y="186">update</text>
    <text class="edge-label" x="660" y="100">read</text>
    <g class="node node--proc"><rect x="150" y="30" width="200" height="40" rx="8" /><text x="250" y="50">bcc / bpftrace</text></g>
    <g class="node node--call"><rect x="150" y="130" width="200" height="40" rx="8" /><text x="250" y="150">verifier</text></g>
    <g class="node node--call"><rect x="150" y="230" width="200" height="40" rx="8" /><text x="250" y="250">BPF program</text></g>
    <g class="node node--call"><rect x="520" y="130" width="200" height="40" rx="8" /><text x="620" y="150">BPF maps</text></g>
    <g class="node node--muted"><rect x="520" y="230" width="200" height="40" rx="8" /><text x="620" y="250">tracepoints, probes</text></g>
  </svg>
  <figcaption>The verifier rejects any program that could crash or hang the kernel</figcaption>
</figure>

Summaries such as counts and histograms are built inside the kernel in **maps**, so only the result is copied to user space. That keeps the overhead low enough for production.

| Front end | Best for | Install |
|---|---|---|
| **BCC** | ready-made tools (`execsnoop`, `biolatency`, `opensnoop`, `profile`, ...) | Debian/Ubuntu: `bpfcc-tools`, run as `execsnoop-bpfcc`; Fedora/RHEL: `bcc-tools`, in `/usr/share/bcc/tools/` |
| **bpftrace** | one-liners and short scripts of your own | package `bpftrace` |

`perf` and Ftrace are tracers too, built into the kernel source, with some of the same abilities.

> **Key idea:** counters and metrics tell you where to look, profiles show where the CPU time goes, and tracing records individual events. With BPF you can trace almost any point in the kernel or an application, safely, in production.
