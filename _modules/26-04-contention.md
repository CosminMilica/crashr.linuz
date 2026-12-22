---
title: "Contention"
order: 4
level: concurrency
summary: "A lock that is held too often makes CPUs queue. Coarse versus fine-grained locking, how to avoid locks, and how to measure with lock_stat and perf lock."
topics: ["lock contention", "scalability", "lock_stat", "perf lock"]
takeaways:
  - "Contention is a lock wanted while someone holds it; one hot lock caps scalability, so hold locks briefly and never sleep in them."
  - "Coarse locks are easy but scale poorly; fine locks scale but add ordering and deadlock risk, so start coarse and split on data."
  - "The Big Kernel Lock shows it: every one-lock-for-everything design becomes the bottleneck; it was removed in 2.6.39."
  - "The best lock is none: per-CPU data, RCU, atomics, or a shorter critical region."
  - "Measure with `/proc/lock_stat` (needs `CONFIG_LOCK_STAT`) or `perf lock contention` on a normal kernel."
---

## Correct is not enough

Take a lock too rarely and you have a race. Take it too much and you have **lock contention**: a lock that is wanted while someone else holds it. The waiting task burns CPU (spin lock) or sleeps and wakes (mutex). Either way, CPUs that you paid for do nothing.

Contention is about **scalability**: how much faster does the system get when you add CPUs? In the ideal case, twice the CPUs do twice the work. One hot lock ruins this. If every CPU needs the same lock for 10% of its time, you cannot use more than about ten CPUs usefully. The eleventh just queues.

A lock gets hot when it is **held long**, **wanted often**, or both. The cheap rule: hold a lock as briefly as you can, and do not sleep, wait for I/O, or run big loops inside it.

## Coarse versus fine

