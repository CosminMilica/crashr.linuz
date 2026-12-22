---
title: "Interrupt context"
order: 5
level: interrupts
summary: "What it means to run in interrupt context: no sleeping, current is not yours, per-CPU interrupt stacks, and the preempt_count checks in_hardirq() and in_task()."
topics: ["interrupt context", "irq stack", "preempt_count", "in_hardirq()"]
takeaways:
  - "Interrupt context has no task behind it, so it can't sleep: no `mutex_lock()`, no `GFP_KERNEL`, no user copies."
  - "Sleeping would put the borrowed, innocent task to sleep and leave nothing to wake; debug kernels print `scheduling while atomic`."
  - "`current` still points at whichever task was interrupted, but don't touch its `mm`, signals or accounting."
  - "Each CPU has its own 16 KiB interrupt stack on x86-64 and arm64, so handlers avoid the task stack but still avoid big arrays."
  - "Use `in_task()` or `in_hardirq()` for checks; `in_interrupt()` is deprecated because it is true with bottom halves off too."
---

## Two kinds of kernel code

Kernel code runs in one of two contexts, and the whole discipline of interrupt code follows from the difference:

| | Process context | Interrupt context |
|---|---|---|
| Entered from | a system call, a kernel thread | a hardware interrupt |
| On behalf of | a task (`current` is meaningful) | nobody |
| May sleep | yes | **no** |
| Can be preempted | yes (see [Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %})) | no |
| Stack | the task's kernel stack | a per-CPU interrupt stack |

## Why it can't sleep

Sleeping means "put this task on a wait queue and run `schedule()`" (see [Sleep & wake]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %})). The scheduler later wakes **that task** and resumes it where it left off. An interrupt handler is not a task. There is nothing to put on the wait queue, and nothing that can be woken. Worse, whichever task happened to be running was only borrowed by the interrupt: if you slept, that innocent task would sleep with you.

So the rules for a handler are:

| Don't | Do instead |
|---|---|
| `mutex_lock()`, `down()`, `msleep()` | `spin_lock()`, or defer the work |
| `kmalloc(..., GFP_KERNEL)` | `GFP_ATOMIC` |
| `copy_to_user()`, anything that can page-fault | do it later, in process context |
| call functions that "might sleep" | read their documentation. `might_sleep()` inside them warns |

If you break it, a kernel built with debugging prints `BUG: scheduling while atomic` (from `kernel/sched/core.c`) and the stack that did it.

## What is `current` there?

The macro still works: it points to the task that was running when the interrupt hit. But it has nothing to do with the interrupt. Don't read its `mm`, don't charge it for memory, don't look at its signals. The same applies to accounting: time spent in a handler is counted as IRQ time, not as the task's, which is what the `hi` and `si` columns of `top` show.

## The interrupt stack

The task's kernel stack is small (see [task_struct]({{ site.baseurl }}{% link _modules/20-02-task-struct.md %})). If an interrupt landed on it, a deep call chain plus a nested handler could overflow it. In the 32-bit days a handler could run on the task's own stack. Today **every CPU has its own interrupt stack**, and the kernel switches to it on entry:

| Architecture | Size | Where |
|---|---|---|
| x86-64 | `IRQ_STACK_SIZE` = 4 pages (16 KiB), double with KASAN | `arch/x86/include/asm/page_64_types.h` |
| arm64 | `IRQ_STACK_SIZE` = `THREAD_SIZE`, 16 KiB with 4 KiB pages | `arch/arm64/include/asm/memory.h` |

On x86 the switch is done by `run_irq_on_irqstack_cond()` in `arch/x86/include/asm/irq_stack.h`. It saves the old stack pointer at the top of the interrupt stack, points `rsp` there, calls the handler, and restores the pointer. The stack itself is per-CPU data (`hardirq_stack_ptr`). Since only one handler chain runs per CPU at a time, one stack is enough, and 16 KiB is roomy next to the old single-page stacks the book worries about. Still: don't put a big array on the stack in a handler.

## Asking "where am I?"

The kernel keeps a per-CPU counter, `preempt_count`, with fields for each context. The macros in `include/linux/preempt.h` read it:

| Macro | True when |
|---|---|
| `in_hardirq()` | running a hardware interrupt handler |
| `in_serving_softirq()` | running a softirq (section 25) |
| `in_nmi()` | running a non-maskable interrupt |
| `in_task()` | none of the above: ordinary process context |
| `in_atomic()` | `preempt_count` is not zero: sleeping is forbidden, for any reason |
| `in_interrupt()` | any of hardirq, softirq, NMI, **or** bottom halves disabled |

The book recommends `in_interrupt()`. Today it is marked deprecated in a comment, because the "or bottom halves disabled" part makes the answer confusing: code that holds `spin_lock_bh()` is "in interrupt" but is a task. For new code use `in_task()` (are we a task?) or `in_hardirq()`. Best of all, don't ask: a function should have a documented context and its caller should obey it. These macros are for debug checks and for low-level code.

> **Note:** Sleeping is forbidden whenever `preempt_count` is non-zero, not only in interrupts: spinlocks bump it as well. The debug checks behind `might_sleep()` use that fact.

## Try it

How much time did the CPUs spend in interrupt context? `hi` is hardware interrupts, `si` is softirqs:

```
$ top -bn1 | head -3 | tail -1
%Cpu(s):  3.1 us,  1.2 sy,  0.0 ni, 95.4 id,  0.0 wa,  0.0 hi,  0.2 si,  0.0 st
```

The same numbers as raw ticks, per CPU (the 6th and 7th number after the name are `irq` and `softirq`):

```
$ head -2 /proc/stat
cpu  412339 2210 98201 11809920 3520 0 1844 0 0 0
cpu0 103011 520 24490 2952301 877 0 512 0 0 0
```

Count handler calls per interrupt name with the irq tracepoints (needs root; in your lab VM or on a machine you control):

```
# bpftrace -e 'tracepoint:irq:irq_handler_entry { @[str(args->name)] = count(); }'
Attaching 1 probe...
^C
@[virtio1]: 17
@[arch_timer]: 982
```

> **Key idea:** a handler is not a task, so it can't sleep and must not trust `current`. It runs on a per-CPU interrupt stack, and `in_hardirq()` or `in_task()` read the `preempt_count` field that tells you which context you are in.
