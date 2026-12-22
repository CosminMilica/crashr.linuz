---
title: "kprobe events"
order: 6
level: ftrace
summary: "Creating kprobe events through tracefs: probe any kernel function, read its arguments and return value, filter them, and count hits."
topics: ["kprobe_events", "$arg1", "$retval", "kprobe_profile"]
takeaways:
  - "Append a line like `p:sleepy do_nanosleep` to `kprobe_events` with `>>`; a plain `>` deletes existing probes."
  - "The new probe appears under `events/kprobes/` with `enable`, `filter` and `trigger` like a tracepoint."
  - "`$arg1`, `$retval` and registers capture arguments; an `r:` probe records the return value."
  - "`kprobe_profile` counts hits and misses cheaply, to see how hot a function is."
  - "Disable before deleting with `-:NAME`; kprobes break when functions are renamed, split or inlined."
---

## Probes you create

A **kprobe** is a dynamic probe on almost any kernel function (see [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})). Through tracefs you turn one into a **kprobe event**: once defined, it appears under `events/kprobes/` and behaves exactly like a tracepoint, with `enable`, `filter`, `format` and `trigger` files.

| | function tracer | kprobe event |
|---|---|---|
| Where | function entry | entry, return, or an offset inside the function |
| Function arguments | no | yes |
| Return value | no | yes, with a return probe |
| Filters and triggers | by function name only | on argument values, like tracepoints |
| Setup | one glob for many functions | one definition per probe |

Every kprobe event goes through the same five steps:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 86" role="img" aria-label="The life of a kprobe event: define it by appending to kprobe_events, enable it through its enable file, read events from trace_pipe, disable it through the same enable file, then delete it by appending a minus line to kprobe_events.">
    <defs><marker id="kpev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 30H154" marker-end="url(#kpev-head)" />
    <path class="edge" d="M293 30H310" marker-end="url(#kpev-head)" />
    <path class="edge" d="M449 30H466" marker-end="url(#kpev-head)" />
    <path class="edge" d="M605 30H622" marker-end="url(#kpev-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="134" height="40" rx="8" /><text x="68" y="30">define</text></g>
    <g class="node node--ok"><rect x="157" y="10" width="134" height="40" rx="8" /><text x="224" y="30">enable</text></g>
    <g class="node node--ok"><rect x="313" y="10" width="134" height="40" rx="8" /><text x="380" y="30">read</text></g>
    <g class="node node--muted"><rect x="469" y="10" width="134" height="40" rx="8" /><text x="536" y="30">disable</text></g>
    <g class="node node--call"><rect x="625" y="10" width="134" height="40" rx="8" /><text x="692" y="30">delete</text></g>
    <text class="edge-label" x="68" y="76">kprobe_events</text>
    <text class="edge-label" x="224" y="76">enable: 1</text>
    <text class="edge-label" x="380" y="76">trace_pipe</text>
    <text class="edge-label" x="536" y="76">enable: 0</text>
    <text class="edge-label" x="692" y="76">-:name</text>
  </svg>
  <figcaption>A probe that is still enabled can't be deleted: disable first</figcaption>
</figure>

## A first probe

Fire an event every time `do_nanosleep()` runs:

```
# cd /sys/kernel/tracing
# echo 'p:sleepy do_nanosleep' >> kprobe_events
# echo 1 > events/kprobes/sleepy/enable
# cat trace_pipe
            cron-640     [001] ...1.  9120.402331: sleepy: (do_nanosleep+0x0/0x1a0)
           sleep-6012    [005] ...1.  9121.774018: sleepy: (do_nanosleep+0x0/0x1a0)
            cron-640     [001] ...1.  9121.402417: sleepy: (do_nanosleep+0x0/0x1a0)
^C
# echo 0 > events/kprobes/sleepy/enable
# echo '-:sleepy' >> kprobe_events
```

