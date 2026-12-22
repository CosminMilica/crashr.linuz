---
title: "Kernel C"
order: 5
level: kernel-source
summary: "Kernel code has no C library, is written in GNU C, and has no one to catch its bad pointers: printk, likely(), oopses."
topics: ["printk", "GNU C", "likely()", "oops"]
takeaways:
  - "The kernel has no C library: use `printk()`, `kmalloc()`, `strscpy()` and `WARN_ON()` instead of libc's versions."
  - "`pr_err()` and friends add the log level for you, and `pr_debug()` costs nothing unless debugging is enabled."
  - "The kernel is GNU C (`-std=gnu11`): prefer `static inline` to macros, use `likely()` only for one-sided checks."
  - "There is no memory protection: a bad kernel pointer is an oops that taints the kernel, not a `SIGSEGV` for one process."
  - "Prefer `WARN_ON()` to `BUG_ON()`, and touch user memory only through `copy_from_user()` and `copy_to_user()`."
---

## Different rules

Kernel code is C, but it doesn't run the way a program does. [Levels and layers]({{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %}) showed the kernel running in kernel mode with full access to the machine; that power comes with rules a normal program never meets. There are seven of them. This module covers the first three, [Hard limits]({{ site.baseurl }}{% link _modules/19-06-hard-limits.md %}) the other four.

| Rule | In one line |
|---|---|
| no C library | no `printf()`, no `malloc()`, no `<stdio.h>`: the kernel has its own versions |
| GNU C | the kernel uses compiler extensions, not just standard C |
| no memory protection | a bad pointer brings down the kernel, not just one process |
| no easy floating point | the FPU is off limits unless you ask for it explicitly |
| small fixed stack | a few KiB per thread, and it never grows |
| concurrency everywhere | other CPUs, interrupts and preemption can run your code at the same time |
| portability | the same code must work on 21 architectures |

## No C library

The kernel is not linked against libc or any other library. A full C library is big, assumes a kernel underneath it (libc *calls* the kernel), and does a lot the kernel has no use for. The kernel is compiled with `-nostdinc`, so it can't even include the standard headers by accident.

Instead it carries its own versions of what it needs, mostly in `lib/` and `include/linux/`:

| In user space | In the kernel | Where |
|---|---|---|
| `printf()` | `printk()`, `pr_info()`, ... | `include/linux/printk.h`, `kernel/printk/` |
| `malloc()` / `free()` | `kmalloc()` / `kfree()`, `kvmalloc()` | `include/linux/slab.h` |
| `strlen()`, `memcpy()` | the same names | `lib/string.c`, `include/linux/string.h` |
| `strcpy()`, `strncpy()` | `strscpy()` (`strncpy()` is gone from the kernel) | `lib/string.c` |
| `strtol()` | `kstrtol()` | `include/linux/kstrtox.h` |
| `qsort()` | `sort()` | `lib/sort.c` |
| `assert()` | `WARN_ON()` | `include/asm-generic/bug.h` |

Headers come only from the tree. `<linux/string.h>` means `include/linux/string.h`; `<asm/page.h>` means the architecture's own version under `arch/<arch>/include/asm/`.

## printk

`printk()` works like `printf()` but writes into the kernel's **log buffer**, a ring buffer in memory (128 KiB by default, `CONFIG_LOG_BUF_SHIFT=17`). From there messages go two ways:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 130" role="img" aria-label="pr_info() writes into the printk ring buffer. Messages urgent enough are also printed on the consoles, such as a serial line or the screen. All messages can be read through /dev/kmsg by dmesg and journald.">
    <defs><marker id="src-printk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 65H158" marker-end="url(#src-printk-head)" />
    <path class="edge" d="M310 55L378 32" marker-end="url(#src-printk-head)" />
    <path class="edge" d="M310 75L378 98" marker-end="url(#src-printk-head)" />
    <path class="edge" d="M510 100H538" marker-end="url(#src-printk-head)" />
    <text class="edge-label" x="300" y="18">urgent enough</text>
    <g class="node node--call"><rect x="1" y="45" width="120" height="40" rx="8" /><text x="61" y="65">pr_info()</text></g>
    <g class="node node--call"><rect x="160" y="45" width="150" height="40" rx="8" /><text x="235" y="65">ring buffer</text></g>
    <g class="node node--muted"><rect x="380" y="10" width="220" height="40" rx="8" /><text x="490" y="30">console: serial, VT</text></g>
    <g class="node node--muted"><rect x="380" y="80" width="130" height="40" rx="8" /><text x="445" y="100">/dev/kmsg</text></g>
    <g class="node node--proc"><rect x="540" y="80" width="190" height="40" rx="8" /><text x="635" y="100">dmesg, journald</text></g>
  </svg>
  <figcaption>Everything lands in the ring buffer; only important messages reach the console</figcaption>
