---
title: "The doorway"
order: 1
level: system-calls
summary: "Why system calls exist, how the C library wraps them and turns errors into errno, and the vDSO calls that never enter the kernel."
topics: ["syscall", "libc", "errno", "vDSO"]
takeaways:
  - "A system call is the one deliberate door into the kernel, giving abstraction, control and virtualization."
  - "API is not syscall: `read()` makes one call, `printf()` usually none, and `strlen()` never enters the kernel."
  - "The kernel returns -4095 to -1 for an error; the C wrapper turns that into -1 plus `errno`, which you read only after a failure."
  - "The vDSO answers hot calls like `clock_gettime()` in user mode, so `strace` never sees them."
---

## Why a doorway

[The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}) listed system calls as one of the kernel's four jobs, and [Kernel at work]({{ site.baseurl }}{% link _modules/18-03-kernel-at-work.md %}) showed them as one of the three ways the CPU enters kernel mode, next to faults and interrupts. Of those three, the system call is the only one a program uses on purpose. It is the single, narrow door between user space and the kernel, and that narrowness is the point:

| Job | What the door gives you |
|---|---|
| **abstraction** | `read()` works the same on an SSD, a pipe, a socket or a file on NFS; the program never sees the hardware |
| **control** | the kernel checks every request against permissions, limits and namespaces before it acts |
| **virtualization** | because every request passes through the kernel, it can give each process its own address space and its own share of the CPU |

Even the interfaces that look different go through this door. Reading `/proc/meminfo` or writing to `/dev/null` is an `openat()` followed by `read()` or `write()`. There is no second, hidden entrance.

## API is not syscall

Programs rarely make system calls themselves. They call an **API** (application programming interface), usually the C library that nearly every program in [User space]({{ site.baseurl }}{% link _modules/01-04-user-space.md %}) loads, and the library decides which system calls, if any, to make. The kernel only sees the system calls; it doesn't know or care which library function asked.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="Three calls from a program. printf goes to the write wrapper in the C library, which makes the write system call into the kernel. strlen stays inside the C library and makes no system call. clock_gettime is answered by the vDSO in user mode, without a mode switch.">
    <defs><marker id="sc-door-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="540" y="26" width="200" height="174" rx="10" />
    <text class="band-label" x="10" y="12">program</text>
    <text class="band-label" x="250" y="12">C library or vDSO</text>
    <text class="band-label" x="552" y="12">kernel</text>
    <path class="edge" d="M191 55H248" marker-end="url(#sc-door-head)" />
    <path class="edge" d="M461 55H558" marker-end="url(#sc-door-head)" />
    <path class="edge" d="M191 115H248" marker-end="url(#sc-door-head)" />
    <path class="edge" d="M191 175H248" marker-end="url(#sc-door-head)" />
    <text class="edge-label" x="505" y="45">syscall</text>
    <text class="edge-label" x="640" y="119">no syscall</text>
    <text class="edge-label" x="640" y="179">no mode switch</text>
    <g class="node node--proc"><rect x="1" y="35" width="190" height="40" rx="8" /><text x="96" y="55">printf("hi")</text></g>
    <g class="node node--muted"><rect x="250" y="35" width="210" height="40" rx="8" /><text x="355" y="55">write() wrapper</text></g>
    <g class="node node--call"><rect x="560" y="35" width="170" height="40" rx="8" /><text x="645" y="55">sys_write</text></g>
    <g class="node node--proc"><rect x="1" y="95" width="190" height="40" rx="8" /><text x="96" y="115">strlen(s)</text></g>
    <g class="node node--muted"><rect x="250" y="95" width="210" height="40" rx="8" /><text x="355" y="115">strlen()</text></g>
    <g class="node node--proc"><rect x="1" y="155" width="190" height="40" rx="8" /><text x="96" y="175">clock_gettime()</text></g>
    <g class="node node--ok"><rect x="250" y="155" width="210" height="40" rx="8" /><text x="355" y="175">vDSO</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>your code <span class="flow-key flow-key--call"></span>kernel mode</figcaption>
</figure>

The mapping between the two is loose on purpose:

| Library call | System calls behind it |
|---|---|
| `read()` | exactly one: `read` |
| `printf()` | usually none: it fills a buffer, and one `write` later flushes many `printf()` calls |
| `fork()`, `pthread_create()` | both end up in `clone` (or `clone3`), with different flags |
| `strlen()`, `qsort()` | none: pure computation |
| `clock_gettime()` | usually none, see the vDSO below |

