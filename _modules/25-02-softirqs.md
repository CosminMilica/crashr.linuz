---
title: "Softirqs"
order: 2
level: deferred-work
summary: "The ten fixed softirq vectors, when they run (irq exit, local_bh_enable, ksoftirqd), the restart limits and what changes on PREEMPT_RT."
topics: ["softirq", "ksoftirqd", "raise_softirq", "PREEMPT_RT"]
takeaways:
  - "A softirq is one of ten compile-time slots with a per-CPU pending mask; you can't add one without rebuilding the kernel."
  - "`raise_softirq()` marks it pending on the current CPU, so the work stays where its data is warm."
  - "The same handler can run on all CPUs at once, so its data must be per-CPU or locked, and it may not sleep."
  - "Pending softirqs run at `irq_exit()`, at `local_bh_enable()`, or in the per-CPU `ksoftirqd` thread."
  - "After 2 ms or 10 passes the loop hands leftovers to `ksoftirqd` so users don't starve; `PREEMPT_RT` runs softirqs in threads."
---

## A table of ten

A softirq is the lowest-level bottom half. There is no way to add one at run time: the list is an `enum` in `include/linux/interrupt.h`, and a new entry needs a kernel rebuild. The kernel has a fixed table of ten slots, one handler per slot, and a per-CPU bit mask of which slots are pending.

| # | Name | Used by |
|---|---|---|
| 0 | `HI_SOFTIRQ` | high-priority tasklets and BH work |
| 1 | `TIMER_SOFTIRQ` | ordinary kernel timers |
| 2 | `NET_TX_SOFTIRQ` | sending packets |
| 3 | `NET_RX_SOFTIRQ` | receiving packets |
| 4 | `BLOCK_SOFTIRQ` | block I/O completion |
| 5 | `IRQ_POLL_SOFTIRQ` | `irq_poll`, polled I/O completion |
| 6 | `TASKLET_SOFTIRQ` | normal tasklets and BH work |
| 7 | `SCHED_SOFTIRQ` | scheduler load balancing |
| 8 | `HRTIMER_SOFTIRQ` | high-resolution timers |
| 9 | `RCU_SOFTIRQ` | RCU callbacks |

The names are in the array `softirq_to_name` in `kernel/softirq.c`, which is where `/proc/softirqs` gets its labels. The order is the priority: slot 0 runs first, `RCU_SOFTIRQ` last.

The book lists nine; today there are ten. `IRQ_POLL_SOFTIRQ` is the new one, between `BLOCK_SOFTIRQ` and `TASKLET_SOFTIRQ`.

## Registering and raising

A subsystem installs its handler once at boot, then marks the slot pending whenever there is work:

```c
/* simplified; see kernel/softirq.c and net/core/dev.c */
open_softirq(NET_RX_SOFTIRQ, net_rx_action);   /* boot: fill the slot */

raise_softirq(NET_RX_SOFTIRQ);                 /* later: set the pending bit */
```

`raise_softirq()` sets the bit in the **current CPU's** pending mask. That is the whole point: the work stays on the CPU that got the interrupt, with its data still warm in cache. The handler is `void (*action)(void)`: no arguments, and it must find its own work, usually in per-CPU queues.

Because one softirq can be pending on many CPUs, the **same handler can run at the same time on all of them**. So its data must be per-CPU or locked. That is why softirqs scale so well, and why they are harder to write than tasklets.

## When they run

