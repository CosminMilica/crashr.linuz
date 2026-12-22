---
title: "task_struct"
order: 2
level: processes
summary: "The process descriptor: what it holds, where it is allocated, how current finds it, and how PIDs are handed out."
topics: ["task_struct", "current", "thread_info", "pid_max"]
takeaways:
  - "Each task is one `struct task_struct` from a slab cache; `thread_info` is its first member and the 16 KiB stack is separate."
  - "`getpid()` returns `tgid`; the `pid` field is really the thread ID."
  - "All processes sit on one circular list from `init_task`, but only group leaders; `for_each_process_thread()` visits every task."
  - "`current` is one load: a per-CPU variable via `%gs` on x86-64, the `sp_el0` register on arm64."
  - "PIDs are handed out cyclically up to `pid_max`, wrapping to 300; `struct pid` can carry a different number per PID namespace."
---

## The process descriptor

Each task has one `struct task_struct`, the **process descriptor**, defined in `include/linux/sched.h`. It is well over 1,000 lines of C and holds, directly or through pointers, everything the kernel knows about the task. A map of the fields you will meet most:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 500" role="img" aria-label="struct task_struct holds, from top to bottom: thread_info, __state, stack, flags, prio and se, pid and tgid, real_parent and children, tasks, mm, files, fs, signal, cred, comm and thread. The stack field points to the separate kernel stack; mm, files, fs, signal and cred point to separate, reference-counted structures that threads can share.">
    <defs><marker id="proc-ts-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="310" height="496" rx="10" /><text x="156" y="20">struct task_struct</text></g>
    <g class="node node--proc"><rect x="16" y="40" width="280" height="26" rx="6" /><text x="156" y="53">thread_info</text></g>
    <g class="node node--proc"><rect x="16" y="70" width="280" height="26" rx="6" /><text x="156" y="83">__state</text></g>
    <g class="node node--proc"><rect x="16" y="100" width="280" height="26" rx="6" /><text x="156" y="113">stack</text></g>
    <g class="node node--proc"><rect x="16" y="130" width="280" height="26" rx="6" /><text x="156" y="143">flags (PF_*)</text></g>
    <g class="node node--proc"><rect x="16" y="160" width="280" height="26" rx="6" /><text x="156" y="173">prio, se, sched_class</text></g>
    <g class="node node--proc"><rect x="16" y="190" width="280" height="26" rx="6" /><text x="156" y="203">pid, tgid</text></g>
    <g class="node node--proc"><rect x="16" y="220" width="280" height="26" rx="6" /><text x="156" y="233">real_parent, children</text></g>
    <g class="node node--proc"><rect x="16" y="250" width="280" height="26" rx="6" /><text x="156" y="263">tasks</text></g>
    <g class="node node--proc"><rect x="16" y="280" width="280" height="26" rx="6" /><text x="156" y="293">mm</text></g>
    <g class="node node--proc"><rect x="16" y="310" width="280" height="26" rx="6" /><text x="156" y="323">files</text></g>
    <g class="node node--proc"><rect x="16" y="340" width="280" height="26" rx="6" /><text x="156" y="353">fs</text></g>
    <g class="node node--proc"><rect x="16" y="370" width="280" height="26" rx="6" /><text x="156" y="383">signal, sighand</text></g>
    <g class="node node--proc"><rect x="16" y="400" width="280" height="26" rx="6" /><text x="156" y="413">cred</text></g>
    <g class="node node--proc"><rect x="16" y="430" width="280" height="26" rx="6" /><text x="156" y="443">comm[16]</text></g>
    <g class="node node--proc"><rect x="16" y="460" width="280" height="26" rx="6" /><text x="156" y="473">thread (CPU regs)</text></g>
    <text class="edge-label" x="595" y="250">separate, refcounted</text>
    <path class="edge" d="M296 113H448" marker-end="url(#proc-ts-head)" />
    <path class="edge" d="M296 293H448" marker-end="url(#proc-ts-head)" />
    <path class="edge" d="M296 323H448" marker-end="url(#proc-ts-head)" />
    <path class="edge" d="M296 353H448" marker-end="url(#proc-ts-head)" />
    <path class="edge" d="M296 383H448" marker-end="url(#proc-ts-head)" />
    <path class="edge" d="M296 413H448" marker-end="url(#proc-ts-head)" />
    <g class="node node--call"><rect x="450" y="100" width="289" height="26" rx="6" /><text x="594" y="113">kernel stack, 16 KiB</text></g>
    <g class="node node--ok"><rect x="450" y="280" width="289" height="26" rx="6" /><text x="594" y="293">mm_struct</text></g>
    <g class="node node--ok"><rect x="450" y="310" width="289" height="26" rx="6" /><text x="594" y="323">files_struct</text></g>
    <g class="node node--ok"><rect x="450" y="340" width="289" height="26" rx="6" /><text x="594" y="353">fs_struct</text></g>
    <g class="node node--ok"><rect x="450" y="370" width="289" height="26" rx="6" /><text x="594" y="383">signal_struct</text></g>
    <g class="node node--ok"><rect x="450" y="400" width="289" height="26" rx="6" /><text x="594" y="413">cred</text></g>
  </svg>
  <figcaption>A selection of task_struct fields; the teal structures can be shared between tasks</figcaption>
