---
title: "Reader-writer spin locks"
order: 4
level: locking
summary: "rwlock_t: many readers or one writer, its API, why writers can starve, and why new code reaches for RCU or seqlocks instead."
topics: ["rwlock_t", "read_lock()", "tasklist_lock", "writer starvation"]
takeaways:
  - "`rwlock_t` lets any number of readers share, or one writer hold it alone, with spin-lock rules."
  - "Every spin lock variant has a twin: `read_lock_irqsave()`, `write_lock_bh()` and so on."
  - "The queued rwlock stops writers from starving: new readers wait behind a waiting writer."
  - "A reader can't take the lock twice, and read-then-write upgrade deadlocks; release and take the write side instead."
  - "Readers still write the shared counter, so they don't scale; new code prefers RCU or a seqlock."
---

## Many readers, one writer

A spin lock treats every holder the same, even when most only look at the data. If five CPUs read a list and one rarely changes it, the readers could safely run together. A **reader-writer spin lock**, `rwlock_t`, allows that:

| Holder | Can share with |
|---|---|
| any number of **readers** | other readers |
| exactly one **writer** | nobody: no readers, no other writer |

It is still a spin lock: waiters busy-loop, holders may not sleep, and preemption is off while you hold it. The API is in `include/linux/rwlock.h`; the type comes from `include/linux/rwlock_types.h`.

```c
/* simplified, after the pattern around tasklist_lock in kernel/fork.c */
static DEFINE_RWLOCK(cfg_lock);

read_lock(&cfg_lock);          /* readers run together */
val = cfg.limit;
read_unlock(&cfg_lock);

write_lock(&cfg_lock);         /* writer is alone */
cfg.limit = val;
write_unlock(&cfg_lock);
```

`DEFINE_RWLOCK()` and `rwlock_init()` create one. Every spin lock variant has a reader-writer twin:

| Spin lock | Reader | Writer |
|---|---|---|
| `spin_lock()` | `read_lock()` | `write_lock()` |
| `spin_lock_irq()` | `read_lock_irq()` | `write_lock_irq()` |
| `spin_lock_irqsave()` | `read_lock_irqsave()` | `write_lock_irqsave()` |
| `spin_lock_bh()` | `read_lock_bh()` | `write_lock_bh()` |
| `spin_trylock()` | `read_trylock()` | `write_trylock()` |

The same interrupt rule applies as in [Spin locks]({{ site.baseurl }}{% link _modules/27-03-spin-locks.md %}): if a handler takes the lock, process-context users must disable interrupts. The famous user is `tasklist_lock` (`kernel/fork.c`), which protects the list of all tasks: many `for_each_process()` walkers read it, while `fork()` and exit take it for writing.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="Three readers hold the lock together. A writer arrives and waits for them to leave. While it waits, new readers queue behind it, so no reader can starve the writer; but a reader that locks the same lock twice, with a writer waiting in between, deadlocks.">
    <defs><marker id="lock-rw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="4" y="40">R1</text>
    <text class="band-label" x="4" y="80">R2</text>
    <text class="band-label" x="4" y="120">W</text>
    <g class="node node--proc"><rect x="36" y="22" width="230" height="30" rx="8" /><text x="151" y="37">R1 reads</text></g>
    <g class="node node--proc"><rect x="36" y="62" width="300" height="30" rx="8" /><text x="186" y="77">R2 reads</text></g>
    <g class="node node--muted"><rect x="100" y="102" width="236" height="30" rx="8" /><text x="218" y="117">W waits, spinning</text></g>
    <g class="node node--call"><rect x="338" y="102" width="150" height="30" rx="8" /><text x="413" y="117">W writes alone</text></g>
    <g class="node node--muted"><rect x="268" y="22" width="220" height="30" rx="8" /><text x="378" y="37">R3 held back by W</text></g>
    <g class="node node--ok"><rect x="490" y="22" width="248" height="70" rx="8" /><text x="614" y="52">readers run again</text><text x="614" y="72">after W unlocks</text></g>
    <path class="edge" d="M488 117H614V94" marker-end="url(#lock-rw-head)" />
  </svg>
  <figcaption>A waiting writer holds back new readers, so it is not starved forever</figcaption>
