---
title: "Processes & threads"
order: 1
level: processes
summary: "What a process is to the kernel: a program plus resources, split into threads that the scheduler runs as tasks."
topics: ["process", "thread", "task", "fork/exec/exit/wait"]
takeaways:
  - "The scheduler runs threads: a thread is just a task that shares resources, and a process is a group of tasks sharing them."
  - "Shared resources live in their own structures (`mm_struct`, `files_struct`, `sighand_struct`) that tasks point to."
  - "Threads each get their own virtual processor but share one virtual memory, so they can corrupt each other's data."
  - "A process runs `clone()`, `execve()`, `exit_group()`, then the parent collects it with `wait4()`; in between it is a zombie."
  - "`/proc/PID` shows it all: `fd/` is the file table, `maps` the address space, `task/` one entry per thread."
---

## Program, process, thread, task

[Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %}) and [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %}) showed them from the shell: `ps`, PIDs, signals, TIDs. This section opens the kernel and looks at how it builds them. Four words first:

| Word | What it is |
|---|---|
| **program** | a file on disk: machine code plus data, waiting to be run. Passive |
| **process** | a program while it runs, together with everything the kernel gave it: memory, open files, signal handlers, credentials. Many processes can run the same program |
| **thread** | one line of execution inside a process: its own registers, program counter and stacks. A process has one or more |
| **task** | the kernel's own word for the thing it schedules. Each thread is one task; so is each kernel thread |

The key fact about Linux: the scheduler doesn't run processes, it runs **threads**, and to the kernel a thread is just a task that happens to share resources with other tasks. There is no separate "thread object". A process is a group of tasks that share one address space, one file table and one set of signal handlers. [Threads & kthreads]({{ site.baseurl }}{% link _modules/20-06-threads-and-kthreads.md %}) shows how that sharing is switched on.

## What the kernel keeps

For every task the kernel keeps one big structure, `struct task_struct` (`include/linux/sched.h`). Most resources live in separate structures that the task points to, so that several tasks can share them:

| Resource | Kernel structure | Shared by threads? |
|---|---|---|
| address space: code, heap, stacks, mappings | `struct mm_struct` | yes |
| open files (the fd table) | `struct files_struct` | yes |
| current and root directory, umask | `struct fs_struct` | yes |
| signal handlers | `struct sighand_struct` | yes |
| process-wide signal state, exit status, limits | `struct signal_struct` | yes |
| user and group IDs, capabilities | `struct cred` | yes, in practice |
| namespaces (PID, mount, network, ...) | `struct nsproxy` | yes |
| state, priority, pending signals for this thread | fields of `task_struct` | no |
| saved CPU registers | `struct thread_struct` (end of `task_struct`) | no |
| kernel stack | a separate 16 KiB area on x86-64 | no |

So the per-thread part is small: where it is, how important it is, and its CPU registers while it is not running. Everything else is reference-counted and shared.

## Two illusions

A process gets two **virtualizations**:

- A **virtual processor**: the process behaves as if it had a CPU to itself, even though hundreds of tasks take turns. The scheduler makes this work (the Scheduling section, next in Part II).
- **Virtual memory**: the process sees one private, flat address space, as if it owned all memory. The MMU and page tables make this work, see [Address space]({{ site.baseurl }}{% link _perf/07-06-address-space.md %}).

Threads split these two: every thread gets its own virtual processor, but all threads of a process share one virtual memory. That is why two threads can corrupt each other's data and two processes can't.

## A process's life

Every process goes through the same four system calls, seen in Part I in [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}):

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 145" role="img" aria-label="The parent calls clone, which creates a child. The child calls execve to load a new program, runs, and calls exit_group, which turns it into a zombie. The parent calls wait4 on the zombie, and the kernel frees what is left.">
    <defs><marker id="proc-life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 30H168" marker-end="url(#proc-life-head)" />
    <path class="edge" d="M271 30H328" marker-end="url(#proc-life-head)" />
    <path class="edge" d="M431 30H488" marker-end="url(#proc-life-head)" />
    <path class="edge" d="M591 30H628" marker-end="url(#proc-life-head)" />
    <path class="edge" d="M56 50V115H488" marker-end="url(#proc-life-head)" />
    <path class="edge" d="M684 50V115H592" marker-end="url(#proc-life-head)" />
    <text class="edge-label" x="140" y="20">clone</text>
    <text class="edge-label" x="300" y="20">execve</text>
    <text class="edge-label" x="460" y="20">run</text>
    <text class="edge-label" x="610" y="20">exit</text>
    <text class="edge-label" x="270" y="107">parent calls wait4</text>
    <text class="edge-label" x="640" y="107">reaped</text>
    <g class="node node--proc"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">parent</text></g>
    <g class="node node--proc"><rect x="170" y="10" width="100" height="40" rx="8" /><text x="220" y="30">child</text></g>
    <g class="node node--call"><rect x="330" y="10" width="100" height="40" rx="8" /><text x="380" y="30">new prog</text></g>
    <g class="node node--proc"><rect x="490" y="10" width="100" height="40" rx="8" /><text x="540" y="30">running</text></g>
    <g class="node node--muted"><rect x="630" y="10" width="108" height="40" rx="8" /><text x="684" y="30">zombie</text></g>
    <g class="node node--ok"><rect x="490" y="95" width="100" height="40" rx="8" /><text x="540" y="115">freed</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>process <span class="flow-key flow-key--call"></span>new program loaded by the kernel</figcaption>
</figure>

| Step | System call | Module |
|---|---|---|
| copy the caller | `clone()` / `clone3()` (`fork()` is a C library wrapper) | [fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %}) |
| replace the program | `execve()` | not in this section: it belongs to the program loader |
| end | `exit_group()` (what `exit()` and returning from `main()` call) | [Exit & reaping]({{ site.baseurl }}{% link _modules/20-07-exit-and-reaping.md %}) |
| collect the status | `wait4()` / `waitid()` | [Exit & reaping]({{ site.baseurl }}{% link _modules/20-07-exit-and-reaping.md %}) |

`fork()` returns twice: once in the parent with the child's PID, once in the child with 0. Between exit and wait the dead process is a **zombie**: it has freed almost everything, but its entry stays so the parent can read the exit status.

> **Note:** "process" and "task" are used loosely, even in kernel comments. When precision matters, say **thread group** for a whole process and **task** for one schedulable thread.

## Try it

Everything about a process is visible under `/proc/PID`. `$$` is your shell's PID:

```
$ ls /proc/$$
attr  cgroup  cmdline  comm  cwd  environ  exe  fd  maps  mountinfo  ns  root  stat  status  task  ...
$ ls -l /proc/$$/exe /proc/$$/cwd
lrwxrwxrwx 1 alice alice 0 Dec 22 10:14 /proc/4711/cwd -> /home/alice
lrwxrwxrwx 1 alice alice 0 Dec 22 10:14 /proc/4711/exe -> /usr/bin/bash
```

Two processes, one program: each shell has its own PID and memory, but the same `exe`:

```
$ pgrep -a bash
4711 -bash
5230 bash
$ readlink /proc/4711/exe /proc/5230/exe
/usr/bin/bash
/usr/bin/bash
```

The per-resource structures show up as directories and links: `fd/` is the `files_struct`, `cwd` and `root` come from the `fs_struct`, `maps` lists the `mm_struct`'s mappings, `ns/` the `nsproxy`, and `task/` holds one entry per thread:

```
$ ls /proc/$$/task
4711
```

> **Key idea:** a process is a running program plus shared resources (`mm_struct`, `files_struct`, signal handlers, credentials); a thread is a task that shares them. The kernel schedules tasks, one per thread.
