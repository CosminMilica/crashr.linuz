---
title: "Kernel subsystems"
order: 3
level: os-internals
summary: "Processes, stacks, virtual memory, scheduling, the I/O stack, caches, NUMA, preemption and resource controls, seen as a performance engineer."
topics: ["stack trace", "scheduler", "I/O stack", "preemption"]
takeaways:
  - "`fork()` is copy-on-write, so it shares pages but still copies the page tables."
  - "Memory is mapped on demand, and steady non-zero `si`/`so` in `vmstat` means memory pressure."
  - "When more tasks are runnable than CPUs, the wait is run queue latency."
  - "A read checks caches in order; the page cache shows as `buff/cache` in `free -h`."
  - "A hard CPU limit shows up as throttling, a common hidden cause of latency in containers."
---

## Processes

The basics are in [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %}) and [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %}). What matters for performance is where a task spends its time. A simplified life cycle:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 182" role="img" aria-label="A new task becomes runnable and waits in a run queue. The scheduler puts it on a CPU; preemption sends it back to runnable. On-CPU it can block on I/O or a lock and sleep until a wakeup makes it runnable again. When it exits it becomes a zombie until its parent reaps it.">
    <defs><marker id="sub-life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H178" marker-end="url(#sub-life-head)" />
    <path class="edge" d="M331 32H398" marker-end="url(#sub-life-head)" />
    <path class="edge" d="M399 48H333" marker-end="url(#sub-life-head)" />
    <path class="edge" d="M541 40H598" marker-end="url(#sub-life-head)" />
    <path class="edge" d="M470 60V150H442" marker-end="url(#sub-life-head)" />
    <path class="edge" d="M289 150H255V62" marker-end="url(#sub-life-head)" />
    <text class="edge-label" x="365" y="16">schedule</text>
    <text class="edge-label" x="365" y="70">preempt</text>
    <text class="edge-label" x="570" y="30">exit</text>
    <text class="edge-label" x="518" y="110">I/O, lock</text>
    <text class="edge-label" x="212" y="110">wakeup</text>
    <g class="node node--muted"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">new</text></g>
    <g class="node node--proc"><rect x="180" y="20" width="150" height="40" rx="8" /><text x="255" y="40">runnable</text></g>
    <g class="node node--ok"><rect x="400" y="20" width="140" height="40" rx="8" /><text x="470" y="40">on-CPU</text></g>
    <g class="node node--muted"><rect x="600" y="20" width="118" height="40" rx="8" /><text x="659" y="40">zombie</text></g>
    <g class="node node--call"><rect x="290" y="130" width="150" height="40" rx="8" /><text x="365" y="150">sleeping</text></g>
  </svg>
  <figcaption>Time waiting in "runnable" is scheduler latency; time in "sleeping" is usually I/O or locks</figcaption>
</figure>