</figure>

Every message has a **log level**, a prefix glued onto the format string (no comma: `KERN_ERR` is a string literal, and C joins adjacent literals):

| Level | Macro | Helper | Use for |
|---|---|---|---|
| 0 | `KERN_EMERG` | `pr_emerg()` | the system is unusable |
| 1 | `KERN_ALERT` | `pr_alert()` | act now |
| 2 | `KERN_CRIT` | `pr_crit()` | critical condition |
| 3 | `KERN_ERR` | `pr_err()` | an error |
| 4 | `KERN_WARNING` | `pr_warn()` | something looks wrong |
| 5 | `KERN_NOTICE` | `pr_notice()` | normal but worth noting |
| 6 | `KERN_INFO` | `pr_info()` | information |
| 7 | `KERN_DEBUG` | `pr_debug()` | debugging; compiled out unless enabled |

```c
printk(KERN_ERR "mydrv: bad length %d\n", len);   /* the book's style, still valid */
pr_err("bad length %d\n", len);                    /* the same, today's style */
```

Today you rarely call `printk()` directly. The `pr_*()` helpers add the level for you, and a file can define `pr_fmt()` to prefix every message (often with the module name). Drivers use `dev_err()`, `dev_info()` and friends, which add the device's name. `pr_debug()` costs nothing unless you turn it on with `DEBUG` or at run time through **dynamic debug**.

## GNU C

The kernel is not written in strict ISO C. It is compiled as **`-std=gnu11`**: C11 plus GNU extensions (set in the top `Makefile`). The book mentions C99 and GCC 3.2; since then the kernel moved from `gnu89` to `gnu11` (in 5.18), the minimum is GCC 8.1, and **Clang** is the second fully supported compiler (`make LLVM=1`). The book's alternative, the Intel compiler, is gone.

### Inline functions

`static inline` in a header asks the compiler to paste the function body into each caller: no call overhead, and both sides get optimized together. The price is a bigger binary, so it is for small, hot functions. The kernel prefers them over macros because they are type-checked. `__always_inline` forces it.

```c
/* include/linux/list.h, simplified */
static inline int list_empty(const struct list_head *head)
{
	return READ_ONCE(head->next) == head;
}
```

### Inline assembly

`asm volatile(...)` puts machine instructions inside a C function. It is limited to `arch/` code that needs a specific instruction. x86's `cpu_relax()`, used in busy-wait loops, is one instruction:

```c
/* arch/x86/include/asm/vdso/processor.h, simplified */
static __always_inline void native_pause(void)
{
	asm volatile("pause" ::: "memory");   /* "memory": don't move memory accesses across it */
}
```

`volatile` stops the compiler from deleting or moving the statement; the part after the colons lists outputs, inputs and what the instruction clobbers.

### Branch hints

`likely(x)` and `unlikely(x)` tell the compiler which way an `if` usually goes, so it lays the common path out straight and moves the rare one aside. They are wrappers around GCC's `__builtin_expect()` in `include/linux/compiler.h`:

```c
if (unlikely(!buf))          /* allocation almost never fails */
	return -ENOMEM;
```

Use them only when the answer is overwhelmingly one-sided, typically for error checks. A wrong hint makes code slower; `CONFIG_PROFILE_ANNOTATED_BRANCHES` counts how often each hint was right.

### Other extensions you will see

| Extension | Example | What it does |
|---|---|---|
| statement expressions | `({ int _x = (a); _x * 2; })` | a block that yields a value: lets macros like `min()` or `WARN_ON()` evaluate their arguments once |
| `typeof` | `typeof(*p) tmp;` | declare a variable of the same type as an expression |
| attributes | `__packed`, `__aligned(8)`, `__cold` | control layout and code placement |
| `__cleanup` | `guard(mutex)(&lock);` | run code when a variable goes out of scope: newer kernels use it to unlock and free automatically (`include/linux/cleanup.h`) |

## No memory protection

