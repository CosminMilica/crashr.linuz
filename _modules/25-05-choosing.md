---
title: "Choosing"
order: 5
level: deferred-work
summary: "A decision ladder between threaded IRQ, workqueue, BH workqueue and softirq, and how to lock between bottom halves and process context."
topics: ["bottom halves", "spin_lock_bh", "local_bh_disable", "threaded IRQ"]
takeaways:
  - "Ask three questions in order: can it sleep, how fast must it start, and does the CPU matter."
  - "Default to a workqueue; use a threaded IRQ when the work belongs to one interrupt line, with `IRQF_ONESHOT` masking the line."
  - "Use the no-sleep kinds (BH workqueue, tasklet, softirq) only for speed; new drivers choose threaded IRQ or workqueue."
  - "Data shared with a softirq needs `spin_lock_bh()` on the process side, or a softirq on the same CPU spins forever."
  - "Never guard data shared with a softirq using a mutex, since a softirq can't sleep to take it."
---

## Three questions

Pick a mechanism by answering these in order:

1. **Can the work sleep?** (mutex, `GFP_KERNEL`, wait for a device, copy to user space.)
2. **How fast must it start?** Microseconds, or "soon" is fine?
3. **Does it matter which CPU runs it?** Same CPU as the interrupt (warm cache), or anywhere?

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 262" role="img" aria-label="A decision ladder. First question: can the work sleep? If yes, ask whether it belongs to one interrupt line: if so use a threaded IRQ, otherwise a workqueue. If it cannot sleep, ask whether it is a core subsystem with its own vector: if so a softirq, otherwise a BH workqueue.">
    <defs><marker id="defer-ch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 125C205 125 205 55 249 55" marker-end="url(#defer-ch-head)" />
    <path class="edge" d="M171 125C205 125 205 195 249 195" marker-end="url(#defer-ch-head)" />
    <path class="edge" d="M441 55C490 55 490 30 559 30" marker-end="url(#defer-ch-head)" />
    <path class="edge" d="M441 55C490 55 490 90 559 90" marker-end="url(#defer-ch-head)" />
    <path class="edge" d="M441 195C490 195 490 170 559 170" marker-end="url(#defer-ch-head)" />
    <path class="edge" d="M441 195C490 195 490 230 559 230" marker-end="url(#defer-ch-head)" />
    <text class="edge-label" x="180" y="78">yes</text>
    <text class="edge-label" x="180" y="178">no</text>
    <text class="edge-label" x="518" y="30">yes</text>
    <text class="edge-label" x="518" y="110">no</text>
    <text class="edge-label" x="518" y="150">yes</text>
    <text class="edge-label" x="518" y="250">no</text>
    <g class="node node--proc"><rect x="1" y="105" width="170" height="40" rx="8" /><text x="86" y="125">can it sleep?</text></g>
    <g class="node node--call"><rect x="251" y="35" width="190" height="40" rx="8" /><text x="346" y="55">one IRQ line?</text></g>
    <g class="node node--call"><rect x="251" y="175" width="190" height="40" rx="8" /><text x="346" y="195">own vector?</text></g>
    <g class="node node--ok"><rect x="561" y="10" width="178" height="40" rx="8" /><text x="650" y="30">threaded IRQ</text></g>
    <g class="node node--ok"><rect x="561" y="70" width="178" height="40" rx="8" /><text x="650" y="90">workqueue</text></g>
    <g class="node node--muted"><rect x="561" y="150" width="178" height="40" rx="8" /><text x="650" y="170">softirq (rare)</text></g>
    <g class="node node--ok"><rect x="561" y="210" width="178" height="40" rx="8" /><text x="650" y="230">BH workqueue</text></g>
  </svg>
  <figcaption>Most new code ends at one of the two teal boxes on the thread side</figcaption>
</figure>

## The ladder as a table

