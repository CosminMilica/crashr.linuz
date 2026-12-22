---
title: "The path"
order: 6
level: interrupts
summary: "Every step from a CPU taking an interrupt to your handler running: IDT entry, irq_desc, the flow handler, the action list. Plus /proc/interrupts, SMP affinity and managed affinity."
topics: ["irq_desc", "flow handler", "/proc/interrupts", "smp_affinity"]
takeaways:
  - "The x86-64 route: IDT stub, `common_interrupt()`, `vector_irq[]` lookup, `irq_desc`, flow handler, `handle_irq_event()`, actions."
  - "The flow handler speaks the controller's protocol: `handle_fasteoi_irq()` for modern ones, `handle_edge_irq()` acks first."
  - "`irq_desc` holds `handle_irq`, the `action` list (several if shared), and the per-CPU counters `/proc/interrupts` prints."
  - "`/proc/irq/N/smp_affinity` is a hex CPU mask (`_list` form: `0-3,8`); `effective_affinity` shows where it really goes."
  - "Multi-queue devices with `PCI_IRQ_AFFINITY` get managed interrupts: the kernel assigns CPUs and `smp_affinity` is read-only."
---

## The route, on x86-64

Here is everything that happens between "the controller sends vector 0x31 to CPU 2" and "your function starts". The book walks the 2010 version; the names have changed a lot.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 385" role="img" aria-label="On x86 the CPU takes the vector from the IDT into common_interrupt, which switches to the interrupt stack and looks the vector up in the per-CPU vector_irq table to get a struct irq_desc. It calls desc handle_irq, the flow handler such as handle_fasteoi_irq or handle_edge_irq, which calls handle_irq_event. That walks the action list and calls each handler. The device handler returns IRQ_HANDLED.">
    <defs><marker id="irq-path-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M210 40V70" marker-end="url(#irq-path-head)" />
    <path class="edge" d="M210 110V140" marker-end="url(#irq-path-head)" />
    <path class="edge" d="M210 180V210" marker-end="url(#irq-path-head)" />
    <path class="edge" d="M210 250V280" marker-end="url(#irq-path-head)" />
    <path class="edge" d="M210 320V350" marker-end="url(#irq-path-head)" />
    <g class="node node--muted"><rect x="0" y="0" width="420" height="40" rx="8" /><text x="210" y="20">CPU takes vector N: IDT entry</text></g>
    <g class="node node--call"><rect x="0" y="70" width="420" height="40" rx="8" /><text x="210" y="90">common_interrupt() on the irq stack</text></g>
    <g class="node node--call"><rect x="0" y="140" width="420" height="40" rx="8" /><text x="210" y="160">vector_irq[N] gives struct irq_desc</text></g>
    <g class="node node--call"><rect x="0" y="210" width="420" height="40" rx="8" /><text x="210" y="230">desc-&gt;handle_irq(): the flow handler</text></g>
    <g class="node node--call"><rect x="0" y="280" width="420" height="40" rx="8" /><text x="210" y="300">handle_irq_event(): walk the action list</text></g>
    <g class="node node--ok"><rect x="0" y="350" width="420" height="34" rx="8" /><text x="210" y="367">your handler(irq, dev_id)</text></g>
    <text class="edge-label" x="620" y="90">arch/x86/kernel/irq.c</text>
    <text class="edge-label" x="620" y="230">kernel/irq/chip.c</text>
    <text class="edge-label" x="620" y="300">kernel/irq/handle.c</text>
  </svg>
  <figcaption>Architecture code up to the descriptor; from there on, generic code shared by all architectures</figcaption>
</figure>

| Step | Where | What |
|---|---|---|
| IDT entry | `arch/x86/include/asm/idtentry.h` | a tiny asm stub per vector pushes the vector number and jumps to `common_interrupt` |
| `common_interrupt()` | `DEFINE_IDTENTRY_IRQ` in `arch/x86/kernel/irq.c` | enters the kernel's accounting (`irqentry_enter()`), switches to the interrupt stack, runs the body |
| lookup | `call_irq_handler()` | reads this CPU's `vector_irq[vector]` table: the answer is a `struct irq_desc` |
| flow handler | `desc->handle_irq`, `kernel/irq/chip.c` | knows the *controller's* protocol: when to mask, when to acknowledge |
| `handle_irq_event()` | `kernel/irq/handle.c` | drops the descriptor lock, runs every action on the line, adds entropy |
| action | `struct irqaction` | `handler`, `dev_id`, `name`, `thread_fn`: what `request_irq()` created |

On arm64 the front end differs and the rest is identical: the GIC driver's `__gic_handle_irq()` (`drivers/irqchip/irq-gic-v3.c`) reads the hardware number from the controller and calls `generic_handle_domain_irq()`, which finds the same kind of `irq_desc` and calls `desc->handle_irq`.

