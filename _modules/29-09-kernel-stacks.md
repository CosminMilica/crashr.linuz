---
title: "Kernel stacks"
order: 9
level: memory
summary: "One fixed-size stack per task, built from vmalloc pages with guard pages around it, plus separate stacks for interrupts and exceptions. How to stay within it and how to see overflows."
topics: ["THREAD_SIZE", "VMAP_STACK", "guard pages", "CONFIG_FRAME_WARN"]
takeaways:
  - "A kernel stack is small and fixed, 16 KiB on x86-64 and arm64, and it never grows."
  - "With `CONFIG_VMAP_STACK` the stack is vmalloc memory with unmapped guard pages, so an overflow faults at once with an oops."
  - "Because of that, never give a stack buffer to DMA or `virt_to_page()`; use `kmalloc()` for anything a device touches."
  - "Interrupts run on their own per-CPU IRQ stack, so a deep task call chain and a handler never add up."
  - "Avoid big local arrays, VLAs and deep recursion; `-Wframe-larger-than` (`CONFIG_FRAME_WARN`) warns at build time."
---

## One stack per task, fixed size

Every task has a user stack and a **kernel stack**. The kernel stack is what the task runs on after it enters the kernel through a system call or a fault. It has a fixed size and never grows, because the kernel can't take a page fault to extend it at an arbitrary moment. `task_struct` points at it (`stack`), and the [Hard limits]({{ site.baseurl }}{% link _modules/19-06-hard-limits.md %}) module already gave you the numbers. Here are the details behind them:

| Architecture | Size | Defined by |
|---|---|---|
| x86-64 | 16 KiB: `PAGE_SIZE << THREAD_SIZE_ORDER`, order 2 (doubled with KASAN) | `arch/x86/include/asm/page_64_types.h` |
| arm64 | 16 KiB by default: `MIN_THREAD_SHIFT` is 14 | `arch/arm64/include/asm/memory.h` |

The book says 8 KiB (or 4 KiB) and tells you to be careful. That advice still stands, with twice the room. The stack holds the saved registers of the entry (`struct pt_regs`), every function's frame, and everything you declare as a local variable. A call chain through a filesystem, a device-mapper layer, a block driver and a network block device can add up quickly.

## Guard pages

The old way took 4 physically contiguous pages from the page allocator: hard to find on a fragmented machine, and with another allocation right below it. With `CONFIG_VMAP_STACK` (default `y`, `arch/Kconfig`, on x86-64 and arm64) the stack is a `vmalloc` area instead: `alloc_thread_stack_node()` in `kernel/fork.c` calls `__vmalloc_node()`. The pages need not be contiguous, and the area is surrounded by unmapped **guard** pages:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="In the vmalloc area, a 16 KiB stack for task A and one for task B are separated by unmapped guard pages. A write past the bottom of task A's stack hits the guard page and causes an immediate fault.">
    <defs><marker id="mm-stk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="370" y="16">vmalloc area, addresses grow to the right</text>
    <path class="edge" d="M180 140H33V108" marker-end="url(#mm-stk-head)" />
    <text class="edge-label" x="180" y="160">stack grows down, overflow hits the guard</text>
    <g class="node node--muted"><rect x="1" y="60" width="64" height="44" rx="8" /><text x="33" y="82">guard</text></g>
    <g class="node node--call"><rect x="68" y="60" width="220" height="44" rx="8" /><text x="178" y="82">task A stack, 16 KiB</text></g>
    <g class="node node--muted"><rect x="291" y="60" width="64" height="44" rx="8" /><text x="323" y="82">guard</text></g>
    <g class="node node--call"><rect x="358" y="60" width="220" height="44" rx="8" /><text x="468" y="82">task B stack, 16 KiB</text></g>
    <g class="node node--muted"><rect x="581" y="60" width="64" height="44" rx="8" /><text x="613" y="82">guard</text></g>
    <g class="node node--ok"><rect x="648" y="60" width="91" height="44" rx="8" /><text x="693" y="82">...</text></g>
  </svg>
  <figcaption>Writing past the end of a stack touches an unmapped page: an immediate fault instead of silent damage to a neighbour</figcaption>
</figure>

