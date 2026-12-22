---
title: "Event sources"
order: 4
level: observability
summary: "Where tracers hook in: tracepoints, kprobes, uprobes, USDT and hardware counters (PMCs), and what each one costs."
topics: ["tracepoints", "kprobes", "uprobes", "PMCs"]
takeaways:
  - "Prefer static sources, tracepoints and USDT: their names stay stable across versions."
  - "Use kprobes and uprobes only when no static point exists; functions get renamed or inlined."
  - "A uprobe costs about ten times a kprobe, so keep it off hot functions like `malloc()` in production."
  - "PMCs are the only window into CPU efficiency: IPC, cache misses, branch misses, stalls."
  - "Counting mode says how much, sampling mode says which code."
---

## The map

Counters tell you totals. To see individual events you need a place to hook a tracer. Linux offers a hook for every layer, in two flavors: **static** points that developers built in, and **dynamic** probes you place anywhere at run time.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 320" role="img" aria-label="A grid of event sources. In user space, USDT probes are static and uprobes are dynamic. In the kernel, tracepoints are static and kprobes are dynamic. Static sources are stable, dynamic sources can change with every version. Below both, the hardware offers PMCs such as cycles, instructions and cache misses.">
    <rect class="band" x="0" y="34" width="760" height="90" rx="10" />
    <rect class="band" x="0" y="134" width="760" height="90" rx="10" />
    <rect class="band" x="0" y="234" width="760" height="80" rx="10" />
    <text class="band-label" x="16" y="79">User space</text>
    <text class="band-label" x="16" y="179">Kernel</text>
    <text class="band-label" x="16" y="274">Hardware</text>
    <text class="edge-label" x="295" y="22">static: stable</text>
    <text class="edge-label" x="605" y="22">dynamic: unstable</text>
    <g class="node node--proc"><rect x="160" y="44" width="270" height="70" rx="8" /><text x="295" y="68">USDT</text><text x="295" y="92">libc  JVM  postgres</text></g>
    <g class="node node--proc"><rect x="470" y="44" width="270" height="70" rx="8" /><text x="605" y="68">uprobes</text><text x="605" y="92">any user function</text></g>
    <g class="node node--call"><rect x="160" y="144" width="270" height="70" rx="8" /><text x="295" y="168">tracepoints</text><text x="295" y="192">sched: block: net:</text></g>
    <g class="node node--call"><rect x="470" y="144" width="270" height="70" rx="8" /><text x="605" y="168">kprobes</text><text x="605" y="192">any kernel function</text></g>
    <g class="node node--muted"><rect x="160" y="244" width="580" height="60" rx="8" /><text x="450" y="264">PMCs</text><text x="450" y="286">cycles  instructions  cache misses</text></g>
  </svg>
  <figcaption>USDT is to uprobes what tracepoints are to kprobes</figcaption>
</figure>

| Source | Layer | Kind | Number available | Stable names |
|---|---|---|---|---|
| tracepoints | kernel | static | about 2,000 | yes |
| kprobes | kernel | dynamic | tens of thousands of functions | no |
| USDT | user space | static | whatever the app defines | yes |
| uprobes | user space | dynamic | any function in any binary | no |
| PMCs | hardware | counters | hundreds, CPU-specific | per CPU model |

Tracers name probes as `type:target:name`:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>tracepoint</code><small>probe type</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>block</code><small>group</small></span>
    <span class="part part--plain"><code>:</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>block_rq_issue</code><small>event</small></span>
  </div>
  <figcaption>The tracepoint for a block I/O sent to a device. bpftrace accepts <code>t:</code> as short for <code>tracepoint:</code></figcaption>
</figure>

## Tracepoints

**Tracepoints** are hooks the kernel developers placed at meaningful spots: system call entry and exit, scheduler switches, block I/O, page faults, packets. Their names and arguments are maintained as a stable interface, so tools built on them keep working across kernels. Use them first.

```
# perf list 'sched:*'
  sched:sched_migrate_task                           [Tracepoint event]
  sched:sched_process_exec                           [Tracepoint event]
  sched:sched_switch                                 [Tracepoint event]
  sched:sched_wakeup                                 [Tracepoint event]
...
# bpftrace -l 'tracepoint:*' | wc -l
2187
```

Each tracepoint carries **arguments**. Its `format` file lists them:

```
# cat /sys/kernel/tracing/events/block/block_rq_issue/format
name: block_rq_issue
ID: 1264
format:
	field:dev_t dev;	offset:8;	size:4;	signed:0;
	field:sector_t sector;	offset:16;	size:8;	signed:0;
	field:unsigned int nr_sector;	offset:24;	size:4;	signed:0;
	field:unsigned int bytes;	offset:28;	size:4;	signed:0;
	field:char rwbs[8];	offset:32;	size:8;	signed:0;
	field:char comm[16];	offset:40;	size:16;	signed:0;
...
```

Tracers use the field names directly. Print the size of each disk I/O over 64 KB:

```
# bpftrace -e 't:block:block_rq_issue /args.bytes > 65536/ { printf("%s %d\n", comm, args.bytes); }'
Attaching 1 probe...
postgres 131072
kworker/u64:3 262144
postgres 131072
^C
```

(Older bpftrace versions write `args->bytes`.)

| Topic | Fact |
|---|---|
| Interfaces | files under tracefs (`/sys/kernel/tracing`, also reachable as `/sys/kernel/debug/tracing`), or the `perf_event_open()` system call, which handles several users at once |
| Cost when off | a few no-op instructions at each site: effectively zero |
| Cost when on | roughly 100 ns per event, plus whatever the tool does with it |
| Raw tracepoints | since Linux 4.17, skip building the stable arguments for lower cost (bpftrace `rawtracepoint:`) |
| Docs | `Documentation/trace/tracepoints.rst`; the events themselves are defined in `include/trace/events/` |

Strictly, the tracepoint is the hook in the code and `block:block_rq_issue` is the **trace event** built on it. Tools use the two words interchangeably.

## kprobes

