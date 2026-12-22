---
title: "CPU vocabulary"
order: 1
level: cpus
summary: "Processor, core, hardware thread, logical CPU, scheduler and run queue: the words the rest of this section uses."
topics: ["core", "hardware thread", "logical CPU", "lscpu"]
takeaways:
  - "Logical CPUs equal sockets times cores times hardware threads, as `lscpu` shows."
  - "A logical CPU is what the kernel schedules on; two hardware threads are not two full cores."
  - "On most clouds one vCPU is one hardware thread on the host, not a whole core."
  - "`nproc` follows affinity, not cgroup quotas, so a 2-CPU container can still see 64 CPUs."
---

## From chip to CPU

"CPU" means different things to different people. A hardware vendor counts chips, the kernel counts anything it can run a thread on. These are the terms used in the rest of this section:

| Term | Meaning |
|---|---|
| **processor** | the physical chip in a socket on the board. Holds one or more cores |
| **core** | a complete, independent CPU inside a multicore chip. Scaling by adding cores is called chip-level multiprocessing (CMP) |
| **hardware thread** | one of several instruction streams a single core runs at the same time. This is simultaneous multithreading (SMT); Intel calls it Hyper-Threading |
| **logical CPU** | what the kernel schedules on: a hardware thread, a core, or a single-core processor. Also called a virtual processor |
| **CPU instruction** | one operation from the processor's instruction set: arithmetic, a memory load or store, a jump |
| **scheduler** | the kernel subsystem that decides which thread runs on which CPU, and for how long |
| **run queue** | the runnable threads waiting for a CPU. Linux keeps them in a tree, but the old name stuck |

> **Note:** a **vCPU** is a CPU that a hypervisor gives to a virtual machine. On most clouds one vCPU is one hardware thread on the host, not a whole core.

## Counting CPUs

The number of logical CPUs is a product of three numbers that `lscpu` prints:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>1</code><small>socket</small></span>
    <span class="part part--plain"><code> × </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>32</code><small>cores per socket</small></span>
    <span class="part part--plain"><code> × </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>2</code><small>threads per core</small></span>
    <span class="part part--plain"><code> = </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>64</code><small>logical CPUs</small></span>
  </div>
  <figcaption>One 32-core chip with SMT shows up as 64 CPUs</figcaption>
</figure>

```
$ lscpu
Architecture:             x86_64
CPU(s):                   64
  On-line CPU(s) list:    0-63
Model name:               AMD EPYC 7543 32-Core Processor
  Thread(s) per core:     2
  Core(s) per socket:     32
  Socket(s):              1
$ nproc
64
```

| Command | Shows |
|---|---|
| `lscpu` | sockets, cores, threads, caches, flags |
| `nproc` | the CPUs this process is allowed to run on |
| `grep -c ^processor /proc/cpuinfo` | the logical CPUs, one block each in `/proc/cpuinfo` |

> **Note:** `nproc` follows the CPU affinity of the process, not cgroup quotas. A container limited to 2 CPUs' worth of time can still see 64 CPUs and start 64 worker threads.

## Where threads wait

A thread that wants to run but has no CPU yet sits in a run queue. The scheduler takes threads from there and puts them on a logical CPU:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 112" role="img" aria-label="A thread that wakes up joins the run queue. The scheduler moves it onto a logical CPU. When it is preempted or its time slice ends, it goes back to the run queue.">
    <defs><marker id="vocab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M183 50H268" marker-end="url(#vocab-head)" />
    <path class="edge" d="M432 50H518" marker-end="url(#vocab-head)" />
    <path class="edge" d="M609 72V90H350V74" marker-end="url(#vocab-head)" />
    <text class="edge-label" x="225" y="22">wakes up</text>
    <text class="edge-label" x="475" y="22">scheduled</text>
    <text class="edge-label" x="480" y="106">preempted or slice used</text>
    <g class="node node--muted"><rect x="1" y="30" width="180" height="40" rx="8" /><text x="91" y="50">sleeping thread</text></g>
    <g class="node node--call"><rect x="270" y="30" width="160" height="40" rx="8" /><text x="350" y="50">run queue</text></g>
    <g class="node node--ok"><rect x="520" y="30" width="178" height="40" rx="8" /><text x="609" y="50">logical CPU</text></g>
  </svg>
  <figcaption>Time spent in the run queue is scheduler latency: the thread is ready but not running</figcaption>
</figure>

Process states and the basics of threads are in [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %}) and [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %}).

> **Key idea:** the kernel schedules threads on logical CPUs, and logical CPUs = sockets × cores × hardware threads. Two hardware threads on one core are not two full cores.
