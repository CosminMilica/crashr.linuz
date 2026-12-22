---
title: "Meet Ftrace"
order: 1
level: ftrace
summary: "The tracer built into every Linux kernel: profilers that summarize, tracers that record each event, and the files and tools around them."
topics: ["Ftrace", "profilers", "tracers", "available_tracers"]
takeaways:
  - "Ftrace is built into the kernel and driven by files, so `echo` and `cat` are all you need."
  - "Profilers give cheap summaries; tracers print one line per event, so profile first and trace what is rare."
  - "Event tracers (tracepoints, kprobes, uprobes) share Ftrace's files and output."
  - "`available_tracers` lists what your kernel was built with; `nop` switches the current tracer off."
  - "`function_graph` shows a function's children with the time spent in each."
---

## A tracer that is already there

**Ftrace** is the official Linux tracer, part of the kernel since 2.6.27 (2008). It is not one tool but a set of them, all driven by reading and writing files. You need no package and no compiler: a shell with `echo` and `cat` is enough. That makes it the tracer for small embedded systems and locked-down servers where you can't install BCC or bpftrace (compare the tracers in [Tracers & trust]({{ site.baseurl }}{% link _perf/04-06-tracers-and-trust.md %})).

Questions Ftrace answers well:

- How often is a kernel function called, and how long does it take?
- Which code path led to this function?
- Which child functions does this function call, and which one is slow?
- How long were interrupts or preemption switched off?

## Profilers and tracers

`perf` splits its work into subcommands. Ftrace splits it into two kinds of tools:

| Kind | Gives you | Cost |
|---|---|---|
| **profiler** | a summary: counts, times, histograms | low, the kernel only adds numbers |
| **tracer** | one line per event, with time, task and CPU | higher, every event goes to a buffer |

A good habit: profile first to learn how often something happens, then trace only what is rare enough to print.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="Four event sources, the function entry hooks, tracepoints, kprobes and uprobes, feed both the Ftrace profilers and the Ftrace tracers in the kernel. Profilers write counts to trace_stat and hist files; tracers write events to the trace and trace_pipe files. Front ends such as trace-cmd, perf ftrace and perf-tools read and write those files for you.">
    <defs><marker id="meetft-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="76" y="14">sources</text>
    <text class="edge-label" x="275" y="14">Ftrace</text>
    <text class="edge-label" x="500" y="14">tracefs files</text>
    <text class="edge-label" x="694" y="14">front ends</text>
    <path class="edge" d="M151 46H176M151 100H176M151 154H176M151 208H176M176 46V208" />
    <path class="edge" d="M176 73H198" marker-end="url(#meetft-head)" />
    <path class="edge" d="M176 181H198" marker-end="url(#meetft-head)" />
    <path class="edge" d="M351 73H408" marker-end="url(#meetft-head)" />
    <path class="edge" d="M351 181H408" marker-end="url(#meetft-head)" />
    <path class="edge" d="M591 73H628" marker-end="url(#meetft-head)" />
    <path class="edge" d="M591 181H628" marker-end="url(#meetft-head)" />
    <text class="edge-label" x="380" y="63">counts</text>
    <text class="edge-label" x="380" y="171">events</text>
    <g class="node node--muted"><rect x="1" y="26" width="150" height="40" rx="8" /><text x="76" y="46">function entry</text></g>
    <g class="node node--muted"><rect x="1" y="80" width="150" height="40" rx="8" /><text x="76" y="100">tracepoints</text></g>
    <g class="node node--muted"><rect x="1" y="134" width="150" height="40" rx="8" /><text x="76" y="154">kprobes</text></g>
    <g class="node node--muted"><rect x="1" y="188" width="150" height="40" rx="8" /><text x="76" y="208">uprobes</text></g>
    <g class="node node--call"><rect x="200" y="53" width="150" height="40" rx="8" /><text x="275" y="73">profilers</text></g>
    <g class="node node--call"><rect x="200" y="161" width="150" height="40" rx="8" /><text x="275" y="181">tracers</text></g>
    <g class="node node--ok"><rect x="410" y="53" width="180" height="40" rx="8" /><text x="500" y="73">trace_stat, hist</text></g>
    <g class="node node--ok"><rect x="410" y="161" width="180" height="40" rx="8" /><text x="500" y="181">trace, trace_pipe</text></g>
    <g class="node node--proc"><rect x="630" y="53" width="129" height="148" rx="8" /><text x="694" y="96">trace-cmd</text><text x="694" y="127">perf ftrace</text><text x="694" y="158">perf-tools</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--call"></span>kernel <span class="flow-key flow-key--proc"></span>user space: everything meets in the tracefs files</figcaption>
</figure>

### The profilers