</figure>

| Field | What it holds |
|---|---|
| `thread_info` | a few low-level flags the entry code tests on every return to user space (e.g. "reschedule needed") |
| `__state` | run state: running, sleeping, stopped (see [Task states]({{ site.baseurl }}{% link _modules/20-03-task-states.md %})) |
| `stack` | pointer to this task's kernel stack |
| `flags` | `PF_*` bits: `PF_EXITING`, `PF_KTHREAD`, `PF_FORKNOEXEC`, ... |
| `prio`, `se`, `sched_class` | what the scheduler needs (the Scheduling section) |
| `pid`, `tgid` | thread ID and thread group ID; `getpid()` returns `tgid` |
| `real_parent`, `children`, `sibling` | the process tree (see [Family tree]({{ site.baseurl }}{% link _modules/20-04-family-tree.md %})) |
| `tasks` | this task's link in the global task list |
| `mm` | the address space; `NULL` for kernel threads |
| `comm` | the command name, 16 bytes with the final NUL (`TASK_COMM_LEN`) |
| `thread` | `struct thread_struct`: registers saved at a context switch. Must stay the last field |

> **Note:** on hardened kernels (`CONFIG_RANDSTRUCT`) the compiler shuffles the order of most fields at build time, between the markers `randomized_struct_fields_start` and `_end`, so an exploit can't rely on offsets. Only the scheduling-hot fields at the top keep a fixed place.

## The task list

All processes are on one circular, doubly linked list: the `tasks` field of each `task_struct` is a `struct list_head` link. The head of the list is `init_task`, the statically allocated task of PID 0 (`init/init_task.c`). Helpers in `include/linux/sched/signal.h`:

```c
/* include/linux/sched/signal.h */
#define next_task(p) \
	list_entry_rcu((p)->tasks.next, struct task_struct, tasks)

#define for_each_process(p) \
	for (p = &init_task ; (p = next_task(p)) != &init_task ; )
```

Only thread group leaders are on this list: `copy_process()` adds a new task to it only if it starts a new process. A thread joins its process's own list instead (`signal->thread_head`), walked with `for_each_thread(p, t)`. `for_each_process_thread(p, t)` visits every task. Walking all of them is slow on big systems and needs `rcu_read_lock()` or `tasklist_lock`; use it only when nothing better exists.

## Where it lives

The book's 2.6 kernel put a small `struct thread_info` at the bottom of each kernel stack, with a pointer to the `task_struct`. Today that is gone on the main architectures:

| Then (2.6) | Now (x86-64, arm64 and most others) |
|---|---|
| `thread_info` on the kernel stack, pointing to the `task_struct` | `thread_info` is the **first member** of `task_struct` (`CONFIG_THREAD_INFO_IN_TASK`) |
| a stack overflow overwrote `thread_info` first | the stack holds only stack: an overflow hits a guard page (`CONFIG_VMAP_STACK`) |
| `task_struct` from the slab allocator | still a slab cache, `task_struct_cachep` (`kernel/fork.c`), on SLUB, the only allocator left |
| 8 KiB stack | 16 KiB on x86-64 and arm64, allocated with `vmalloc` and cached per CPU for reuse |

`dup_task_struct()` in `kernel/fork.c` allocates both at fork: the `task_struct` from the slab cache, then the stack with `alloc_thread_stack_node()`. On x86-64 the object is larger than `sizeof(struct task_struct)`: the variable-size FPU register save area is appended at the end (`arch_task_struct_size`, `arch/x86/kernel/fpu/init.c`).

## Finding current

