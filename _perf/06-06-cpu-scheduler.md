---
title: "CPU scheduler"
order: 6
level: cpus
summary: "How Linux shares CPUs: time slices, preemption, load balancing, scheduling classes and policies, EEVDF, sched_ext, the idle thread and NUMA."
topics: ["EEVDF", "sched_ext", "chrt", "scheduling classes"]
takeaways:
  - "The scheduler time-shares, preempts and load-balances, but avoids migrating threads whose caches are hot."
  - "Classes are asked in order: deadline, real-time, then fair; `chrt` sets the policy."
  - "Each nice step is roughly a 10% difference in CPU share in the fair class."
  - "EEVDF replaced CFS as the fair scheduler in Linux 6.6."
  - "sched_ext (6.12) loads a BPF scheduler at runtime; if it crashes, threads fall back to the fair class."
---

## Three jobs

The kernel's CPU scheduler does three things:

| Job | What it means |
|---|---|
| **time sharing** | runnable threads take turns on the CPUs, more important ones first |
| **preemption** | a thread that wakes up with higher priority can take a CPU right away |
| **load balancing** | threads move from busy CPUs' run queues to idle or less busy ones |

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="CPU 0 has three threads in its run queue. They take turns on CPU 0, and a thread whose time slice is used goes back to the queue. An urgent thread that wakes up preempts the thread on CPU 0. Load balancing moves a queued thread from CPU 0's queue to CPU 1's queue.">
    <defs><marker id="sched-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M286 70H378" marker-end="url(#sched-head)" />
    <path class="edge" d="M440 46V30H187V51" marker-end="url(#sched-head)" />
    <path class="edge" d="M578 70H502" marker-end="url(#sched-head)" />
    <path class="edge" d="M187 89V168H246" style="stroke-dasharray: 5 4" marker-end="url(#sched-head)" />
    <path class="edge" d="M286 168H378" marker-end="url(#sched-head)" />
    <text class="edge-label" x="313" y="22">time slice used</text>
    <text class="edge-label" x="540" y="60">preempts</text>
    <text class="edge-label" x="100" y="134">load balancing</text>
    <text class="edge-label" x="80" y="74">CPU 0 queue</text>
    <text class="edge-label" x="80" y="190">CPU 1 queue</text>
    <g class="node node--muted"><rect x="170" y="53" width="34" height="34" rx="6" /></g>
    <g class="node node--muted"><rect x="210" y="53" width="34" height="34" rx="6" /></g>
    <g class="node node--muted"><rect x="250" y="53" width="34" height="34" rx="6" /></g>
    <g class="node node--muted"><rect x="250" y="151" width="34" height="34" rx="6" /></g>
    <g class="node node--proc"><rect x="380" y="48" width="120" height="44" rx="8" /><text x="440" y="70">CPU 0</text></g>
    <g class="node node--proc"><rect x="380" y="146" width="120" height="44" rx="8" /><text x="440" y="168">CPU 1</text></g>
    <g class="node node--call"><rect x="580" y="48" width="138" height="44" rx="8" /><text x="649" y="70">urgent task</text></g>
  </svg>
  <figcaption>Taking turns, jumping the queue, and spreading the load</figcaption>
</figure>

Moving a thread has a price: its data is in the old CPU's caches. The scheduler avoids migrating threads that ran recently (their caches are still "hot") unless the imbalance is worth it.

## Scheduling classes

Every thread belongs to a **scheduling class**. To pick the next thread for a CPU, the scheduler asks the classes in a fixed order and takes the first one that has something runnable:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 268" role="img" aria-label="Scheduling classes from first to last: stop, used only by the kernel; deadline, for SCHED_DEADLINE; rt, for SCHED_FIFO and SCHED_RR; fair, for SCHED_NORMAL, SCHED_BATCH and SCHED_IDLE; ext, for SCHED_EXT BPF schedulers; and idle, which only runs the per-CPU idle thread.">
    <defs><marker id="sched-class-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 38V46M120 82V90M120 126V134M120 170V178M120 214V222" />
    <text class="edge-label" x="460" y="25">kernel only: migration, CPU hotplug</text>
    <text class="edge-label" x="460" y="69">SCHED_DEADLINE</text>
    <text class="edge-label" x="460" y="113">SCHED_FIFO, SCHED_RR</text>
    <text class="edge-label" x="460" y="157">SCHED_NORMAL, SCHED_BATCH, SCHED_IDLE</text>
    <text class="edge-label" x="460" y="201">SCHED_EXT: a BPF scheduler (6.12+)</text>
    <text class="edge-label" x="460" y="245">the per-CPU idle thread only</text>
    <g class="node node--muted"><rect x="40" y="4" width="160" height="34" rx="8" /><text x="120" y="21">stop</text></g>
    <g class="node node--call"><rect x="40" y="48" width="160" height="34" rx="8" /><text x="120" y="65">deadline</text></g>
    <g class="node node--call"><rect x="40" y="92" width="160" height="34" rx="8" /><text x="120" y="109">rt</text></g>
    <g class="node node--proc"><rect x="40" y="136" width="160" height="34" rx="8" /><text x="120" y="153">fair</text></g>
    <g class="node node--ok"><rect x="40" y="180" width="160" height="34" rx="8" /><text x="120" y="197">ext</text></g>
    <g class="node node--muted"><rect x="40" y="224" width="160" height="34" rx="8" /><text x="120" y="241">idle</text></g>
  </svg>
  <figcaption>A runnable real-time thread always beats every normal thread</figcaption>
