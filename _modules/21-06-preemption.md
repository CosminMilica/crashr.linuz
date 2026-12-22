---
title: "Preemption"
order: 6
level: scheduling
summary: "The need-resched flags, when the kernel honors them in user and kernel mode, the preemption models from none to lazy and RT, and what context_switch() swaps."
topics: ["TIF_NEED_RESCHED", "PREEMPT_LAZY", "preempt=", "context_switch()"]
takeaways:
  - "The scheduler never switches on the spot: it sets `TIF_NEED_RESCHED` and the task stops at the next safe point."
  - "Return to user space is always a safe point, so an endless user loop still gets preempted by the timer interrupt."
  - "Inside the kernel, preemption is allowed only while `preempt_count` is 0, for example after `preempt_enable()`."
  - "With lazy support only full and lazy remain, lazy by default: fair tasks wait for user return or a tick, real-time ones don't."
  - "`context_switch()` swaps the address space (kernel threads borrow one), then registers and stack with `switch_to()`."
---

## Asking for a reschedule

The scheduler often decides that the running task should stop while it is in the middle of something: in a timer interrupt, or on another CPU that just woke a task. It can't switch right there. Instead it sets a flag on the running task and lets the task notice it at a safe point.

The flags live in the task's `thread_info` (`include/asm-generic/thread_info_tif.h`):

| Flag | Meaning |
|---|---|
| `TIF_NEED_RESCHED` | reschedule at the next safe point |
| `TIF_NEED_RESCHED_LAZY` | reschedule at the next return to user space, or at the next tick at the latest |

| Function | What it does |
|---|---|
| `resched_curr(rq)` | set `TIF_NEED_RESCHED` on the CPU's running task; if that CPU is another one, send it an interrupt (IPI) |
| `resched_curr_lazy(rq)` | set the lazy flag when the lazy model is active, the normal one otherwise |
| `set_tsk_need_resched()`, `clear_tsk_need_resched()`, `test_tsk_need_resched()` | set, clear (both flags), test, on any task |
| `need_resched()` | does the current task have `TIF_NEED_RESCHED`? |

Who sets them: `update_curr()` when the fair task's slice is used up, `wakeup_preempt()` when a woken task should run first, and the core whenever a task of a higher class becomes runnable. The fair class always uses `resched_curr_lazy()`; a waking real-time or deadline task uses `resched_curr()`.

The book's `scheduler_tick()` is now `sched_tick()` (`kernel/sched/core.c`), and the book's single `need_resched` bit became two flags.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 330" role="img" aria-label="update_curr, when a slice is used up, and wakeup_preempt, when a better task wakes, set the need-resched flag. The flag is checked on exit to user space, on interrupt exit to kernel code when preempt_count is zero, and in preempt_enable when the count drops to zero. Each of these calls __schedule, which calls context_switch.">
    <defs><marker id="preempt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 50L320 98" marker-end="url(#preempt-head)" />
    <path class="edge" d="M520 50L420 98" marker-end="url(#preempt-head)" />
    <path class="edge" d="M300 140L118 188" marker-end="url(#preempt-head)" />
    <path class="edge" d="M370 140V188" marker-end="url(#preempt-head)" />
    <path class="edge" d="M440 140L622 188" marker-end="url(#preempt-head)" />
    <path class="edge" d="M116 230L300 278" marker-end="url(#preempt-head)" />
    <path class="edge" d="M370 230V278" marker-end="url(#preempt-head)" />
    <path class="edge" d="M624 230L440 278" marker-end="url(#preempt-head)" />
    <path class="edge" d="M470 300H528" marker-end="url(#preempt-head)" />
    <text class="edge-label" x="200" y="84">slice used up</text>
    <text class="edge-label" x="555" y="84">better task woke</text>
    <g class="node node--call"><rect x="110" y="10" width="220" height="40" rx="8" /><text x="220" y="30">update_curr()</text></g>
    <g class="node node--call"><rect x="410" y="10" width="220" height="40" rx="8" /><text x="520" y="30">wakeup_preempt()</text></g>
    <g class="node node--ok"><rect x="220" y="100" width="300" height="40" rx="8" /><text x="370" y="120">TIF_NEED_RESCHED</text></g>
    <g class="node node--proc"><rect x="1" y="190" width="230" height="40" rx="8" /><text x="116" y="210">exit to user</text></g>
    <g class="node node--muted"><rect x="255" y="190" width="230" height="40" rx="8" /><text x="370" y="210">irq exit, count 0</text></g>
    <g class="node node--muted"><rect x="509" y="190" width="230" height="40" rx="8" /><text x="624" y="210">preempt_enable()</text></g>
    <g class="node node--call"><rect x="270" y="280" width="200" height="40" rx="8" /><text x="370" y="300">__schedule()</text></g>
    <g class="node node--call"><rect x="530" y="280" width="208" height="40" rx="8" /><text x="634" y="300">context_switch()</text></g>
  </svg>
  <figcaption>Blue: user preemption, always on. Grey: kernel preemption, depends on the model.</figcaption>
</figure>

## User preemption

Returning to user space is always a safe point: the kernel has finished its work and holds no locks. On the way out of every system call and interrupt, `exit_to_user_mode_loop()` (`kernel/entry/common.c`) checks for `_TIF_NEED_RESCHED | _TIF_NEED_RESCHED_LAZY` and calls `schedule()` if either is set. That is **user preemption**, and it works under every model. A program in an endless loop still gets preempted, because the timer interrupt ends with this check.

## Kernel preemption

