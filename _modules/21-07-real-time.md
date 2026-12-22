---
title: "Real time"
order: 7
level: scheduling
summary: "SCHED_FIFO and SCHED_RR, SCHED_DEADLINE with runtime, deadline, period and admission control, the fair server that replaced RT throttling, and PREEMPT_RT."
topics: ["SCHED_FIFO", "SCHED_DEADLINE", "fair server", "PREEMPT_RT"]
takeaways:
  - "`SCHED_FIFO` runs until it blocks or a higher priority appears; `SCHED_RR` adds a 100 ms timeslice among equal priorities."
  - "A runaway FIFO task owns its CPU, so a deferred per-CPU fair server (50 ms every 1 s) guarantees normal tasks some time."
  - "`SCHED_DEADLINE` takes runtime, deadline and period with runtime <= deadline <= period."
  - "EDF runs the nearest deadline, CBS throttles overruns, and admission control refuses with `EBUSY` what would overload the CPUs."
  - "A deadline task can't `fork()`; `PREEMPT_RT` (merged in 6.12) makes spinlocks sleep and runs interrupt handlers in threads."
---

## Fixed priorities: FIFO and RR

The rt class (`kernel/sched/rt.c`) runs the two POSIX real-time policies. Both use a static priority from 1 to 99, and a runnable task always beats every task of lower priority and every normal task. The kernel never adjusts these priorities.

| | `SCHED_FIFO` | `SCHED_RR` |
|---|---|---|
| runs until | it blocks, yields, or a higher priority becomes runnable | the same, or its timeslice ends |
| same priority | waits in line, first in first out | takes turns, round robin |
| timeslice | none | `RR_TIMESLICE`, 100 ms; `/proc/sys/kernel/sched_rr_timeslice_ms` |

