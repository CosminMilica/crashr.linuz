---
title: "Kernel at work"
order: 3
level: meet-the-kernel
summary: "How the CPU enters the kernel, the three contexts it can run in, and why Linux is monolithic but borrows from microkernels."
topics: ["process context", "interrupt context", "preempt_count", "monolithic"]
takeaways:
  - "The CPU enters kernel mode through three doors: a system call (on purpose), an exception (by accident) or an interrupt (hardware)."
  - "On x86-64, `write()` goes from the `syscall` instruction through `entry_SYSCALL_64` and `do_syscall_64()` to the handler."
  - "Process context runs for a task and may sleep; interrupt context has no task and must not sleep."
  - "`in_task()` tells which context you are in, and `GFP_ATOMIC` allocations are the ones safe in interrupt context."
  - "Linux is monolithic but borrows microkernel ideas: loadable modules, kernel threads, user-space drivers (FUSE) and verified eBPF."
---

## The kernel inside the operating system

[The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}) and [User space]({{ site.baseurl }}{% link _modules/01-04-user-space.md %}) gave you the user's view: the kernel shares out CPU, memory and devices, and programs ask for them with system calls. This module looks at the same split from inside the kernel.

Three words get mixed up:

| Term | What it covers |
|---|---|
| **kernel** | the innermost layer: interrupt handlers, scheduler, memory management, file systems, networking, drivers |
| **operating system** | the kernel plus what you need to use the machine: boot loader, shell, basic utilities |
| **system** | the operating system plus every application on it |

The kernel runs in **kernel space**: a privileged CPU mode (ring 0 on x86, EL1 on arm64) plus a range of addresses that user code can't touch. Programs run in **user space**, with a restricted CPU mode and only the memory the kernel mapped for them. Every task also has its own small **kernel stack**, used while the kernel works for it: 16 KiB on x86-64 (`THREAD_SIZE` in `arch/x86/include/asm/page_64_types.h`).

## Three ways in

The CPU only switches to kernel mode through a few fixed doors:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="A process enters the kernel with a system call or a fault, and the kernel runs in process context. A device raises an interrupt, and the kernel runs the handler in interrupt context. Both paths end by resuming the code that was running.">
    <defs><marker id="work-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H273" marker-end="url(#work-head)" />
    <path class="edge" d="M171 50H273" marker-end="url(#work-head)" />
    <path class="edge" d="M171 160H273" marker-end="url(#work-head)" />
    <path class="edge" d="M505 40H659V78" marker-end="url(#work-head)" />
    <path class="edge" d="M505 160H659V122" marker-end="url(#work-head)" />
    <text class="edge-label" x="222" y="22">syscall</text>
    <text class="edge-label" x="222" y="72">fault</text>
    <text class="edge-label" x="222" y="152">IRQ</text>
    <text class="edge-label" x="582" y="32">return</text>
    <text class="edge-label" x="582" y="152">return</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">process</text></g>
    <g class="node node--muted"><rect x="1" y="140" width="170" height="40" rx="8" /><text x="86" y="160">device</text></g>
    <g class="node node--call"><rect x="275" y="20" width="230" height="40" rx="8" /><text x="390" y="40">process context</text></g>
    <g class="node node--call"><rect x="275" y="140" width="230" height="40" rx="8" /><text x="390" y="160">interrupt context</text></g>
    <g class="node node--ok"><rect x="600" y="80" width="118" height="40" rx="8" /><text x="659" y="100">resume</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>user mode <span class="flow-key flow-key--call"></span>kernel mode</figcaption>
</figure>

| Door | Who triggers it | Example |
|---|---|---|
| **system call** | the program, on purpose | `write()` |
| **exception** (fault) | the program, by accident | touching a page that isn't in memory yet (page fault) |
| **interrupt** | hardware, at any moment | the network card has a packet, the timer ticks |

A system call follows a fixed path. On x86-64 for `write()`:

1. The C library puts the call number in a register and runs the `syscall` instruction.
2. The CPU jumps to `entry_SYSCALL_64` (`arch/x86/entry/entry_64.S`), which saves the user registers.
3. `do_syscall_64()` (`arch/x86/entry/syscall_64.c`) checks the number and calls the handler.
4. The handler, defined with a macro in `fs/read_write.c`, does the work:

```c
/* fs/read_write.c: SYSCALL_DEFINE3 = a system call with 3 arguments */
SYSCALL_DEFINE3(write, unsigned int, fd, const char __user *, buf,
		size_t, count)
{
	return ksys_write(fd, buf, count);
}
```

`__user` marks a pointer into user memory: the kernel must never read it directly, only through helpers like `copy_from_user()` that survive bad addresses.

> **Note:** in 2.6 the x86 entry code jumped through an array, `sys_call_table[]`. Today `x64_sys_call()` is a `switch` on the call number, which is harder to abuse with Spectre-style attacks. The array is kept only for tracing, as the comment in `arch/x86/entry/syscall_64.c` says. The System calls section later in Part II covers the whole path.

## Three contexts

At any moment, each CPU is doing exactly one of three things:

| | User space | Process context | Interrupt context |
|---|---|---|---|
| runs | the program's own code | kernel code on behalf of one task: a system call, a fault, a kernel thread | a handler for a hardware event, and the deferred work after it (softirqs) |
| `current` | that task | that task | whatever task was interrupted, unrelated to the work |
| may sleep (block, wait) | yes | yes | **no**: there is no task to put to sleep |
| may access user memory | its own | yes, of `current`, via `copy_from_user()` | no |

`current` is a macro that gives the `struct task_struct` of the task running on this CPU (`arch/x86/include/asm/current.h`). In process context it is meaningful; in interrupt context it is just whoever happened to be running.

Even the odd cases fit:

- **Kernel threads** (the `[kworker/...]` entries in `ps`) run in process context but have no user memory: their `task_struct` has `mm == NULL` and the `PF_KTHREAD` flag (`include/linux/sched.h`).
- **Idle**: when nothing is runnable, the CPU runs the idle task, PID 0, historically called `swapper`. It loops in `do_idle()` (`kernel/sched/idle.c`): process context, kernel mode.

### How the kernel knows where it is

Each CPU keeps a counter, `preempt_count`. Its bits record how deep the CPU is in each kind of interrupt work:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>  N  </code><small>NMI</small></span>
    <span class="part part--2"><code> hhhh </code><small>hardirq</small></span>
    <span class="part part--plain"><code> dddddddd </code><small>irq-off count</small></span>
    <span class="part part--3"><code> ssssssss </code><small>softirq</small></span>
    <span class="part part--1"><code> pppppppp</code><small>preempt off</small></span>
  </div>
  <figcaption>The layout of preempt_count, high bits to low: NMI bit 28, hardirq 24-27, irq-off count 16-23, softirq 8-15, preempt 0-7 (from the comment at the top of include/linux/preempt.h)</figcaption>
</figure>

A handful of macros read it:

```c
/* include/linux/preempt.h (simplified) */
#define in_nmi()		(preempt_count() & NMI_MASK)
#define in_hardirq()		(preempt_count() & HARDIRQ_MASK)
#define in_serving_softirq()	(softirq_count() & SOFTIRQ_OFFSET)
#define in_task()	(!(preempt_count() & (NMI_MASK | HARDIRQ_MASK | SOFTIRQ_OFFSET)))
```

`in_task()` is true in process context. Functions that may sleep start with `might_sleep()` (`include/linux/kernel.h`), which warns on debug kernels when called from the wrong context. That is also why memory allocation takes a flag: `GFP_KERNEL` may sleep to find memory, `GFP_ATOMIC` never does and is the one to use in interrupt context (`include/linux/gfp_types.h`).

## Monolithic, with borrowed ideas

[Other designs]({{ site.baseurl }}{% link _perf/03-06-other-designs.md %}) compares monolithic kernels, microkernels and unikernels. Linux is **monolithic**: the whole kernel is one program in one address space, and its parts call each other as plain C functions. That is fast and simple, but any driver bug can corrupt any kernel data.

Linux takes the good parts of microkernels without their message-passing cost:

| Microkernel strength | Linux's version | Where |
|---|---|---|
| add or replace parts at runtime | loadable modules | `kernel/module/` |
| kernel work is scheduled like any process | kernel threads, all children of `kthreadd` (PID 2); interrupt handlers can run as threads (`threadirqs`, always on with `PREEMPT_RT`) | `kernel/kthread.c` |
| a crashing driver doesn't take the system down | drivers in user space where speed allows: FUSE for file systems, UIO and VFIO for devices, ublk for block devices | `fs/fuse/`, `drivers/uio/`, `drivers/vfio/`, `drivers/block/ublk_drv.c` |
| extend the kernel safely | eBPF programs, checked by a verifier before they run | `kernel/bpf/verifier.c` |

## Try it

The first line of `/proc/stat` splits all CPU time since boot by context, in clock ticks: `user nice system idle iowait irq softirq steal ...`:

```
$ head -1 /proc/stat
cpu  5636210 0 2258791 532582949 66476 0 989808 0 0 0
```

Interrupts and context switches since boot:

```
$ grep -E '^(intr|ctxt)' /proc/stat | cut -c1-40
intr 1592846703 0 12732325 820971411 0 0
ctxt 2352844270
```

Kernel threads are children of `kthreadd`, and they have no user memory, so their status has no `VmSize` line:

```
$ ps -o pid,ppid,stat,comm --ppid 2 | head -4
  PID  PPID STAT COMMAND
    3     2 S    pool_workqueue_release
    4     2 I<   kworker/R-rcu_gp
    5     2 I<   kworker/R-sync_wq
$ grep -E '^(Name|VmSize)' /proc/2/status /proc/1/status
/proc/2/status:Name:	kthreadd
/proc/1/status:Name:	systemd
/proc/1/status:VmSize:	   22412 kB
```

> **Key idea:** the CPU enters the kernel through system calls, faults or interrupts, and then runs in process context (on behalf of a task, may sleep) or interrupt context (no task, must not sleep). Linux is one monolithic program, with modules, kernel threads and BPF for flexibility.