| Profiler | What it summarizes | Module |
|---|---|---|
| function profiler | calls and time per kernel function | [Counting functions]({{ site.baseurl }}{% link _perf/14-03-function-profiler.md %}) |
| kprobe profiler | hits per kprobe event | [kprobe events]({{ site.baseurl }}{% link _perf/14-06-kprobe-events.md %}) |
| uprobe profiler | hits per uprobe event | [uprobe events]({{ site.baseurl }}{% link _perf/14-07-uprobe-events.md %}) |
| hist triggers | custom histograms on any event | later in this section |

### The tracers

The names in code font are what you write into the `current_tracer` file. The other three rows are **event tracers**: tracepoints, kprobes and uprobes are not Ftrace tracers strictly, but they share its files and output, so they live here too.

| Tracer | Records | Module |
|---|---|---|
| `function` | every call to the kernel functions you pick | [Tracing functions]({{ site.baseurl }}{% link _perf/14-04-function-tracer.md %}) |
| tracepoints | static kernel events | [Tracepoint events]({{ site.baseurl }}{% link _perf/14-05-tracepoint-events.md %}) |
| kprobes | any kernel function, with arguments and return values | [kprobe events]({{ site.baseurl }}{% link _perf/14-06-kprobe-events.md %}) |
| uprobes | any user-space function | [uprobe events]({{ site.baseurl }}{% link _perf/14-07-uprobe-events.md %}) |
| `function_graph` | calls and returns as an indented tree, with durations | later in this section |
| `hwlat` | gaps caused by the hardware or firmware (SMIs) | later in this section |
| `osnoise`, `timerlat` | OS noise and timer wakeup latency per CPU (Linux 5.14+) | |
| `wakeup`, `wakeup_rt`, `wakeup_dl` | worst wakeup-to-run latency | |
| `irqsoff`, `preemptoff`, `preemptirqsoff` | longest stretch with interrupts or preemption off | |
| `blk` | block I/O, used by `blktrace` | |
| `mmiotrace` | a driver's accesses to device memory | |
| `nop` | nothing: writing it switches the current tracer off | |

Your kernel lists what it was built with:

```
# cat /sys/kernel/tracing/available_tracers
timerlat osnoise hwlat blk mmiotrace function_graph wakeup_dl wakeup_rt wakeup function nop
```

> **Note:** `irqsoff`, `preemptoff` and `preemptirqsoff` need extra kernel options (`CONFIG_IRQSOFF_TRACER`, `CONFIG_PREEMPT_TRACER`) that most distribution kernels leave off, because they add cost even when unused.

## A first taste

The `function_graph` tracer shows what a function does inside, with the time spent in each child:

```
# cd /sys/kernel/tracing
# echo vfs_read > set_graph_function
# echo function_graph > current_tracer
# head -15 trace
# tracer: function_graph
#
# CPU  DURATION                  FUNCTION CALLS
# |     |   |                     |   |   |   |
 3)               |  vfs_read() {
 3)               |    rw_verify_area() {
 3)               |      security_file_permission() {
 3)   0.381 us    |        apparmor_file_permission();
 3)   1.092 us    |      }
 3)   1.754 us    |    }
 3)               |    ext4_file_read_iter() {
 3)               |      generic_file_read_iter() {
 3)               |        filemap_read() {
 3)   0.298 us    |          __cond_resched();
 3)   0.517 us    |          filemap_get_pages();
# echo nop > current_tracer
# echo > set_graph_function
```

The first column is the CPU, the second the time spent in each function (`us` is microseconds). The full tracer comes later in this section; first you need the files it is driven by.

## How this section is built

| Part | Modules |
|---|---|
| the interface | [tracefs files]({{ site.baseurl }}{% link _perf/14-02-tracefs.md %}) |
| kernel functions | [Counting functions]({{ site.baseurl }}{% link _perf/14-03-function-profiler.md %}), [Tracing functions]({{ site.baseurl }}{% link _perf/14-04-function-tracer.md %}) |
| events | [Tracepoint events]({{ site.baseurl }}{% link _perf/14-05-tracepoint-events.md %}), [kprobe events]({{ site.baseurl }}{% link _perf/14-06-kprobe-events.md %}), [uprobe events]({{ site.baseurl }}{% link _perf/14-07-uprobe-events.md %}) |
| more tracers and profilers | `function_graph`, `hwlat`, hist triggers (later in this section) |
| front ends | `trace-cmd`, `perf ftrace`, perf-tools (later in this section) |

If you only want ready-made tools, skip to perf-tools: `funccount`, `funcgraph`, `kprobe` and friends wrap everything here in one command each. The kernel's own reference is `Documentation/trace/ftrace.rst`.

> **Key idea:** Ftrace is a kit of profilers (cheap summaries) and tracers (per-event detail) built into the kernel and driven through files. Profile first to learn the rate, then trace what is rare enough to print.
