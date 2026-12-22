---
title: "Tracepoint events"
order: 5
level: ftrace
summary: "Turning kernel tracepoints on and off through tracefs, filtering them with simple expressions, and triggers that act when an event fires."
topics: ["events/", "enable", "filter", "trigger"]
takeaways:
  - "Each tracepoint is a directory under `events/`; write `1` to its `enable` file to turn it on."
  - "`filter` keeps only matching events (for example `bytes > 65536`), and runs in the kernel."
  - "Write `0` to a `filter` file to remove it, and `echo 0 > events/enable` to switch everything off."
  - "A `trigger` acts when the event fires: `traceoff`, `snapshot`, `stacktrace` or enabling another event."
  - "To catch what led to a rare event, record broadly and use `traceoff:1 if ...` to freeze the buffer."
---

## Tracepoints in tracefs

**Tracepoints** are the stable hooks the kernel developers placed at meaningful spots (see [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})). Each one is exposed as a **trace event** under `events/`, one directory per subsystem and one per event inside it. Their output goes to the same ring buffer, `trace` and `trace_pipe` files as the function tracer.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 226" role="img" aria-label="The events directory has one subdirectory per subsystem, such as sched, block, syscalls and kprobes. Inside block is a directory per event, such as block_rq_issue. Each event directory holds the files enable, filter, format, trigger, hist and id.">
    <path class="edge" d="M380 40V52M76 52H682M76 52V66M278 52V66M480 52V66M682 52V66" />
    <path class="edge" d="M278 100V126" />
    <path class="edge" d="M278 160V172M60 172H700M60 172V186M188 172V186M316 172V186M444 172V186M572 172V186M700 172V186" />
    <g class="node node--muted"><rect x="320" y="6" width="120" height="34" rx="8" /><text x="380" y="23">events/</text></g>
    <g class="node node--proc"><rect x="1" y="66" width="150" height="34" rx="8" /><text x="76" y="83">sched/</text></g>
    <g class="node node--proc"><rect x="203" y="66" width="150" height="34" rx="8" /><text x="278" y="83">block/</text></g>
    <g class="node node--proc"><rect x="405" y="66" width="150" height="34" rx="8" /><text x="480" y="83">syscalls/</text></g>
    <g class="node node--proc"><rect x="607" y="66" width="152" height="34" rx="8" /><text x="683" y="83">kprobes/</text></g>
    <g class="node node--call"><rect x="178" y="126" width="200" height="34" rx="8" /><text x="278" y="143">block_rq_issue/</text></g>
    <g class="node node--ok"><rect x="1" y="186" width="118" height="34" rx="8" /><text x="60" y="203">enable</text></g>
    <g class="node node--ok"><rect x="129" y="186" width="118" height="34" rx="8" /><text x="188" y="203">filter</text></g>
    <g class="node node--muted"><rect x="257" y="186" width="118" height="34" rx="8" /><text x="316" y="203">format</text></g>
    <g class="node node--ok"><rect x="385" y="186" width="118" height="34" rx="8" /><text x="444" y="203">trigger</text></g>
    <g class="node node--ok"><rect x="513" y="186" width="118" height="34" rx="8" /><text x="572" y="203">hist</text></g>
    <g class="node node--muted"><rect x="641" y="186" width="118" height="34" rx="8" /><text x="700" y="203">id</text></g>
  </svg>
  <figcaption>Teal files you write to; grey files you only read. Subsystems also have their own enable and filter</figcaption>
</figure>

| File | Use |
|---|---|
| `enable` | `1` turns the event on, `0` off |
| `filter` | record only events that match an expression |
| `format` | the event's fields and print format (shown in [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})) |
| `trigger` | run an action when the event fires |
| `hist` | histograms built from the event (hist triggers, later in this section) |
| `id` | the event's number, used by `perf` |

The rules are in `Documentation/trace/events.rst`.

## Turning events on

Watch every program that gets executed, live:

```
# cd /sys/kernel/tracing
# echo 1 > events/sched/sched_process_exec/enable
# cat trace_pipe
            bash-5402    [000] .....  8101.552310: sched_process_exec: filename=/usr/bin/ls pid=5402 old_pid=5402
            cron-5410    [003] .....  8102.004127: sched_process_exec: filename=/bin/sh pid=5410 old_pid=5410
              sh-5410    [003] .....  8102.006918: sched_process_exec: filename=/usr/bin/python3.12 pid=5410 old_pid=5410
^C
# echo 0 > events/sched/sched_process_exec/enable
```