The rt queue is built for constant-time picks: `struct rt_prio_array` (`kernel/sched/sched.h`) has one list per priority and a bitmap with one bit per non-empty list. Picking means finding the first set bit and taking the head of that list. Across CPUs, the rt class **pushes** and **pulls** tasks (`push_rt_tasks()`, `pull_rt_task()`, with `kernel/sched/cpupri.c` tracking each CPU's highest priority) so that, on N CPUs, the N most important real-time tasks are the ones running.

This is **soft** real time: the kernel tries hard but promises nothing. When a high-priority task waits for a lock held by a low-priority one, the holder borrows the waiter's priority (priority inheritance, `kernel/locking/rtmutex.c`): that is why `task_struct` keeps both `normal_prio` and `prio`.

## Starvation and the fair server

A `SCHED_FIFO` task stuck in a loop owns its CPU: nothing below it ever runs, not even the shell you'd use to kill it.

The book's kernels, and kernels until recently, answered with **RT throttling**: real-time tasks together may use at most `sched_rt_runtime_us` (950000) of every `sched_rt_period_us` (1000000), so normal tasks keep 5%. This wasted CPU whenever no normal task needed it.

Newer kernels use a **fair server** instead: a deadline entity per CPU, `rq->fair_server`, that runs fair tasks with deadline-class priority. It gets 50 ms every 1 s (set in `kernel/sched/deadline.c`) and is **deferred**: it only steps in when fair tasks have been starved for long enough that it must run now to get its 50 ms before the period ends. If the fair tasks got CPU anyway, or none is waiting, the real-time tasks run undisturbed. A second one, `ext_server`, protects sched_ext tasks the same way. Both can be tuned per CPU in `/sys/kernel/debug/sched/fair_server/cpuN/` and `.../ext_server/cpuN/`, files `runtime` and `period` in ns.

In the 7.4 tree, the rt throttle itself only exists with `CONFIG_RT_GROUP_SCHED` (real-time cgroups), and `sched_rt_runtime_us` now defaults to the full period (`kernel/sched/rt.c`); without RT groups it only sets the admission limit for deadline tasks (`Documentation/scheduler/sched-rt-group.rst`).

## SCHED_DEADLINE

Priorities say *who* goes first, not *when* work must be done. The deadline class (`kernel/sched/deadline.c`, since 3.14) lets a task say what it needs in time:

| Parameter | Meaning |
|---|---|
| `sched_runtime` | CPU time needed per activation (its worst case) |
| `sched_deadline` | it must have that time within this long after each activation |
| `sched_period` | how often it activates |

The rule is runtime ≤ deadline ≤ period (`__checkparam_dl()`), with a period between 100 µs and about 4 s (`/proc/sys/kernel/sched_deadline_period_min_us`, `..._max_us`).

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 210" role="img" aria-label="A deadline task with a runtime of 2 milliseconds, a deadline of 5 milliseconds and a period of 10 milliseconds. In each period it runs for 2 milliseconds somewhere before its deadline, 5 milliseconds after the period starts. The next period starts 10 milliseconds after the first.">
    <defs><marker id="rt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M40 110H728" marker-end="url(#rt-head)" />
    <path class="edge" d="M60 64V122" />
    <path class="edge" d="M380 64V122" />
    <path class="edge" d="M700 64V122" />
    <path class="edge" d="M220 60V122" style="stroke-dasharray: 5 4" />
    <path class="edge" d="M540 60V122" style="stroke-dasharray: 5 4" />
    <path class="edge" d="M60 150H218" marker-end="url(#rt-head)" />
    <path class="edge" d="M60 186H378" marker-end="url(#rt-head)" />
    <text class="edge-label" x="60" y="52">start</text>
    <text class="edge-label" x="220" y="48">deadline</text>
    <text class="edge-label" x="380" y="52">next start</text>
    <text class="edge-label" x="540" y="48">deadline</text>
    <text class="edge-label" x="139" y="142">deadline 5 ms</text>
    <text class="edge-label" x="219" y="178">period 10 ms</text>
    <text class="edge-label" x="720" y="134">time</text>
    <g class="node node--call"><rect x="90" y="78" width="64" height="30" rx="6" /><text x="122" y="93">2 ms</text></g>
    <g class="node node--call"><rect x="440" y="78" width="64" height="30" rx="6" /><text x="472" y="93">2 ms</text></g>
  </svg>
  <figcaption>runtime 2 ms, deadline 5 ms, period 10 ms: 20% of a CPU, always within 5 ms</figcaption>
</figure>

Two mechanisms make it work:

| Mechanism | What it does |
|---|---|
| **EDF**, earliest deadline first | among runnable deadline tasks, run the one whose absolute deadline is nearest; they sit in an rbtree sorted by deadline |
| **CBS**, constant bandwidth server | each task has a budget of `runtime` per period. If it overruns, it is throttled until the next period, so a buggy task can't steal time promised to others |

**Admission control** makes the promise checkable. Each task needs a bandwidth of runtime/period, and `sched_dl_overflow()` refuses a new task (`EBUSY`) if the total on a set of CPUs would exceed their capacity times `sched_rt_runtime_us`/`sched_rt_period_us`; the fair and ext servers' bandwidth counts too. If the tasks fit, every deadline is met as long as each task stays within its runtime.

Some rules that follow: a deadline task can't `fork()` (`EAGAIN`, `sched_fork()` in `kernel/sched/core.c`), and its CPU affinity must include every CPU of its root domain, normally all of them (`dl_task_check_affinity()` in `kernel/sched/syscalls.c`): admission was computed for those CPUs. `SCHED_FLAG_RECLAIM` lets it use bandwidth other deadline tasks left unused.

## PREEMPT_RT

Priorities and deadlines only help if the kernel can switch to the task in time. Even with full preemption, a spinlock section or an interrupt handler can delay that for a long while. `CONFIG_PREEMPT_RT`, developed outside mainline for about two decades and merged in 6.12, removes most of those delays: spinlocks and rwlocks become sleeping locks with priority inheritance (built on `rt_mutex`), interrupt handlers always run in threads (`irq/NN-name`, which you can prioritize with `chrt`), and softirqs become preemptible. Almost all kernel code becomes preemptible, at some cost in throughput. It is available on x86, arm64, arm, riscv and loongarch (`ARCH_SUPPORTS_RT`) and depends on `EXPERT` (`kernel/Kconfig.preempt`). Measuring its latency, for example with `cyclictest`, belongs in your lab VM.

## Try it

The rt settings, and the RR slice (the first value depends on your kernel version):

```
$ cat /proc/sys/kernel/sched_rt_period_us /proc/sys/kernel/sched_rt_runtime_us /proc/sys/kernel/sched_rr_timeslice_ms
1000000
950000
100
```

The fair server of CPU 0, in ns (root, debugfs):

```
$ sudo cat /sys/kernel/debug/sched/fair_server/cpu0/runtime /sys/kernel/debug/sched/fair_server/cpu0/period
50000000
1000000000
```

Start a deadline task (root) and look at it:

```
$ sudo chrt -d --sched-runtime 2000000 --sched-deadline 5000000 --sched-period 10000000 0 sleep 60 &
$ chrt -p $(pgrep -n sleep)
pid 6210's current scheduling policy: SCHED_DEADLINE
pid 6210's current scheduling priority: 0
pid 6210's current runtime/deadline/period parameters: 2000000/5000000/10000000
$ grep -E '^(policy|prio) ' /proc/6210/sched
policy                                       :                    6
prio                                         :                   -1
```

Admission control at work on a 4-CPU machine: each task asks for 90% of a CPU, and the fifth doesn't fit:

```
$ for i in 1 2 3 4 5; do sudo chrt -d --sched-runtime 9000000 --sched-deadline 10000000 --sched-period 10000000 0 sleep 5 & done
chrt: failed to set pid 0's policy: Device or resource busy
```

> **Key idea:** `SCHED_FIFO` and `SCHED_RR` give fixed priorities above all normal tasks; `SCHED_DEADLINE` gives a checked guarantee of runtime per period with EDF, CBS and admission control. A deferred fair server now keeps normal tasks alive under real-time load, and PREEMPT_RT makes almost the whole kernel preemptible.
