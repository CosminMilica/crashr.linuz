---
title: "Unix roots"
order: 1
level: meet-the-kernel
summary: "Where Linux's design comes from: the five Unix ideas that still shape the kernel today."
topics: ["Unix", "fork", "file descriptors", "POSIX"]
takeaways:
  - "Unix lasted because it was rewritten in C, so it moved to new machines, and shipped with source, so others could change it."
  - "Five ideas survived into Linux: few simple syscalls, everything is a file, C, cheap `fork()`, and simple IPC like pipes."
  - "Linux went further than 'everything is a file': pipes, timers, signals, processes and memory can be file descriptors."
  - "The kernel provides mechanism and user space sets policy: cgroups are the mechanism, systemd's per-service limits the policy."
  - "`ls -l /proc/self/fd` and `strace -f` on a pipeline show descriptors and `clone()` at work."
---

## From a lab project to a family

Unix began in 1969 at Bell Labs as a small system for an idle PDP-7, after the large Multics project was cancelled. Two moves made it last: it was rewritten in C, so it could move to new machines, and it was shipped with its source code, so universities could change it. Berkeley's changes became BSD; AT&T's own line became System V. Commercial Unixes (Solaris, AIX, HP-UX and others) grew from one branch or the other. POSIX later wrote down the common interface, so programs could run on any of them.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="A timeline from 1969 to 1991. 1969: Unix runs on a PDP-7. 1973: Unix is rewritten in C. 1978: BSD ships from Berkeley. 1983: AT&amp;T releases System V. 1988: the POSIX standard defines the common interface. 1991: Linux appears.">
    <path class="edge" d="M20 125H700" />
    <path class="edge" d="M90 60V125" />
    <path class="edge" d="M311 60V125" />
    <path class="edge" d="M556 60V125" />
    <path class="edge" d="M188 125V190" />
    <path class="edge" d="M433 125V190" />
    <path class="edge" d="M630 125V190" />
    <circle class="head" cx="90" cy="125" r="5" />
    <circle class="head" cx="188" cy="125" r="5" />
    <circle class="head" cx="311" cy="125" r="5" />
    <circle class="head" cx="433" cy="125" r="5" />
    <circle class="head" cx="556" cy="125" r="5" />
    <circle class="head" cx="630" cy="125" r="5" />
    <g class="node node--proc"><rect x="5" y="10" width="170" height="50" rx="8" /><text x="90" y="26">1969</text><text x="90" y="45">Unix, PDP-7</text></g>
    <g class="node node--proc"><rect x="226" y="10" width="170" height="50" rx="8" /><text x="311" y="26">1978</text><text x="311" y="45">BSD</text></g>
    <g class="node node--muted"><rect x="471" y="10" width="170" height="50" rx="8" /><text x="556" y="26">1988</text><text x="556" y="45">POSIX</text></g>
    <g class="node node--proc"><rect x="103" y="190" width="170" height="50" rx="8" /><text x="188" y="206">1973</text><text x="188" y="225">rewritten in C</text></g>
    <g class="node node--proc"><rect x="348" y="190" width="170" height="50" rx="8" /><text x="433" y="206">1983</text><text x="433" y="225">System V</text></g>
    <g class="node node--ok"><rect x="545" y="190" width="170" height="50" rx="8" /><text x="630" y="206">1991</text><text x="630" y="225">Linux</text></g>
  </svg>
  <figcaption>Twenty-two years from the first Unix to Linux; grey: a standard, not a system</figcaption>
</figure>

For the family tree and the performance features each branch added, see [Unix ancestors]({{ site.baseurl }}{% link _perf/03-04-unix-ancestors.md %}). This module is about the design ideas, because Linux kept all of them.

## Five ideas that lasted

