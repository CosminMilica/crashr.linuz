---
title: "Multitasking"
order: 1
level: scheduling
summary: "What the scheduler decides, why Linux preempts instead of waiting for programs to yield, and how its algorithm went from O(1) to CFS to EEVDF."
topics: ["preemption", "timeslice", "EEVDF", "kernel/sched/"]
takeaways:
  - "The scheduler answers one question per CPU, over and over: which runnable task runs next and for how long."
  - "It schedules tasks, not processes, and most tasks sleep, so only runnable ones (`R` in `ps`) compete."
  - "Linux is preemptive: the scheduler takes the CPU back when the timeslice ends, so a looping task can't freeze the system."
  - "The normal-task algorithm went from O(1) to CFS (2.6.23) to EEVDF (6.6), and the code lives in `kernel/sched/`."
  - "`vmstat` shows `r` (runnable tasks) and `cs` (context switches per second) live."
---

## One decision, over and over

[Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %}) and [top]({{ site.baseurl }}{% link _modules/08-01-top.md %}) showed you hundreds of processes on a machine with a handful of CPUs. The **scheduler** is the part of the kernel that shares the CPUs between them. On every CPU, again and again, it answers one question: *which runnable task runs next, and for how long?*

Two facts make that question easier than it looks:

- The kernel schedules **tasks**, not processes. Every thread is a task with its own `struct task_struct`, and the scheduler doesn't care which ones share memory. The Processes section covers the task structure itself.
- Most tasks are **asleep**. A shell waiting for keys, a server waiting for a connection, a daemon waiting for a timer: none of them wants the CPU. Only **runnable** tasks (state `R` in `ps`) take part in the decision.

A machine with 900 threads often has one or two runnable at a time. When there are more runnable tasks than CPUs, some must wait, and the scheduler decides who.

## Cooperative or preemptive

There are two ways to share a CPU:

| | Cooperative | Preemptive |
|---|---|---|
| who ends a turn | the task, by **yielding** | the scheduler, by **preempting** the task |
| a task that loops forever | freezes the system | loses the CPU when its turn ends |
| global decisions | impossible: the OS only acts when asked | the scheduler can enforce any policy |
| examples | Windows 3.1, classic Mac OS | Unix since the start, Linux, every modern OS |

Linux is preemptive. The stretch of time a task may run before the scheduler takes the CPU back is its **timeslice** (other systems say *quantum*). Picking timeslice lengths is harder than it sounds, and the next module shows why Linux doesn't hand out fixed ones.

Preempting a task in **user space** is always safe: the kernel can stop it at any instruction. Preempting the kernel itself, in the middle of a system call, needs care. That is the [Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %}) module.

## A short history

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Timeline of the Linux scheduler. 1991: a simple scheduler that scanned every task. 2.6.0 in 2003: the O(1) scheduler with per-CPU queues. 2.6.23 in 2007: the Completely Fair Scheduler with a virtual-runtime tree. 3.14 in 2014: the deadline class. 6.6 in 2023: EEVDF replaces CFS's algorithm. 6.12 in 2024: sched_ext for BPF schedulers, and PREEMPT_RT merged.">
    <defs><marker id="multi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M105 70H129" marker-end="url(#multi-head)" />
    <path class="edge" d="M235 70H259" marker-end="url(#multi-head)" />
    <path class="edge" d="M365 70H389" marker-end="url(#multi-head)" />
    <path class="edge" d="M495 70H519" marker-end="url(#multi-head)" />
    <path class="edge" d="M625 70H649" marker-end="url(#multi-head)" />
    <text class="edge-label" x="53" y="34">1991</text>
    <text class="edge-label" x="183" y="34">2.6.0, 2003</text>
    <text class="edge-label" x="313" y="34">2.6.23, 2007</text>
    <text class="edge-label" x="443" y="34">3.14, 2014</text>
    <text class="edge-label" x="573" y="34">6.6, 2023</text>
    <text class="edge-label" x="703" y="34">6.12, 2024</text>
    <text class="edge-label" x="53" y="118">scan all</text>
    <text class="edge-label" x="183" y="118">per-CPU</text>
    <text class="edge-label" x="183" y="136">queues</text>
    <text class="edge-label" x="313" y="118">vruntime</text>
    <text class="edge-label" x="313" y="136">tree</text>
    <text class="edge-label" x="443" y="118">EDF for</text>
    <text class="edge-label" x="443" y="136">real time</text>
    <text class="edge-label" x="573" y="118">lag and</text>
    <text class="edge-label" x="573" y="136">deadlines</text>
    <text class="edge-label" x="703" y="118">BPF, and</text>
    <text class="edge-label" x="703" y="136">PREEMPT_RT</text>
    <g class="node node--muted"><rect x="1" y="50" width="104" height="40" rx="8" /><text x="53" y="70">O(n)</text></g>
    <g class="node node--muted"><rect x="131" y="50" width="104" height="40" rx="8" /><text x="183" y="70">O(1)</text></g>
    <g class="node node--muted"><rect x="261" y="50" width="104" height="40" rx="8" /><text x="313" y="70">CFS</text></g>
    <g class="node node--call"><rect x="391" y="50" width="104" height="40" rx="8" /><text x="443" y="70">deadline</text></g>
    <g class="node node--ok"><rect x="521" y="50" width="104" height="40" rx="8" /><text x="573" y="70">EEVDF</text></g>
    <g class="node node--ok"><rect x="651" y="50" width="104" height="40" rx="8" /><text x="703" y="70">sched_ext</text></g>
  </svg>
  <figcaption>Grey: replaced. Amber and teal: in the kernel today.</figcaption>
