---
title: "Why defer"
order: 1
level: deferred-work
summary: "Top half and bottom half: what must happen now, what can wait, and the five mechanisms the kernel offers today for the waiting part."
topics: ["bottom halves", "softirq", "workqueue", "deferred work"]
takeaways:
  - "A handler masks its line and often all CPU interrupts, so the top half only touches hardware and the bottom half does the rest."
  - "If the work needs to sleep (a mutex, `GFP_KERNEL`, I/O), it must go in a bottom half that runs in a thread."
  - "Softirqs and tasklets run in softirq context and can't sleep; workqueues and threaded IRQs run in kernel threads and can."
  - "The tasklet is deprecated; the BH workqueue replaces it with softirq execution and the workqueue API."
  - "`/proc/softirqs` has a row per softirq and a column per CPU; `ksoftirqd/N` and `kworker/...` do the deferred work."
---

## Two halves of one job

An interrupt handler runs with its own line masked, and often with all interrupts off on that CPU. Every microsecond it spends is a microsecond when that CPU cannot hear anyone else. So handlers are split in two (see the interrupt handler section in this part for the first half):

| Half | Runs | Must do |
|---|---|---|
| **top half** | right away, interrupts masked | talk to the hardware: acknowledge, copy out what would be lost, say "more later" |
| **bottom half** | soon, interrupts enabled | everything else: parse packets, wake readers, finish the request |

A network card is the classic case. The top half takes the frame off the ring or just tells the card "stop interrupting me", and the long work (walk the IP and TCP layers, queue data to a socket) is the bottom half.

How to choose what goes where:

- **Time-critical or hardware-touching:** top half.
- **Could be late by a millisecond without harm:** bottom half.
- **Needs to sleep** (take a mutex, allocate with `GFP_KERNEL`, wait for I/O): bottom half, and only the kind that runs in a thread.

## A short history

- The first Linux had one mechanism, the **BH** (bottom half): 32 static slots, one runs at a time on the whole machine.
- Kernel 2.4 replaced it with **softirqs** and **tasklets**, and added **task queues** for the sleeping case.
- Kernel 2.5 and later replaced task queues with **work queues**. The old BH interface and task queues are long gone from the tree.

Today the same idea has more names, and the old ones are being retired. The book lists three mechanisms; the tree has more, and one of the book's three, the tasklet, is deprecated.

## What the kernel offers now

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Two groups of bottom halves. Softirq context, which cannot sleep: softirq, tasklet and BH workqueue. Thread context, which can sleep: workqueue and threaded IRQ. The top half in an interrupt can start any of them.">
    <defs><marker id="defer-why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 85C165 85 165 46 190 46" marker-end="url(#defer-why-head)" />
    <path class="edge" d="M141 85C165 85 165 140 190 140" marker-end="url(#defer-why-head)" />
    <g class="node node--call"><rect x="1" y="60" width="140" height="50" rx="8" /><text x="71" y="85">top half (IRQ)</text></g>
    <text class="edge-label" x="460" y="14">softirq context: cannot sleep</text>
    <g class="node node--call"><rect x="192" y="26" width="150" height="40" rx="8" /><text x="267" y="46">softirq</text></g>
    <g class="node node--muted"><rect x="352" y="26" width="170" height="40" rx="8" /><text x="437" y="46">tasklet (old)</text></g>
    <g class="node node--ok"><rect x="532" y="26" width="206" height="40" rx="8" /><text x="635" y="46">BH workqueue</text></g>
    <text class="edge-label" x="460" y="108">thread context: may sleep</text>
    <g class="node node--ok"><rect x="192" y="120" width="170" height="40" rx="8" /><text x="277" y="140">workqueue</text></g>
    <g class="node node--ok"><rect x="372" y="120" width="170" height="40" rx="8" /><text x="457" y="140">threaded IRQ</text></g>
  </svg>
  <figcaption>The top half hands the rest to one of these; the line between them is whether it may sleep</figcaption>
</figure>

| Mechanism | Context | Can sleep | Notes |
|---|---|---|---|
| softirq | softirq | no | fixed list of 10, built in; the same one can run on many CPUs at once |
| tasklet | softirq | no | built on two softirqs; one instance runs on one CPU at a time; **deprecated** |
| BH workqueue | softirq | no | the tasklet's replacement: the workqueue API, softirq execution |
| workqueue | kernel thread (`kworker`) | yes | the general-purpose answer |
| threaded IRQ | its own kernel thread | yes | the handler is split in two by `request_threaded_irq()` |
| timer | softirq or thread | depends | "run this at time T"; covered in a later section |

The first three share one engine: they all run when the CPU leaves interrupt context, or when something re-enables bottom halves. The last two are ordinary tasks the scheduler picks like any other (see [Sleep & wake-up]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %})).

Two files hold nearly all of it: `kernel/softirq.c` (softirqs and tasklets) and `kernel/workqueue.c` (work queues, including the BH ones).

> **Note:** "bottom half" is a role, not a mechanism. You will see the name in old comments and in function names like `local_bh_disable()`, where "BH" today means "softirq, tasklet and BH workqueue", all of them.

## Try it

Every softirq has a row, and each CPU a column. Pick two and watch them grow (output cut to three CPUs; yours has more):

```
$ head -4 /proc/softirqs
                    CPU0       CPU1       CPU2
          HI:          0          0          0
       TIMER:    3901550    3113838    3019915
      NET_TX:     106366       6470       6371
```

See the kernel threads that do the deferred work. `ksoftirqd/N` is one per CPU, `kworker/…` are the work queue threads (details in the next modules):

```
$ ps -eo pid,comm | grep -E 'ksoftirqd|kworker' | head -4
   15 ksoftirqd/0
   17 kworker/R-rcu_g
   26 ksoftirqd/1
   32 kworker/1:0H-events_highpri
```

> **Key idea:** an interrupt handler does the minimum with interrupts masked and leaves the rest for later. "Later" comes in two flavours: softirq context, fast but never allowed to sleep, and thread context, which can sleep, and is where most new code should go.