When no tracepoint exists where you need one, a **kprobe** can instrument almost any kernel function, created only while your tool runs. The kernel patches the instruction at that spot (or uses Ftrace's hook at function entry, which is cheaper) and restores it when you stop. It's the last-resort window into the kernel: no rebuild, no reboot.

```
# bpftrace -e 'kprobe:vfs_read { @[comm] = count(); }'
Attaching 1 probe...
^C
@[sshd]: 112
@[node]: 4820
@[nginx]: 19374
```

`arg0`, `arg1`, ... are the function's arguments. A **kretprobe** fires on return and sees the return value; pair the two to time a function:

```
# bpftrace -e 'kprobe:vfs_read { @start[tid] = nsecs; }
    kretprobe:vfs_read /@start[tid]/ { @us = hist((nsecs - @start[tid]) / 1000); delete(@start[tid]); }'
Attaching 2 probes...
^C
@us:
[0]                 9214 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[1]                 3110 |@@@@@@@@@@@@@@@@@                                   |
[2, 4)               402 |@@                                                  |
[4, 8)                57 |                                                    |
[8, 16)               12 |                                                    |
[16, 32)               3 |                                                    |
```

Most reads finish in under a microsecond (from the page cache); a few take tens.

| | kprobes | tracepoints |
|---|---|---|
| Kind | dynamic | static |
| How many | tens of thousands of functions | about 2,000 |
| Kernel work to maintain | none | yes |
| Cost when not in use | none | a few no-ops |
| Stable across kernels | no: functions get renamed, inlined, removed | yes |

> **Note:** on kernels with BTF (most distributions today), `fentry:` and `fexit:` probes (`kfunc:` in older bpftrace) do the same job as kprobes and kretprobes with lower overhead and typed arguments. They are just as unstable.

## uprobes

**uprobes** are kprobes for user space: dynamic probes on any function in an application or library. Like a debugger breakpoint, the code runs untouched until a tracer inserts one.

```
# bpftrace -l 'uprobe:/bin/bash:*' | wc -l
1782
# bpftrace -e 'uretprobe:/bin/bash:readline { printf("%-6d %s\n", pid, str(retval)); }'
Attaching 1 probe...
19021  ls -l /var/log
19021  df -h
```

**uretprobes** catch the return. The catch is cost: each hit traps into the kernel, about ten times the cost of a kprobe (around a microsecond). On a function called a million times a second, that is a whole CPU.

> **Note:** don't put uprobes on very hot functions such as `malloc()` in production without measuring first. The overhead can also distort the very timings you're measuring.

## USDT

**USDT** (user-level statically defined tracing) probes are tracepoints for applications: markers the developers compiled into the binary, with stable names and documented arguments. glibc, the JVM, PostgreSQL, MySQL, Node.js and Python can all have them.

```
# bpftrace -l 'usdt:/usr/lib/x86_64-linux-gnu/libc.so.6:*'
usdt:/usr/lib/x86_64-linux-gnu/libc.so.6:libc:memory_arena_new
usdt:/usr/lib/x86_64-linux-gnu/libc.so.6:libc:memory_sbrk_more
usdt:/usr/lib/x86_64-linux-gnu/libc.so.6:libc:setjmp
...
```

| Fact | Detail |
|---|---|
| Versus logs | a tracer can join app events (a slow query) with kernel events (lock wait, disk I/O) in one view |
| Often off | some packages are built without them; rebuild with an option such as `--enable-dtrace-probes` |
| JIT languages | can't compile probes in ahead of time; libraries for **dynamic USDT** fill the gap |
| Cost | nothing when off (a no-op); a uprobe's cost when on, since USDT uses uprobes underneath |

## Hardware counters (PMCs)

The CPU counts its own work in **performance monitoring counters** (PMCs), also called PMU events or CPU performance counters. Only PMCs show how well instructions run: cycles per instruction, cache hit ratios, stall cycles, branch mispredictions, memory bus use.

Intel defines a small **architectural set** that every modern Intel CPU has:

| Event | Counts |
|---|---|
| unhalted core cycles | cycles the core was running |
| instructions retired | instructions completed |
| unhalted reference cycles | cycles at the fixed base frequency |
| LLC references / LLC misses | last-level cache lookups and misses |
| branch instructions / branch misses | branches and mispredicted branches |

`perf stat` with no `-e` counts a default set:

```
# perf stat -- gzip -k access.log

 Performance counter stats for 'gzip -k access.log':

          1,284.53 msec task-clock                #    0.998 CPUs utilized
                 9      context-switches          #    7.006 /sec
                 0      cpu-migrations            #    0.000 /sec
               142      page-faults               #  110.546 /sec
     4,862,013,557      cycles                    #    3.785 GHz
     9,233,870,104      instructions              #    1.90  insn per cycle
     1,520,446,215      branches                  #    1.184 G/sec
        61,215,904      branch-misses             #    4.03% of all branches

       1.287112093 seconds time elapsed
```

**Instructions per cycle** (IPC) is the headline: higher means the CPU wastes fewer cycles waiting. The CPUs section explains how to read it.

| Topic | Fact |
|---|---|
| Interface | `perf_event_open()`; `perf stat` counts, `perf record -e EVENT` samples |
| Few registers | only a handful (often 4 to 8) can count at once; `perf` rotates through larger sets and scales the results |
| Counting mode | totals only, almost zero cost: says *how much* |
| Sampling mode | interrupt every N events and record where: says *which code* |
| Skid | the recorded instruction can be a few past the real one; **precise** events fix it (Intel PEBS, AMD IBS, `perf -e EVENT:pp`) |
| Cloud | many VMs expose few or no PMCs (`<not supported>` in `perf stat`); bare-metal instances expose all |
| Docs | the CPU vendor's manuals; `perf list` shows what your CPU offers |

## Other sources

| Source | What it gives |
|---|---|
| MSRs | model-specific registers: real clock speed, temperature, power (`turbostat`, `rdmsr`) |
| `ptrace()` | how `strace` and `gdb` stop a process at each event: precise, but can slow it 100x or more |
| function tracing | every kernel function has a no-op hook at entry that Ftrace can switch on |
| packet capture | `libpcap` and `tcpdump`: every packet, at a CPU and storage cost |
| netfilter conntrack | connection tracking can log network flows |
| process accounting | a record per process when it exits; `atop` uses it to catch short-lived processes |
| software events | kernel-counted events such as page faults and context switches, via `perf_event_open()` |
| `getrusage()` | a process asks for its own CPU time, faults and context switches |

When nothing fits, read the kernel or application source for counters and tracepoints you didn't know about, or fall back to a kprobe or uprobe.

> **Key idea:** prefer static sources (tracepoints, USDT) because they are stable; reach for dynamic ones (kprobes, uprobes) when there is no static point. PMCs are the only window into how efficiently the CPU itself runs.