| `ps` STAT | State |
|---|---|
| `R` | runnable **or** on-CPU (ps doesn't tell them apart) |
| `S` | sleeping, can be woken by a signal (waiting for a socket, a timer) |
| `D` | uninterruptible sleep, usually disk I/O. Counts in the Linux load average |
| `Z` | zombie: exited, waiting for the parent to collect its status |

Each process has a small **kernel context** (PID, UID, times, open file descriptors, and per thread a priority and a kernel stack) and a much larger **user address space** (program, libraries, heap, a stack per thread). The kernel keeps per-task counters you can read directly:

```
$ grep -E '^(State|Threads|voluntary|nonvoluntary)' /proc/2211/status
State:	S (sleeping)
Threads:	1
voluntary_ctxt_switches:	1830221
nonvoluntary_ctxt_switches:	15312
```

**Creating processes.** `fork()` (in glibc, a wrapper around `clone()`) makes the copy and `execve()` loads the new program. The copy is **copy-on-write**: parent and child share pages until one writes, so a fork doesn't copy all memory. It still copies the page tables, so forking a process with a huge address space costs real time; `posix_spawn()` and `vfork()` avoid that.

## Stacks

A **stack** holds a thread's function call frames: return addresses, saved registers, local data. Walk the saved return addresses and you get a **stack trace**, the chain of calls that led to the current function. Profilers and tracers collect millions of them: they answer *why* code is running.

Read a stack from the top: the first line is the function running now (the leaf), each line below is its caller. Read it bottom-up to follow the path from the entry point. `+86` is the offset inside the function, rarely needed.

While a thread is in a system call it has two stacks. Its user stack is frozen at the syscall; the kernel uses a separate per-thread kernel stack:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 324" role="img" aria-label="A stack trace for a file read. The top five frames are on the kernel stack: filemap_read, ext4_file_read_iter, vfs_read, ksys_read and do_syscall_64. The bottom three are on the user stack: __libc_read, load_config and main. Calls go from the bottom up.">
    <defs><marker id="sub-stack-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 318V8" marker-end="url(#sub-stack-head)" />
    <text class="edge-label" x="84" y="160">calls go</text>
    <text class="edge-label" x="84" y="178">upward</text>
    <path class="edge" d="M534 2H552V194H534" />
    <path class="edge" d="M534 202H552V316H534" />
    <text class="edge-label" x="630" y="102">kernel stack</text>
    <text class="edge-label" x="630" y="263">user stack</text>
    <g class="node node--call"><rect x="190" y="2" width="330" height="34" rx="8" /><text x="355" y="19">filemap_read+1</text></g>
    <g class="node node--call"><rect x="190" y="41" width="330" height="34" rx="8" /><text x="355" y="58">ext4_file_read_iter+86</text></g>
    <g class="node node--call"><rect x="190" y="80" width="330" height="34" rx="8" /><text x="355" y="97">vfs_read+485</text></g>
    <g class="node node--call"><rect x="190" y="119" width="330" height="34" rx="8" /><text x="355" y="136">ksys_read+111</text></g>
    <g class="node node--call"><rect x="190" y="158" width="330" height="34" rx="8" /><text x="355" y="175">do_syscall_64+130</text></g>
    <g class="node node--proc"><rect x="190" y="204" width="330" height="34" rx="8" /><text x="355" y="221">__libc_read+20</text></g>
    <g class="node node--proc"><rect x="190" y="243" width="330" height="34" rx="8" /><text x="355" y="260">load_config+68</text></g>
    <g class="node node--proc"><rect x="190" y="282" width="330" height="34" rx="8" /><text x="355" y="299">main+31</text></g>
  </svg>
  <figcaption>The top line runs now; each line below called the one above it</figcaption>
</figure>

| Command | Shows |
|---|---|
| `cat /proc/PID/stack` | the kernel stack of a task, as root. Useful for a task stuck in `D` |
| `perf record -g -p PID` | samples on-CPU stacks, user and kernel |
| `bpftrace -e 'kprobe:vfs_read { @[kstack] = count(); }'` | counts the kernel stacks that lead to `vfs_read` |

> **Note:** user stacks are only reliable if programs keep **frame pointers** or ship debug info. For years distributions compiled without them and profiles showed broken user stacks; Fedora 38 and Ubuntu 24.04 turned frame pointers back on by default.

Kernel stacks have their own life: besides the per-thread one, Linux keeps per-CPU stacks for hard and soft interrupts.

## Virtual memory

Each process sees its own, nearly unlimited address space, which the MMU maps to RAM page by page (see [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}) and the page faults part of [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})). Two facts matter for performance:

- **Memory is mapped on demand**, when a page is first touched. A large allocation is cheap until you use it.
- **When RAM runs short, the kernel moves pages out.** Old Unix swapped out whole processes; Linux never does. On Linux, "swapping" means paging individual pages out to [swap]({{ site.baseurl }}{% link _modules/04-03-swap.md %}), least recently used first.

Steady non-zero `si` / `so` in `vmstat 1` means pages are going to and from swap: memory pressure. `/proc/pressure/memory` (PSI) shows how much time tasks lose waiting for memory.

## The scheduler

The scheduler maps runnable threads onto CPUs. It keeps per-CPU run queues, gives each task a share of CPU time and a priority, and moves tasks between CPUs to balance load. When there are more runnable tasks than CPUs, the rest wait: that wait is **run queue latency**.

