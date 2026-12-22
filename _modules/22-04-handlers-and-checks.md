---
title: "Handlers & checks"
order: 4
level: system-calls
summary: "SYSCALL_DEFINEn and the wrappers it generates, __user pointers, copying data safely across the boundary, capability checks and extensible structs."
topics: ["SYSCALL_DEFINEn", "copy_from_user()", "capable()", "copy_struct_from_user()"]
takeaways:
  - "`SYSCALL_DEFINEn` generates a register-unpacking entry (`__x64_sys_*`) that casts each argument, then runs your body."
  - "Never dereference a `__user` pointer: use `copy_from_user()`, `copy_to_user()`, `get_user()` or `put_user()`; error is `-EFAULT`."
  - "Reject unknown flags with `-EINVAL` and zero any struct you copy out: the call can grow and leaks no stack bytes."
  - "Check privilege with the specific capability (`capable()`, `ns_capable()`), not root, and avoid `CAP_SYS_ADMIN`."
  - "`copy_struct_from_user()` lets sized structs grow: old programs get zeroed new fields, newer ones get `-E2BIG` for unknown bytes."
---

## SYSCALL_DEFINEn

A handler is a normal C function, but you never write its header by hand. You use a macro, `SYSCALL_DEFINEn`, where `n` (0 to 6) is the number of arguments, followed by the name and then each argument as a *type, name* pair:

```c
/* kernel/sys.c */
SYSCALL_DEFINE0(getpid)
{
	return task_tgid_vnr(current);	/* the thread group ID, seen from the caller's PID namespace */
}
```

The book showed the macro expanding to a single `asmlinkage long sys_getpid(void)`, a function that found its arguments on the stack. On x86-64 today, `SYSCALL_DEFINE3(write, unsigned int, fd, const char __user *, buf, size_t, count)` in `fs/read_write.c` generates three functions (`arch/x86/include/asm/syscall_wrapper.h`):

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 100" role="img" aria-label="The saved registers, pt_regs, go to __x64_sys_write, which unpacks the arguments from registers. It calls __se_sys_write, which sign-extends and casts them to the declared types. That calls __do_sys_write, the body you wrote.">
    <defs><marker id="sc-def-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M91 40H128" marker-end="url(#sc-def-head)" />
    <path class="edge" d="M311 40H348" marker-end="url(#sc-def-head)" />
    <path class="edge" d="M521 40H558" marker-end="url(#sc-def-head)" />
    <text class="edge-label" x="220" y="88">unpack di, si, dx</text>
    <text class="edge-label" x="435" y="88">extend and cast</text>
    <text class="edge-label" x="649" y="88">your body</text>
    <g class="node node--muted"><rect x="1" y="20" width="90" height="40" rx="8" /><text x="46" y="40">pt_regs</text></g>
    <g class="node node--call"><rect x="130" y="20" width="180" height="40" rx="8" /><text x="220" y="40">__x64_sys_write</text></g>
    <g class="node node--call"><rect x="350" y="20" width="170" height="40" rx="8" /><text x="435" y="40">__se_sys_write</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="178" height="40" rx="8" /><text x="649" y="40">__do_sys_write</text></g>
  </svg>
  <figcaption>One macro, three layers: only the last one is the code you wrote</figcaption>
</figure>

| Generated | Job |
|---|---|
| `__x64_sys_write(const struct pt_regs *regs)` | the entry the dispatch `switch` calls; reads `regs->di`, `regs->si`, `regs->dx`. There is also an `__ia32_sys_write` for 32-bit programs |
| `__se_sys_write(long, long, long)` | takes every argument as a full `long`, then casts it to the declared type so the upper bits of a 32-bit `int` can't smuggle in garbage |
| `__do_sys_write(unsigned int fd, ...)` | your function body, `static inline`, so the compiler usually merges all three |

Taking only `pt_regs` means no stray user register values flow down the call chain into the kernel. The macro also records the argument names and types (`SYSCALL_METADATA`, with `CONFIG_FTRACE_SYSCALLS`), which is what gives you the per-call tracepoints such as `syscalls:sys_enter_write` with named fields. Other architectures do the same with their own prefix, such as `__arm64_sys_write`; architectures without a wrapper get a plain `sys_write` (`include/linux/syscalls.h`).

## Pointers from user space

A handler must treat every argument as hostile: a file descriptor may be closed, a flag unknown, a length huge. Pointers are the dangerous part. Before the kernel follows one, three things must hold:

1. it points into **user** space, so a program can't trick the kernel into reading kernel memory for it;
2. it points into **this process's** memory;
3. that memory allows the access: readable for reading, writable for writing.

The type system marks such pointers with `__user` (`include/linux/compiler_types.h`). To the compiler it means nothing, but the `sparse` checker (`make C=1`) warns about any direct dereference of a `__user` pointer. You go through helpers from `<linux/uaccess.h>` instead:

| Helper | What it does | Returns |
|---|---|---|
| `copy_from_user(to, from, n)` | copy `n` bytes from user memory | number of bytes **not** copied; 0 means success |
| `copy_to_user(to, from, n)` | copy `n` bytes to user memory | the same |
| `get_user(x, ptr)` / `put_user(x, ptr)` | read or write one simple value (`int`, `long`, pointer) | 0 or `-EFAULT` |
| `strncpy_from_user(dst, src, n)` | copy a string, stopping at its terminating zero | its length, or a negative error |
| `access_ok(ptr, n)` | only checks that the range lies in user space, not that it is mapped | true or false |