Preempting a task while it runs *kernel* code is harder: it may hold a spinlock, or be using per-CPU data. The kernel tracks that with `preempt_count`, whose bits [Kernel at work]({{ site.baseurl }}{% link _modules/18-03-kernel-at-work.md %}) showed. Each spinlock taken raises it; a nonzero count means "not now". With a preemptible kernel, the flag is honored at these points:

| Point | Code |
|---|---|
| an interrupt returns to kernel code and `preempt_count` is 0 | `irqentry_exit_cond_resched()` → `preempt_schedule_irq()` |
| a lock is released and the count drops to 0 | `preempt_enable()` → `__preempt_schedule()` |
| the code blocks or calls `schedule()` itself | always allowed |

On x86 the reschedule request is also folded into `preempt_count` itself (the top bit, inverted: `PREEMPT_NEED_RESCHED` in `arch/x86/include/asm/preempt.h`), so `preempt_enable()` needs a single decrement-and-test to know both "count is zero" and "a reschedule is pending".

## Preemption models

How eagerly the kernel preempts itself is a build and boot choice:

| Model | Kernel code is preempted | Trade-off |
|---|---|---|
| **none** | only where it calls `cond_resched()` or blocks | best throughput, worst latency |
| **voluntary** | as none, plus at `might_sleep()` sites | the old desktop choice |
| **full** | anywhere `preempt_count` is 0 | low latency, a little overhead, more tasks preempted halfway through kernel work |
| **lazy** | as full for real-time tasks; for fair tasks, only at return to user or at the next tick | most of full's latency, with fewer preemptions in the middle of kernel work |
| **RT** | almost everywhere: spinlocks sleep, interrupts run in threads | bounded latency for real-time work ([Real time]({{ site.baseurl }}{% link _modules/21-07-real-time.md %})) |

`CONFIG_PREEMPT_DYNAMIC` builds one kernel that can run several models and picks one at boot with `preempt=`. In the 7.4 tree this changed a lot (`kernel/Kconfig.preempt`, `Documentation/scheduler/sched-preemption.rst`): on architectures with lazy support (x86, arm64, riscv, powerpc, s390, loongarch) only **full** and **lazy** are left, **lazy** is the default, and `preempt=` accepts `full` or `lazy`. **none** and **voluntary** remain only on architectures without lazy support. Because these kernels are always built preemptible, `cond_resched()` is now an empty function on them (`include/linux/sched.h`).

> **Note:** with the lazy model a CPU-bound fair task in a long system call keeps the CPU until it returns to user space or the next tick turns the lazy flag into a real one (`sched_tick()` calls `resched_curr()` when it finds `TIF_NEED_RESCHED_LAZY`). That is at most one tick, 1 to 10 ms depending on `HZ`. Real-time tasks never wait for that.

## The switch itself

Once `__schedule()` has picked a new task, `context_switch()` (`kernel/sched/core.c`) does two jobs:

```c
/* kernel/sched/core.c (simplified) */
if (!next->mm) {				/* kernel thread: no user memory */
	enter_lazy_tlb(prev->active_mm, next);
	next->active_mm = prev->active_mm;	/* borrow the old one */
} else {
	switch_mm_irqs_off(prev->active_mm, next->mm, next);
}
switch_to(prev, next, prev);			/* registers and stack */
return finish_task_switch(prev);
```

| Step | What it does |
|---|---|
| `switch_mm_irqs_off()` | loads the new address space: on x86, a new page-table root in `CR3` (`arch/x86/mm/tlb.c`) |
| lazy TLB | a kernel thread has no user memory, so it keeps the previous one loaded and skips the expensive switch |
| `switch_to()` | on x86, `__switch_to_asm` (`arch/x86/entry/entry_64.S`) saves callee-saved registers, swaps the kernel stack pointer, then `__switch_to()` (`arch/x86/kernel/process_64.c`) switches FPU state, TLS and segment registers |
| `finish_task_switch()` | runs on the *new* task's stack: drops the old mm reference, unlocks the run queue |

`switch_to()` returns in a different task: the one that called it may not run again for seconds. The book's `switch_mm()` and `<asm/system.h>` are now `switch_mm_irqs_off()` and `<asm/switch_to.h>`.

## Try it

The model is in `uname -v` and the boot log; with debugfs, root can read (and change) the active one, shown in parentheses:

```
$ uname -v
#1 SMP PREEMPT_DYNAMIC Thu Dec 10 09:12:44 UTC 2026
$ sudo dmesg | grep 'Dynamic Preempt'
[    0.081342] Dynamic Preempt: lazy
$ sudo cat /sys/kernel/debug/sched/preempt
full (lazy)
```

Older kernels list more models in that file, for example `none voluntary (full) lazy`.

A busy loop never gives up the CPU itself, so all its switches are involuntary (compare the sleeping loop in [Sleep & wake]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %})). The count grows with how busy the machine is:

```
$ sh -c 'while :; do :; done' & sleep 5
$ grep ctxt /proc/$!/status
voluntary_ctxt_switches:	0
nonvoluntary_ctxt_switches:	43
$ kill $!
```

`perf sched` records every switch and wake-up and shows per-task scheduling delays. It needs root and tracepoints, so run it in your lab VM:

```
# perf sched record -- sleep 5
# perf sched latency --sort max | head -5
```

> **Key idea:** the scheduler never switches tasks on the spot: it sets a need-resched flag, and the task stops at the next safe point, always on return to user space, and inside the kernel when `preempt_count` is 0 and the model allows. On the main architectures today, the model is full or lazy, and `context_switch()` swaps the address space and then the registers and stack.