**POSIX** is the standard that most of this API follows: a set of IEEE specifications for a portable Unix-like interface. Linux aims to follow POSIX and the Single UNIX Specification where they apply, and the C library (glibc on most distributions, musl on Alpine) supplies the POSIX functions. The manual keeps the two levels apart: section 2 documents system calls (`man 2 read`), section 3 library functions (`man 3 printf`). Not every program uses libc: Go makes its system calls directly.

The kernel side follows an old Unix rule, **mechanism, not policy**: a system call does one general thing and leaves the decision of how to use it to user space.

## Return values and errno

Every system call returns a single `long` in a register. The kernel's convention is simple: a value from -4095 to -1 is an error, the negated error code (`MAX_ERRNO` is 4095, in `include/linux/err.h`); anything else is a result. The C wrapper translates that into the POSIX convention:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--2"><code>-2</code><small>kernel returns -ENOENT</small></span>
    <span class="part part--plain"><code> → </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>-1</code><small>wrapper returns</small></span>
    <span class="part part--plain"><code> + </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>errno = 2</code><small>ENOENT</small></span>
  </div>
  <figcaption>The kernel encodes the error in the return value; libc moves it into errno and returns -1</figcaption>
</figure>

`errno` is a per-thread variable in the C library, not something the kernel knows about. Functions like `perror()` and `strerror()` turn the number into text. Two details matter:

- A successful call may leave `errno` untouched, so check the return value first and read `errno` only after a failure.
- Only the last 4095 values count as errors, not every negative number. Some results look negative as signed numbers and are still valid: on a 32-bit system, an `mmap()` address above 2 GiB, for example.

## The vDSO

Some questions are asked so often, and change so predictably, that entering the kernel for them would be pure waste. "What time is it?" is the classic one. For those, the kernel maps a tiny shared library into every process: the **vDSO** (virtual dynamic shared object), visible as `[vdso]` in `/proc/PID/maps`, next to a read-only data area, `[vvar]`, that the kernel keeps up to date.

| vDSO function (x86-64) | What it reads instead of entering the kernel |
|---|---|
| `clock_gettime()`, `gettimeofday()`, `time()` | the clock data the kernel publishes in `[vvar]`, plus the CPU's own counter (TSC) |
| `getcpu()` | which CPU and NUMA node the thread is on |
| `getrandom()` (newer kernels) | a random generator kept in the process's own memory, reseeded when the kernel signals it |

The C library finds the vDSO at startup and calls into it like any other library. If the clock source can't be read from user space, for example on some virtual machines, the vDSO code falls back to a real system call (`lib/vdso/gettimeofday.c`). The x86 linker script that lists the exported symbols is `arch/x86/entry/vdso/vdso64/vdso64.lds.S`.

> **Note:** because a vDSO call never enters the kernel, `strace` can't see it. A program that calls `clock_gettime()` a million times shows no `clock_gettime` lines at all.

## Try it

Watch the door with `strace` (from [Tracing calls]({{ site.baseurl }}{% link _modules/08-03-tracing.md %})), limited to file opens. Two opens load the C library; the third is the real work:

```
$ strace -e trace=openat cat /etc/hostname
openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3
openat(AT_FDCWD, "/lib/x86_64-linux-gnu/libc.so.6", O_RDONLY|O_CLOEXEC) = 3
openat(AT_FDCWD, "/etc/hostname", O_RDONLY) = 3
lab
+++ exited with 0 +++
```

`date` reads the clock, but no clock system call shows up, because the vDSO answered:

```
$ strace -e trace=clock_gettime,gettimeofday date
Tue Dec 22 06:59:17 UTC 2026
+++ exited with 0 +++
```

And here is the vDSO itself, mapped into the process that reads the file:

```
$ grep -E 'vdso|vvar' /proc/self/maps
7ffd1c9f2000-7ffd1c9f6000 r--p 00000000 00:00 0      [vvar]
7ffd1c9f6000-7ffd1c9f8000 r-xp 00000000 00:00 0      [vdso]
```

> **Key idea:** a system call is the one deliberate door into the kernel. Programs usually reach it through a library that hides the number, the registers and the error encoding (a negative return becomes -1 plus `errno`), and a few hot calls skip the door entirely through the vDSO.
