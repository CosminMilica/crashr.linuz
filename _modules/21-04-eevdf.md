---
title: "EEVDF"
order: 4
level: scheduling
summary: "How the fair class picks a task today: virtual runtime, lag and eligibility, virtual deadlines from the slice, and an augmented rbtree."
topics: ["vruntime", "lag", "pick_eevdf()", "base_slice"]
takeaways:
  - "`vruntime` is CPU time scaled by weight, so a nice-5 task burns virtual time about three times faster than a nice-0 one."
  - "Lag is how far a task is from its fair share: positive lag means eligible, negative means it must wait."
  - "Among eligible tasks EEVDF runs the earliest virtual deadline, `vruntime + slice x 1024 / weight`."
  - "A shorter slice gives an earlier deadline and lower latency, but not more CPU: share comes from weight, latency from slice."
  - "The tree is sorted by deadline and tracks the smallest `vruntime` per subtree, so picking is O(log n)."
---

## From CFS to EEVDF

The book's CFS had one rule: run the task with the smallest **virtual runtime**. Latency came from two knobs, the *targeted latency* (the period in which every runnable task should run once, 20 ms in the book's example) and the *minimum granularity* (the shortest slice, 1 ms), plus wakeup heuristics on top.

Since 6.6 the fair class implements **EEVDF**, Earliest Eligible Virtual Deadline First, a 1995 algorithm that Peter Zijlstra adapted (`Documentation/scheduler/sched-eevdf.rst`). It keeps CFS's weights and virtual runtime and adds two ideas: **lag** decides *whether* a task may run, a **virtual deadline** decides *which* of those runs first. The targeted latency and the wakeup granularity are gone. The only main knob left is the **base slice**, which took the place of the minimum granularity.

## Virtual runtime

Every task in the fair class has a `struct sched_entity se` in its `task_struct` (`include/linux/sched.h`). The key fields:

| Field | What it holds |
|---|---|
| `load` | the weight, from the nice value |
| `exec_start`, `sum_exec_runtime` | when it last started running, total CPU time in ns |
| `vruntime` | virtual runtime: CPU time scaled by weight |
| `vlag` | its lag, saved when it leaves the queue |
| `slice`, `deadline` | the requested slice and the current virtual deadline |
| `run_node`, `min_vruntime` | its node in the tree and the tree's extra data (below) |

`update_curr()` in `kernel/sched/fair.c` does the time accounting. It runs on every timer tick (`task_tick_fair()`), and whenever a task is queued, dequeued or might be preempted:

```c
/* kernel/sched/fair.c (simplified) */
delta_exec = now - curr->exec_start;                 /* real ns since last update */
curr->exec_start = now;
curr->sum_exec_runtime += delta_exec;
curr->vruntime += calc_delta_fair(delta_exec, curr); /* × 1024 / weight */
if (update_deadline(cfs_rq, curr))                   /* slice used up? */
        resched_curr_lazy(rq);                       /* ask to reschedule */
```

At nice 0 (weight 1024) virtual time runs at real speed. At nice 5 (weight 335) it runs about three times faster, so the task "uses up" its share three times sooner. All times are in nanoseconds, independent of the timer tick.

## Lag and eligibility

Imagine the ideal CPU from the [Classes]({{ site.baseurl }}{% link _modules/21-03-classes.md %}) module. If every queued task had received exactly its share, they would all be at the same virtual time **V**. The kernel estimates V as the weight-average of every queued task's `vruntime`, in `avg_vruntime()`.

A task's **lag** is how far it is from that ideal: lagᵢ = wᵢ × (V − vᵢ).

| Lag | Meaning | Status |
|---|---|---|
| positive (vᵢ < V) | it got less than its share: the system owes it CPU | **eligible** |
| zero | exactly on schedule | eligible |
| negative (vᵢ > V) | it ran ahead of its share | must wait |

Only eligible tasks may be picked (`entity_eligible()`). The lags of all queued tasks add up to zero, so somebody is always eligible. To avoid huge numbers, `struct cfs_rq` keeps the sums relative to a moving reference point, `zero_vruntime`, which is the book's `min_vruntime` reworked.

## Virtual deadline and slice

Each task asks for a **slice** of CPU time, its request size. Its **virtual deadline** is when it would finish that slice in virtual time, set in `update_deadline()`:

    deadline = vruntime + slice × 1024 / weight

Among the eligible tasks, EEVDF runs the one with the **earliest virtual deadline**. When the running task reaches its deadline, it gets a new one and the CPU is offered to someone else.

| Setting | Default | Where |
|---|---|---|
| base slice | 0.7 ms × (1 + log₂ CPUs), CPUs capped at 8: 2.8 ms on 8 or more | `sysctl_sched_base_slice`; `/sys/kernel/debug/sched/base_slice_ns` |
| per-task slice | `sched_attr.sched_runtime` with `sched_setattr()`, for `SCHED_NORMAL` and `SCHED_BATCH`, clamped to 0.1 to 100 ms | `__setparam_fair()`, `se.custom_slice` |

A shorter slice gives an earlier deadline, so the task is picked sooner after it wakes up and a waking task with a shorter slice may preempt the running one (`PREEMPT_SHORT`). It does **not** give more CPU: the share still comes from the weight. Latency and share are now separate controls, which CFS could not offer.

## The tree

Each CPU's fair queue, `cfs_rq->tasks_timeline`, is a red-black tree (an `rb_root_cached`, which also caches the leftmost node). Two things changed since the book:

- It is **sorted by virtual deadline** (`entity_before()` compares `deadline`), not by vruntime. The leftmost task has the earliest deadline but may not be eligible.
- It is **augmented**: every node also stores the smallest `vruntime` in its subtree, `se->min_vruntime`, kept up to date on every insert, erase and rotation by the callbacks from `RB_DECLARE_CALLBACKS(... min_vruntime_cb ...)`. (It tracks `min_slice` and `max_slice` the same way.)

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="A fair run queue with five tasks sorted by virtual deadline. Root C has vruntime 7 and deadline 16. Its left child A has vruntime 12 and deadline 13, and A's right child B has vruntime 9 and deadline 15. The right child D has vruntime 14 and deadline 18, and D's right child E has vruntime 6 and deadline 21. V is 9.6, so A and D are not eligible. The left subtree's minimum vruntime is 9, which is eligible, so the search goes left, skips A, and picks B.">
    <defs><marker id="eevdf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M370 50L189 98" marker-end="url(#eevdf-head)" />
    <path class="edge" d="M370 50L551 98" marker-end="url(#eevdf-head)" />
    <path class="edge" d="M185 140L281 188" marker-end="url(#eevdf-head)" />
    <path class="edge" d="M555 140L651 188" marker-end="url(#eevdf-head)" />
    <text class="edge-label" x="236" y="64">min v 9</text>
    <text class="edge-label" x="504" y="64">min v 6</text>
    <text class="edge-label" x="85" y="206">V = 9.6</text>
    <text class="edge-label" x="85" y="226">eligible: v ≤ V</text>
    <g class="node node--ok"><rect x="295" y="10" width="150" height="40" rx="8" /><text x="370" y="30">C v=7 vd=16</text></g>
    <g class="node node--muted"><rect x="110" y="100" width="150" height="40" rx="8" /><text x="185" y="120">A v=12 vd=13</text></g>
    <g class="node node--muted"><rect x="480" y="100" width="150" height="40" rx="8" /><text x="555" y="120">D v=14 vd=18</text></g>
    <g class="node node--call"><rect x="210" y="190" width="150" height="40" rx="8" /><text x="285" y="210">B v=9 vd=15</text></g>
    <g class="node node--ok"><rect x="580" y="190" width="150" height="40" rx="8" /><text x="655" y="210">E v=6 vd=21</text></g>
  </svg>
  <figcaption>Left means an earlier deadline. Teal: eligible. Grey: not eligible. Amber: picked.</figcaption>
</figure>

`pick_eevdf()` uses both orders at once:

1. If the leftmost task (earliest deadline) is eligible, take it. Here it is A, which ran ahead: no.
2. Otherwise start at the root. If the left subtree's `min_vruntime` is eligible, an eligible task with an earlier deadline is down there: go left. Here 9 ≤ 9.6, so go to A.
3. Else, if this node is eligible, take it. If not, go right. A isn't, so go to B, which is: **B runs**, though C and E were eligible too, because B's deadline is earliest.

Each step goes one level down, so the search is O(log n). The running task is taken out of the tree while it runs and put back when it stops, as in the book.

## Sleeping without cheating

A fair scheduler has to stop tasks from gaming it by sleeping:

- When a task leaves the queue its lag is saved in `se->vlag`; when it wakes, `place_entity()` puts it back at V minus that lag. Positive lag (a light sleeper that was owed time) survives the sleep, and so does a debt.
- A task with **negative** lag that goes to sleep isn't removed at once. It stays in the tree marked `sched_delayed` until its lag is paid off, and only then leaves ("delayed dequeue"). Napping briefly no longer wipes a debt.

The switches for these behaviors are listed in `kernel/sched/features.h` (`PLACE_LAG`, `DELAY_DEQUEUE`, `RUN_TO_PARITY`, `PREEMPT_SHORT`, ...) and can be read in `/sys/kernel/debug/sched/features`.

## Try it

Pin two busy loops to CPU 0, one at nice 5, and let them fight for 20 seconds:

```
$ taskset -c 0 sh -c 'while :; do :; done' &
$ taskset -c 0 nice -n 5 sh -c 'while :; do :; done' &
$ sleep 20; ps -o pid,ni,pcpu,time,comm --ppid $$ | grep ' sh$'
    138   0 75.2 00:00:15 sh
    139   5 24.5 00:00:04 sh
```

The split is 1024 : 335. Their virtual runtimes (in ms) are equal, their real runtimes are not:

```
$ grep -E 'se\.(vruntime|sum_exec_runtime|slice)' /proc/138/sched /proc/139/sched
/proc/138/sched:se.vruntime                                  :         15079.340691
/proc/138/sched:se.sum_exec_runtime                          :         15066.604479
/proc/138/sched:se.slice                                     :              2800000
/proc/139/sched:se.vruntime                                  :         15080.577734
/proc/139/sched:se.sum_exec_runtime                          :          4930.191606
/proc/139/sched:se.slice                                     :              2800000
```

With debugfs mounted, root can see CPU 0's tree with its `eligible` column. The nice-5 task's deadline sits further out, because its slice is worth three times as much virtual time:

```
$ sudo awk '/^cpu#0/,/^cpu#1/' /sys/kernel/debug/sched/debug | grep -E ' (task|sh) ' | cut -c1-82
 S            task   PID       vruntime   eligible    deadline             slice
 R              sh   138     15081.341399   N       15083.140524           2.800000
>R              sh   139     15080.577734   E       15089.135651           2.800000
```

Kill the loops with `kill %1 %2`.

> **Key idea:** EEVDF lets a task run only when it is owed CPU (lag ≥ 0) and, among those, runs the earliest virtual deadline. Weight sets the share, the slice sets the latency, and a deadline-sorted rbtree that also tracks the smallest vruntime finds the pick in O(log n).
