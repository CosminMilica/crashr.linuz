---
title: "Syscalls & tools"
order: 8
level: scheduling
summary: "The system calls behind nice, renice, chrt and taskset, what they change in the task, why sched_yield() is a trap, and sched_ext in one paragraph."
topics: ["sched_setattr()", "sched_setaffinity()", "sched_yield()", "sched_ext"]
takeaways:
  - "`setpriority()`, `sched_setscheduler()`, `sched_setattr()` and `sched_setaffinity()` are what `renice`, `chrt` and `taskset` call."
  - "`sched_setattr()` takes a versioned `struct sched_attr` and is the only way to set `SCHED_DEADLINE` or a custom fair slice."
  - "Without `CAP_SYS_NICE` you can only be nicer, or go lower and real-time within `RLIMIT_NICE` and `RLIMIT_RTPRIO`; never deadline."
  - "Hard affinity is the `cpus_mask` that `taskset` sets and `fork()` inherits; soft affinity is the scheduler keeping caches warm."
  - "To wait, use a futex, `poll()` or a wait queue, not `sched_yield()`; sched_ext swaps in a BPF scheduler and unloads it on error."
---

## From tool to task

Every scheduler setting you've met has a system call behind it, and each one ends up in a few fields of `struct task_struct`:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 240" role="img" aria-label="nice and renice call setpriority, which sets static_prio. chrt with -f or -r calls sched_setscheduler, which sets policy and rt_priority. chrt with -d calls sched_setattr, which sets the task's deadline parameters. taskset calls sched_setaffinity, which sets cpus_mask.">
    <defs><marker id="sys-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30H228" marker-end="url(#sys-head)" />
    <path class="edge" d="M151 90H228" marker-end="url(#sys-head)" />
    <path class="edge" d="M151 150H228" marker-end="url(#sys-head)" />
    <path class="edge" d="M151 210H228" marker-end="url(#sys-head)" />
    <path class="edge" d="M470 30H538" marker-end="url(#sys-head)" />
    <path class="edge" d="M470 90H538" marker-end="url(#sys-head)" />
    <path class="edge" d="M470 150H538" marker-end="url(#sys-head)" />
    <path class="edge" d="M470 210H538" marker-end="url(#sys-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">nice, renice</text></g>
    <g class="node node--proc"><rect x="1" y="70" width="150" height="40" rx="8" /><text x="76" y="90">chrt -f, -r</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="150" height="40" rx="8" /><text x="76" y="150">chrt -d</text></g>
    <g class="node node--proc"><rect x="1" y="190" width="150" height="40" rx="8" /><text x="76" y="210">taskset</text></g>
    <g class="node node--call"><rect x="230" y="10" width="240" height="40" rx="8" /><text x="350" y="30">setpriority()</text></g>
    <g class="node node--call"><rect x="230" y="70" width="240" height="40" rx="8" /><text x="350" y="90">sched_setscheduler()</text></g>
    <g class="node node--call"><rect x="230" y="130" width="240" height="40" rx="8" /><text x="350" y="150">sched_setattr()</text></g>
    <g class="node node--call"><rect x="230" y="190" width="240" height="40" rx="8" /><text x="350" y="210">sched_setaffinity()</text></g>
    <g class="node node--ok"><rect x="540" y="10" width="198" height="40" rx="8" /><text x="639" y="30">static_prio</text></g>
    <g class="node node--ok"><rect x="540" y="70" width="198" height="40" rx="8" /><text x="639" y="90">policy, rt_priority</text></g>
    <g class="node node--ok"><rect x="540" y="130" width="198" height="40" rx="8" /><text x="639" y="150">p-&gt;dl params</text></g>
    <g class="node node--ok"><rect x="540" y="190" width="198" height="40" rx="8" /><text x="639" y="210">cpus_mask</text></g>
  </svg>
  <figcaption>Tool, system call, and the task_struct field it changes</figcaption>
</figure>

Most are defined in `kernel/sched/syscalls.c`; `setpriority()` is in `kernel/sys.c`. The book's table still holds, with two additions and one surprise:

| System call | What it does |
|---|---|
| `setpriority()`, `getpriority()` | set or get the nice value of a process, a process group or all of a user's processes; calls `set_user_nice()` |
| `nice()` | add to the nice value. Only some ABIs still have it (32-bit x86 does, x86-64 and arm64 don't); glibc's `nice()` uses `setpriority()` |
| `sched_setscheduler()`, `sched_getscheduler()` | set or get the policy and real-time priority (`struct sched_param`) |
| `sched_setparam()`, `sched_getparam()` | the real-time priority only |
| **`sched_setattr()`**, **`sched_getattr()`** | everything, through `struct sched_attr`: the only way to set `SCHED_DEADLINE` and a custom fair slice |
| `sched_get_priority_max()`, `..._min()` | 1 and 99 for FIFO and RR, 0 for the rest |
| `sched_rr_get_interval()` | the task's timeslice: the RR slice, or for fair tasks the current slice when the CPU is contended |
| `sched_setaffinity()`, `sched_getaffinity()` | the CPUs a task may run on |
| `sched_yield()` | give up the CPU voluntarily |

`struct sched_attr` (`include/uapi/linux/sched/types.h`) carries every parameter of every class, and a `size` field so it can grow without a new system call:

```c
struct sched_attr {
	__u32 size;			/* sizeof, for versioning */
	__u32 sched_policy;
	__u64 sched_flags;		/* SCHED_FLAG_RESET_ON_FORK, ... */
	__s32 sched_nice;		/* SCHED_NORMAL, SCHED_BATCH */
	__u32 sched_priority;		/* SCHED_FIFO, SCHED_RR */
	__u64 sched_runtime;		/* SCHED_DEADLINE; also the fair slice */
	__u64 sched_deadline;
	__u64 sched_period;
	__u32 sched_util_min;		/* utilization clamps */
	__u32 sched_util_max;
};
```

## Who may change what

`user_check_sched_setscheduler()` in `kernel/sched/syscalls.c` sets the rules for users without `CAP_SYS_NICE`:

| Change | Allowed without privilege? |
|---|---|
| raise your own nice value (be nicer) | yes |
| lower it | only down to the limit in `RLIMIT_NICE` |
| become `SCHED_FIFO`/`SCHED_RR` or raise the RT priority | only up to `RLIMIT_RTPRIO` (often 0) |
| become `SCHED_DEADLINE` | never |
| change another user's tasks | never |

`SCHED_RESET_ON_FORK` makes children start as normal tasks again, so a real-time program can't hand its privilege to everything it spawns.

## Affinity

`taskset` and `sched_setaffinity()` set **hard affinity**: a mask of allowed CPUs, stored in `p->cpus_mask` (the book's `cpus_allowed`), with `p->nr_cpus_allowed` counting its bits. The scheduler reads it through a pointer, `p->cpus_ptr`, which normally points at `cpus_mask`; when a task inside a `migrate_disable()` section is switched out, it temporarily points at just its current CPU.

The mask is inherited on `fork()`. When it changes and the current CPU is no longer allowed, the kernel moves the task with the per-CPU stopper (the stop class), and load balancing never moves a task to a CPU outside its mask. Cpusets in [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) restrict the same mask from above. **Soft affinity** needs no call at all: the scheduler prefers to keep a task where its caches are warm. When binding helps and when it hurts is in [CPU methods]({{ site.baseurl }}{% link _perf/06-07-cpu-methods.md %}).

## Why not sched_yield()

`sched_yield()` sounds like "let others run for a while". What it really does depends on the class:

| Class | Effect of yielding |
|---|---|
| fair | if eligible, give up the rest of the current slice (`vruntime` jumps to the `deadline`, `yield_task_fair()`); you may be picked again right away |
| rt | move to the end of your priority's list; lower priorities still never run |
| deadline | give up the rest of this period's runtime until the next period |

So a loop like `while (!ready) sched_yield();` burns CPU in the fair class and starves everyone below you in the rt class. The kernel's own `yield()` carries the comment "Do not ever use this function, there's a 99% chance you're doing it wrong". Wait for the event instead: a futex, a condition variable or `poll()` in user space, a wait queue in the kernel ([Sleep & wake]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %})).

## sched_ext

**sched_ext** (`kernel/sched/ext/`, `CONFIG_SCHED_CLASS_EXT`, since 6.12) lets you replace the scheduling of normal tasks with a **BPF program** loaded at runtime, no reboot and no kernel patch. The program implements callbacks from `struct sched_ext_ops` (pick a CPU on wake-up, enqueue, dispatch to a CPU) and puts tasks into dispatch queues. While it runs, all fair tasks move to the ext class, or only `SCHED_EXT` tasks with a partial switch. If the program errors out, leaves a runnable task stalled, or you press `SysRq-S`, the kernel unloads it and everything returns to EEVDF (`Documentation/scheduler/sched-ext.rst`). Examples live in `tools/sched_ext/` (`scx_simple`, `scx_central`, ...), and the out-of-tree `scx` project ships production schedulers; [CPU scheduler]({{ site.baseurl }}{% link _perf/06-06-cpu-scheduler.md %}) names some. Status is in `/sys/kernel/sched_ext/`: `state` (`enabled`, `disabled`, ...), `root/ops` (the loaded scheduler's name) and `enable_seq` (how many times one was loaded since boot).

## Try it

`strace` shows which call each tool makes (`chrt` uses `sched_setattr()` only when it must):

```
$ sleep 300 &
[1] 7301
$ strace -e trace=setpriority renice -n 5 -p 7301 2>&1 | head -1
setpriority(PRIO_PROCESS, 7301, 5)       = 0
$ sudo strace -e trace=sched_setscheduler chrt -f -p 10 7301 2>&1 | head -1
sched_setscheduler(7301, SCHED_FIFO, [10]) = 0
$ strace -e trace=sched_setaffinity taskset -cp 0 7301 2>&1 | head -1
sched_setaffinity(7301, 8, [0])          = 0
```

The results, from the task's side:

```
$ chrt -p 7301; taskset -cp 7301
pid 7301's current scheduling policy: SCHED_FIFO
pid 7301's current scheduling priority: 10
pid 7301's current affinity list: 0
$ grep Cpus_allowed_list /proc/7301/status
Cpus_allowed_list:	0
$ chrt -m | head -3
SCHED_OTHER min/max priority	: 0/0
SCHED_FIFO min/max priority	: 1/99
SCHED_RR min/max priority	: 1/99
```

Is a BPF scheduler loaded? (The directory only exists if the kernel has sched_ext.)

```
$ cat /sys/kernel/sched_ext/state /sys/kernel/sched_ext/enable_seq
disabled
0
```

> **Key idea:** `setpriority()`, `sched_setscheduler()`, `sched_setattr()` and `sched_setaffinity()` are the whole interface behind `nice`, `renice`, `chrt` and `taskset`; they change a handful of `task_struct` fields. Wait for events instead of calling `sched_yield()`, and use sched_ext to try a whole new scheduler as a BPF program.
