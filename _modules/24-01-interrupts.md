---
title: "Interrupts"
order: 1
level: interrupts
summary: "Why hardware interrupts exist, how a device reaches a CPU through IRQ lines, interrupt controllers and MSI, and how that differs from an exception."
topics: ["IRQ", "APIC", "GIC", "MSI-X"]
takeaways:
  - "An interrupt is an asynchronous tap from a device; an exception comes from the running instruction and bills the current task."
  - "The path is device, interrupt controller (APIC on x86, GIC on arm64), vector, handler; irq domains map hardware to IRQ numbers."
  - "`/proc/interrupts` shows IRQ number, per-CPU counts, controller and device name on one screen."
  - "MSI and MSI-X replace the wire with a memory write, so one device gets many independent interrupts, such as one per NIC queue."
  - "On x86 the vectors per CPU are limited (256 IDT entries, some reserved), so a many-queue device can run out on a small machine."
---

## Don't poll, get told

A CPU is fast and a disk, a network card or a keyboard is slow. The CPU can ask "are you done yet?" in a loop (**polling**), or the device can tap the CPU on the shoulder when it has something. That tap is an **interrupt**: an electrical signal or a message that makes the CPU stop what it runs, save its state and jump to kernel code. When the kernel returns, the interrupted code goes on as if nothing happened.

Interrupts come from outside the CPU and at any moment. The CPU's own surprises, like a page fault or a divide by zero, are **exceptions**. They are caused by the instruction that is running. The jump looks the same, so the kernel shares much of the entry code. The meaning differs:

| | Interrupt | Exception |
|---|---|---|
| Source | a device or another CPU | the instruction being run |
| Timing | asynchronous: any time | synchronous: at that instruction |
| Examples | key press, packet arrived, timer tick | page fault, divide by zero, `syscall` |
| Who is billed | nobody: unrelated to the current task | the current task |

The system call you saw in [Crossing over]({{ site.baseurl }}{% link _modules/22-03-crossing-over.md %}) is a deliberate exception. This section is about the asynchronous kind.

## From a device to a CPU

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="A device raises an interrupt on an IRQ line or sends an MSI message. The interrupt controller picks a CPU and delivers a vector. The CPU looks up the vector in its interrupt table and runs the kernel handler.">
    <defs><marker id="irq-dev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H221C231 40 231 75 231 75" />
    <path class="edge" d="M141 110H221C231 110 231 75 231 75" />
    <path class="edge" d="M371 75H461" marker-end="url(#irq-dev-head)" />
    <path class="edge" d="M599 75H629" marker-end="url(#irq-dev-head)" />
    <text class="edge-label" x="181" y="30">IRQ line</text>
    <text class="edge-label" x="181" y="130">MSI write</text>
    <text class="edge-label" x="416" y="64">vector</text>
    <g class="node node--muted"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">device</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="140" height="40" rx="8" /><text x="71" y="110">PCIe device</text></g>
    <g class="node node--call"><rect x="231" y="55" width="140" height="40" rx="8" /><text x="301" y="75">controller</text></g>
    <g class="node node--proc"><rect x="461" y="55" width="138" height="40" rx="8" /><text x="530" y="75">CPU + table</text></g>
    <g class="node node--ok"><rect x="631" y="55" width="108" height="40" rx="8" /><text x="685" y="75">handler</text></g>
  </svg>
  <figcaption>The controller decides which CPU is told, and with which number</figcaption>
</figure>

Four words you will meet again and again:

| Term | Meaning |
|---|---|
| **IRQ line** | a wire (or a logical input) a device pulls to ask for attention. The kernel gives each one a number, shown in the first column of `/proc/interrupts` |
| **interrupt controller** | hardware between devices and CPUs: it masks, prioritizes and routes interrupts |
| **vector** | the number the CPU uses to pick its handler from a table (IDT on x86) |
| **MSI / MSI-X** | the device doesn't pull a wire. It does a memory write of a small message to a special address, and the controller turns that into an interrupt |

Which controller depends on the architecture:

| Architecture | Controller | Code |
|---|---|---|
| x86 | local APIC in each CPU, I/O APIC for classic wires | `arch/x86/kernel/apic/` |
| arm64 | GIC (v2, v3 with its ITS for MSI) | `drivers/irqchip/irq-gic-v3-its.c` |
| others | PLIC on RISC-V, many SoC-specific ones | `drivers/irqchip/` |

The kernel hides the differences behind a generic layer in `kernel/irq/`. An **irq domain** (`kernel/irq/irqdomain.c`) maps the controller's hardware numbers to the kernel's IRQ numbers, and a driver only sees the second kind.

## MSI and MSI-X

A shared wire has costs: several devices on one line, a slow acknowledge, no way to say *which queue* needs service. Modern PCIe devices skip the wire. With **MSI-X** a device has a table of up to 2048 entries, each an address and a data word. When the device wants attention for queue 3, it writes entry 3's data to entry 3's address. Each entry becomes a separate IRQ number with its own handler and its own CPU affinity.

That is why a fast NIC has one interrupt per queue and spreads them over the CPUs. The driver side is `pci_alloc_irq_vectors()` with the `PCI_IRQ_MSIX` and `PCI_IRQ_AFFINITY` flags; the kernel's MSI core is `kernel/irq/msi.c`. The guide is `Documentation/PCI/msi-howto.rst`.

> **Note:** On x86 the number of vectors per CPU is small (the IDT has 256 entries, and a part is reserved for exceptions and system vectors). The kernel's vector allocator in `arch/x86/kernel/apic/vector.c` hands them out per CPU, so a many-queue device can exhaust them on a small machine.

## Try it

`/proc/interrupts` is the whole picture on one screen. The columns are IRQ number, one count per CPU, the controller and trigger type, the hardware number, and the device name. This is a small arm64 VM; on x86-64 you would see `IO-APIC`, `PCI-MSIX` and `LOC` rows instead.

```
$ head -4 /proc/interrupts
           CPU0       CPU1       CPU2       CPU3
 11:    1520342    1498811    1503120    1511003     GICv3  27 Level     arch_timer
 14:      15240          0          0          0     GICv3  33 Level     uart-pl011
 15:      16763          0          0          0     GICv3  34 Level     rtc-pl031
```

See which controllers and MSI domains exist:

```
$ ls /sys/kernel/irq | head -5
1
10
11
12
14
```

> **Key idea:** an interrupt is an asynchronous tap from a device. A controller routes it to a CPU, which jumps to the handler for that vector. MSI-X replaces the wire with a memory write, so one device can have many independent interrupts.