The first fields are the same as in [Tracing functions]({{ site.baseurl }}{% link _perf/14-04-function-tracer.md %}): task-PID, CPU, flags, timestamp. Then come the event name and its arguments, printed by the event's own format string.

Other ways to switch events:

| Command | Effect |
|---|---|
| `echo 1 > events/sched/enable` | every event in a subsystem |
| `echo 0 > events/enable` | all events off (the usual cleanup) |
| `echo 'sched:sched_switch' >> set_event` | the same as its `enable` file |
| `echo '!sched:sched_switch' >> set_event` | off again |
| `grep block available_events` | list events by name |

## Filters

A **filter** records an event only when a Boolean expression on its fields is true. The fields are the ones listed in the event's `format` file, plus common ones such as `common_pid`.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>filename</code><small>field</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>~</code><small>operator</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>"*python*"</code><small>value</small></span>
  </div>
  <figcaption>A filter is field, operator, value; combine several with <code>&amp;&amp;</code> and <code>||</code></figcaption>
</figure>

| Field type | Operators |
|---|---|
| numbers | `==` `!=` `<` `<=` `>` `>=` `&` (bits set) |
| strings | `==` `!=` `~` (glob match with `*`, `?`, `[...]`) |
| combining | `&&`, <code>&#124;&#124;</code>, `!`, and parentheses |

Only exec events for Python:

```
# echo 'filename ~ "*python*"' > events/sched/sched_process_exec/filter
# echo 1 > events/sched/sched_process_exec/enable
# cat trace_pipe
              sh-5521    [002] .....  8164.210043: sched_process_exec: filename=/usr/bin/python3.12 pid=5521 old_pid=5521
^C
# echo 0 > events/sched/sched_process_exec/enable
# echo 0 > events/sched/sched_process_exec/filter
```

Writing `0` to a `filter` file removes the filter. More examples:

| Filter | On event | Keeps |
|---|---|---|
| `bytes > 65536` | `block/block_rq_insert` | block I/O larger than 64 KB |
| `prev_state == 2` | `sched/sched_switch` | tasks leaving the CPU in uninterruptible sleep (state D) |
| `common_pid == 1290` | any | one process (thread ID) |
| `ret < 0` | `syscalls/sys_exit_openat` | failed `openat()` calls |

The filter runs in the kernel: events that don't match are dropped before you ever read them, which also saves buffer space. A `filter` file at the subsystem level (`events/block/filter`) applies to every event in it that has the field.

> **Note:** a bad expression is rejected with `Invalid argument`. Read `error_log`, or the `filter` file itself, to see where the parse failed.

## Triggers

A **trigger** runs an action every time the event fires (and passes its filter). Read the `trigger` file of an event with no trigger set to see the choices:

```
# cat events/block/block_rq_issue/trigger
# Available triggers:
# traceon traceoff snapshot stacktrace enable_event disable_event enable_hist disable_hist hist
```

| Trigger | Action |
|---|---|
| `traceon`, `traceoff` | start or stop writing to the ring buffer |
| `snapshot` | copy the current buffer to the `snapshot` file |
| `stacktrace` | write the kernel stack into the buffer |
| `enable_event:SYS:EVENT`, `disable_event:SYS:EVENT` | switch another event on or off |
| `hist`, `enable_hist`, `disable_hist` | build histograms (later in this section) |

The full form adds an optional count and filter:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>traceoff</code><small>action</small></span>
    <span class="part part--2"><code>:1</code><small>how many times</small></span>
    <span class="part part--plain"><code> if </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>bytes &gt; 65536</code><small>filter</small></span>
  </div>
  <figcaption>Stop the trace the first time a block I/O larger than 64 KB is queued</figcaption>
</figure>

The classic use is to catch what led up to a rare event. Record broadly, and let the rare event freeze the buffer, so the trace ends right where it happened:

```
# echo 1 > events/block/enable
# echo 'traceoff:1 if bytes > 65536' > events/block/block_rq_insert/trigger
  ... wait until it fires ...
# cat tracing_on
0
# tail -20 trace
# echo '!traceoff:1 if bytes > 65536' > events/block/block_rq_insert/trigger
# echo 0 > events/block/enable
# echo 1 > tracing_on
```

Remove a trigger by writing it again with `!` in front. Use `snapshot` instead of `traceoff` when you want tracing to keep going and only keep a copy.

> **Key idea:** every tracepoint is a directory under `events/`: `enable` switches it, `filter` keeps only the matching events, and `trigger` acts when it fires. Filters run in the kernel, so they cut both noise and cost.