| Workload | Behavior | What it needs |
|---|---|---|
| **CPU-bound** | computes for long stretches | throughput, few interruptions |
| **I/O-bound** | runs briefly, then blocks on disk or network | to run quickly when woken (low latency) |

Schedulers favor I/O-bound tasks: a task that just woke up and has used little CPU gets on a CPU sooner than a CPU hog. Linux groups algorithms into **scheduling policies**:

| Policy | For |
|---|---|
| `SCHED_DEADLINE` | tasks that state a runtime, period and deadline. Runs before everything else |
| `SCHED_FIFO`, `SCHED_RR` | real-time, priorities 1 to 99. Beat every normal task, including most kernel threads |
| `SCHED_OTHER` | normal tasks, weighted by nice value. The fair scheduler: EEVDF since 6.6, CFS before |
| `SCHED_BATCH` | CPU-bound background work, preempted less often |
| `SCHED_IDLE` | only runs when nothing else wants the CPU |
| `SCHED_EXT` | a scheduler written as a BPF program and loaded at runtime (6.12+) |

```
$ chrt -p 2211
pid 2211's current scheduling policy: SCHED_OTHER
pid 2211's current scheduling priority: 0
$ chrt -b 0 ./nightly-report       # run as SCHED_BATCH
```

## The I/O stack

The kernel joins every mounted file system into one tree (see [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %})). The **virtual file system** (VFS) gives them all one interface, so programs don't care whether a path is ext4, XFS, NFS or `/proc`. The path from a program to the disk is the **I/O stack**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 387" role="img" aria-label="The I/O stack from top to bottom: application, system calls, VFS, the file system such as ext4 or XFS with the page cache beside it, the block layer with its I/O scheduler, the device driver, and the disk. Raw block device access goes from VFS straight to the block layer, skipping the file system.">
    <defs><marker id="sub-io-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M360 37V57" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M360 95V115" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M360 153V173" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M360 211V231" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M360 269V289" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M360 327V347" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M198 135H130V251H198" marker-end="url(#sub-io-head)" />
    <path class="edge" d="M522 193H558" />
    <text class="edge-label" x="64" y="189">raw block</text>
    <text class="edge-label" x="64" y="207">device</text>
    <g class="node node--proc"><rect x="200" y="1" width="320" height="36" rx="8" /><text x="360" y="19">application</text></g>
    <g class="node node--call"><rect x="200" y="59" width="320" height="36" rx="8" /><text x="360" y="77">system calls</text></g>
    <g class="node node--call"><rect x="200" y="117" width="320" height="36" rx="8" /><text x="360" y="135">VFS</text></g>
    <g class="node node--call"><rect x="200" y="175" width="320" height="36" rx="8" /><text x="360" y="193">file system: ext4, XFS</text></g>
    <g class="node node--ok"><rect x="560" y="175" width="158" height="36" rx="8" /><text x="639" y="193">page cache</text></g>
    <g class="node node--call"><rect x="200" y="233" width="320" height="36" rx="8" /><text x="360" y="251">block layer + I/O sched</text></g>
    <g class="node node--call"><rect x="200" y="291" width="320" height="36" rx="8" /><text x="360" y="309">device driver</text></g>
    <g class="node node--muted"><rect x="200" y="349" width="320" height="36" rx="8" /><text x="360" y="367">disk</text></g>
  </svg>
  <figcaption>Reads served from the page cache never go below the file system</figcaption>
</figure>

Some databases and admin tools open the block device itself and skip the file system. Each disk has its own I/O scheduler, chosen in sysfs:

```
$ cat /sys/block/nvme0n1/queue/scheduler
[none] mq-deadline kyber bfq
```

Fast NVMe drives usually run `none`; the scheduler is covered with disks later in the course.

## Caches

Disk I/O is slow, so almost every layer caches reads and buffers writes. In the order a read checks them:

| Layer | Examples |
|---|---|
| client and application | browser cache, in-process caches |
| caching servers | memcached, Redis, a web server's cache |
| database | MySQL InnoDB buffer pool, PostgreSQL shared buffers |
| kernel metadata | dentry cache (names), inode cache (file metadata) |
| kernel data | **page cache** (file contents); ZFS uses its ARC instead |
| devices | RAID controller cache, storage array cache, the disk's own cache |

On Linux the old buffer cache for block devices now lives inside the page cache. `free -h` shows it as `buff/cache`, and `slabtop` shows the dentry and inode caches.

## Networking

The kernel runs the TCP/IP stack (see [The network stack]({{ site.baseurl }}{% link _modules/09-03-network-stack.md %})); programs use it through [sockets]({{ site.baseurl }}{% link _modules/10-08-sockets.md %}), and a driver talks to the network interface card (NIC). Protocols rarely change, but their options and **congestion control** algorithms do, and those live in the kernel:

```
$ sysctl net.ipv4.tcp_congestion_control net.ipv4.tcp_available_congestion_control
net.ipv4.tcp_congestion_control = cubic
net.ipv4.tcp_available_congestion_control = reno cubic bbr
```

Newer protocols such as QUIC run in user space, over UDP.

## Device drivers

Drivers are kernel code that talk to hardware, often written by the vendor and loaded as modules (`lsmod`). They offer a **character** interface (a stream of any size, like a serial port) or a **block** interface (fixed-size blocks at any offset, like a disk); see [Device files]({{ site.baseurl }}{% link _modules/03-01-device-files.md %}). A poor driver can cost as much performance as a poor application.

## Multiprocessors

Linux uses all CPUs as equals: **symmetric multiprocessing** (SMP). On machines with several sockets, each socket has its own memory bank: **NUMA** (non-uniform memory access). Memory attached to another socket is slower to reach, so where a task runs and where its memory lives both matter.

```
$ lscpu | grep NUMA
NUMA node(s):                         2
NUMA node0 CPU(s):                    0-15,32-47
NUMA node1 CPU(s):                    16-31,48-63
```

CPUs ask each other for urgent work with **inter-processor interrupts** (IPIs): "run this function", "your TLB entry is stale", "reschedule". They show up in `/proc/interrupts` as `CAL`, `TLB` and `RES`. A fast-growing `TLB` count often means many `munmap()` or memory-mapping changes.

## Preemption

**Kernel preemption** lets a higher-priority task take the CPU even while the current one is running kernel code. Less waiting for the important task, a little less throughput overall. Linux offers several models:

| Model | Behavior |
|---|---|
| `none` | kernel code runs until it blocks or returns. Best throughput, worst latency |
| `voluntary` | the kernel checks for preemption at chosen safe points. A common distro default |
| `full` | almost all kernel code can be preempted, except short critical sections |
| `PREEMPT_RT` | real-time kernel: even interrupt handlers and most spinlocks become preemptible. In mainline since 6.12 |

Kernels built with `PREEMPT_DYNAMIC` (most distribution kernels) let you pick `none`, `voluntary` or `full` at boot with `preempt=`:

```
$ uname -v
#1 SMP PREEMPT_DYNAMIC Thu Nov 13 09:12:44 UTC 2025
```

## Resource controls

On a shared system you can limit or weight each workload:

| Control | Scope |
|---|---|
| `nice`, `renice` | CPU priority of a process (see [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})) |
| `ulimit`, `prlimit` | per-process limits: open files, memory, processes |
| [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) | CPU, memory, I/O and process limits for groups of processes. cgroup v2 is the default on current distributions and is what containers use |

Limits can be hard ("at most 2 CPUs") or shares that let a group use idle capacity. A hard CPU limit shows up as **throttling**, a common hidden cause of latency in containers.

## Observability

The operating system also ships the tools to watch all of this, in `/usr/bin` and `/usr/sbin`, built on kernel sources like `/proc`, `/sys`, tracepoints and performance counters. The next section of the course, on observability tools, covers them.

> **Key idea:** every subsystem is a place where time can go: run queues, sleeps, page-ins, cache misses, interrupts, throttling. Knowing the path a request takes through the kernel tells you where to measure.
