---
title: "Linux vs Unix"
order: 4
level: meet-the-kernel
summary: "What Linux shares with classic Unix kernels, where it went its own way, and what it added since 2010."
topics: ["modules", "preemption", "clone()", "sysfs"]
takeaways:
  - "Linux shares the Unix base (one static kernel image and a paged MMU) but no code, so it could redesign the rest."
  - "Its own paths: loadable modules, SMP from early on, a preemptible kernel, and one device model exported as sysfs."
  - "A thread is just a task made by `clone()` that shares resources; `pthread_create()` shares them all, `fork()` shares none."
  - "Preemption is a build choice from none to full to lazy (the default on x86 and arm64) to `PREEMPT_RT`."
  - "Linux left out STREAMS, pageable kernel memory and a stable internal API (only the system call ABI is stable)."
---

## What every Unix kernel shares

Classic Unix kernels, and Linux, are built the same way at the base:

- **One static image.** The kernel is a single large program (`vmlinux`, compressed on disk as `vmlinuz`) that runs in one address space.
- **A paged MMU.** The hardware memory management unit gives each process its own virtual address space and protects the kernel's memory.

Linux can also be built without an MMU (`CONFIG_MMU=n`, with `mm/nommu.c` standing in for the missing parts) for small microcontrollers. Everything in this course assumes an MMU.

## Where Linux went its own way

Because Linux shares no code with any Unix, its developers could pick the best design for each problem:

| Feature | Classic Unix | Linux | Where in the tree |
|---|---|---|---|
| **loadable modules** | rebuild and reboot to add a driver | load and unload kernel code at runtime | `kernel/module/`, syscalls `init_module()` and `finit_module()` |
| **SMP** (many CPUs) | most were uniprocessor | multiprocessor from early on; x86-64 builds support up to thousands of CPUs | `NR_CPUS` in `arch/x86/Kconfig` |
| **kernel preemption** | a task in the kernel runs until it blocks or returns | a higher-priority task can take the CPU even in the middle of kernel code | `kernel/Kconfig.preempt` |
| **threads** | a separate kernel object, inside a process | just tasks that share resources | `kernel/fork.c`, `include/uapi/linux/sched.h` |
| **device model** | ad hoc per driver | one object tree for every device, bus and driver, exported as sysfs | `drivers/base/`, `fs/sysfs/` |
| **only what is useful** | standards and vendor features | rejects designs it considers poor | below |

### Threads are tasks

The kernel has one structure for anything that runs: `struct task_struct` (`include/linux/sched.h`). A "thread" is a task created by `clone()` with flags that make it share its parent's resources. Without those flags you get a new process.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 220" role="img" aria-label="Tasks 101 and 102 are threads of one process: both point to the same memory descriptor, shared with CLONE_VM, and the same open file table, shared with CLONE_FILES. Task 200 is a separate process with its own memory and files, copied by fork().">
    <defs><marker id="vsunix-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H358" marker-end="url(#vsunix-head)" />
    <path class="edge" d="M171 50L358 100" marker-end="url(#vsunix-head)" />
    <path class="edge" d="M171 100L358 50" marker-end="url(#vsunix-head)" />
    <path class="edge" d="M171 110H358" marker-end="url(#vsunix-head)" />
    <path class="edge" d="M171 190H358" marker-end="url(#vsunix-head)" />
    <text class="edge-label" x="640" y="44">CLONE_VM</text>
    <text class="edge-label" x="640" y="114">CLONE_FILES</text>
    <text class="edge-label" x="640" y="194">copied by fork()</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">101: thread</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="170" height="40" rx="8" /><text x="86" y="110">102: thread</text></g>
    <g class="node node--proc"><rect x="1" y="170" width="170" height="40" rx="8" /><text x="86" y="190">200: process</text></g>
    <g class="node node--call"><rect x="360" y="20" width="200" height="40" rx="8" /><text x="460" y="40">mm: memory</text></g>
    <g class="node node--call"><rect x="360" y="90" width="200" height="40" rx="8" /><text x="460" y="110">files: fds</text></g>
    <g class="node node--muted"><rect x="360" y="170" width="200" height="40" rx="8" /><text x="460" y="190">own mm, files</text></g>
  </svg>
  <figcaption>Each box on the left is one task_struct; what it shares decides whether you call it a thread</figcaption>
</figure>

| `clone()` flag | Shared with the parent |
|---|---|
| `CLONE_VM` | the address space (`task->mm`) |
| `CLONE_FILES` | the open file table (`task->files`) |
| `CLONE_FS` | current and root directory, umask |
| `CLONE_SIGHAND` | signal handlers |
| `CLONE_THREAD` | the thread group: same PID seen from user space, each task keeps its own thread ID |

`pthread_create()` passes all of these; `fork()` passes none. You saw the user's view in [Threads]({{ site.baseurl }}{% link _modules/08-04-threads.md %}). The Processes section later in Part II opens `task_struct`.

### Preemption models

How preemptible the kernel is, is a build option (`kernel/Kconfig.preempt`). The list has changed a lot since the book:

| Model | Config option | Kernel code is preempted | Available on |
|---|---|---|---|
| none | `PREEMPT_NONE` | only at explicit `cond_resched()` calls | now only architectures that can't preempt at all (`alpha`, `hexagon`, some `m68k`) |
| voluntary | `PREEMPT_VOLUNTARY` | also at `might_sleep()` points | only architectures without lazy support |
| full | `PREEMPT` | anywhere outside sections that disable preemption | all others |
| **lazy** | `PREEMPT_LAZY` | like full, but a normal task gets until the next tick to yield first | the default on x86, arm64, riscv, powerpc, s390 and loongarch |
| real-time | `PREEMPT_RT` | almost everywhere: most spinlocks become sleeping locks, interrupt handlers run as threads | x86, arm, arm64, riscv, loongarch |

With `PREEMPT_DYNAMIC` (on by default where lazy exists) you can switch between `full` and `lazy` at boot with `preempt=` (see [Kernel parameters]({{ site.baseurl }}{% link _modules/05-03-kernel-parameters.md %})). The parser, `sched_dynamic_mode()` in `kernel/sched/core.c`, accepts only those two; `Documentation/admin-guide/kernel-parameters.txt` still lists `none` and `voluntary`, which older kernels accepted.

### The device model

Every device, bus and driver is a kernel object built on `struct kobject` (`include/linux/kobject.h`). The tree of objects is what you browse in `/sys` ([sysfs]({{ site.baseurl }}{% link _modules/03-02-sysfs.md %})), and each change sends a **uevent** (`lib/kobject_uevent.c`) that [udev]({{ site.baseurl }}{% link _modules/03-05-udev.md %}) acts on. Hotplug, power management and device names all build on this one model.

### What Linux left out

| Left out | Why | Trace in the tree |
|---|---|---|
| **STREAMS** (System V's layered I/O framework) | considered a poor design | `getpmsg` and `putpmsg` keep syscall numbers 181 and 182 in `arch/x86/entry/syscalls/syscall_64.tbl`, with no code behind them |
| **pageable kernel memory** | complexity for little gain | kernel memory is never swapped out |
| **a stable internal API** | it would freeze bad interfaces | `Documentation/process/stable-api-nonsense.rst`: the system call ABI stays stable, internal functions change freely, so drivers belong in the tree |

## What changed since 2010

The book's list is from 2.6.34. These additions change the picture most:

| Addition | What it does | Where |
|---|---|---|
| **namespaces** | give a process group its own view of PIDs, mounts, network, users, hostname, time | `kernel/nsproxy.c`, `CLONE_NEW*` flags |
| **cgroup v2** | one hierarchy to limit and measure CPU, memory and I/O per group | `kernel/cgroup/`, `Documentation/admin-guide/cgroup-v2.rst` |
| **eBPF** | run verified programs inside the kernel on events: tracing, networking, security, even scheduling (sched_ext) | `kernel/bpf/`, `kernel/sched/ext/` |
| **io_uring** | submit I/O through shared ring buffers with few system calls | `io_uring/` |
| **`PREEMPT_RT` in mainline** | real-time Linux without an out-of-tree patch set | `kernel/Kconfig.preempt` |
| **Rust** | a second language for drivers; Android's binder IPC driver and the `nova` GPU drivers are written in it | `rust/`, `drivers/android/binder/`, `drivers/gpu/nova-core/` |

Namespaces plus cgroups are what [containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) are made of. For when each feature arrived and why it matters for speed, see [Linux & BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}).

## Try it

`uname -v` shows two of the differences: `SMP` and the preemption build (`PREEMPT`, `PREEMPT_DYNAMIC` or `PREEMPT_RT`), added by `init/Makefile`:

```
$ uname -v
#1 SMP PREEMPT Thu Aug 27 14:02:21 UTC 2026
```

Each thread is a task with its own ID under `/proc/PID/task`:

```
$ ps -eLo pid,lwp,nlwp,comm | awk 'NR==1 || $3>1' | head -4
    PID     LWP NLWP COMMAND
    812     812    3 rsyslogd
    812     830    3 rsyslogd
    812     831    3 rsyslogd
```

Your shell's namespaces, and the modules loaded right now:

```
$ ls -l /proc/self/ns | awk 'NR>1 {print $9, $10, $11}'
cgroup -> cgroup:[4026531835]
ipc -> ipc:[4026531839]
mnt -> mnt:[4026531841]
net -> net:[4026531840]
pid -> pid:[4026531836]
...
$ head -3 /proc/modules
nft_chain_nat 12288 1 - Live 0x0000000000000000
nf_nat 61440 2 nft_chain_nat,xt_MASQUERADE, Live 0x0000000000000000
overlay 212992 0 - Live 0x0000000000000000
```

> **Key idea:** Linux keeps the Unix interface but not its internals: modules, SMP, a preemptible kernel, threads as tasks that share resources, and one device model. Since 2010 it added namespaces, cgroups, eBPF, io_uring, `PREEMPT_RT` and Rust.
