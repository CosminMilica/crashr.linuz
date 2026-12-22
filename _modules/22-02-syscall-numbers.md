---
title: "Syscall numbers"
order: 2
level: system-calls
summary: "Each system call is a number in a per-architecture table: why numbers are never reused, what sys_ni_syscall plugs, and why x86-64 and arm64 disagree."
topics: ["syscall_64.tbl", "scripts/syscall.tbl", "sys_ni_syscall", "ENOSYS"]
takeaways:
  - "A call is identified only by its number (`read` is 0 and `openat` is 257 on x86-64), and that number is ABI."
  - "Numbers never change and are never reused: a removed call keeps its slot and returns `-ENOSYS` via `sys_ni_syscall()`."
  - "Each architecture has its own table with different numbers; arm64 and riscv share `scripts/syscall.tbl`, with no `open` or `fork`."
  - "Since `pidfd_send_signal` (424), new calls get the same number on every architecture."
  - "Use `SYS_*` or `__NR_*` constants, never literal numbers, in code that makes raw calls."
---

## Calls are numbers

A process never asks the kernel for "`openat`" by name. It puts a **system call number** in a register and enters the kernel; the kernel uses the number to find the handler. On x86-64, `openat` is 257, `read` is 0, `getpid` is 39.

That number is part of the kernel's **ABI** (application binary interface): it is compiled into every program and library that makes the call. So two rules follow, and the kernel has kept them for decades:

| Rule | Why |
|---|---|
| a number never changes | programs built years ago must keep working on today's kernel |
| a number is never reused | if a removed call's number went to a new call, an old binary would run the wrong one |

When a call is removed, its number stays in the table and points to `sys_ni_syscall()` ("not implemented", in `kernel/sys_ni.c`), which only returns `-ENOSYS`. Numbers that were reserved but never implemented get the same treatment. In the x86-64 table you can still find `134 uselib`, `174 create_module`, `183 afs_syscall` and `184 tuxcall`: lines with no entry point at all, which the build fills with `sys_ni_syscall`.

The same stub covers calls that exist but were compiled out. `io_uring_setup` on a kernel built without `CONFIG_IO_URING` still has its number, but `kernel/sys_ni.c` declares `COND_SYSCALL(io_uring_setup)`: a weak fallback that returns `-ENOSYS` unless the real function is linked in.

## The tables

The numbers live in plain text tables, one line per call. The build turns them into C: the user-space header with the `__NR_*` constants (`scripts/syscallhdr.sh`) and the kernel's dispatch list (`scripts/syscalltbl.sh`, which also fills every gap with `sys_ni_syscall`).

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>257 </code><small>number</small></span>
    <span class="part part--3"><code>common </code><small>ABI</small></span>
    <span class="part part--2"><code>openat </code><small>name</small></span>
    <span class="part part--4"><code>sys_openat</code><small>entry point</small></span>
  </div>
  <figcaption>A line of arch/x86/entry/syscalls/syscall_64.tbl. Optional extra columns name a compat entry point and mark calls that never return (exit)</figcaption>
</figure>

The ABI column says which flavor of the architecture gets the line. In `syscall_64.tbl`, `common` lines serve both normal 64-bit programs and the rare x32 ABI, `64` lines only 64-bit programs. 32-bit x86 programs have their own table, `arch/x86/entry/syscalls/syscall_32.tbl`, with completely different numbers.

| Architectures | Table |
|---|---|
| x86 | `arch/x86/entry/syscalls/syscall_64.tbl` and `syscall_32.tbl` |
| older ones: arm (32-bit), powerpc, s390, mips, sparc, alpha, ... | each has its own, usually `arch/*/kernel/syscalls/syscall.tbl` |
| newer ones: arm64, riscv, loongarch, arc, csky, hexagon, nios2, openrisc | one shared table, `scripts/syscall.tbl` |

The shared table is newer than the book. In 2.6.34 each architecture kept its list in assembly (`entry.S`) and a matching header, `<asm/unistd.h>`, written by hand. Newer architectures then got a common list in `include/uapi/asm-generic/unistd.h`, and since 6.11 that list is generated from `scripts/syscall.tbl` like everyone else's (see "Since 6.11" in `Documentation/process/adding-syscalls.rst`). On arm64, `arch/arm64/tools/syscall_64.tbl` is simply a symbolic link to it.

## Why the numbers differ

Each table started at a different time, from a different list:

| Call | x86-64 | arm64 and riscv | 32-bit x86 |
|---|---|---|---|
| `read` | 0 | 63 | 3 |
| `write` | 1 | 64 | 4 |
| `open` | 2 | none | 5 |
| `fork` | 57 | none | 2 |
| `getpid` | 39 | 172 | 20 |
| `openat` | 257 | 56 | 295 |
| `pidfd_send_signal` | 424 | 424 | 424 |
| `clone3` | 435 | 435 | 435 |

- **32-bit x86** inherited its order from early Linux, which loosely followed classic Unix (`exit` is 1, `fork` 2).
- **x86-64** got a fresh table when the architecture arrived, reordered so the everyday calls come first (`read` is 0, `write` 1, `open` 2).
- **The generic table** was designed for new architectures with a rule written at its top: no duplicates. If `openat()` can do everything `open()` does, there is no `open`. There is no `fork` either (the C library uses `clone`), and no `stat` or `lstat` (`newfstatat` and `statx` cover them). That is why arm64 has fewer calls and different numbers.

Since `pidfd_send_signal` (number 424), the kernel adds each new call with **the same number on every architecture**: x86-64 left a gap after 334 and continued at 424 to line up. (Its 335 and 336, `uretprobe` and `uprobe`, are later x86-only calls that went into the old range.) Alpha and MIPS still add their own fixed base (110 on alpha, 4000 to 6000 for the MIPS ABIs), but the offset is the same for every new call. The newest call in the reference tree, `fchroot`, is 472 everywhere.

> **Note:** a program written for one architecture's numbers is not portable. Code that issues raw system calls must use the `SYS_*` or `__NR_*` constants from the headers of the architecture it is built for, never literal numbers.

## Try it

Your distribution installs the generated header under `/usr/include` (package `linux-libc-dev` on Debian and Ubuntu). Count the calls it knows and look up a few. The count depends on the kernel version the headers come from; this is Ubuntu 24.04 on x86-64:

```
$ grep -c '^#define __NR_' /usr/include/x86_64-linux-gnu/asm/unistd_64.h
373
$ grep -wE '__NR_(read|open|openat|getpid)' /usr/include/x86_64-linux-gnu/asm/unistd_64.h
#define __NR_read 0
#define __NR_open 2
#define __NR_getpid 39
#define __NR_openat 257
```

On arm64 the file is `/usr/include/asm-generic/unistd.h`, and `__NR_open` is missing. If the `auditd` package is installed, `ausyscall` does the same lookup for any architecture:

```
$ ausyscall x86_64 openat --exact
257
$ ausyscall aarch64 openat --exact
56
```

Ask for a number nobody uses and you land in `sys_ni_syscall()`. Perl's built-in `syscall` function makes a raw call, no compiler needed:

```
$ perl -e '$r = syscall(999); print "$r $!\n"'
-1 Function not implemented
```

That is `-ENOSYS` from the kernel, turned into -1 and `errno` by the library, exactly as in [The doorway]({{ site.baseurl }}{% link _modules/22-01-the-doorway.md %}).

> **Key idea:** a system call is identified only by its number, and the number is ABI: never changed, never reused, filled with `sys_ni_syscall` when a call goes away. Each architecture has its own table (the newer ones share `scripts/syscall.tbl`), but new calls now get the same number everywhere.
