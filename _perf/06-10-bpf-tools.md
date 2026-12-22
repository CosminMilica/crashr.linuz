---
title: "BPF tools"
order: 10
level: cpus
summary: "profile, cpudist, runqlat, runqlen, softirqs, hardirqs and bpftrace: CPU and scheduler analysis summarized in the kernel."
topics: ["runqlat", "profile", "bpftrace", "bcc"]
takeaways:
  - "BCC tools summarize in the kernel, so they cost far less than tracing every event."
  - "`profile` counts on-CPU stacks, and the busiest stack prints last."
  - "`runqlat` measures how long runnable threads wait for a CPU; it hooks every wakeup, so try `runqlen` first."
  - "`runqlen -O` gives the percent of time anything waited, one number for dashboards and alerts."
  - "`softirqs` and `hardirqs` show interrupt time that CPU profilers often miss."
---

## Where the tools come from

The tools in this module are BPF programs from the **bcc** collection, plus **bpftrace** for your own one-liners. They summarize events in the kernel and copy only the result to user space, so they cost much less than tracing every event with perf.

| Distribution | Package | Tool names |
|---|---|---|
| Debian, Ubuntu | `bpfcc-tools`, `bpftrace` | `runqlat-bpfcc`, `profile-bpfcc`, ... |
| Fedora, RHEL | `bcc-tools`, `bpftrace` | `/usr/share/bcc/tools/runqlat`, ... |

This module uses the short names. All of them need root.

## profile: on-CPU stacks

`profile` samples stack traces at a fixed rate (49 Hz by default, all CPUs, user and kernel) and counts identical stacks in the kernel. It is the cheapest way to see which code paths use the CPU.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="With perf record, every sample is copied from the kernel to a ring buffer, written to perf.data and processed later in user space. With BPF profile, samples are counted in a kernel map and only the unique stacks and their counts are copied to user space.">
    <defs><marker id="bpfprof-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 30H197" marker-end="url(#bpfprof-head)" />
    <path class="edge" d="M352 30H397" marker-end="url(#bpfprof-head)" />
    <path class="edge" d="M552 30H587" marker-end="url(#bpfprof-head)" />
    <path class="edge" d="M152 110H197" marker-end="url(#bpfprof-head)" />
    <path class="edge" d="M352 110H587" marker-end="url(#bpfprof-head)" />
    <text class="edge-label" x="470" y="100">counts only</text>
    <g class="node node--call"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">sample</text></g>
    <g class="node node--call"><rect x="199" y="10" width="152" height="40" rx="8" /><text x="275" y="30">ring buffer</text></g>
    <g class="node node--muted"><rect x="399" y="10" width="152" height="40" rx="8" /><text x="475" y="30">perf.data</text></g>
    <g class="node node--proc"><rect x="589" y="10" width="130" height="40" rx="8" /><text x="654" y="30">report</text></g>
    <g class="node node--call"><rect x="1" y="90" width="150" height="40" rx="8" /><text x="76" y="110">sample</text></g>
    <g class="node node--ok"><rect x="199" y="90" width="152" height="40" rx="8" /><text x="275" y="110">BPF map</text></g>
    <g class="node node--proc"><rect x="589" y="90" width="130" height="40" rx="8" /><text x="654" y="110">profile</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user space <span class="flow-key flow-key--call"></span>kernel: perf (top) copies every sample, BPF (bottom) only the summary</figcaption>
</figure>

```
# profile -p 1290 10
Sampling at 49 Hertz of PID [1290] by user + kernel stack for 10 secs.
[...]
    hash_search_with_hash_value
    BufTableLookup
    ReadBuffer_common
    heapgettup_pagemode
    ExecSeqScan
    standard_ExecutorRun
    exec_simple_query
    PostgresMain
    -                postgres (1290)
        212
```

Each stack is printed with the on-CPU function first, then the process, then how many times it was sampled. Stacks come in order of count, so the busiest is at the **end**.

| Option | Meaning |
|---|---|
| `-p PID` | one process |
| `-U` / `-K` | user stacks only / kernel stacks only |
| `-F 99` | sampling rate |
| `-f` | folded output, ready for `flamegraph.pl` |
| `-a` | annotate frames, e.g. `_[k]` for kernel |
| `--stack-storage-size N` | raise this if you see "stack traces could not be displayed" |