</figure>

## Starvation and recursion

The question with any shared lock is who goes first when readers and writers both wait. Two simple answers exist, and both have a cost: let readers in whenever other readers hold it (fast reads, writers may wait forever), or make readers wait behind a waiting writer (fair, but readers pay).

The book warns that readers can starve a writer: a steady stream of new readers means the count never reaches zero. That is true of the simplest design, and was true of old kernels.

Today's `rwlock_t` is a **queued** rwlock (`kernel/locking/qrwlock.c`, the sibling of the queued spin lock). A writer that arrives sets a flag and waits for current readers to leave; new readers then wait in line behind it. A writer can no longer be starved.

That fairness has a price. **A reader can't take the same lock twice** in process context:

| Pattern | Result |
|---|---|
| `read_lock(L); ... read_lock(L);` with a writer arriving in between | deadlock: the writer waits for the first read, the second read waits for the writer |
| `read_lock(L)` then `write_lock(L)` (upgrade) | deadlock: the writer waits for itself |
| `write_lock(L)` then `read_lock(L)` | deadlock |

The queued code makes one exception: a reader in **interrupt context** jumps the queue if the writer is only waiting (see the comment in `queued_read_lock_slowpath()`), so a handler that interrupts a reader doesn't deadlock. A lock can't be upgraded: release it and take the write side, then recheck what you read.

> **Note:** under `CONFIG_PREEMPT_RT`, `rwlock_t` becomes a sleeping lock too, as `spinlock_t` does. See `Documentation/locking/locktypes.rst`.

## Why new code picks something else

A reader-writer lock sounds like a free win. It isn't:

| Problem | Detail |
|---|---|
| readers still write | `read_lock()` changes the shared counter, so on many CPUs the cache line bounces between readers: they don't scale |
| a short region | for a few instructions, a plain spin lock is as fast: no extra bookkeeping |
| writers are blocked by readers | one slow reader holds everybody up |
| the deadlock rules above | easy to get wrong |

The kernel community has moved away. The usual replacements:

| Need | Better tool |
|---|---|
| read-mostly data, many readers, rare updates | RCU: readers take no lock and write nothing (the RCU module covers it) |
| a small value that readers can simply retry | a sequence lock, `seqlock_t`: readers check a counter before and after and retry if a writer interfered |
| sleeping is fine | a reader-writer semaphore, the next module |

The sequence-lock trade-off is the reverse of `rwlock_t`: writers are never delayed by readers, but readers may loop. That fits a value like the system time. The `rwlock_t` that remains is mostly old code, such as `tasklist_lock`, where changing is expensive. If you read a patch that adds a *new* `rwlock_t`, ask why it isn't RCU.

## Try it

Count reader-side and writer-side `rwlock_t` acquisitions system-wide for one second, while another terminal starts many short processes:

```
$ sudo bpftrace -e 'kprobe:_raw_read_lock { @r = count(); } kprobe:_raw_write_lock { @w = count(); } interval:s:1 { exit(); }'
Attaching 3 probes...
@r: 6293
@w: 1473
```

Readers outnumber writers, as the design assumes. Run `for i in $(seq 200); do /bin/true; done` during the count and watch both numbers grow: every `fork()` and exit takes `tasklist_lock`, mostly for writing. The probes catch every `rwlock_t`, not only that one. `_raw_read_lock` and `_raw_write_lock` are real functions in your kernel:

```
$ grep -E ' _raw_(read|write)_lock$' /proc/kallsyms
ffff8000814d2e48 T _raw_read_lock
ffff8000814d28e8 T _raw_write_lock
```

> **Key idea:** `rwlock_t` lets many readers share and one writer exclude, with the same spinning rules as a spin lock. Today it is queued, so writers don't starve, but readers can't recurse or upgrade; new code usually picks RCU or a seqlock instead.