The copy helpers call `access_ok()` themselves; you need it directly only with the low-level "unsafe" accessors that skip it. The other two conditions are left to the hardware: if the page is missing or protected, the CPU faults, and the kernel's **exception table** turns the fault in a user copy into a short count or `-EFAULT` instead of a crash. On current CPUs the kernel can't even touch user memory by accident: SMAP on x86 and PAN on arm64 block it, and the helpers open the window only for the copy (`stac()` and `clac()` in `arch/x86/include/asm/smap.h`).

> **Note:** a user copy can sleep. If the page is swapped out or not faulted in yet, the task waits while it is read in. That is fine in a system call, which runs in process context, but never inside a spinlock or an interrupt handler.

A small handler with all the checks, for a call that doesn't exist:

```c
/* made-up: report the caller's PID and thread count */
SYSCALL_DEFINE2(pinfo, struct pinfo __user *, uinfo, unsigned int, flags)
{
	struct pinfo k = {};			/* zeroed: no kernel stack bytes leak out */

	if (flags)				/* no flags defined yet: reject all */
		return -EINVAL;
	k.pid = task_tgid_vnr(current);
	k.threads = get_nr_threads(current);
	if (copy_to_user(uinfo, &k, sizeof(k)))
		return -EFAULT;
	return 0;
}
```

Rejecting unknown flags today is what lets the call accept new flags tomorrow: old kernels then fail cleanly with `EINVAL` instead of silently ignoring a flag the program relies on.

## Permission checks

The book's `suser()` ("is the caller root?") is long gone. Privilege is split into about forty **capabilities** (`include/uapi/linux/capability.h`), and a handler checks the one it needs:

| Function | Asks |
|---|---|
| `capable(CAP_SYS_BOOT)` | does the caller hold the capability in the initial user namespace, so over the whole machine? |
| `ns_capable(ns, cap)` | does it hold the capability in user namespace `ns`? A container's root can pass this for its own namespace |
| `ptrace_may_access(task, mode)` | may the caller inspect or act on another process? |

`reboot()` shows the change since the book. In `kernel/reboot.c` it now checks `ns_capable(pid_ns->user_ns, CAP_SYS_BOOT)`, and inside a child PID namespace (a container) a "reboot" only ends that namespace's init; it no longer takes the Big Kernel Lock, which was removed entirely. `Documentation/process/adding-syscalls.rst` also asks new calls to avoid `CAP_SYS_ADMIN`, already an overloaded catch-all.

## Extensible structs

Arguments that may grow go into a struct passed by pointer, together with its size. The kernel copies it with `copy_struct_from_user(dst, ksize, src, usize)` (`include/linux/uaccess.h`), which makes old programs and new kernels work together in both directions:

| Case | Meaning | What happens |
|---|---|---|
| `usize == ksize` | same version | plain copy |
| `usize < ksize` | old program, newer kernel | copy what came, zero the new fields, which by design means "old behavior" |
| `usize > ksize` | newer program, older kernel | accepted only if the extra bytes are all zero; otherwise `-E2BIG` |

`clone3()` (`kernel/fork.c`), `openat2()` (`fs/open.c`), `sched_setattr()` and `perf_event_open()` all use it. It fixes the problem behind `dup2`/`dup3`, `pipe`/`pipe2` and `renameat`/`renameat2`: calls that had to be replaced because their arguments couldn't grow.

## Try it

The syscall tracepoints come from `SYSCALL_METADATA`, so their format lists each argument by the name in the `SYSCALL_DEFINE`. As root, with tracefs mounted:

```
# grep field: /sys/kernel/tracing/events/syscalls/sys_enter_write/format
	field:unsigned short common_type;	offset:0;	size:2;	signed:0;
	field:unsigned char common_flags;	offset:2;	size:1;	signed:0;
	field:unsigned char common_preempt_count;	offset:3;	size:1;	signed:0;
	field:int common_pid;	offset:4;	size:4;	signed:1;
	field:int __syscall_nr;	offset:8;	size:4;	signed:1;
	field:unsigned int fd;	offset:16;	size:8;	signed:0;
	field:const char * buf;	offset:24;	size:8;	signed:0;
	field:size_t count;	offset:32;	size:8;	signed:0;
	field:__data_loc char[] __buf_val;	offset:40;	size:4;	signed:0;
```

The last field is new: recent kernels also copy the bytes behind `buf` into the event (`kernel/trace/trace_syscalls.c`), so a tracer sees what was written, not just the address.

A bad pointer in action: `strace` shows the kernel refusing to read from address 1. Perl's `syscall` passes the number 1 as a raw value (on arm64, use 64 for `write`):

```
$ strace -e trace=write perl -e 'syscall(1, 1, 1, 5)'
write(1, 0x1, 5)                        = -1 EFAULT (Bad address)
+++ exited with 0 +++
```

Capabilities from the user's side: your shell holds none, and a root shell holds them all (a container's root usually less):

```
$ grep Cap /proc/self/status
CapInh:	0000000000000000
CapPrm:	0000000000000000
CapEff:	0000000000000000
CapBnd:	000001ffffffffff
CapAmb:	0000000000000000
```

> **Key idea:** `SYSCALL_DEFINEn` turns your function into a register-unpacking, type-safe entry point. Inside, trust nothing: validate every argument, reach user memory only through `copy_from_user()` and friends, check the right capability, and design arguments (flags, sized structs) so they can grow.
