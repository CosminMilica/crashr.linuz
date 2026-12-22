---
title: "Tracing functions"
order: 4
level: ftrace
summary: "The function tracer: one line per kernel function call with task, CPU and timestamp, read from trace or trace_pipe, with stack traces on demand."
topics: ["function tracer", "trace", "trace_pipe", "options/"]
takeaways:
  - "The function tracer writes one line per call, so measure the rate with the profiler first."
  - "Under about 1,000 calls a second is fine in production; above that, trace short bursts or profile instead."
  - "`trace` is a snapshot you can reread; `trace_pipe` is a live stream that consumes what it reads."
  - "If `entries-written` exceeds `entries-in-buffer`, the buffer wrapped; raise `buffer_size_kb` (per CPU)."
  - "`options/func_stack_trace` shows why a function ran; set the filter first or the system may become unusable."
---

## Per-call detail

The **function tracer** uses the same hooks as the profiler from [Counting functions]({{ site.baseurl }}{% link _perf/14-03-function-profiler.md %}), but instead of adding up it writes one line per call: which task, which CPU, when, and who called the function. That shows sequences and timing patterns that totals hide.

Each line costs far more than a counter bump, so pick the functions with care:

| Calls per second | Tracing them |
|---|---|
| under about 1,000 | fine, even in production |
| thousands to tens of thousands | short bursts, write to a file |
| more | profile them instead |

Measure the rate first with the function profiler.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 184" role="img" aria-label="set_ftrace_filter picks the functions, and writing function to current_tracer starts the function tracer. The tracer writes events into a ring buffer, one per CPU. Reading the trace file returns a copy and the events stay in the buffer. Reading trace_pipe streams the events and removes them from the buffer.">
    <defs><marker id="ftrc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M177 30H248" marker-end="url(#ftrc-head)" />
    <path class="edge" d="M410 30H478" marker-end="url(#ftrc-head)" />
    <path class="edge" d="M81 110V80H330V52" marker-end="url(#ftrc-head)" />
    <path class="edge" d="M555 50V80H435V108" marker-end="url(#ftrc-head)" />
    <path class="edge" d="M555 80H665V108" marker-end="url(#ftrc-head)" />
    <text class="edge-label" x="213" y="20">picks</text>
    <text class="edge-label" x="444" y="20">writes</text>
    <text class="edge-label" x="205" y="72">echo function</text>
    <g class="node node--muted"><rect x="1" y="10" width="176" height="40" rx="8" /><text x="89" y="30">set_ftrace_filter</text></g>
    <g class="node node--call"><rect x="250" y="10" width="160" height="40" rx="8" /><text x="330" y="30">function tracer</text></g>
    <g class="node node--call"><rect x="480" y="10" width="150" height="40" rx="8" /><text x="555" y="30">ring buffer</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="160" height="40" rx="8" /><text x="81" y="130">current_tracer</text></g>
    <g class="node node--ok"><rect x="360" y="110" width="150" height="40" rx="8" /><text x="435" y="130">trace</text></g>
    <g class="node node--ok"><rect x="590" y="110" width="150" height="40" rx="8" /><text x="665" y="130">trace_pipe</text></g>
    <text class="edge-label" x="435" y="174">copy, events stay</text>
    <text class="edge-label" x="665" y="174">stream, events removed</text>
  </svg>
  <figcaption>Two ways to read the same per-CPU ring buffer</figcaption>
</figure>

## Using trace

Trace every kernel function whose name ends in `sleep` for ten seconds, save the result, then switch everything off:

```
# cd /sys/kernel/tracing
# cat current_tracer
nop
# echo '*sleep' > set_ftrace_filter
# echo function > current_tracer
# sleep 10
# cat trace > /tmp/sleep.trace
# echo nop > current_tracer
# echo > set_ftrace_filter
```

`tracing_on` is normally already `1`; if a previous session left it at `0`, nothing is recorded. The saved file starts with a header:

```
# tracer: function
#
# entries-in-buffer/entries-written: 52/52   #P:8
#
#                                _-----=> irqs-off/BH-disabled
#                               / _----=> need-resched
#                              | / _---=> hardirq/softirq
#                              || / _--=> preempt-depth
#                              ||| / _-=> migrate-disable
#                              |||| /     delay
#           TASK-PID     CPU#  |||||  TIMESTAMP  FUNCTION
#              | |         |   |||||     |         |
            cron-640     [001] ..... 7329.402011: __x64_sys_clock_nanosleep <-x64_sys_call
            cron-640     [001] ..... 7329.402013: common_nsleep <-__x64_sys_clock_nanosleep
            cron-640     [001] ..... 7329.402013: hrtimer_nanosleep <-common_nsleep
            cron-640     [001] ..... 7329.402014: do_nanosleep <-hrtimer_nanosleep
           sleep-5120    [002] ..... 7331.402118: __x64_sys_clock_nanosleep <-x64_sys_call
           sleep-5120    [002] ..... 7331.402121: common_nsleep <-__x64_sys_clock_nanosleep
           sleep-5120    [002] ..... 7331.402121: hrtimer_nanosleep <-common_nsleep
           sleep-5120    [002] ..... 7331.402122: do_nanosleep <-hrtimer_nanosleep
...
```