When a program follows a bad pointer, the CPU raises a page fault, the kernel sees that user code caused it, sends `SIGSEGV`, and only that process dies. When the *kernel* follows a bad pointer, there is no one above it to clean up:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="A bad pointer in user code causes a page fault, the kernel sends SIGSEGV, and only that process dies. A bad pointer in kernel code causes a page fault that becomes an oops: the current task is killed and the kernel is marked tainted. If the fault happened in an interrupt or panic_on_oops is set, the kernel panics and the whole machine stops.">
    <defs><marker id="src-oops-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 30H178" marker-end="url(#src-oops-head)" />
    <path class="edge" d="M310 30H348" marker-end="url(#src-oops-head)" />
    <path class="edge" d="M460 30H498" marker-end="url(#src-oops-head)" />
    <path class="edge" d="M141 100H178" marker-end="url(#src-oops-head)" />
    <path class="edge" d="M310 100H348" marker-end="url(#src-oops-head)" />
    <path class="edge" d="M460 100H498" marker-end="url(#src-oops-head)" />
    <path class="edge" d="M405 120V170H498" marker-end="url(#src-oops-head)" />
    <text class="edge-label" x="300" y="174">panic_on_oops or IRQ</text>
    <g class="node node--proc"><rect x="1" y="10" width="140" height="40" rx="8" /><text x="71" y="30">user code</text></g>
    <g class="node node--muted"><rect x="180" y="10" width="130" height="40" rx="8" /><text x="245" y="30">page fault</text></g>
    <g class="node node--muted"><rect x="350" y="10" width="110" height="40" rx="8" /><text x="405" y="30">SIGSEGV</text></g>
    <g class="node node--ok"><rect x="500" y="10" width="238" height="40" rx="8" /><text x="619" y="30">one process dies</text></g>
    <g class="node node--call"><rect x="1" y="80" width="140" height="40" rx="8" /><text x="71" y="100">kernel code</text></g>
    <g class="node node--muted"><rect x="180" y="80" width="130" height="40" rx="8" /><text x="245" y="100">page fault</text></g>
    <g class="node node--call"><rect x="350" y="80" width="110" height="40" rx="8" /><text x="405" y="100">oops</text></g>
    <g class="node node--call"><rect x="500" y="80" width="238" height="40" rx="8" /><text x="619" y="100">task killed, tainted</text></g>
    <g class="node node--call"><rect x="500" y="150" width="238" height="40" rx="8" /><text x="619" y="170">panic: machine stops</text></g>
  </svg>
  <figcaption>The same mistake costs one process in user space and possibly the whole machine in the kernel</figcaption>
</figure>

An **oops** is the kernel's report of its own fatal error. It prints the reason, the registers and a stack trace, kills the task that was running, and marks the kernel **tainted** (flag `D`), because from then on its state can't be trusted: a lock may still be held, a structure half updated. The machine often keeps running, limping. Production systems usually prefer a clean stop and set `panic_on_oops`. An oops starts like this:

```
BUG: kernel NULL pointer dereference, address: 0000000000000008
#PF: supervisor read access in kernel mode
#PF: error_code(0x0000) - not-present page
Oops: Oops: 0000 [#1] SMP NOPTI
CPU: 2 UID: 0 PID: 412 Comm: insmod Tainted: G           O       7.4.0 #1 ...
RIP: 0010:hello_init+0x15/0x30 [hello]
```

Read it from the top: what happened (a read from address 8, a field of a NULL struct pointer), in which task (`insmod`), and where (`RIP`, the instruction pointer: 0x15 bytes into `hello_init` in module `hello`). `scripts/decode_stacktrace.sh` turns such addresses into file and line numbers.

Two more consequences:

- **`BUG()` is discouraged.** `BUG_ON(cond)` deliberately oopses. `Documentation/process/deprecated.rst` now asks for `WARN_ON()` and a graceful way out: it prints a stack trace and carries on.
- **Kernel memory is not swappable.** Every byte the kernel allocates stays in RAM, so wasteful kernel code costs real memory.

> **Note:** user memory isn't safe to touch either. A pointer from a system call can point anywhere, so kernel code copies through `copy_from_user()` and `copy_to_user()`, which check the address and handle faults. Modern CPUs (SMAP on x86, PAN on arm64) even trap direct access to user memory from the kernel.

## Try it

On any Linux system, look at the log levels and the taint state:

```
$ cat /proc/sys/kernel/printk
4	4	1	7
$ dmesg -x --level=err,warn | tail -2
kern  :warn  : [    0.412093] ACPI: _OSC evaluation for CPUs failed, trying _PDC
kern  :err   : [    5.003118] Bluetooth: hci0: Failed to load firmware
$ cat /proc/sys/kernel/tainted
0
$ cat /proc/sys/kernel/panic_on_oops
0
```

The four printk numbers are: the console level (messages with a *lower* number than this reach the console), the level used when a message gives none, the lowest allowed console level, and the boot-time default. `tainted` is a bit mask: `0` means a clean kernel, `4096` (bit 12, `O`) means an out-of-tree module was loaded, like the hello module in your lab. `Documentation/admin-guide/tainted-kernels.rst` lists every bit.

> **Key idea:** kernel code brings its own library (`printk`, `kmalloc`, `strscpy`), uses GNU C freely (`static inline`, `asm`, `likely()`), and has no safety net: a bad pointer is an oops that can take the whole system with it.
