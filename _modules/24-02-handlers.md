---
title: "Handlers"
order: 2
level: interrupts
summary: "What an interrupt handler is, what it returns (IRQ_NONE, IRQ_HANDLED, IRQ_WAKE_THREAD), and why the work is split into a top half and a bottom half."
topics: ["irq_handler_t", "irqreturn_t", "top half", "bottom half"]
takeaways:
  - "A handler is `irqreturn_t fn(int irq, void *dev_id)`; it gets no registers and no task, because it runs for the hardware."
  - "Return `IRQ_NONE` if the interrupt wasn't yours, `IRQ_HANDLED` if it was, or `IRQ_WAKE_THREAD` to hand off to a threaded part."
  - "Shared lines call every handler, and too many `IRQ_NONE` answers make the kernel print `nobody cared` and disable the line."
  - "Never return `IRQ_HANDLED` just to silence a message; `/proc/irq/N/spurious` shows the counters."
  - "Split the work: the top half acknowledges and takes the data with its line masked, the bottom half does everything that can wait."
---

## One function per device

An **interrupt handler** (also called an interrupt service routine, ISR) is a plain C function the driver of a device gives to the kernel. The kernel calls it each time that device raises its interrupt. The type is `irq_handler_t` in `include/linux/interrupt.h`:

```c
/* simplified from include/linux/interrupt.h */
typedef irqreturn_t (*irq_handler_t)(int irq, void *dev_id);
```

| Argument | Meaning |
|---|---|
| `irq` | the IRQ number that fired |
| `dev_id` | the pointer you gave when registering, usually your device structure |

Notice what is missing: there is no `pt_regs` and no way to say "which task". The handler runs for the hardware, not for any process. See [Interrupt context]({{ site.baseurl }}{% link _modules/24-05-interrupt-context.md %}).

## The return value

The handler returns `irqreturn_t`, defined in `include/linux/irqreturn.h`:

| Value | Say it when |
|---|---|
| `IRQ_NONE` | this interrupt was not from my device |
| `IRQ_HANDLED` | it was mine and I dealt with it |
| `IRQ_WAKE_THREAD` | it was mine; wake the threaded part to finish the job (see [Registering]({{ site.baseurl }}{% link _modules/24-03-registering.md %})) |

A helper makes the common case short: `IRQ_RETVAL(x)` gives `IRQ_HANDLED` if `x` is non-zero and `IRQ_NONE` otherwise.

The value is not decoration. Several handlers can share one line, and the kernel calls them all and ORs the results. If **every** handler on a line says `IRQ_NONE` too many times in a row, the kernel decides the interrupt is spurious or stuck, prints `irq N: nobody cared`, and disables that line. The code is in `kernel/irq/spurious.c`, and `/proc/irq/N/spurious` shows the counters. The lesson: never return `IRQ_HANDLED` just to make a message go away.

## Two halves

A handler runs with its interrupt line masked, and on many designs with other interrupts delayed too. Anything slow in there makes the whole machine feel slow: network packets are lost, the mouse stutters. But a device often needs a lot of work, such as parsing a packet and passing it up a protocol stack. So the work is split in two:

<figure class="flow" style="--w: 800px">
  <svg viewBox="0 0 800 150" role="img" aria-label="The top half runs right away in interrupt context: it acknowledges the device and copies the minimum. It then schedules the bottom half, which runs a little later with interrupts enabled and does the long work.">
    <defs><marker id="irq-half-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 65H194" marker-end="url(#irq-half-head)" />
    <path class="edge" d="M376 65H464" marker-end="url(#irq-half-head)" />
    <path class="edge" d="M602 65H655" marker-end="url(#irq-half-head)" />
    <text class="edge-label" x="420" y="54">schedule</text>
    <g class="node node--muted"><rect x="1" y="45" width="140" height="40" rx="8" /><text x="71" y="65">interrupt</text></g>
    <g class="node node--call"><rect x="198" y="45" width="178" height="40" rx="8" /><text x="287" y="65">top half: urgent</text></g>
    <g class="node node--proc"><rect x="466" y="45" width="136" height="40" rx="8" /><text x="534" y="65">later</text></g>
    <g class="node node--ok"><rect x="657" y="45" width="140" height="40" rx="8" /><text x="727" y="65">bottom half</text></g>
    <text class="edge-label" x="287" y="115">acknowledge, copy, return</text>
    <text class="edge-label" x="727" y="115">the long work</text>
  </svg>
  <figcaption>The top half answers the device; the bottom half does the thinking</figcaption>
</figure>

| | Top half | Bottom half |
|---|---|---|
| Runs | at once, when the interrupt arrives | soon, when the kernel finds a safe moment |
| Interrupts | its own line masked | enabled |
| Job | time-critical: tell the device "got it", read its status, take the data out of its buffer | everything that can wait |
| Rule of thumb | as short as you can make it | can be long, and in some forms can sleep |

A split example: a network card interrupts. The top half acknowledges the card and queues the work. The bottom half (the softirq `NET_RX`) walks the packets through IP and TCP. The mechanisms for the second half are in section 25, "Deferred work": softirqs, tasklets, workqueues. Newer drivers also have a fourth option, built into the interrupt code itself: the **threaded** handler, in [Registering]({{ site.baseurl }}{% link _modules/24-03-registering.md %}).

> **Note:** "Top" and "bottom" describe time, not position in the file. Both halves usually live in the same driver.

## Try it

Handlers have names. The name is the string the driver gave at registration, and sysfs lists it per IRQ (a shared line lists several):

```
$ cat /sys/kernel/irq/*/actions | head -4
arch_timer
uart-pl011
rtc-pl031
virtio0
```

To see the spurious counters of one line (count, unhandled, last unhandled in ms):

```
$ cat /proc/irq/15/spurious
count 16763
unhandled 0
last_unhandled 0 ms
```

> **Key idea:** a handler gets the IRQ number and your `dev_id`, and answers whether the interrupt was yours. It does the urgent part and hands the rest to a bottom half, so that interrupts stay masked as briefly as possible.