| Unix idea | What it meant | In Linux today |
|---|---|---|
| **few, simple system calls** | a small, clear interface between programs and the kernel | still a few hundred: on x86-64, `arch/x86/entry/syscalls/syscall_64.tbl` lists a little under 400 native ones |
| **everything is a file** | devices and data share one set of calls: `open()`, `read()`, `write()`, `lseek()`, `close()` | grown into "everything is a file descriptor" (below) |
| **written in C** | the kernel moves to new hardware by recompiling, not rewriting | C (the `-std=gnu11` dialect, set in the top `Makefile`), assembly in `arch/`, and Rust in `rust/` and some drivers |
| **cheap process creation** | `fork()` makes a new process quickly, so starting programs is normal, not costly | `fork()` copies page tables, not memory (copy-on-write); `clone()` picks what the child shares |
| **simple IPC** | pipes and signals let small programs combine | pipes, signals, Unix sockets, plus newer channels |

Together these give the Unix habit of small tools that each do one job, glued with pipes. You used that habit in [Redirection & pipes]({{ site.baseurl }}{% link _modules/02-14-redirection-and-pipes.md %}).

## Everything is a file descriptor

Original Unix made devices look like files. Sockets were the first big exception: they had their own calls. Linux went the other way and turned more and more kernel objects into **file descriptors**, so the same `read()`, `poll()` and `close()` work on them:

| Object | System call | Source file |
|---|---|---|
| pipe | `pipe2()` | `fs/pipe.c` |
| event counter | `eventfd()` | `fs/eventfd.c` |
| timer | `timerfd_create()` | `fs/timerfd.c` |
| signals | `signalfd()` | `fs/signalfd.c` |
| a process | `pidfd_open()` | `kernel/pid.c` |
| anonymous memory | `memfd_create()` | `mm/memfd.c` |

A program can wait on a socket, a timer, a signal and a child process with one `epoll_wait()`, because they are all descriptors.

## Mechanism, not policy

The last Unix habit is a split of duties. The kernel provides **mechanisms**: how to switch processes, how to limit memory, how to deliver a packet. User space sets **policy**: which process matters more, how much memory a service gets. In Linux, cgroups are a mechanism; systemd deciding the limits for each service is policy (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})). When you read kernel code later, this split explains why so many decisions are pushed out to user space.

> **Note:** "everything is a file" was never fully true. Network interfaces, for example, have no file in `/dev`; you reach them through sockets and netlink.

## Try it

Your shell's open files are descriptors. Pipes show up as `pipe:[inode]`:

```
$ ls -l /proc/self/fd | cat
lrwx------ 1 user user 64 Dec 21 10:03 0 -> /dev/pts/0
l-wx------ 1 user user 64 Dec 21 10:03 1 -> pipe:[44823360]
lrwx------ 1 user user 64 Dec 21 10:03 2 -> /dev/pts/0
lr-x------ 1 user user 64 Dec 21 10:03 3 -> /proc/4211/fd
```

Watch the shell build a pipeline: one pipe, then one `clone()` and `execve()` per command. The C library's `fork()` is a `clone()` system call underneath:

```
$ strace -f -e trace=pipe2,clone,clone3,execve sh -c 'ls / | wc -l'
execve("/usr/bin/sh", ["sh", "-c", "ls / | wc -l"], ...) = 0
pipe2([3, 4], 0)                        = 0
clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD, ...) = 164
[pid   164] execve("/usr/bin/ls", ["ls", "/"], ...) = 0
[pid   163] clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD, ...) = 165
[pid   165] execve("/usr/bin/wc", ["wc", "-l"], ...) = 0
18
```

Devices, kernel counters and kernel settings all look like files:

```
$ stat -c '%n: %F' /dev/null /proc/uptime /sys/kernel/mm
/dev/null: character special file
/proc/uptime: regular empty file
/sys/kernel/mm: directory
```

> **Key idea:** Linux inherited five Unix ideas: few simple syscalls, files as the common interface, C, cheap process creation and simple IPC. It pushed the second one further: almost every kernel object is now a file descriptor.
