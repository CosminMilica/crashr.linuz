---
title: "Kernel vocabulary"
order: 1
level: os-internals
summary: "The OS terms every later section uses: task, context switch, mode switch, trap, interrupt."
topics: ["task", "context switch", "mode switch", "trap"]
takeaways:
  - "Linux schedules tasks: a single-threaded process, one thread, or a kernel thread."
  - "A mode switch crosses between user and kernel mode; a context switch changes which thread runs."
  - "A `read()` served from cache stays on the CPU; one waiting for disk gives it away."
  - "The kernel counts CPUs as hardware threads: 1 processor, 8 cores, 2 threads per core is 16 CPUs."
---

## Why the words matter

Performance questions are full of kernel words: "is it context switching?", "how much time in system mode?", "who sends these interrupts?". This module pins down each word once. The next modules show what is behind them. If the basics are new to you, read [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}) and [User space]({{ site.baseurl }}{% link _modules/01-04-user-space.md %}) first.

## Software

| Term | Meaning |
|---|---|
| **operating system** | everything installed so the machine can boot and run programs: kernel, libraries, admin tools |
| **kernel** | the program that manages devices, memory and CPU scheduling. It runs in the privileged **kernel mode** |
| **process** | the environment a program runs in: an address space, open files, one or more threads. It runs in **user mode** |
| **thread** | one context the kernel can put on a CPU: registers, a stack, an instruction pointer |
| **task** | Linux's name for anything it schedules: a single-threaded process, one thread of a multithreaded process, or a kernel thread |
| **kernel thread** | a task that only runs kernel code, such as `kworker` or `ksoftirqd`. `ps` shows them in `[brackets]` |
| **BPF program** | a small program that runs inside the kernel, in kernel mode, in a checked sandbox (see [Linux & BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %})) |

The Linux scheduler doesn't care whether a task is a "process" or a "thread". It only sees tasks:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="Process A has one thread, process B has three threads, and the kernel has a kernel thread called kworker. The CPU scheduler sees all five as tasks.">
    <defs><marker id="vocab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="170" height="110" rx="10" /><text x="86" y="24">process A</text></g>
    <g class="node node--muted"><rect x="186" y="1" width="336" height="110" rx="10" /><text x="354" y="24">process B</text></g>
    <g class="node node--muted"><rect x="537" y="1" width="182" height="110" rx="10" /><text x="628" y="24">kernel</text></g>
    <g class="node node--proc"><rect x="16" y="48" width="140" height="44" rx="8" /><text x="86" y="70">thread</text></g>
    <g class="node node--proc"><rect x="200" y="48" width="98" height="44" rx="8" /><text x="249" y="70">thread</text></g>
    <g class="node node--proc"><rect x="305" y="48" width="98" height="44" rx="8" /><text x="354" y="70">thread</text></g>
    <g class="node node--proc"><rect x="410" y="48" width="98" height="44" rx="8" /><text x="459" y="70">thread</text></g>
    <g class="node node--call"><rect x="552" y="48" width="152" height="44" rx="8" /><text x="628" y="70">kworker/0:1</text></g>
    <path class="edge" d="M86 92V146" marker-end="url(#vocab-head)" />
    <path class="edge" d="M249 92V146" marker-end="url(#vocab-head)" />
    <path class="edge" d="M354 92V146" marker-end="url(#vocab-head)" />
    <path class="edge" d="M459 92V146" marker-end="url(#vocab-head)" />
    <path class="edge" d="M628 92V146" marker-end="url(#vocab-head)" />
    <g class="node node--ok"><rect x="1" y="148" width="718" height="44" rx="8" /><text x="360" y="170">CPU scheduler: 5 tasks</text></g>
  </svg>
  <figcaption>Two processes and a kernel thread make five tasks for the scheduler</figcaption>
</figure>

See every task, kernel threads included (`LWP` is the thread ID, `NLWP` the thread count):

```
$ ps -eLo pid,lwp,nlwp,comm | head -6
    PID     LWP NLWP COMMAND
      1       1    1 systemd
      2       2    1 kthreadd
     15      15    1 ksoftirqd/0
    912     912    4 containerd
    912     931    4 containerd
```

## Memory

| Term | Meaning |
|---|---|
| **main memory** | the physical RAM |
| **virtual memory** | the private, nearly unlimited view of memory the kernel gives each process and itself |
| **kernel space** | the virtual address range of the kernel |
| **user space** | the virtual address range of a process |
| **user land** | the user-level programs and libraries on disk: `/usr/bin`, `/usr/lib` |

## Switching and entering the kernel

| Term | Meaning |
|---|---|
| **context switch** | the kernel takes one thread off a CPU and puts another one on: it swaps the saved registers |
| **mode switch** | the CPU moves between user mode and kernel mode, in either direction |
| **system call** (syscall) | the defined way a program asks the kernel for a privileged action, such as I/O |
| **trap** | any event that sends the CPU into the kernel to run a kernel routine: a syscall, an exception, an interrupt |
| **hardware interrupt** | a signal from a device to the kernel, usually "this I/O is done" or "a packet arrived" |

> **Note:** every system call is a mode switch, but only some are context switches. A `read()` served from cache stays on the CPU; a `read()` that has to wait for the disk gives the CPU to another thread.

## Processor or CPU?

A **processor** is the physical chip in a socket. A **CPU**, as the kernel counts them, is one hardware thread on that chip. Performance tools report per CPU, so know your counts:

```
$ lscpu | grep -E '^CPU\(s\)|Socket|Core|Thread'
CPU(s):                  16
Thread(s) per core:      2
Core(s) per socket:      8
Socket(s):               1
```

One processor, 8 cores, 2 hardware threads per core: 16 CPUs.

> **Key idea:** Linux schedules tasks, not processes. A mode switch is crossing into the kernel; a context switch is changing which task runs. Keep the two apart and most kernel metrics make sense.