```
# profile -af 30 > out.stacks
$ ./FlameGraph/flamegraph.pl --hash < out.stacks > out.svg
```

## cpudist and runqlat: time on and off CPU

A thread's life alternates between sleeping, waiting in the run queue and running. Two tools measure the parts:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 172" role="img" aria-label="A thread sleeps, is woken up and waits in the run queue, is switched in and runs on a CPU, then is switched out. runqlat measures the run queue wait, cpudist the on-CPU time, and cpudist with -O the whole off-CPU time from switch out to switch in.">
    <text class="edge-label" x="226" y="14">wakeup</text>
    <text class="edge-label" x="400" y="14">switch in</text>
    <text class="edge-label" x="602" y="14">switch out</text>
    <path class="edge" d="M226 22V48" />
    <path class="edge" d="M400 22V48" />
    <path class="edge" d="M602 22V48" />
    <g class="node node--muted"><rect x="2" y="50" width="220" height="44" rx="8" /><text x="112" y="72">sleeping</text></g>
    <g class="node node--call"><rect x="228" y="50" width="168" height="44" rx="8" /><text x="312" y="72">run queue</text></g>
    <g class="node node--proc"><rect x="402" y="50" width="198" height="44" rx="8" /><text x="501" y="72">on CPU</text></g>
    <g class="node node--muted"><rect x="606" y="50" width="112" height="44" rx="8" /><text x="662" y="72">sleeping</text></g>
    <path class="edge" d="M230 102V110H394V102" />
    <text class="edge-label" x="312" y="128">runqlat</text>
    <path class="edge" d="M404 102V110H598V102" />
    <text class="edge-label" x="501" y="128">cpudist</text>
    <path class="edge" d="M4 140V148H394V140" />
    <text class="edge-label" x="199" y="166">cpudist -O (off CPU)</text>
  </svg>
  <figcaption>runqlat measures CPU saturation; cpudist measures how long each burst of work lasts</figcaption>
</figure>

`cpudist` shows how long threads stay on CPU each time they run:

```
# cpudist 10 1
Tracing on-CPU time... Hit Ctrl-C to end.
     usecs               : count     distribution
         0 -> 1          : 0        |                                        |
         2 -> 3          : 2210     |*                                       |
         4 -> 7          : 31944    |*************                           |
         8 -> 15         : 96012    |****************************************|
        16 -> 31         : 40517    |****************                        |
        32 -> 63         : 18303    |*******                                 |
        64 -> 127        : 4021     |*                                       |
       128 -> 255        : 612      |                                        |
```

Most bursts last 4 to 31 µs: short requests that block again quickly. Long bursts (milliseconds) mean compute-heavy work that may be preempted. Options: `-m` milliseconds, `-O` off-CPU time instead, `-P` one histogram per process, `-p PID`.

`runqlat` shows how long runnable threads **waited** for a CPU, the most direct measure of CPU saturation:

```
# runqlat 10 1
Tracing run queue latency... Hit Ctrl-C to end.
     usecs               : count     distribution
         0 -> 1          : 18320    |**********                              |
         2 -> 3          : 41093    |***********************                 |
         4 -> 7          : 70452    |****************************************|
         8 -> 15         : 12881    |*******                                 |
        16 -> 31         : 2075     |*                                       |
        32 -> 63         : 310      |                                        |
        64 -> 127        : 44       |                                        |
       128 -> 255        : 8        |                                        |
       [...]
     16384 -> 32767      : 0        |                                        |
     32768 -> 65535      : 61       |                                        |
```

Most waits are under 8 µs, which is healthy. The 61 waits of 33 to 65 ms are not: on a lightly loaded VM they often mean the hypervisor throttled the guest, or a cgroup hit its CPU quota.

| Option | Meaning |
|---|---|
| `-m` | milliseconds |
| `-P` | one histogram per process |
| `--pidnss` | one histogram per PID namespace (container) |
| `-p PID` | one process |
| `-T` | timestamps on each output |

> **Note:** `runqlat` instruments every wakeup and context switch. On a busy server that is over a million events per second, and even a microsecond each adds up. Try `runqlen` first.

## runqlen: queue length, sampled

`runqlen` samples the run queue length of every CPU at 99 Hz, so its cost is negligible:

```
# runqlen 10 1
Sampling run queue length... Hit Ctrl-C to end.
     runqlen       : count     distribution
        0          : 3610     |****************************************|
        1          : 312      |***                                     |
        2          : 41       |                                        |
```

