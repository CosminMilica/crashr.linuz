---
title: "Busy and waiting"
order: 4
level: cpus
summary: "Utilization, user and kernel time, saturation, preemption, priority inversion, processes versus threads, word size and compilers."
topics: ["utilization", "saturation", "preemption", "priority inversion"]
takeaways:
  - "High CPU utilization is not a problem by itself, and CPUs degrade less near 100% than disks do."
  - "Utilization counts stall cycles as busy, so a 100% CPU may mostly wait for memory."
  - "Check utilization per CPU: one at 100% while the rest idle means a single-threaded bottleneck."
  - "Throttling by a cgroup quota saturates a group while the host still has idle CPUs."
  - "Priority inversion is fixed by priority inheritance, for example `PTHREAD_PRIO_INHERIT`."
---

## Utilization

**CPU utilization** is the share of an interval a CPU spent busy, as a percentage. Busy means anything except the kernel's idle thread: application threads, kernel threads, interrupts.

- High utilization is not a problem by itself. It means the system is doing work you paid for.
- Unlike disks, CPUs don't degrade sharply near 100%: the kernel uses priorities and preemption, so important work still runs first.
- Utilization counts **stall cycles** as busy. A CPU at 100% may spend most of that time waiting for memory (see IPC in [Cycles & IPC]({{ site.baseurl }}{% link _perf/06-03-cycles-and-ipc.md %})).

Check it **per CPU**, not only as a system average: one CPU at 100% while the rest idle points to a single-threaded bottleneck.

## User time and kernel time

| Time | Spent in |
|---|---|
| **user** | the application's own code and its libraries |
| **kernel** (system) | system calls, kernel threads and interrupts |

The ratio tells you the kind of workload:

| Workload | Typical user/kernel |
|---|---|
| computation: image processing, machine learning, data analysis | about 99/1 |
| I/O-heavy: a web server doing lots of network I/O | about 70/30 |

These are rough guides. Where to read them (`us` and `sy` in `vmstat` and `top`) is in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

## Saturation

A CPU at 100% is **saturated**: more threads want to run than there are CPUs, and the extra ones wait. That wait is **scheduler latency**, and it is what users feel.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="Four CPUs each run a thread, so utilization is 100 percent. Three more runnable threads wait in a queue; that waiting is saturation.">
    <defs><marker id="busy-sat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M214 62H290" marker-end="url(#busy-sat-head)" />
    <text class="edge-label" x="116" y="20">saturation: 3 waiting</text>
    <text class="edge-label" x="505" y="142">utilization: 100%</text>
    <g class="node node--call"><rect x="20" y="45" width="60" height="34" rx="6" /><text x="50" y="62">T5</text></g>
    <g class="node node--call"><rect x="86" y="45" width="60" height="34" rx="6" /><text x="116" y="62">T6</text></g>
    <g class="node node--call"><rect x="152" y="45" width="60" height="34" rx="6" /><text x="182" y="62">T7</text></g>
    <g class="node node--ok"><rect x="292" y="4" width="200" height="54" rx="8" /><text x="392" y="31">CPU 0: T1</text></g>
    <g class="node node--ok"><rect x="508" y="4" width="200" height="54" rx="8" /><text x="608" y="31">CPU 1: T2</text></g>
    <g class="node node--ok"><rect x="292" y="66" width="200" height="54" rx="8" /><text x="392" y="93">CPU 2: T3</text></g>
    <g class="node node--ok"><rect x="508" y="66" width="200" height="54" rx="8" /><text x="608" y="93">CPU 3: T4</text></g>
  </svg>
  <figcaption>Utilization can't go past 100%; saturation shows how much demand is left over</figcaption>
</figure>

Saturation also happens **below** 100% physical utilization when a resource control caps a group of processes, as in containers and cloud instances. The group's quota runs out, its threads are **throttled**, and they wait even though the host has idle CPUs. cgroups are covered in [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}).

## Preemption

**Preemption** lets a higher-priority thread that becomes runnable take the CPU from a running lower-priority one at once, instead of waiting its turn. Important work skips the queue, which is why a saturated CPU hurts less than a saturated disk.

How quickly code running inside the kernel can be preempted depends on the kernel's preemption model: none, voluntary, full, or real-time (`PREEMPT_RT`, in the mainline kernel since 6.12).

## Priority inversion

**Priority inversion** happens when a low-priority thread holds something a high-priority thread needs, and a medium-priority thread keeps the low one off the CPU:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="High-priority thread C waits for a lock held by low-priority thread A. Medium-priority thread B preempts A, so A can't release the lock and C is delayed by B.">
    <defs><marker id="busy-pi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 56V114" marker-end="url(#busy-pi-head)" />
    <path class="edge" d="M569 109V138H223" marker-end="url(#busy-pi-head)" />
    <text class="edge-label" x="190" y="90">waits for lock</text>
    <text class="edge-label" x="400" y="130">preempts</text>
    <g class="node node--call"><rect x="1" y="10" width="220" height="44" rx="8" /><text x="111" y="32">C: high priority</text></g>
    <g class="node node--muted"><rect x="1" y="116" width="220" height="44" rx="8" /><text x="111" y="138">A: low, has lock</text></g>
    <g class="node node--proc"><rect x="440" y="63" width="258" height="44" rx="8" /><text x="569" y="85">B: medium priority</text></g>
  </svg>
  <figcaption>B never touches the lock, yet it delays C</figcaption>
</figure>

The fix is **priority inheritance**: while A holds the lock C wants, A temporarily runs at C's priority, so B can't preempt it. A releases the lock quickly and C runs. On Linux, user-space mutexes get this with `PTHREAD_PRIO_INHERIT` (built on PI futexes); the kernel's real-time mutexes use it internally.

## Processes or threads

To use many CPUs, an application needs many threads of execution. A program that can use all 64 CPUs of a machine in parallel can go up to 64 times faster; how close it gets is its **scalability**. There are two ways to get there (on Linux both are tasks to the scheduler):

| | Multiprocess | Multithreaded |
|---|---|---|
| created with | `fork()` / `clone()` | a threads API (pthreads) |
| memory overhead | an address space each (copy-on-write helps) | small: a stack and registers per thread |
| CPU overhead | creating and tearing down address spaces | small |
| communication | IPC: pipes, sockets, shared memory | direct, through shared memory and locks |
| a crash | kills one process | kills the whole application |
| freeing memory | a process exits and returns everything | through the allocator; may fragment |

Threads are usually faster but harder to get right. Either way, create enough of them to cover the CPUs you want to use. Sometimes fewer CPUs perform better, when lock contention and remote NUMA memory cost more than the extra parallelism gains. Thread basics are in [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %}).

## Word size and compilers

| Topic | What matters |
|---|---|
| **word size** | 32 or 64 bits: the size of integers, registers and pointers. 64-bit pointers make data bigger, but on x86-64 the extra registers and better calling convention more than make up for it. A 32-bit build runs on a 64-bit system, usually slower |
| **compiler options** | `-O2` or `-O3`, link-time (`-flto`) and profile-guided optimization can cut CPU time a lot |
| **target CPU** | `-march=` lets the compiler use newer instructions (AVX2, AVX-512). The binary then won't run on older CPUs |
| **compiler version** | newer compilers know newer CPUs. Sometimes just rebuilding is a win |

> **Key idea:** utilization says how busy CPUs are, saturation says how much work is waiting for them. Priorities and preemption make saturation tolerable, and enough threads plus a good compiler make the CPUs worth having.
