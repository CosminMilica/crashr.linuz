---
title: "Tracers & trust"
order: 6
level: observability
summary: "The main Linux tracers and what each is best at, what observing costs, and why you should double-check what tools tell you."
topics: ["perf", "Ftrace", "bpftrace", "overhead"]
takeaways:
  - "Use `perf` for CPU work, Ftrace for kernel code paths, and BCC or bpftrace for the rest."
  - "Overhead is cost times event rate: negligible under 10,000 events/s, real over 100,000."
  - "`ptrace` tools can slow the target 10 to 100 times; a uretprobe can cost more than a fast function."
  - "Cross-check a metric with a second tool or a known load before you trust it."
  - "Missing metrics are the hardest to notice, so start from your questions, not from the metrics you have."
---

## The tracers

All Linux tracers sit on the event sources from [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %}). They differ in how they reach the kernel and what they're good at.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="perf uses the perf_event_open system call. Ftrace is driven through the tracefs files. BCC and bpftrace load BPF programs with the bpf system call. All three kernel interfaces attach to the same event sources: tracepoints, kprobes, uprobes, USDT and PMCs.">
    <defs><marker id="tt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M88 50V98" marker-end="url(#tt-head)" />
    <path class="edge" d="M283 50V98" marker-end="url(#tt-head)" />
    <path class="edge" d="M478 50V98" marker-end="url(#tt-head)" />
    <path class="edge" d="M673 50V98" marker-end="url(#tt-head)" />
    <path class="edge" d="M88 140V188" marker-end="url(#tt-head)" />
    <path class="edge" d="M283 140V188" marker-end="url(#tt-head)" />
    <path class="edge" d="M575 140V188" marker-end="url(#tt-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="175" height="40" rx="8" /><text x="88" y="30">perf</text></g>
    <g class="node node--proc"><rect x="196" y="10" width="175" height="40" rx="8" /><text x="283" y="30">Ftrace</text></g>
    <g class="node node--proc"><rect x="391" y="10" width="175" height="40" rx="8" /><text x="478" y="30">BCC</text></g>
    <g class="node node--proc"><rect x="586" y="10" width="173" height="40" rx="8" /><text x="672" y="30">bpftrace</text></g>
    <g class="node node--call"><rect x="1" y="100" width="175" height="40" rx="8" /><text x="88" y="120">perf_event_open</text></g>
    <g class="node node--call"><rect x="196" y="100" width="175" height="40" rx="8" /><text x="283" y="120">tracefs</text></g>
    <g class="node node--call"><rect x="391" y="100" width="368" height="40" rx="8" /><text x="575" y="120">bpf()</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="758" height="40" rx="8" /><text x="380" y="210">tracepoints  kprobes  uprobes  USDT  PMCs</text></g>
  </svg>
  <figcaption>Blue tools run in user space; the amber interfaces and the sources below are the kernel</figcaption>
</figure>

| Tracer | What it is | Best at |
|---|---|---|
| `perf` | the official Linux profiler, in the kernel source tree | CPU profiles, PMCs; records events to a file for later analysis |
| Ftrace | the built-in kernel tracer, driven through tracefs files (front ends: `trace-cmd`, `perf-tools`) | following kernel code paths; tiny or locked-down systems, since it needs nothing installed |
| BCC | a toolkit of BPF programs with Python front ends | over 100 ready-made tools: `execsnoop`, `biolatency`, `tcplife`, `runqlat` |
| bpftrace | a small language for BPF | one-liners and short custom scripts |
| SystemTap | an older scripting tracer with libraries of probes ("tapsets") | sites that already use it; it can also compile to BPF |
| LTTng | a tracer built to record many events with low overhead | capturing everything now, analyzing later |

A good split: `perf` for CPU work, Ftrace to dig through kernel code, BCC and bpftrace for everything else (memory, filesystems, disks, network, applications). Later sections of this course use them for each resource; the Introduction section showed how BPF works.

## What observing costs

Every tool adds work. Know the rough price before you turn one on in production:

| Method | Cost |
|---|---|
| reading counters (`/proc`, `/sys`, PMC counting) | almost nothing |
| timed sampling (`perf record -F 99`) | small and fixed: you set the rate |
| tracepoint or kprobe (BPF) | about 0.1 µs per event, plus your program |
| kretprobe | about 0.2 µs per event |
| uprobe, USDT when on | about 1 to 2 µs per event (traps into the kernel) |
| `ptrace` (`strace`, `gdb`) | can slow the target 10 to 100 times or more |
| packet capture (`tcpdump`) | per packet CPU, plus disk for every byte saved |

What matters is **cost × rate**. Rough guide for an event source:

| Events per second | Overhead |
|---|---|
| under 10,000 | negligible |
| 10,000 to 100,000 | noticeable, measure it |
| over 100,000 | real; summarize in the kernel, sample, or trace for a few seconds only |

Disk I/O is usually in the first row. Scheduler switches, system calls and memory allocations can be in the last.

> **Note:** a tracer slows what it measures. If you time a fast function with a uretprobe, the probe's own microsecond can be bigger than the function.

## Don't trust tools blindly

Observability tools are software, and software has bugs. So do their man pages. Treat any metric you haven't used before with suspicion until you know what it really counts.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 84" role="img" aria-label="A metric passes through five stages: the kernel counter, the tool that reads it, the collector that ships it, the processing that turns it into charts, and the dashboard. Each stage can add an error: a kernel bug, a wrong man page, bad parsing, wrong units, or missing metrics.">
    <defs><marker id="trust-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 30H154" marker-end="url(#trust-head)" />
    <path class="edge" d="M293 30H310" marker-end="url(#trust-head)" />
    <path class="edge" d="M449 30H466" marker-end="url(#trust-head)" />
    <path class="edge" d="M605 30H622" marker-end="url(#trust-head)" />
    <g class="node node--call"><rect x="1" y="10" width="134" height="40" rx="8" /><text x="68" y="30">counter</text></g>
    <g class="node node--proc"><rect x="157" y="10" width="134" height="40" rx="8" /><text x="224" y="30">tool</text></g>
    <g class="node node--proc"><rect x="313" y="10" width="134" height="40" rx="8" /><text x="380" y="30">collector</text></g>
    <g class="node node--proc"><rect x="469" y="10" width="134" height="40" rx="8" /><text x="536" y="30">processing</text></g>
    <g class="node node--ok"><rect x="625" y="10" width="134" height="40" rx="8" /><text x="692" y="30">dashboard</text></g>
    <text class="edge-label" x="68" y="74">kernel bug</text>
    <text class="edge-label" x="224" y="74">wrong docs</text>
    <text class="edge-label" x="380" y="74">bad parsing</text>
    <text class="edge-label" x="536" y="74">wrong units</text>
    <text class="edge-label" x="692" y="74">gaps unseen</text>
  </svg>
  <figcaption>Every hop between the kernel and your graph is a place for an error</figcaption>
</figure>

| Problem | Example |
|---|---|
| the measurement is wrong | a counter double-counts in some code path |
| the docs are wrong | the man page wasn't updated when the code changed |
| the metric is confusing | the name suggests one thing, it counts another |
| the collector has bugs | a script strips "KB/s" and "MB/s" and mixes the units |
| the math has bugs | averaging averages, a spreadsheet formula off by one row |
| the metric is missing | nobody added one for the part that is slow |

How to check:

1. **Cross-check** two tools that see the same thing, ideally through different sources (say `iostat` from `/proc/diskstats` against `biolatency` from tracepoints).
2. **Apply a known load** (a micro-benchmark that reports its own numbers) and see whether the tools agree.
3. **Build your own** with bpftrace when something looks off: a ten-line script can confirm or refute a metric.

You can't verify everything. Do it when a result is surprising or a decision depends on it, and otherwise remember which numbers you simply trusted.

> **Note:** missing metrics are the hardest problem to notice: no graph looks wrong when there is no graph. Start from the questions you need answered, not from the metrics you happen to have.

> **Key idea:** use `perf` for CPUs, Ftrace for kernel paths and BPF tools for the rest, and weigh cost against event rate before you trace. Then treat every number with healthy doubt until two sources agree.