About 9% of samples found one or more threads waiting. `-C` prints one histogram per CPU (an unbalanced CPU stands out), `-O` prints **occupancy**: the % of time anything was waiting, a single number for dashboards and alerts.

## softirqs and hardirqs: interrupt time

`mpstat` shows `%soft` and `%irq` and `/proc/softirqs` and `/proc/interrupts` show counts. These tools show the **time** spent in each interrupt type, which CPU profilers often miss:

```
# softirqs 10 1
SOFTIRQ          TOTAL_usecs
rcu                     1204
sched                   2871
timer                   6390
net_rx                 48112

# hardirqs 10 1
HARDIRQ                    TOTAL_usecs
nvme0q3                           412
eth0-TxRx-1                      1930
eth0-TxRx-0                     22608
```

Here receiving packets (`net_rx`) costs the most, and queue 0 of `eth0` takes most of the hard interrupt time: check whether its IRQ is pinned to one CPU. `-d` prints a histogram per interrupt instead of a total; `-T` adds timestamps.

## bpftrace: your own tools

When no tool answers your question, write a one-liner. bpftrace also ships `runqlat.bt` and `runqlen.bt`.

| One-liner | What it does |
|---|---|
| `bpftrace -e 'tracepoint:syscalls:sys_enter_execve { join(args.argv); }'` | new processes with their arguments |
| `bpftrace -e 'tracepoint:raw_syscalls:sys_enter { @[pid, comm] = count(); }'` | syscalls by process |
| `bpftrace -e 'profile:hz:99 { @[comm] = count(); }'` | which processes are on CPU |
| `bpftrace -e 'profile:hz:49 { @[kstack, ustack, comm] = count(); }'` | user and kernel stacks, system-wide |
| `bpftrace -e 'profile:hz:49 /pid == 1290/ { @[ustack(5)] = count(); }'` | top 5 user frames of one process |
| `bpftrace -e 'tracepoint:sched:* { @[probe] = count(); }'` | count scheduler events by type |
| `bpftrace -e 'tracepoint:sched:sched_switch { @[kstack] = count(); }'` | kernel stacks that lead to a context switch |
| `bpftrace -e 'kprobe:vfs_* { @[func] = count(); }'` | calls to kernel `vfs_*` functions |
| `bpftrace -e 'uprobe:/lib/x86_64-linux-gnu/libc.so.6:pthread_create { printf("%s %d\n", comm, pid); }'` | new threads |

> **Note:** since glibc 2.34, `pthread_create` lives in `libc.so.6`, not in a separate `libpthread`. Current bpftrace writes tracepoint arguments as `args.argv`; older versions use `args->argv`.

To build your own scheduler tools, list what you can hook: `bpftrace -l 'tracepoint:sched:*'` shows the stable tracepoints (`sched_wakeup`, `sched_switch`, `sched_migrate_task`, ...), `bpftrace -lv` their arguments, and `bpftrace -l 'kprobe:sched*'` the kernel functions behind them. Scheduler events are frequent: aggregate in maps rather than printing each event.

## Other tools

| Tool | What it shows |
|---|---|
| `offcputime` (bcc) | stacks of threads while they are **off** CPU, and for how long |
| `execsnoop` (bcc) | every new process: catches the short-lived ones `top` misses |
| `syscount` (bcc) | syscall counts by type or process |
| `runqslower` (bcc) | individual run queue waits above a threshold, with the task name |
| `llcstat` (bcc) | last-level cache hit ratio per process (needs PMCs) |
| `lscpu`, `/proc/cpuinfo` | CPU model, cores, threads, caches, flags |
| `lstopo` (hwloc) | which logical CPUs share a core, cache and NUMA node |
| `cpupower idle-info` | idle states with their exit latency and usage |
| `atop` | `top` that also records short-lived processes |
| `valgrind --tool=callgrind` | exact call graph of one program, at a huge slowdown |

GPUs have no common tool set yet: vendor tools such as `nvidia-smi`, `intel_gpu_top` and `radeontop` show utilization, and `perf list | grep -i gpu` may show tracepoints.

> **Key idea:** `profile` tells you which code is on CPU, `runqlat` and `runqlen` how long threads wait for one, `softirqs` and `hardirqs` the interrupt time profilers miss. They summarize in the kernel, so they are cheap enough for production, except `runqlat` on very busy hosts.