</figure>

You pick a class by setting a **policy** with `chrt` (or the `sched_setattr()` system call):

| Policy | Class | Behavior | `chrt` |
|---|---|---|---|
| `SCHED_DEADLINE` | deadline | earliest deadline first: the task asks for *runtime* µs of CPU every *period*, finished by its *deadline* | `-d` |
| `SCHED_FIFO` | rt | fixed priority 1 to 99. Runs until it blocks, yields, or a higher priority arrives | `-f` |
| `SCHED_RR` | rt | like FIFO, but threads of equal priority take turns in time slices | `-r` |
| `SCHED_NORMAL` | fair | the default (also called `SCHED_OTHER`). Shares weighted by nice value | `-o` |
| `SCHED_BATCH` | fair | CPU-bound work that should not preempt interactive tasks | `-b` |
| `SCHED_IDLE` | fair | the lowest possible weight: runs only when nothing else wants the CPU | `-i` |
| `SCHED_EXT` | ext | handed to the loaded BPF scheduler | set by the loader |

```
$ chrt -p 4121
pid 4121's current scheduling policy: SCHED_OTHER
pid 4121's current scheduling priority: 0
# chrt -f 50 ./audio-engine          # real-time FIFO, priority 50
$ chrt -i 0 ./reindex                  # only use spare CPU
```

> **Note:** the book maps `SCHED_IDLE` to the idle class. On Linux, `SCHED_IDLE` threads are handled by the fair class with a tiny weight; the idle class only runs the kernel's idle threads.

Nice values set the weight in the fair class: each step is roughly a 10% difference in CPU share. Using `nice` and `renice` is in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

## The fair class: from CFS to EEVDF

| Scheduler | Kernels | How it picks the next thread |
|---|---|---|
| **CFS** (Completely Fair Scheduler) | 2.6.23 to 6.5 | keeps threads in a red-black tree sorted by **virtual runtime** (CPU time used, scaled by weight) and runs the one with the least |
| **EEVDF** (Earliest Eligible Virtual Deadline First) | 6.6 and later | among threads that have had less than their fair share (**eligible**), runs the one with the earliest **virtual deadline**: when it would finish its next time slice |

The book describes CFS. EEVDF keeps the same ideas (weights, virtual runtime, a tree), so threads that use little CPU still get picked quickly. What changed: latency comes from the time slice (a shorter slice means an earlier deadline), and CFS's pile of wakeup heuristics and tunables is gone. The one main knob left is the base slice, `base_slice_ns` under `/sys/kernel/debug/sched/` (about 3 ms on machines with 8 or more CPUs).

The book's "run queue" is therefore a tree, but run queue is still the name everyone uses.

## sched_ext

Since Linux 6.12, the **ext** class lets you load a whole scheduler written as a **BPF program**, without rebuilding or rebooting the kernel. Ready-made ones come from the `scx` project (for example `scx_lavd` for latency-sensitive desktops and games, `scx_rusty` for load balancing on servers).

- You start one by running its loader. While it runs, it normally takes over all fair-class threads.
- If it exits, crashes, or leaves a runnable thread waiting too long, the kernel kicks it out and every thread goes back to the fair class. `SysRq-S` does the same by hand.
- It is a way to try scheduling ideas on a real workload, safely.

```
$ cat /sys/kernel/sched_ext/state
enabled
$ cat /sys/kernel/sched_ext/root/ops
lavd
```

## The idle thread

Each CPU has an **idle thread** (`swapper/N` in kernel stacks, PID 0). It runs when nothing else is runnable, at the lowest priority. It asks the **cpuidle governor** (`menu` or `teo`) to pick a C-state, sleeps the CPU, and the next interrupt wakes it. Deeper C-states save more power but take longer to wake (see [CPU hardware]({{ site.baseurl }}{% link _perf/06-05-cpu-hardware.md %})).

```
$ cat /sys/devices/system/cpu/cpuidle/current_governor
menu
```

The clock speed follows the scheduler too: the `schedutil` frequency governor raises or lowers it based on the scheduler's view of how busy each CPU is.

## NUMA and topology

The scheduler groups CPUs into nested **scheduling domains** that mirror the hardware, and balances load often at the bottom of the tree and rarely at the top, where moving a thread is expensive:

```
NUMA        both sockets           balance rarely: memory is far
└── PKG     one socket
    └── MC  cores sharing an L3
        └── SMT  hardware threads of one core   balance often: caches are shared
```

| Feature | What it does |
|---|---|
| **automatic NUMA balancing** | watches which memory a thread touches and moves the thread, or its pages, to the same node (`sysctl kernel.numa_balancing`, on by default on most distributions) |
| **SMT awareness** | fills idle cores before putting a second thread on a busy core's sibling |
| **cache awareness** | wakes a thread on a CPU that shares the LLC with the thread that woke it |
| **hybrid CPUs** | on chips with performance and efficiency cores, prefers the fast cores for busy threads. Energy Aware Scheduling (EAS) does this from a power model on ARM; Intel CPUs give hardware hints |

You can also group threads by hand, binding them to CPUs or giving them an exclusive set; see [CPU methods]({{ site.baseurl }}{% link _perf/06-07-cpu-methods.md %}).

> **Key idea:** the scheduler time-shares, preempts and balances. Classes decide who goes first (deadline, then real-time, then fair), EEVDF divides the fair share since 6.6, and sched_ext lets you swap in a BPF scheduler.