Use `>>`: a plain `>` into `kprobe_events` deletes every existing probe first. `(do_nanosleep+0x0/0x1a0)` is the probed address: offset 0 in a function 0x1a0 bytes long.

## The syntax

The definition line has up to four parts:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>p</code><small>type</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--1"><code>mygrp/sleepy</code><small>group/event</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>do_nanosleep</code><small>where</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>mode=$arg2:u32</code><small>what to record</small></span>
  </div>
  <figcaption>Group and name are optional: the defaults are <code>kprobes</code> and a name made from the function</figcaption>
</figure>

The full grammar, from `Documentation/trace/kprobetrace.rst`:

```
p[:[GRP/][EVENT]] [MOD:]SYM[+offs]|MEMADDR [FETCHARGS]     probe
r[MAXACTIVE][:[GRP/][EVENT]] [MOD:]SYM[+0] [FETCHARGS]     return probe
p[:[GRP/][EVENT]] [MOD:]SYM[+0]%return [FETCHARGS]         return probe, newer form
-:[GRP/][EVENT]                                            delete
```

Pick your own event names, so your probes don't clash with other users'. A probe can sit on an offset inside a function (`do_nanosleep+0x2c`), but it must be the start of an instruction; on x86 the kernel checks this for you.

What you can record (**fetch args**), each optionally as `NAME=ARG:TYPE`:

| Fetch arg | Value |
|---|---|
| `$arg1`, `$arg2`, ... | function arguments, at function entry (Linux 4.20+) |
| `mode`, `$arg*` | an argument by its name, or all of them (Linux 6.5+, needs BTF) |
| `%di`, `%si`, `%dx`, ... | CPU registers; on x86_64 the first six arguments are in `di`, `si`, `dx`, `cx`, `r8`, `r9` |
| `$retval` | the return value (return probes only) |
| `$comm` | the current task's name |
| `$stack`, `$stackN` | the stack pointer, or the Nth entry on the stack |
| `@sym`, `@0xADDR` | memory at a kernel symbol or address |
| `+16($arg1)` | memory at offset 16 from a pointer: follow struct fields this way |

| Type | Prints |
|---|---|
| `u8` to `u64`, `s8` to `s64` | unsigned or signed decimal |
| `x8` to `x64` | hexadecimal (the default) |
| `string`, `ustring` | a string from kernel or user memory |
| `symbol` | an address as `function+offset` |

> **Note:** the book (Linux 5.x era) shows register names as the fallback. On current kernels with BTF (most distributions) you can write argument names directly, which is easier and doesn't depend on the CPU's calling convention.

## Arguments

`do_nanosleep()` is declared as `do_nanosleep(struct hrtimer_sleeper *t, enum hrtimer_mode mode)`. Record both:

```
# echo 'p:sleepy do_nanosleep sleeper=$arg1 mode=$arg2:u32' >> kprobe_events
# echo 1 > events/kprobes/sleepy/enable
# cat trace_pipe
            cron-640     [001] ...1.  9150.402518: sleepy: (do_nanosleep+0x0/0x1a0) sleeper=0xffffb81a40e3fe68 mode=1
           sleep-6031    [004] ...1.  9151.886120: sleepy: (do_nanosleep+0x0/0x1a0) sleeper=0xffffb81a412bfe68 mode=1
^C
# echo 0 > events/kprobes/sleepy/enable
# echo '-:sleepy' >> kprobe_events
```

The same probe with BTF names is `p:sleepy do_nanosleep t mode`, and with registers `p:sleepy do_nanosleep sleeper=%di mode=%si`.

## Return values

A return probe (`r`) fires when the function returns. `$retval` holds the result, and the output shows where it returned to:

```
# echo 'r:sleepret do_nanosleep ret=$retval:s32' >> kprobe_events
# echo 1 > events/kprobes/sleepret/enable
# cat trace_pipe
            cron-640     [001] ...1.  9180.402871: sleepret: (hrtimer_nanosleep+0x9e/0x150 <- do_nanosleep) ret=0
           sleep-6044    [004] ...1.  9181.102330: sleepret: (hrtimer_nanosleep+0x9e/0x150 <- do_nanosleep) ret=-516
^C
# echo 0 > events/kprobes/sleepret/enable
# echo '-:sleepret' >> kprobe_events
```

`0` is a completed sleep. `-516` is `-ERESTART_RESTARTBLOCK`: a signal woke the task early (someone pressed Ctrl-C on that `sleep`).

## Filters and triggers

Your names become fields in the event's `format` file:

```
# cat events/kprobes/sleepy/format
name: sleepy
ID: 2341
format:
	field:unsigned short common_type;	offset:0;	size:2;	signed:0;
...
	field:unsigned long __probe_ip;	offset:8;	size:8;	signed:0;
	field:u64 sleeper;	offset:16;	size:8;	signed:0;
	field:u32 mode;	offset:24;	size:4;	signed:0;

print fmt: "(%lx) sleeper=0x%Lx mode=%u", REC->__probe_ip, REC->sleeper, REC->mode
```

So filters and triggers from [Tracepoint events]({{ site.baseurl }}{% link _perf/14-05-tracepoint-events.md %}) work on them:

```
# echo 'mode != 1' > events/kprobes/sleepy/filter
# echo 'stacktrace if mode != 1' > events/kprobes/sleepy/trigger
```

The first keeps only sleeps that are not relative (`mode` 1 is `HRTIMER_MODE_REL`); the second also records a stack for each of them.

## Counting hits

While kprobe events exist, the kernel counts their hits in `kprobe_profile`:

```
# cat kprobe_profile
  sleepy                                                    1824               0
  sleepret                                                  1824               0
```

| Column | Meaning |
|---|---|
| 1 | event name (its definition is in `kprobe_events`) |
| 2 | hits |
| 3 | misses: the probe fired but the event was lost, for example when a return probe ran out of slots (raise them with `r128:...`) |

It is a cheap way to see how hot a function is before you trace it.

> **Note:** BCC, bpftrace and `perf` create their kprobes through `perf_event_open()` or BPF links, not through `kprobe_events`, so they don't show up in `kprobe_events` or `kprobe_profile`. To see every kprobe in the system, read `/sys/kernel/debug/kprobes/list`; for BPF-attached ones, `bpftool perf list` and `bpftool link list`. The book suggests `kprobe_profile` for auditing monitoring agents; on current systems that misses most of them.

## Things that go wrong

| Problem | Why |
|---|---|
| `No such file or directory` | the function doesn't exist on this kernel, or was inlined by the compiler |
| `Invalid argument` | a typo in the definition; `cat error_log` points at it |
| `Device or resource busy` | deleting a probe that is still enabled |
| refused name that exists twice | several static functions share it; since Linux 6.6 the kernel refuses to guess, so use `MOD:SYM` or an address |
| works on one kernel, not the next | functions get renamed, split and inlined: kprobes are not a stable interface |
| a function can't be probed | the kernel protects some (list: `/sys/kernel/debug/kprobes/blacklist`) |

`dynamic_events` is a single file for all kinds of dynamic events; `p:` and `r:` lines work there too. It also accepts newer kinds:

| Prefix | Event |
|---|---|
| `f:` | **fprobe**: function entry or exit through the ftrace hooks, cheaper than a kprobe (Linux 6.4+) |
| `t:` | a probe on a tracepoint with extra fetch args (Linux 6.4+) |
| `e:` | **eprobe**: a new event on top of an existing one, to dereference its fields (Linux 5.15+) |

> **Key idea:** append a `p:` or `r:` line to `kprobe_events` and any kernel function becomes an event with its own `enable`, `filter` and `trigger`, carrying the arguments or return value you asked for. Disable before you delete, and expect probes to break when the kernel changes.