Pending softirqs are run at three points:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="A hardware interrupt runs its handler, which raises a softirq. Softirqs then run in one of three places: at the end of the interrupt in irq_exit, when code calls local_bh_enable, or in the ksoftirqd thread if there is too much work.">
    <defs><marker id="defer-sirq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 100H209" marker-end="url(#defer-sirq-head)" />
    <path class="edge" d="M361 100C400 100 400 35 449 35" marker-end="url(#defer-sirq-head)" />
    <path class="edge" d="M361 100H449" marker-end="url(#defer-sirq-head)" />
    <path class="edge" d="M361 100C400 100 400 165 449 165" marker-end="url(#defer-sirq-head)" />
    <path class="edge" d="M609 35H640V80" marker-end="url(#defer-sirq-head)" />
    <path class="edge" d="M609 165H640V120" marker-end="url(#defer-sirq-head)" />
    <g class="node node--proc"><rect x="1" y="80" width="160" height="40" rx="8" /><text x="81" y="100">hardware IRQ</text></g>
    <g class="node node--call"><rect x="211" y="80" width="150" height="40" rx="8" /><text x="286" y="100">raise_softirq</text></g>
    <g class="node node--call"><rect x="451" y="15" width="158" height="40" rx="8" /><text x="530" y="35">irq_exit()</text></g>
    <g class="node node--call"><rect x="451" y="80" width="158" height="40" rx="8" /><text x="530" y="100">local_bh_enable</text></g>
    <g class="node node--muted"><rect x="451" y="145" width="158" height="40" rx="8" /><text x="530" y="165">ksoftirqd/N</text></g>
    <g class="node node--ok"><rect x="642" y="80" width="97" height="40" rx="8" /><text x="690" y="100">handlers</text></g>
  </svg>
  <figcaption>The pending bits stay on the CPU; whoever gets there first runs the handlers</figcaption>
</figure>

1. **At the end of a hardware interrupt**, in `irq_exit()`: the usual path. The handler ran, set a bit, and as the interrupt unwinds `invoke_softirq()` runs what is pending, with interrupts enabled again.
2. **When code re-enables bottom halves**: `local_bh_enable()` checks the pending mask and runs it there and then, in the caller's process context.
3. **In `ksoftirqd`**: one kernel thread per CPU (`ksoftirqd/0`, `ksoftirqd/1`…), woken when the first two paths decide they have done enough.

## The restart limit

A busy network card can raise `NET_RX` again before the last pass is even over. If the softirq loop kept going, user programs on that CPU would starve. So `kernel/softirq.c` bounds it:

| Limit | Value | Meaning |
|---|---|---|
| `MAX_SOFTIRQ_TIME` | 2 ms | stop looping after this much time |
| `MAX_SOFTIRQ_RESTART` | 10 | stop after this many passes, even if time is left |
| `need_resched()` | | stop at once if a higher-priority task is waiting |

When a limit hits with softirqs still pending, the loop wakes `ksoftirqd` and returns. That thread is an ordinary scheduled task (the book says nice 19; the tree sets no nice value), so the leftover work competes fairly with user tasks and the machine stays usable under a flood. It shows in `top` as `ksoftirqd` using CPU. The 2 ms time bound is a later addition on top of the pass count.

> **Note:** a softirq handler runs in interrupt-like context. It may not sleep, may not take a mutex, and may not touch user memory. It also cannot use `current` for anything meaningful: whoever was running when the interrupt hit is unrelated.

## PREEMPT_RT

On a kernel built with `CONFIG_PREEMPT_RT`, the bottom halves must not add unbounded latency. So softirqs do not run at `irq_exit()` at all. `invoke_softirq()` only wakes `ksoftirqd`, and `local_bh_disable()` becomes a per-CPU lock that sleeping tasks can take. A softirq then behaves like a normal, preemptible thread. Same code, different context (`kernel/softirq.c`, the `CONFIG_PREEMPT_RT` branches).

## Try it

Run a download or a ping flood and watch `NET_RX` grow on some CPUs (the interrupt CPU), `TIMER` on all:

```
$ watch -d -n1 'grep -E "NET_RX|TIMER" /proc/softirqs'
       TIMER:    3902118    3114002    3020377
      NET_RX:      44018     190211      12840
```

Count which softirq vectors run, per second (vector 1 = TIMER, 3 = NET_RX, 9 = RCU). Needs root:

```
$ sudo bpftrace -e 'tracepoint:irq:softirq_entry { @[args->vec] = count(); } interval:s:1 { exit(); }'
@[2]: 2
@[1]: 588
@[9]: 1204
```

Is `ksoftirqd` busy? A high `TIME+` on one CPU's thread means that CPU is overloaded with softirq work:

```
$ ps -eo pid,comm,time | grep ksoftirqd | head -2
   15 ksoftirqd/0    00:00:03
   26 ksoftirqd/1    00:00:01
```

> **Key idea:** a softirq is one of ten compile-time slots, raised per CPU and run at interrupt exit or `local_bh_enable()`; handlers run concurrently on all CPUs and may not sleep. After 2 ms or 10 passes the rest goes to `ksoftirqd` so users do not starve.
