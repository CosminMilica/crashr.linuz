---
title: "Wiring it in"
order: 5
level: system-calls
summary: "A syscall runs in process context: it may sleep, signals can interrupt it. What it takes to register a new one today, and how to call it with syscall(2)."
topics: ["process context", "ERESTARTSYS", "COND_SYSCALL", "syscall(2)"]
takeaways:
  - "A handler runs in process context: `current` is the caller, it may sleep, and it can run in parallel, so lock shared data."
  - "A signal during an interruptible sleep makes the handler return `-ERESTARTSYS`; the call is restarted or user space sees `EINTR`."
  - "Timed calls like `nanosleep()` restart via `restart_syscall` with the remaining time, so a signal doesn't reset the sleep."
  - "A new call needs `SYSCALL_DEFINEn`, a prototype, a `COND_SYSCALL` stub and a line in each architecture table; never a module."
  - "A new call has no libc wrapper, so call it by number with `syscall()`; a kernel without it gives -1 and `ENOSYS`."
---

## Process context

While a system call runs, the kernel is in **process context** ([Kernel at work]({{ site.baseurl }}{% link _modules/18-03-kernel-at-work.md %}) has the full comparison with interrupt context). Three consequences shape every handler:

| Property | What it means for a handler |
|---|---|
| `current` is the caller | the handler reads the caller's credentials, files and memory through `current`, with no extra argument |
| it may **sleep** | it can wait for a disk, a lock or a page fault; meanwhile the scheduler runs other tasks on that CPU |
| it can be **preempted** and run in parallel | another task can enter the same call on another CPU, or on this one after a preemption, so shared data needs locking |

Being able to sleep is what makes system calls so much easier to write than interrupt handlers: `copy_from_user()`, `mutex_lock()` and `GFP_KERNEL` allocations may all block. Being reentrant is the price: the handler must protect any state it shares. The synchronization sections later in Part II cover how.

## Interrupted by a signal

A task sleeping in a call like `read()` on an empty pipe may get a signal. If it sleeps *interruptibly*, the kernel wakes it, the handler sees `signal_pending(current)` and gives up with a special code, `-ERESTARTSYS`. These "restart" codes (512 and up in `include/linux/errno.h`) never reach user space. On the way out, the signal code decides (`arch/x86/kernel/signal.c`):

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="A task in a system call blocks and sleeps. Normally it is woken and returns its result. If a signal arrives, the call returns -ERESTARTSYS. After the signal handler runs, the call is restarted if the handler was installed with SA_RESTART, otherwise it returns -1 with errno EINTR.">
    <defs><marker id="sc-wire-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H283" marker-end="url(#sc-wire-head)" />
    <path class="edge" d="M455 40H566" marker-end="url(#sc-wire-head)" />
    <path class="edge" d="M370 60V138" marker-end="url(#sc-wire-head)" />
    <path class="edge" d="M455 150L566 130" marker-end="url(#sc-wire-head)" />
    <path class="edge" d="M455 170L566 195" marker-end="url(#sc-wire-head)" />
    <text class="edge-label" x="227" y="30">blocks</text>
    <text class="edge-label" x="510" y="30">woken</text>
    <text class="edge-label" x="410" y="104">signal</text>
    <text class="edge-label" x="505" y="124">SA_RESTART</text>
    <text class="edge-label" x="495" y="208">no SA_RESTART</text>
    <g class="node node--call"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">in syscall</text></g>
    <g class="node node--muted"><rect x="285" y="20" width="170" height="40" rx="8" /><text x="370" y="40">sleeping</text></g>
    <g class="node node--ok"><rect x="568" y="20" width="170" height="40" rx="8" /><text x="653" y="40">result</text></g>
    <g class="node node--call"><rect x="285" y="140" width="170" height="40" rx="8" /><text x="370" y="160">-ERESTARTSYS</text></g>
    <g class="node node--ok"><rect x="568" y="110" width="170" height="40" rx="8" /><text x="653" y="130">call again</text></g>
    <g class="node node--proc"><rect x="568" y="180" width="170" height="40" rx="8" /><text x="653" y="200">-1, EINTR</text></g>
  </svg>
  <figcaption>The program's signal handler runs in between; SA_RESTART decides whether the call starts over</figcaption>
</figure>