</figure>

| Scheduler | What it did | Why it was replaced |
|---|---|---|
| **early** (to 2.4) | one global list; at each decision, compute a "goodness" for every task | cost grew with the number of tasks and CPUs |
| **O(1)** (2.6.0) | per-CPU queues, one list per priority, constant-time pick | guessed which tasks were "interactive" with heuristics that often guessed wrong |
| **CFS** (2.6.23) | fair share by weight: run the task with the least weighted runtime, kept in a red-black tree | latency was tuned with several knobs and wakeup heuristics |
| **EEVDF** (6.6) | same weights and tree, plus *lag* and *virtual deadlines* for latency | still current |

The book describes CFS as of 2.6.34. Since 6.6 the fair class implements **EEVDF** (Earliest Eligible Virtual Deadline First), per `Documentation/scheduler/sched-eevdf.rst`. The fair class's source file still opens with "Completely Fair Scheduling (CFS) Class", and many people still say CFS for the whole thing. Around it, the scheduler gained a **deadline class** (3.14), the **sched_ext** class for schedulers written in BPF (6.12), and **PREEMPT_RT**, which turns Linux into a real-time kernel, merged into mainline in 6.12 after almost twenty years outside it.

## Where the code lives

The book's `kernel/sched.c` and `kernel/sched_fair.c` are now a directory, `kernel/sched/`:

| File | What it holds |
|---|---|
| `core.c` | `schedule()`, `try_to_wake_up()`, `context_switch()`, the per-CPU run queues |
| `fair.c` | the fair class: `SCHED_NORMAL`, `SCHED_BATCH`, `SCHED_IDLE` (EEVDF) |
| `rt.c` | `SCHED_FIFO` and `SCHED_RR` |
| `deadline.c` | `SCHED_DEADLINE`, and the "servers" that protect normal tasks |
| `ext/ext.c` | sched_ext, the BPF scheduler class |
| `idle.c`, `stop_task.c` | the idle loop and the per-CPU stop task |
| `syscalls.c` | `nice()`, `sched_setattr()`, `sched_setaffinity()`, `sched_yield()` ... |
| `wait.c` | wait queues, used to sleep and wake up |

The rest of this section follows that list: policy and priorities, the classes, EEVDF, sleeping and waking, preemption, real time, and the system calls. [CPU scheduler]({{ site.baseurl }}{% link _perf/06-06-cpu-scheduler.md %}) in Systems Performance covers the same scheduler from the tuning side: load balancing, NUMA and the idle thread.

## Try it

Count tasks by state. Almost everything sleeps (`S`); `I` marks idle kernel threads:

```
$ ps -eLo stat= | cut -c1 | sort | uniq -c
    214 I
      2 R
    689 S
```

The kernel keeps the same numbers. `procs_running` counts runnable tasks right now, `ctxt` every context switch since boot, and the fourth field of `/proc/loadavg` is runnable/total:

```
$ grep -E '^(ctxt|procs_running|procs_blocked)' /proc/stat
ctxt 2368300859
procs_running 2
procs_blocked 0
$ cat /proc/loadavg
0.64 0.44 0.44 2/905 41873
```

`vmstat` shows the same live: `r` is runnable tasks, `cs` context switches per second:

```
$ vmstat 1 2
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 2  0      0 1328468 1080764 8246352    0    0    47   394 4120 3870  1  1 98  0  0  0
 1  0      0 1320296 1080764 8246404    0    0     0     0 2697 3861  0  0 99  0  0  0
```

> **Key idea:** the scheduler picks which runnable task runs on each CPU, and Linux preempts tasks instead of waiting for them to yield. The algorithm for normal tasks went from O(1) to CFS to EEVDF, but the job is the same.
