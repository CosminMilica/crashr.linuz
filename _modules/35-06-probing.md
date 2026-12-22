---
title: "Probing"
order: 6
level: debugging
summary: "The book's printk tricks (conditions, counters, rate limits) done with today's tools: trace_printk(), ftrace, kprobes, tracepoints and bpftrace, without rebuilding."
topics: ["trace_printk()", "kprobes", "tracepoints", "bpftrace"]
takeaways:
  - "Attach probes to the running kernel instead of editing, rebuilding and rebooting."
  - "`trace_printk()` writes to the trace buffer, not the log, and is cheaper than `printk()`; leave it only in development code."
  - "Climb the ladder: count with bpftrace, narrow with a filter, follow with the function tracer, and only then edit source."
  - "Tracepoints are more stable than kprobes, which attach to internal function names that change between kernel versions."
---

## Looking without rebuilding

The book's last debugging chapter is about **probing**: add code to the kernel to watch it. Its tricks are sound, but every one costs a rebuild and a reboot, and tracing can change a race. The modern answer is to attach the probe to the *running* kernel and filter in the kernel too.

## The tricks, then and now

| The book's trick | Today's tool | Example |
|---|---|---|
| `printk()` in a hot spot | `trace_printk()`: writes to the trace buffer, not the log | `trace_printk("n=%d\n", n);` |
| test the UID or PID first | a filter on the event | `echo 'common_pid == 2210' > .../filter` |
| a counter, print every Nth | a counter map in bpftrace, or a histogram trigger | `@[comm] = count();` |
| rate limiting | the trace buffer is a ring; `printk_ratelimited()` stays for the log | `tail -f trace_pipe` |
| watch a function | the function tracer, or a kprobe on it | `echo vfs_read > set_ftrace_filter` |
| print arguments | kprobe event with arguments, or bpftrace `arg0` | `kprobe:vfs_read { printf("%s\n", comm); }` |
| a stack trace on demand | `dump_stack()`, or `kstack` in bpftrace | `@[kstack] = count();` |
| mark the moment | `/dev/kmsg` or `trace_marker` | `echo start > trace_marker` |

## What each tool can do

| Tool | Needs a rebuild? | You get | Where it is explained |
|---|---|---|---|
| `trace_printk()` | yes, one line of C | fast formatted output into the trace buffer | `Documentation/trace/debugging.rst` |
| **tracepoints** | no, they are already compiled in | stable events with named fields: `sched_switch`, `block_rq_issue`, ... | `Documentation/trace/tracepoints.rst`, [Tracepoint events]({{ site.baseurl }}{% link _perf/14-05-tracepoint-events.md %}) |
| **function tracer** | no | every call of chosen functions, with timestamps | [Function tracer]({{ site.baseurl }}{% link _perf/14-04-function-tracer.md %}) |
| **kprobes** | no | a probe on almost any kernel function or instruction | `Documentation/trace/kprobes.rst`, [Kprobe events]({{ site.baseurl }}{% link _perf/14-06-kprobe-events.md %}) |
| **bpftrace** | no | programs with filters, maps, stacks, in one line | [bpftrace one-liners]({{ site.baseurl }}{% link _perf/15-02-bpftrace-one-liners.md %}) |

`trace_printk()` is declared in `include/linux/trace_printk.h` and pulled in by `include/linux/kernel.h`. It is cheaper than `printk()` because the format string is not parsed on the hot path, and it works in any context, including NMIs. Read its output from `/sys/kernel/tracing/trace`. A kernel with a `trace_printk()` left in prints a big banner at boot, a reminder that these are for development only.

## The ladder in practice

Say reads of one file are slow, and you do not know why.

1. **Count** who calls: `bpftrace -e 'kprobe:vfs_read { @[comm] = count(); }'`.
2. **Narrow** to one process: add `/pid == 2210/` as a predicate.
3. **Follow** the path: function tracer with `set_ftrace_pid`, or the `function_graph` tracer for a call tree with times.
4. **Only now** edit the source. Add a `trace_printk()` or a tracepoint where you still lack data.

The first three steps leave the kernel untouched. Tracing has its own limits (some functions cannot be probed, such as the probe code itself and those marked `NOKPROBE_SYMBOL`), and probing a hot function costs time, so use filters.

> **Note:** kprobes and bpftrace attach to function names, which are internal and change between kernel versions. Tracepoints are the more stable choice. A one-liner that works on 6.1 may need new names on 7.4.

## Try it

A one-liner with a filter, no rebuild (root; needs bpftrace):

```
$ sudo bpftrace -e 'tracepoint:syscalls:sys_enter_openat { @[comm] = count(); } interval:s:3 { exit(); }'
Attaching 2 probes...
@[systemd-journal]: 4
@[sshd]: 11
@[bash]: 23
```

And the plain tracefs way, with a filter and a mark:

```
# cd /sys/kernel/tracing
# echo 'filename ~ "*hostname"' > events/syscalls/sys_enter_openat/filter
# echo 1 > events/syscalls/sys_enter_openat/enable
# cat /etc/hostname; echo "done" > trace_marker; head -4 trace
# echo 0 > events/syscalls/sys_enter_openat/enable
```

Both leave nothing behind after you stop them. Details of the options are in [Meet ftrace]({{ site.baseurl }}{% link _perf/14-01-meet-ftrace.md %}).

> **Key idea:** do not edit and rebuild to look at a running kernel. Use tracepoints, the function tracer, kprobes and bpftrace, with filters in the kernel, and add `trace_printk()` only where no existing event gives you the data.