`current` gives the `task_struct` of the task running on this CPU. Kernel code uses it constantly, so it must cost one instruction:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 100" role="img" aria-label="At every context switch the kernel writes the incoming task's address into a per-CPU slot: the per-CPU variable current_task on x86-64, or the sp_el0 register on arm64. The current macro reads that slot and gets the task_struct.">
    <defs><marker id="proc-cur-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 50H243" marker-end="url(#proc-cur-head)" />
    <path class="edge" d="M475 50H547" marker-end="url(#proc-cur-head)" />
    <text class="edge-label" x="207" y="40">writes</text>
    <text class="edge-label" x="511" y="40">current</text>
    <g class="node node--call"><rect x="1" y="30" width="170" height="40" rx="8" /><text x="86" y="50">context switch</text></g>
    <g class="node node--muted"><rect x="245" y="10" width="230" height="80" rx="8" /><text x="360" y="36">x86-64: current_task</text><text x="360" y="64">arm64: sp_el0</text></g>
    <g class="node node--proc"><rect x="549" y="30" width="170" height="40" rx="8" /><text x="634" y="50">task_struct</text></g>
  </svg>
  <figcaption>One slot per CPU always points to the running task</figcaption>
</figure>

| Architecture | Where the pointer lives | Written by |
|---|---|---|
| x86-64 | per-CPU variable `current_task`, read through the `%gs` segment in one `mov` (`arch/x86/include/asm/current.h`) | `__switch_to()`, `arch/x86/kernel/process_64.c` |
| arm64 | the `sp_el0` register, which the kernel doesn't need while it runs (`arch/arm64/include/asm/current.h`) | `cpu_switch_to`, `arch/arm64/kernel/entry.S` |

The book's trick (mask the stack pointer to find `thread_info` at the stack bottom, then follow its `task` pointer) is not needed anymore: `current_thread_info()` is now just `current` cast to `struct thread_info *` (`include/linux/thread_info.h`), which works because `thread_info` is the first field.

## PIDs

A PID is a `pid_t`, a plain `int`. Inside the kernel each task's `pid` field is really its thread ID; the process's PID is `tgid`. Behind the numbers is `struct pid` (`include/linux/pid.h`), a refcounted object that can carry a different number in each nested PID namespace, which is how a container's PID 1 is PID 23817 on the host.

`alloc_pid()` (`kernel/pid.c`) hands numbers out in increasing order with a cyclic IDR. When it reaches `pid_max` it wraps around and starts again at 300 (`RESERVED_PIDS`), skipping numbers still in use, so low numbers stay with early daemons.

| Value | Where | Today |
|---|---|---|
| default `pid_max` | `PID_MAX_DEFAULT`, `include/linux/threads.h`; `pid_idr_init()` | 32768, or 1024 per possible CPU if that is more |
| highest allowed | `PID_MAX_LIMIT` | 4194304 (4 Mi) on 64-bit |
| lowest allowed | `pid_max_min` | 301, or 8 per possible CPU |
| task limit | `/proc/sys/kernel/threads-max` | sized at boot so that kernel stacks could take at most 1/8 of RAM |

The book says the default 32768 is kept for old programs and can be raised by hand. The default now grows with the CPU count, every PID namespace has its own `pid_max`, and many distributions raise it to 4194304 at boot (systemd ships a sysctl file for that).

## Try it

The PID limits and the boot message that sets the default:

```
$ cat /proc/sys/kernel/pid_max /proc/sys/kernel/threads-max
4194304
111947
$ sudo dmesg | grep pid_max
[    0.000000] pid_max: default: 32768 minimum: 301
```

`task_struct` is a slab cache of its own. The fourth column is the object size in bytes (this is arm64; x86-64 is bigger because of the FPU area):

```
$ sudo grep -E '^(task_struct|signal_cache|mm_struct) ' /proc/slabinfo | cut -c1-48
signal_cache         828   1148   1152   28    8
task_struct         1152   1656   3904    8    8
mm_struct            324    594   1472   22    8
```

1152 tasks but only 324 address spaces: threads and kernel threads have no `mm_struct` of their own. Your shell's descriptor, as `/proc` prints it:

```
$ grep -E '^(Name|State|Tgid|Pid|PPid|Threads|Kthread)' /proc/self/status
Name:	grep
State:	R (running)
Tgid:	5412
Pid:	5412
PPid:	4711
Threads:	1
Kthread:	0
```

> **Key idea:** every task is one `task_struct` from a slab cache, with `thread_info` inside it and a separate 16 KiB kernel stack. `current` is one load from a per-CPU slot (`current_task` on x86-64, `sp_el0` on arm64), and PIDs come from a cyclic allocator capped by `pid_max`.