The question for every design is the **granularity**: how much data does one lock cover?

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 235" role="img" aria-label="Left: four CPUs all go through one lock to reach a whole table, so they queue. Right: four CPUs each go to their own bucket lock and bucket, so they do not wait for each other.">
    <defs><marker id="conc-grain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="1" y="14">coarse: one lock</text>
    <text class="band-label" x="391" y="14">fine: one lock per bucket</text>
    <path class="edge" d="M71 48C100 48 100 105 148 105" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M71 98C100 98 110 108 148 108" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M71 148C100 148 110 112 148 112" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M71 198C100 198 100 120 148 117" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M240 112H276" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M461 48H498" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M461 98H498" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M461 148H498" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M461 198H498" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M590 48H626" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M590 98H626" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M590 148H626" marker-end="url(#conc-grain-head)" />
    <path class="edge" d="M590 198H626" marker-end="url(#conc-grain-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="70" height="36" rx="8" /><text x="36" y="48">CPU 0</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="70" height="36" rx="8" /><text x="36" y="98">CPU 1</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="70" height="36" rx="8" /><text x="36" y="148">CPU 2</text></g>
    <g class="node node--proc"><rect x="1" y="180" width="70" height="36" rx="8" /><text x="36" y="198">CPU 3</text></g>
    <g class="node node--call"><rect x="150" y="70" width="90" height="84" rx="8" /><text x="195" y="112">one lock</text></g>
    <g class="node node--muted"><rect x="278" y="70" width="90" height="84" rx="8" /><text x="323" y="112">table</text></g>
    <g class="node node--proc"><rect x="391" y="30" width="70" height="36" rx="8" /><text x="426" y="48">CPU 0</text></g>
    <g class="node node--proc"><rect x="391" y="80" width="70" height="36" rx="8" /><text x="426" y="98">CPU 1</text></g>
    <g class="node node--proc"><rect x="391" y="130" width="70" height="36" rx="8" /><text x="426" y="148">CPU 2</text></g>
    <g class="node node--proc"><rect x="391" y="180" width="70" height="36" rx="8" /><text x="426" y="198">CPU 3</text></g>
    <g class="node node--ok"><rect x="500" y="30" width="90" height="36" rx="8" /><text x="545" y="48">lock 0</text></g>
    <g class="node node--ok"><rect x="500" y="80" width="90" height="36" rx="8" /><text x="545" y="98">lock 1</text></g>
    <g class="node node--ok"><rect x="500" y="130" width="90" height="36" rx="8" /><text x="545" y="148">lock 2</text></g>
    <g class="node node--ok"><rect x="500" y="180" width="90" height="36" rx="8" /><text x="545" y="198">lock 3</text></g>
    <g class="node node--muted"><rect x="628" y="30" width="110" height="36" rx="8" /><text x="683" y="48">bucket 0</text></g>
    <g class="node node--muted"><rect x="628" y="80" width="110" height="36" rx="8" /><text x="683" y="98">bucket 1</text></g>
    <g class="node node--muted"><rect x="628" y="130" width="110" height="36" rx="8" /><text x="683" y="148">bucket 2</text></g>
    <g class="node node--muted"><rect x="628" y="180" width="110" height="36" rx="8" /><text x="683" y="198">bucket 3</text></g>
  </svg>
  <figcaption>Left: every access queues behind one lock. Right: accesses to different buckets never meet</figcaption>
</figure>

| | Coarse | Fine |
|---|---|---|
| lock covers | a whole table, subsystem or file system | one bucket, one object, one field group |
| easy to get right | yes: few locks, little nesting | harder: many locks, an order to follow, deadlock risk |
| scales | poorly | well, as long as accesses spread out |
| memory cost | tiny | one lock per object (a few bytes to dozens) |

A real example of fine locking is the futex hash table: each bucket, `struct futex_hash_bucket` in `kernel/futex/futex.h`, has its own `spinlock_t`, and it is padded to a cache line so two buckets do not share one.

> **Note:** do not go fine on day one. Start coarse, measure, and split only the lock the numbers point to. A scheme with many locks that nobody can reason about costs more than the contention it removed.

### The Big Kernel Lock

The book tells the history. Linux 2.0 got SMP with the **Big Kernel Lock**, one lock around nearly the whole kernel: the extreme of coarse. It was then slowly replaced with finer locks, subsystem by subsystem, because with more CPUs it was the one thing everyone waited for. The book says the BKL was on its way out. It is now gone: removed in 2.6.39, and `lock_kernel()` no longer exists anywhere in the tree. Only the lesson is left: every "one lock for everything" design ends up as the bottleneck.

## Avoiding the lock

The best lock is none at all. The Locking section covers the tools; here is where each one fits:

| Tool | Idea | Good for |
|---|---|---|
| **per-CPU data** | each CPU has its own copy, no sharing (`DEFINE_PER_CPU`, `this_cpu_inc()`) | counters, statistics, caches |
| **RCU** | readers take no lock at all; writers copy and swap a pointer | read-mostly data such as lists and routing tables |
| **atomics, lockless algorithms** | one indivisible instruction instead of a critical region | single counters, flags, reference counts |
| **a shorter critical region** | move work out of the lock | everything |

Statistics are a good example. `vm_event_states` in `mm/vmstat.c` is a per-CPU array of counters: CPUs bump their own copy with no lock, and the total is added up only when somebody reads it.

## Measure before you split

Do not guess where the contention is. Linux has two tools.

**`/proc/lock_stat`** needs `CONFIG_LOCK_STAT`, a debug option built on lockdep. It is off by default. When it is on, you enable collection and read the table, which gives for every lock class: contentions, wait time (min, max, total, average), acquisitions, hold time, and the four worst call sites that had to wait. Details: `Documentation/locking/lockstat.rst`.

**`perf lock`** works on a normal kernel, because it uses the lock tracepoints and, with `-b`, a BPF program. `perf lock contention` shows which locks tasks waited for and for how long. Its options are in `tools/perf/Documentation/perf-lock.txt`.

## Try it

On a normal kernel `lock_stat` is absent. The file exists only on a kernel built with `CONFIG_LOCK_STAT=y`:

```
$ ls /proc/lock_stat
ls: cannot access '/proc/lock_stat': No such file or directory
```

In your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})) with `CONFIG_LOCK_STAT=y` and some load running, you get something like this (sample output, trimmed):

```
# echo 1 > /proc/sys/kernel/lock_stat
# make -j4 -C /usr/src/linux >/dev/null &
# head -8 /proc/lock_stat | cut -c1-110
lock_stat version 0.4
-----------------------------------------------------------------------------------------
                              class name    con-bounces    contentions   waittime-min   ...
-----------------------------------------------------------------------------------------

                          &rq->__lock:         88710          91542           0.07   ...
```

And `perf lock`, also in the lab VM (it needs `perf` built with BPF support for `-b`; the numbers below are an example):

```
# perf lock contention -a -b -- sleep 3
 contended   total wait     max wait     avg wait         type   caller

       412     12.31 ms    310.20 us     29.88 us     spinlock   __wake_up_common_lock+0x2a
        97      2.04 ms    120.55 us     21.03 us        mutex   futex_wait_setup+0x61
```

Look for locks with a high total wait and then ask: is the lock too coarse, or is the code inside it too slow?

> **Key idea:** contention is the price of a lock that is held too long or too often. Keep the critical region short, split a lock only when the numbers say it is hot, and prefer per-CPU data or RCU where they fit.
