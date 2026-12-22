---
title: "Semaphores"
order: 5
level: locking
summary: "Sleeping locks: counting and binary semaphores, the down/up API, why new code avoids them, and rw_semaphore with mmap_lock as its famous user."
topics: ["struct semaphore", "down_interruptible()", "rw_semaphore", "mmap_lock"]
takeaways:
  - "A semaphore is a sleeping lock: waiters sleep and free the CPU, so use it only in process context, never in an interrupt."
  - "Count 1 gives a binary lock; count N lets N holders in, which is rare in the kernel."
  - "`down_trylock()` returns 0 on success, the opposite of spin trylocks."
  - "Prefer `down_interruptible()` or `down_killable()`; plain `down()` can leave a task stuck in `D` state."
  - "`rw_semaphore` allows many readers or one writer, and `mmap_lock` (read by every page fault) is its best-known use."
---

## A lock that sleeps

Spin locks burn CPU while they wait, so they suit only short regions. When a holder may take long, or needs to sleep (wait for disk, allocate memory with `GFP_KERNEL`, copy to user space), the waiter should step aside. A **semaphore** is a sleeping lock: a task that can't get it is put on a wait queue, the CPU runs something else, and the holder's release wakes the waiter.

| | Spin lock | Semaphore |
|---|---|---|
| waiter | loops on the CPU | sleeps, CPU is free |
| holder may sleep | **no** | yes |
| usable in interrupt context | yes (with the right variant) | **no**: a handler can't sleep |
| cost to start | tiny | a context switch or two |
| good for | short regions | long regions, or when sleeping is needed |

Rule: **only in process context**, and never while holding a spin lock.

## Counting and binary

A semaphore holds a **count**: how many more holders may enter. `struct semaphore` (`include/linux/semaphore.h`) is a spin lock that protects a `count` and a list of waiting tasks.

| Initial count | Name | Meaning |
|---|---|---|
| 1 | **binary** semaphore (a **mutex**) | one holder at a time: exclusion |
| N > 1 | **counting** semaphore | up to N holders at once: a limit on a shared resource |

Counting semaphores are rare in the kernel: a limit like "at most 4 users of this device" is almost always handled with some other counter. Nearly all semaphores are binary.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="down checks the count: if it is above zero, the count is decremented and the task goes on into its critical region; if it is zero, the task sleeps on the wait list until up wakes it. After the region, up increments the count and wakes a waiter.">
    <defs><marker id="lock-sem-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H201" marker-end="url(#lock-sem-head)" />
    <path class="edge" d="M381 50H421" marker-end="url(#lock-sem-head)" />
    <path class="edge" d="M581 50H621" marker-end="url(#lock-sem-head)" />
    <path class="edge" d="M291 70V110" marker-end="url(#lock-sem-head)" />
    <path class="edge" d="M381 130H661V72" marker-end="url(#lock-sem-head)" />
    <text class="edge-label" x="171" y="38">count</text>
    <text class="edge-label" x="401" y="38">&gt; 0</text>
    <text class="edge-label" x="320" y="95">= 0</text>
    <text class="edge-label" x="520" y="148">woken by up(), try again</text>
    <g class="node node--proc"><rect x="1" y="30" width="140" height="40" rx="8" /><text x="71" y="50">down(&amp;sem)</text></g>
    <g class="node node--call"><rect x="203" y="30" width="178" height="40" rx="8" /><text x="292" y="50">count - 1</text></g>
    <g class="node node--ok"><rect x="423" y="30" width="158" height="40" rx="8" /><text x="502" y="50">critical region</text></g>
    <g class="node node--proc"><rect x="623" y="30" width="116" height="40" rx="8" /><text x="681" y="50">up(&amp;sem)</text></g>
    <g class="node node--muted"><rect x="203" y="110" width="178" height="40" rx="8" /><text x="292" y="130">sleep on wait list</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--ok"></span>the work happens only between down and up</figcaption>
</figure>

## The API

| Call | Does |
|---|---|
| `sema_init(&sem, n)` | initialize with count `n`; `DEFINE_SEMAPHORE(name, n)` for a static one |
| `down(&sem)` | take it; sleeps **uninterruptibly** (state `D`) until it gets it |
| `down_interruptible(&sem)` | sleeps, but a signal wakes it; returns `-EINTR` and you must not touch the data |
| `down_killable(&sem)` | only a fatal signal wakes it |
| `down_trylock(&sem)` | never sleeps; **returns 0 on success**, nonzero if it is held (the opposite of spin trylocks) |
| `down_timeout(&sem, jiffies)` | gives up after a timeout |
| `up(&sem)` | release it, wake a waiter |

All are in `kernel/locking/semaphore.c`. In user-facing code, prefer `down_interruptible()` or `down_killable()`: with plain `down()` a stuck lock makes the process unkillable, the dreaded `D` state ([Task states]({{ site.baseurl }}{% link _modules/20-03-task-states.md %})). `up()` can be called from anywhere, including a handler, since it does not sleep. And a semaphore, unlike a mutex, has no owner: a different task may release it.

## Why new code rarely uses them