Calls with a timeout, like `nanosleep()`, use a third code, `-ERESTART_RESTARTBLOCK`: they are restarted through the `restart_syscall` system call (219 on x86-64) with the *remaining* time, so a signal doesn't make the sleep start over. Exiting to user space is also where the kernel delivers pending signals and reschedules if needed (`syscall_exit_to_user_mode()`); the Scheduling section covers that side.

## Registering a new call

The book's recipe had three steps: append a line to the assembly table, add a `#define` to `<asm/unistd.h>`, and build the code into the kernel. Today the headers and dispatch code are generated, and `Documentation/process/adding-syscalls.rst` asks for this list instead:

| Step | Where |
|---|---|
| the handler, with `SYSCALL_DEFINEn(xyzzy, ...)` | the subsystem's own file, or `kernel/sys.c` for small odds and ends |
| a prototype, `asmlinkage long sys_xyzzy(...);` | `include/linux/syscalls.h` |
| a fallback, `COND_SYSCALL(xyzzy);` | `kernel/sys_ni.c`: returns `-ENOSYS` when the feature is compiled out |
| a config option for the feature | usually `init/Kconfig` |
| a line in the shared table | `scripts/syscall.tbl` (arm64, riscv, loongarch and the other newer architectures) |
| x86 lines | `common` in `arch/x86/entry/syscalls/syscall_64.tbl`, `i386` in `syscall_32.tbl` |
| every other architecture | its own `syscall.tbl`, all with the same new number |
| a test and a man page | `tools/testing/selftests/`, and a draft for the man-pages project |

The next free number in the reference tree is 473 everywhere. Numbers are handed out at merge time: if two new calls land in the same merge window, one of them moves. Like the book said, the handler must be built into the kernel image, never a module: the dispatch `switch` is compiled in. The old generic list, `include/uapi/asm-generic/unistd.h`, is still in the tree and still updated, but since 6.11 the newer architectures build their numbers from `scripts/syscall.tbl`.

## Calling it from user space

A brand-new call has no C library wrapper. The book's answer, the `_syscallN()` macros that generated a wrapper with inline assembly, disappeared from the kernel headers long ago. Use the C library's generic `syscall()` function instead: it takes the number and up to six arguments, puts them in the right registers and applies the usual `-1`/`errno` convention.

```c
#define _GNU_SOURCE
#include <stdio.h>
#include <sys/syscall.h>	/* SYS_* numbers for this architecture */
#include <unistd.h>		/* syscall() */

int main(void)
{
	long pid = syscall(SYS_getpid);		/* same as getpid() */
	long r = syscall(473);			/* your new call, by number */

	printf("pid %ld, new call returned %ld\n", pid, r);
	return 0;
}
```

On a kernel without call 473, `r` is -1 and `errno` is `ENOSYS`: the empty slot from [Syscall numbers]({{ site.baseurl }}{% link _modules/22-02-syscall-numbers.md %}).

## Try it

A sleeping system call, seen from outside. `sleep` sits in `clock_nanosleep` (230 on x86-64, 115 on arm64), and `wchan` names the kernel function it waits in:

```
$ sleep 100 &
[1] 4127
$ cat /proc/4127/syscall
230 0x0 0x0 0x7ffc1a2b3c40 0x7ffc1a2b3c30 0x0 0x0 0x7ffc1a2b3c18 0x7f6e8f2e57fa
$ cat /proc/4127/wchan; echo
hrtimer_nanosleep
$ grep State /proc/4127/status
State:	S (sleeping)
```

`S` is the interruptible sleep from the diagram: a signal reaches it at once, so `kill 4127` ends it immediately.

Optional, **in your lab VM** ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})): add a call of your own. In `~/linux`, add to `kernel/sys.c`

```c
SYSCALL_DEFINE0(hello)
{
	pr_info("hello from %s (pid %d)\n", current->comm, task_tgid_vnr(current));
	return 42;
}
```

then `asmlinkage long sys_hello(void);` to `include/linux/syscalls.h` and the line `473 common hello sys_hello` to `arch/x86/entry/syscalls/syscall_64.tbl` (on arm64: `scripts/syscall.tbl`). Rebuild with `vng -b`, boot with `vng`, and run the C program above in the guest: it prints `new call returned 42`, and `dmesg` shows your greeting.

> **Key idea:** a system call runs in process context: `current` is the caller, it may sleep, and a signal can cut it short with `-ERESTARTSYS`, after which it restarts or fails with `EINTR`. Adding one means a `SYSCALL_DEFINE`, a prototype, a `COND_SYSCALL` stub and a line in every architecture's table; user space reaches it by number with `syscall()`.
