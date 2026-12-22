---
title: "Interrupt control"
order: 7
level: interrupts
summary: "Turning interrupts off on this CPU (local_irq_save) or for one line (disable_irq, synchronize_irq), when each is right, and why the global cli() is gone."
topics: ["local_irq_save()", "disable_irq()", "synchronize_irq()", "irqs_disabled()"]
takeaways:
  - "`local_irq_save(flags)` and `local_irq_restore(flags)` stop interrupts on this CPU only and nest, so they are the default choice."
  - "Use `local_irq_disable()` and `enable()` only if interrupts were on; `enable` turns them on whatever they were."
  - "The book's global `cli()` is gone: disabling interrupts guards only against this CPU's handler, so other CPUs still need a lock."
  - "`spin_lock_irqsave()` disables interrupts here, then takes the lock; keep it short, since timers and the tick wait."
  - "`disable_irq()` masks a line and waits for handlers (process context); `_nosync` doesn't wait; not in that line's own handler."
---

## Why switch them off

Sometimes code must not be interrupted halfway: it updates data that a handler also touches, or it must finish a hardware sequence in a few microseconds. The kernel has two levels of control, and the difference matters:

| Scope | What it does | Functions |
|---|---|---|
| **this CPU** | stops this CPU from taking *any* interrupt | `local_irq_disable()`, `local_irq_save()` |
| **one line** | stops the controller from delivering *this* IRQ, to *any* CPU | `disable_irq()`, `disable_irq_nosync()` |

## This CPU only

Both are in `include/linux/irqflags.h`:

```c
/* simplified from include/linux/irqflags.h */
unsigned long flags;

local_irq_save(flags);      /* remember the old state, then disable */
/* ... a short critical section ... */
local_irq_restore(flags);   /* back to what it was, on or off */
```

| Call | Use when |
|---|---|
| `local_irq_disable()` / `local_irq_enable()` | you know interrupts are **on** at this point. Enable turns them on whatever they were, so it breaks code that was called with them off |
| `local_irq_save(flags)` / `local_irq_restore(flags)` | you can't know, or the code may be called from many places. **Default choice** |
| `irqs_disabled()` | ask the CPU: are interrupts off here? Mostly in `WARN_ON(irqs_disabled())` checks |

`flags` must be a local `unsigned long` and the same on both sides. The pair nests: an inner save/restore puts the state back to "off", not "on". On x86 these compile to `cli`, `sti` and `pushf`, `popf`; on arm64 to writes to the DAIF register, or to the priority mask when the GIC "pseudo-NMI" mode is on (`arch/arm64/include/asm/irqflags.h`). Newer kernels also have scope guards: `guard(irqsave)();` disables until the end of the block and restores automatically.

> **Note:** The book's `cli()` and `sti()` stopped *all* CPUs. That global switch was deprecated during 2.5, long before the book was printed, since it was a scalability killer. Today interrupt control is local to a CPU, and mutual exclusion between CPUs always needs a lock. Disabling interrupts protects only against **this** CPU's handler.

Which means that the common pattern is a lock plus a local disable, in one call:

| You write | Meaning |
|---|---|
| `spin_lock_irqsave(&l, flags)` | disable interrupts here, then take the lock |
| `spin_unlock_irqrestore(&l, flags)` | release, then restore |

Section 27 covers when to use them. Keep such sections short: while interrupts are off, timers, network packets and even the scheduler tick wait on that CPU. The `irqsoff` tracer in `/sys/kernel/tracing` measures the worst case.

## One line

To silence a single device without touching anything else:

| Call | Does | Context |
|---|---|---|
| `disable_irq(irq)` | mask the line **and wait** until a running handler on any CPU is done | may sleep: process context only |
| `disable_irq_nosync(irq)` | mask the line, return at once; a handler may still be running | usable from a handler |
| `enable_irq(irq)` | undo one disable | |
| `synchronize_irq(irq)` | wait for running handlers (and threads) on that line, without disabling anything | may sleep |
| `disable_hardirq(irq)` | like `disable_irq()` but waits only for the hard handler, not its thread | |

The disable count **nests**: after two `disable_irq()` calls you need two `enable_irq()` calls (the `depth` field of `irq_desc`). The kernel code is in `kernel/irq/manage.c`.

Two uses. First, in your driver's teardown: stop the device, then `synchronize_irq()`, then free what the handler used. Second, to shield a rare slow operation from your own handler without taking a lock on the fast path. Never call `disable_irq()` from inside the handler of the same line: it would wait for itself, and it deadlocks.

> **Note:** You can't (and shouldn't) disable the timer interrupt or an NMI this way. A non-maskable interrupt, as the name says, ignores `local_irq_disable()`.

## Try it

Interrupts off for too long is a real bug class, and the kernel has a tracer for it, `irqsoff` (Kconfig `IRQSOFF_TRACER`). See which tracers your kernel has (as root, in your lab VM; see [Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})):

```
# cat /sys/kernel/tracing/available_tracers
hwlat blk function_graph wakeup_dl wakeup_rt wakeup function nop
```

On this kernel `irqsoff` is not built in. If yours lists it, `echo irqsoff > /sys/kernel/tracing/current_tracer` records the longest stretch with interrupts disabled, and the code that did it. A kernel build with `CONFIG_IRQSOFF_TRACER=y` is a good lab exercise.

Each line also has a disable depth that you can't read directly, but `/proc/irq/N/` shows the effect of the control knobs from the previous module:

```
$ ls /proc/irq/28
affinity_hint  effective_affinity  effective_affinity_list  node
smp_affinity  smp_affinity_list  spurious
```

> **Key idea:** `local_irq_save()` and `local_irq_restore()` stop interrupts on this CPU only. `disable_irq()` and `synchronize_irq()` deal with one line across all CPUs. Neither replaces a lock between CPUs, and the book's global `cli()` no longer exists.