## Flow handlers

Edge-triggered and level-triggered lines need different care, and some controllers want an explicit "end of interrupt". Each descriptor gets the flow handler that fits its type, and the handler is where those differences live:

| Flow handler | For | Order of work |
|---|---|---|
| `handle_fasteoi_irq()` | most modern controllers: GIC, x86 APIC with MSI | run the handlers, then one EOI to the controller |
| `handle_edge_irq()` | edge-triggered lines | acknowledge first, so a new edge during the handler is not lost, then run |
| `handle_level_irq()` | level lines on a simple controller | mask the line, acknowledge, run the handlers, unmask |
| `handle_percpu_irq()` | per-CPU interrupts such as timers and IPIs | no locking or masking needed |

The descriptor is `struct irq_desc` in `include/linux/irqdesc.h`. The important fields: `handle_irq` (the flow handler), `action` (a linked list of `struct irqaction`, more than one if shared), `irq_data` (hardware number, controller chip, domain), `kstat_irqs` (per-CPU counters, which `/proc/interrupts` prints), `depth` (nested `disable_irq()` count) and `lock`.

> **Note:** The book describes `do_IRQ()` and `handle_IRQ_event()`. Neither exists today. x86 uses the IDT-entry macros, and the generic part is `handle_irq_event()`. The old per-architecture assembly is mostly gone.

## Reading /proc/interrupts

```
           CPU0       CPU1
  1:        105          0   IO-APIC   1-edge      i8042
 28:     883214          0   PCI-MSIX-0000:00:1f.6   0-edge      enp0s31f6
LOC:    1203442    1190018   Local timer interrupts
```

| Column | Source |
|---|---|
| number or name | the IRQ number, or an architecture-specific counter like `LOC` (local timer), `RES` (reschedule IPI), `CAL` (cross-CPU call), `TLB` (TLB shootdown). These are in `arch/x86/kernel/irq.c` |
| per-CPU counts | `kstat_irqs` |
| controller, hwirq, trigger | `irq_data.chip`, hardware number, and edge or level |
| name | the `name` argument of `request_irq()` |

## Choosing the CPU

By default the controller can deliver a line to any CPU. You control that per line in `/proc/irq/N/`:

| File | Meaning |
|---|---|
| `smp_affinity` | a bitmask of allowed CPUs, in hex |
| `smp_affinity_list` | the same, as `0-3,8` |
| `effective_affinity` | where the controller really sends it today |
| `/proc/irq/default_smp_affinity` | the mask given to lines created later |

Writing `2` to `smp_affinity` pins the line to CPU 1. Why bother: keep a hot NIC queue on the CPU that processes its packets (warm cache), or keep it away from a CPU running latency-critical code. A user daemon, `irqbalance`, spreads lines across CPUs by rewriting these files. Drivers can opt out with `IRQF_NOBALANCING`.

For multi-queue devices the kernel does the spreading itself. With `PCI_IRQ_AFFINITY` in `pci_alloc_irq_vectors()`, the queue interrupts become **managed**: the kernel assigns each vector a CPU set (`irq_create_affinity_masks()`) at allocation, and the flag `IRQD_AFFINITY_MANAGED` makes `smp_affinity` read-only for them. When all CPUs of a queue go offline, the kernel shuts the vector down, and the block layer stops using that queue. That is what you see on an NVMe disk: one queue per CPU, one interrupt per queue.

## Try it

Which interrupts are busy right now? Take the delta over one second:

```
$ grep -E 'LOC|timer' /proc/interrupts; sleep 1; grep -E 'LOC|timer' /proc/interrupts
LOC:    1203442    1190018   Local timer interrupts
LOC:    1203691    1190265   Local timer interrupts
```

About 250 ticks a second per CPU here, the timer frequency. Who is allowed where:

```
$ cat /proc/irq/default_smp_affinity
f
$ cat /proc/irq/28/smp_affinity_list /proc/irq/28/effective_affinity_list
0-3
2
```

Pin that line to CPU 1 (as root), and watch the count move to the second column:

```
# echo 1 > /proc/irq/28/smp_affinity_list
$ grep enp0s31f6 /proc/interrupts
 28:     883214     901    PCI-MSIX-0000:00:1f.6   0-edge      enp0s31f6
```

On arm64 the equivalent timer row is named `arch_timer` instead of `LOC`.

> **Key idea:** the vector picks a per-CPU slot that holds a `struct irq_desc`; its flow handler talks the controller's protocol and `handle_irq_event()` runs the handlers registered on the line. Affinity decides which CPU takes the hit, and for multi-queue devices the kernel decides it for you.