A semaphore is a very general tool, and that is the trouble. The kernel has since added locks that say more and check more. A plain binary semaphore has no owner, so `lockdep` (the kernel's deadlock checker) can't reason about it, and there is no optimistic spinning: the waiter always sleeps. The Mutexes module covers the replacement, `struct mutex`, and when to use which. The binary semaphores that remain are in old paths such as `kernel/printk/printk.c` and the module loader (`kernel/module/kmod.c`), mostly through `DEFINE_SEMAPHORE()`. A semaphore used for *signalling* ("it is done") is now a `completion`.

## Reader-writer semaphores

`rw_semaphore`, the sleeping twin of `rwlock_t`, allows many readers or one writer (`include/linux/rwsem.h`, code in `kernel/locking/rwsem.c`). Waiters sleep, holders may sleep.

| Call | Does |
|---|---|
| `init_rwsem()`, `DECLARE_RWSEM()` | create |
| `down_read()`, `down_read_killable()`, `down_read_trylock()` | take for reading |
| `down_write()`, `down_write_killable()`, `down_write_trylock()` | take for writing |
| `up_read()`, `up_write()` | release |
| `downgrade_write()` | turn a held write lock into a read lock without letting another writer in |

`downgrade_write()` is the useful extra: do the update as writer, then keep reading under a shared hold while other readers come in. An rwsem queues waiters, so a writer is not starved by a stream of readers. It is a workhorse: filesystems use it for the inode lock (`i_rwsem` in `struct inode`).

Like mutexes, rwsems **spin briefly** before sleeping when the owner is running on another CPU, which saves a lot of context switches (`rwsem_down_read_slowpath()` and its writer twin).

## mmap_lock

The most famous rwsem is `mmap_lock`: field `mmap_lock` of `struct mm_struct`, declared as a `struct rw_semaphore` (`include/linux/mm_types.h`). It guards a process's list of memory areas. The wrappers are in `include/linux/mmap_lock.h`:

| Wrapper | Used by |
|---|---|
| `mmap_read_lock()` | page faults, `/proc/PID/maps`, most lookups |
| `mmap_write_lock()` | `mmap()`, `munmap()`, `mprotect()`, `brk()`: anything that changes the layout |
| `mmap_write_downgrade()` | `mm/mmap.c`: change first, then keep reading |

Every page fault wants the read side, so one thread calling `mmap()` in a threaded program can briefly stall all the others. This lock is a known scaling limit. Newer kernels reduce it with **per-VMA locks**: a fault first tries to lock just the one memory area it touches (`lock_vma_under_rcu()` in `mm/mmap_lock.c`) and falls back to `mmap_lock` only if that fails. The wrappers also contain the hooks for the `mmap_lock:` tracepoints.

## Try it

Trace every `mmap_lock` acquisition from one command. The tracepoints live in `/sys/kernel/tracing/events/mmap_lock/`:

```
$ ls /sys/kernel/tracing/events/mmap_lock/
enable  filter  mmap_lock_acquire_returned  mmap_lock_released  mmap_lock_start_locking
$ cd /sys/kernel/tracing
$ echo 1 | sudo tee events/mmap_lock/enable >/dev/null
$ cat /proc/self/maps >/dev/null
$ echo 0 | sudo tee events/mmap_lock/enable >/dev/null
$ grep ' cat-' trace | cut -c1-135 | head -6
 cat-67456 [002] ..... 390546.412813: mmap_lock_start_locking: mm=00000000df477d66 memcg_id=141571 write=false
 cat-67456 [002] ..... 390546.412820: mmap_lock_acquire_returned: mm=00000000df477d66 memcg_id=141571 write=false success=true
 cat-67456 [002] ..... 390546.412821: mmap_lock_released: mm=00000000df477d66 memcg_id=141571 write=false
 cat-67456 [002] ..... 390546.412887: mmap_lock_start_locking: mm=00000000b25aba66 memcg_id=141571 write=true
 cat-67456 [002] ..... 390546.412888: mmap_lock_acquire_returned: mm=00000000b25aba66 memcg_id=141571 write=true success=true
 cat-67456 [002] ..... 390546.412889: mmap_lock_released: mm=00000000b25aba66 memcg_id=141571 write=true
```

Each trio is one hold: asked, got, released, with `write=` telling the side. Two different `mm=` values appear: the shell's child before `execve()` and the new address space after it. The gap between `start_locking` and `acquire_returned` is the wait. Even a trivial command takes the lock many times: starting `/bin/true` write-locks an address space dozens of times.

A task sleeping on a semaphore or rwsem shows up in `ps` as `D`. The `WCHAN` column names where it sleeps:

```
$ ps -eo pid,stat,wchan:24,comm | awk '$2 ~ /^D/'
```

An empty answer is the healthy one. If a `D` task shows `rwsem_down_read_slowpath` or `rwsem_down_write_slowpath`, `sudo cat /proc/PID/stack` shows the call chain that got it there.

> **Key idea:** a semaphore is a sleeping lock with a count; used with count 1 it is a binary lock, but new code picks a mutex, which knows its owner. `rw_semaphore` adds sharing for readers, and `mmap_lock`, the one every page fault reads, is its best-known user.
