---
title: "mm_struct"
order: 2
level: address-space
summary: "The one structure that stands for a whole address space: its fields, how fork and CLONE_VM create or share it, two reference counts, and why kernel threads borrow one."
topics: ["mm_struct", "mm_users", "active_mm", "mmput()"]
takeaways:
  - "`mm_struct` is the address space: page tables (`pgd`), the VMA maple tree `mm_mt`, `mmap_lock` and counters."
  - "Threads share one `mm_struct` through `CLONE_VM`; `fork()` makes a copy with `dup_mm()` and pages stay copy-on-write."
  - "`mm_users` counts tasks using the memory (at 0, unmap everything); `mm_count` keeps the struct itself alive."
  - "`VmSize` is `total_vm` (mapped), while `VmRSS` sums pages really present."
  - "Kernel threads have `mm` NULL and borrow the previous task's tables through `active_mm`."
---

## One struct per address space

The kernel describes a process's memory with a single `struct mm_struct`, defined in `include/linux/mm_types.h`. Every `task_struct` points to it through `mm` (see [task_struct]({{ site.baseurl }}{% link _modules/20-02-task-struct.md %})). Threads of one process share one `mm_struct`; separate processes each have their own.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 190" role="img" aria-label="Three tasks. Two threads of one process point to the same mm_struct. A different process points to another mm_struct. Each mm_struct points to its own page tables through pgd and to its maple tree of VMAs.">
    <defs><marker id="as-mm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 30H298" marker-end="url(#as-mm-head)" />
    <path class="edge" d="M141 80C200 80 230 40 298 38" marker-end="url(#as-mm-head)" />
    <path class="edge" d="M141 150H298" marker-end="url(#as-mm-head)" />
    <path class="edge" d="M451 30H538" marker-end="url(#as-mm-head)" />
    <path class="edge" d="M451 150H538" marker-end="url(#as-mm-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="140" height="40" rx="8" /><text x="71" y="30">thread A</text></g>
    <g class="node node--proc"><rect x="1" y="60" width="140" height="40" rx="8" /><text x="71" y="80">thread B</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="140" height="40" rx="8" /><text x="71" y="150">other process</text></g>
    <g class="node node--call"><rect x="300" y="10" width="150" height="40" rx="8" /><text x="375" y="30">mm_struct 1</text></g>
    <g class="node node--call"><rect x="300" y="130" width="150" height="40" rx="8" /><text x="375" y="150">mm_struct 2</text></g>
    <g class="node node--ok"><rect x="540" y="10" width="159" height="40" rx="8" /><text x="619" y="30">VMAs + pgd</text></g>
    <g class="node node--ok"><rect x="540" y="130" width="159" height="40" rx="8" /><text x="619" y="150">VMAs + pgd</text></g>
  </svg>
  <figcaption>Threads share an mm_struct; processes don't</figcaption>
</figure>

## The fields worth knowing

The real struct is long. These are the fields you meet most:

| Field | Meaning |
|---|---|
| `mm_mt` | a maple tree holding every VMA of this address space ([Finding areas]({{ site.baseurl }}{% link _modules/32-04-finding-areas.md %})) |
| `pgd` | the top-level page table, loaded into the CPU's page-table register when this mm runs |
| `mm_users` | how many tasks (and temporary holders) use the address space |
| `mm_count` | how many references keep the `mm_struct` memory itself alive |
| `mmap_lock` | a read/write semaphore guarding the address-space layout |
| `mmap_base` | where the mmap area starts, set once at `execve()` |
| `start_code`, `end_code`, `start_data`, `end_data` | the program's image |
| `start_brk`, `brk`, `start_stack` | heap start, heap end, stack start |
| `total_vm` | pages mapped (size, not use) |
| `rss_stat[]` | counters for pages really present: `MM_FILEPAGES`, `MM_ANONPAGES`, `MM_SWAPENTS`, `MM_SHMEMPAGES` |

`/proc/PID/status` reads straight from these: `VmSize` is `total_vm`, `VmRSS` sums `rss_stat`, `VmData`, `VmStk` and `VmPTE` come from further counters.

> **Note:** the book lists a linked list `mmap` and an rbtree `mm_rb`. Both are gone. Since the maple tree arrived, `mm_mt` is the only index.

## Two counts, two meanings

There are two reference counts because "someone is running in this address space" and "someone still holds a pointer to the struct" are different facts.

| Count | Counts | Take / drop | When it reaches 0 |
|---|---|---|---|
| `mm_users` | tasks that really use the memory | `mmget()` / `mmput()` | `__mmput()` runs `exit_mmap()`: unmap everything, free the page tables |
| `mm_count` | anyone who must not see the struct freed | `mmgrab()` / `mmdrop()` | `__mmdrop()` frees the `mm_struct` |

All users together hold **one** `mm_count` reference. So `mmput()` can free the memory while a lazy holder still keeps the empty struct around. `mmput()` can sleep: `exit_mmap()` may take long, so interrupt-safe code uses `mmput_async()`.

## Making and sharing one

`copy_mm()` in `kernel/fork.c` decides, inside [fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %}):

```c
/* kernel/fork.c, copy_mm(): simplified */
oldmm = current->mm;
if (!oldmm)
	return 0;                    /* kernel thread: nothing to copy */
if (clone_flags & CLONE_VM) {
	mmget(oldmm);                /* thread: share the same mm */
	mm = oldmm;
} else {
	mm = dup_mm(tsk, current->mm); /* fork: private copy */
}
tsk->mm = mm;
tsk->active_mm = mm;
```

`dup_mm()` allocates a new `mm_struct`, a fresh `pgd`, then calls `dup_mmap()` in `mm/mmap.c` to copy every VMA and its page-table entries. It copies the *tables* only, and pages stay shared copy-on-write. `execve()` later throws the whole `mm_struct` away and builds a new one for the new program.

## Kernel threads have no memory of their own

A kernel thread (see [Threads & kernel threads]({{ site.baseurl }}{% link _modules/20-06-threads-and-kthreads.md %})) never touches user memory, so its `mm` is `NULL`. But the CPU needs *some* page tables loaded, since switching them is slow and the kernel half is the same everywhere. So the scheduler lets it **borrow**: `active_mm` points to the mm of the task that ran before, and the switch skips reloading the tables. This is the "lazy TLB" trick mentioned in [Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %}); look at `context_switch()` in `kernel/sched/core.c`.

The rule is simple. For a user task `active_mm == mm`. For a kernel thread `mm == NULL` and `active_mm` is whatever it borrowed. A kernel thread that really needs user memory (a vhost worker, say) calls `kthread_use_mm()` in `kernel/kthread.c`.

## Try it

The Vm lines of `/proc/PID/status` are this struct's counters:

```
$ grep -E 'VmSize|VmRSS|VmData|VmStk|VmExe|VmLib|VmPTE' /proc/self/status
VmSize:	    3268 kB
VmRSS:	    1540 kB
VmData:	     416 kB
VmStk:	     132 kB
VmExe:	     156 kB
VmLib:	    2348 kB
VmPTE:	      48 kB
```

Kernel threads have none of them, because `mm` is `NULL`:

```
$ grep -c Vm /proc/2/status
0
```

Threads show up as tasks that share one `mm`: every thread of a process lists the same `VmSize`:

```
$ for t in /proc/$(pgrep -o sshd)/task/*; do grep VmSize $t/status; done
VmSize:	   15204 kB
```

> **Key idea:** `mm_struct` is the address space: page tables, the VMA tree, a lock and counters. Threads share it with `mm_users`, the memory is freed when that hits zero, and kernel threads have no `mm` and only borrow one in `active_mm`.