`entries-in-buffer/entries-written` tells you whether events were lost: if the second number is larger, the buffer wrapped and the oldest events were overwritten. `#P:8` is the number of CPUs. The `sleep 10` command itself shows up, since it sleeps too.

Each event line splits into:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>sleep-5120</code><small>task-PID</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>[002]</code><small>CPU</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--plain"><code>.....</code><small>flags</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>7331.402122:</code><small>seconds</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>do_nanosleep</code><small>function</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>&lt;-hrtimer_nanosleep</code><small>its caller</small></span>
  </div>
  <figcaption>The timestamp is seconds since boot by default (see <code>trace_clock</code>)</figcaption>
</figure>

The five flag characters, left to right:

| Flag | Shows | Common values |
|---|---|---|
| irqs-off | interrupts or bottom halves disabled | `d` IRQs off, `b` BH off, `.` neither |
| need-resched | a reschedule is pending | `N`, `n`, `p`, `.` |
| hardirq/softirq | running in interrupt context | `H` hard IRQ in soft IRQ, `h` hard IRQ, `s` soft IRQ, `.` normal |
| preempt-depth | preemption disable count | `0` to `f`, `.` for zero |
| migrate-disable | task pinned to this CPU | `1` to `f`, `.` for none |

> **Note:** the book shows four flag columns. Kernels since 2021 (Linux 5.13) add a fifth, migrate-disable, so older parsing scripts may need updating.

The `trace` file is a view of the buffer, not a copy: reading it twice shows the same events. Clear it with `echo > trace`. Changing `current_tracer` also clears it.

## Using trace_pipe

`trace_pipe` streams events as they arrive, blocks when there are none, and **removes** what it hands you:

```
# echo '*sleep' > set_ftrace_filter
# echo function > current_tracer
# cat trace_pipe
            cron-640     [001] ..... 7389.402207: __x64_sys_clock_nanosleep <-x64_sys_call
            cron-640     [001] ..... 7389.402209: common_nsleep <-__x64_sys_clock_nanosleep
            cron-640     [001] ..... 7389.402209: hrtimer_nanosleep <-common_nsleep
            cron-640     [001] ..... 7389.402210: do_nanosleep <-hrtimer_nanosleep
^C
# echo nop > current_tracer
# echo > set_ftrace_filter
```

| | `trace` | `trace_pipe` |
|---|---|---|
| Header | yes | no |
| Read | a snapshot of the buffer | a live stream that waits for more |
| Events after reading | still in the buffer | gone |
| Best for | high rates: let the buffer fill, then save it | low rates: watch live |
| While you read | tracing pauses (`pause-on-trace` option) | tracing keeps going |

If events come faster than you read, older ones are overwritten. Make the buffer bigger with `buffer_size_kb` (per CPU), or trace fewer functions.

## Options

Switches in `options/` change what each line shows. Every option is a file holding `0` or `1`:

```
# echo 0 > options/irq-info
# head -6 trace
# tracer: function
#
# entries-in-buffer/entries-written: 52/52   #P:8
#
#           TASK-PID     CPU#     TIMESTAMP  FUNCTION
#              | |         |         |         |
```

The flags column is gone. `echo 1 > options/irq-info` brings it back. The most useful options:

| Option | Effect |
|---|---|
| `func_stack_trace` | a kernel stack after every function call: who called it, all the way up |
| `stacktrace` | the same for events (tracepoints, kprobes) |
| `userstacktrace` | the user-space stack as well (addresses; add `sym-userobj` for file names) |
| `irq-info` | the flags column |
| `print-parent` | the `<-caller` part |
| `sym-offset` | add `+offset/size` to function names |
| `record-tgid` | add the process ID (TGID) next to the thread ID |
| `function-fork` | with `set_ftrace_pid`, follow the children of traced processes too |

A stack trace answers "why was this function called?":

```
# echo do_nanosleep > set_ftrace_filter
# echo 1 > options/func_stack_trace
# echo function > current_tracer
# cat trace_pipe
           sleep-5188    [000] ..... 7412.118440: do_nanosleep <-hrtimer_nanosleep
           sleep-5188    [000] ..... 7412.118446: <stack trace>
 => hrtimer_nanosleep
 => common_nsleep
 => __x64_sys_clock_nanosleep
 => x64_sys_call
 => do_syscall_64
 => entry_SYSCALL_64_after_hwframe
^C
# echo nop > current_tracer
# echo 0 > options/func_stack_trace
# echo > set_ftrace_filter
```

> **Note:** set the filter before you turn on `func_stack_trace`. A stack walk on every call of every kernel function can make the system unusable.

`ls options/` lists the rest; they are described in `Documentation/trace/ftrace.rst`.

> **Key idea:** the function tracer writes one line per call into a per-CPU ring buffer. Read `trace` for a saved snapshot, `trace_pipe` for a live stream, and add `func_stack_trace` to see why a function ran. Keep the filter narrow, because every call costs.