Allocating and freeing stacks on every fork is costly, so `kernel/fork.c` keeps up to two freed stacks per CPU in `cached_stacks` (`NR_CACHED_STACKS`) for the next fork. Stacks are also charged to the task's memory cgroup.

What you see on overflow depends on the architecture. On x86 the fault itself can't run on the dead stack, so the CPU takes it as a double fault on a separate stack, and `handle_stack_overflow()` in `arch/x86/kernel/traps.c` prints `BUG: ... stack guard page was hit at ...` and then `die()`s. You get an oops with an address, not mystery corruption.

> **Note:** with `VMAP_STACK` you can't put a buffer on the stack and give it to DMA hardware or to `virt_to_page()`: a vmalloc address is not in the direct map. Use `kmalloc()` for anything a device touches (`Documentation/mm/vmalloced-kernel-stacks.rst`).

## Other stacks

The task stack is not the only one a CPU uses:

| Stack | One per | Used for | x86-64 size |
|---|---|---|---|
| task stack | task | system calls, page faults, kernel threads | `THREAD_SIZE`, 16 KiB |
| IRQ stack | CPU | hard interrupt handlers and softirqs (`hardirq_stack_ptr`) | `IRQ_STACK_SIZE`, 16 KiB |
| exception stacks (IST) | CPU | double fault, NMI, debug, machine check | `EXCEPTION_STKSZ`, 8 KiB each |

The book describes the old choice of giving each interrupt the stack of whoever was running. Today interrupt handlers jump to their own per-CPU stack at entry, so a deep call chain in a task and a handler never add up. On arm64, `IRQ_STACK_SIZE` equals `THREAD_SIZE` and a small per-CPU overflow stack (4 KiB) is where the CPU lands after an overflow is detected.

## Rules

| Do not | Do instead |
|---|---|
| `char buf[4096];` or any big local array | `kmalloc()` it, or put it in the struct you already allocated |
| variable-length arrays | a fixed size or `kmalloc()` (GCC builds warn on them) |
| deep or unbounded recursion | a loop, or an explicit work list |
| pass large structs by value | pass a pointer |

The compiler helps. `scripts/Makefile.warn` adds `-Wframe-larger-than=$(CONFIG_FRAME_WARN)`: any function whose frame is bigger gets a build-time warning. The default is 2048 bytes on 64-bit (`lib/Kconfig.debug`) and many distributions lower it to 1024. A function near the limit is a bug waiting for a deep call chain above it.

At run time, `CONFIG_DEBUG_STACK_USAGE` records the least free stack each task has ever had and prints the worst case to the log on exit. The magic number `STACK_END_MAGIC` at the end of the stack (`end_of_stack()`) was the older trick for spotting a smashed stack and still exists.

## Try it

Kernel stacks as a share of memory: `KernelStack` in `/proc/meminfo` counts all of them. Divide by 16 KiB for the number of stacks, roughly the number of threads:

```
$ grep KernelStack /proc/meminfo; ps -eLf | wc -l
KernelStack:       14608 kB
913
```

Is your kernel built with the options from this module? (`/proc/config.gz` needs `CONFIG_IKCONFIG_PROC`; else `/boot/config-$(uname -r)`.)

```
$ zcat /proc/config.gz | grep -E 'VMAP_STACK|FRAME_WARN'
CONFIG_HAVE_ARCH_VMAP_STACK=y
CONFIG_VMAP_STACK=y
CONFIG_FRAME_WARN=1024
```

A sleeping task's kernel stack is readable as root (output shown for x86-64). The top line is where it is waiting:

```
$ sudo cat /proc/$$/stack
[<0>] do_wait+0x1a3/0x2e0
[<0>] kernel_wait4+0xb0/0x150
[<0>] __do_sys_wait4+0x89/0x90
[<0>] do_syscall_64+0x5b/0x1a0
[<0>] entry_SYSCALL_64_after_hwframe+0x77/0x7f
```

> **Key idea:** a kernel task gets a small, fixed stack (16 KiB on x86-64 and arm64) that never grows, with guard pages around it so an overflow faults at once. Keep locals small, allocate big buffers with `kmalloc()`, and let `CONFIG_FRAME_WARN` catch the rest.