| Mechanism | Sleeps | Start latency | CPU | Use it when |
|---|---|---|---|---|
| threaded IRQ | yes | one wake-up | any, follows IRQ affinity | the work belongs to one interrupt line and needs to sleep; the default for new drivers |
| workqueue | yes | one wake-up, plus queue wait | any (unbound), or the queuing CPU (bound) | general deferral; anything triggered from a non-IRQ context too |
| BH workqueue | no | on the way out of the IRQ | the queuing CPU | fast, non-sleeping, per-CPU work, converting an old tasklet |
| tasklet | no | same as BH | the scheduling CPU | only in code you maintain; do not write new ones |
| softirq | no | same as BH | the raising CPU | never in a driver; only core subsystems with their own vector (net, block, timers, RCU) |

Rules of thumb:

- **Default to a workqueue.** It is the easiest to reason about: normal context, normal locking, a debugger and tracer see it as a task.
- **Use a threaded IRQ when the work is the interrupt.** A handler with a small non-sleeping half and a sleeping half is exactly `request_threaded_irq()` (see the interrupts section for the details): the kernel makes the thread, ties its CPU affinity to the line, and masks the line until the thread is done with `IRQF_ONESHOT`. You write fewer lines than with a workqueue.
- **Reach for the no-sleep kinds only for speed.** Packet processing at 10 Gb/s cannot afford a thread wake-up per frame; your USB keyboard can.

> **Note:** the book says to choose between softirq and tasklet. For a new driver today the real choice is between a threaded IRQ and a workqueue. Softirqs and tasklets are closed clubs.

## Locking between halves

Two contexts that touch the same data need a lock (full details in the concurrency and locking sections). Bottom halves add a twist: a softirq can interrupt process-context code **on the same CPU**, so a plain spin lock is not enough. If process context holds the lock and a softirq on this CPU tries to take it, the CPU spins forever.

| Shared between | Process-context side takes | Bottom-half side takes |
|---|---|---|
| process context and a **softirq/tasklet/BH work** | `spin_lock_bh(&l)` | `spin_lock(&l)` |
| two softirqs (same or different) | n/a | `spin_lock(&l)` |
| process context and a **workqueue** | any lock, `mutex` too | same: both are processes |
| a bottom half and a **hard IRQ handler** | `spin_lock_irqsave()` | `spin_lock_irqsave()` |

`spin_lock_bh()` does two things: it calls `local_bh_disable()` and then takes the lock. `spin_unlock_bh()` releases the lock and calls `local_bh_enable()`. The pair is declared in `include/linux/bottom_half.h`.

```c
/* simplified; see include/linux/bottom_half.h */
local_bh_disable();     /* softirqs on THIS CPU cannot start now */
/* ... touch per-CPU data shared with a softirq ... */
local_bh_enable();      /* and run any that arrived meanwhile */
```

The disable is a counter, not a flag: calls nest, and `local_bh_enable()` only runs pending softirqs when the count falls back to zero. It only protects against softirqs on the current CPU; use a real lock for other CPUs.

Do not guard data shared with a softirq with a mutex: the softirq cannot sleep, so it cannot take one.

## Try it

See which mechanism a driver used, from the thread names alone. A threaded IRQ has a thread named after the line; softirq users show in `/proc/softirqs`; workqueue users show as `kworker`:

```
$ ps -eo pid,comm | grep -E 'irq/|ksoftirqd' | head -4
  102 irq/25-nvme0q0
  103 irq/26-nvme0q1
   15 ksoftirqd/0
   26 ksoftirqd/1
```

Check whether BH disabling and softirqs are being used under your own load (kernel trace events, root):

```
$ sudo bpftrace -e 'tracepoint:irq:softirq_entry /args->vec == 3/ { @net_rx = count(); } interval:s:1 { exit(); }'
@net_rx: 1840
```

> **Key idea:** default to a workqueue, use a threaded IRQ when the work belongs to one interrupt line, and save the no-sleep mechanisms for hot paths. Data shared between process context and a bottom half needs `spin_lock_bh()`, so the bottom half can't preempt the lock holder on the same CPU.
