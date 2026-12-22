---
title: "Seqlocks"
order: 8
level: locking
summary: "Lockless readers that retry: how a sequence counter lets a writer win without ever blocking, and the seqlock_t, seqcount_t and seqcount_LOCKNAME_t types."
topics: ["seqlock_t", "seqcount_t", "read_seqretry", "timekeeping"]
takeaways:
  - "In a seqlock the writer never waits; it makes the counter odd while writing and even when done."
  - "A reader copies the data, then retries if the counter was odd or changed: `read_seqbegin()` and `read_seqretry()`."
  - "Inside the read loop only copy plain values: no pointers followed, no side effects."
  - "Readers can be starved by constant writers, so use it for small data written rarely, such as the clock."
  - "`seqcount_LOCKNAME_t` variants remember the writer's lock, so a reader blocks on it instead of spinning on a preempted writer."
---

## Readers that never block a writer

Take a value that is read all the time and changed rarely: the system time, or a pair of numbers that must be seen together. A reader-writer lock makes writers wait for readers, and readers also write to the lock's cache line on every read. A **sequence counter** flips this around:

- The **writer** never waits for readers. It increments a counter before and after the update.
- The **reader** takes no lock. It reads the counter, copies the data, reads the counter again. If the counter changed, or was odd, the copy may be torn, so it throws it away and tries again.

An odd counter means "a write is in progress". An even one means "stable".

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 220" role="img" aria-label="Timeline of a sequence counter. The writer moves the counter from 4 to 5 at the start of its update and from 5 to 6 at the end. Reader A starts at 4 and finishes at 4 before any write, so it accepts its copy. Reader B starts at 4 and finishes at 6, so it retries. Reader B's retry starts at 6 and finishes at 6, and succeeds.">
    <defs><marker id="seq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="40" y="22">writer</text>
    <text class="edge-label" x="40" y="92">reader A</text>
    <text class="edge-label" x="40" y="152">reader B</text>
    <g class="node node--call"><rect x="260" y="5" width="200" height="34" rx="8" /><text x="360" y="22">update data (odd)</text></g>
    <text class="edge-label" x="260" y="58">seq 4 to 5</text>
    <text class="edge-label" x="460" y="58">5 to 6</text>
    <g class="node node--ok"><rect x="100" y="75" width="200" height="34" rx="8" /><text x="200" y="92">seq 4, copy, 4: ok</text></g>
    <g class="node node--muted"><rect x="230" y="135" width="250" height="34" rx="8" /><text x="355" y="152">seq 4, copy, 6: retry</text></g>
    <g class="node node--ok"><rect x="500" y="135" width="200" height="34" rx="8" /><text x="600" y="152">seq 6, copy, 6: ok</text></g>
    <path class="edge" d="M481 152H497" marker-end="url(#seq-head)" />
    <path class="edge" d="M20 195H720" marker-end="url(#seq-head)" />
    <text class="edge-label" x="700" y="212">time</text>
  </svg>
  <figcaption>The reader checks the counter before and after; any change or an odd value means retry</figcaption>
</figure>

## The three families

| Type | What it is | Use it when |
|---|---|---|
| `seqcount_t` | the bare counter | you already serialize writers with some lock you control |
| `seqlock_t` | a `seqcount_t` plus a spin lock for writers | you want one object that does both |
| `seqcount_LOCKNAME_t` | a `seqcount_t` tied to a named lock type | writers are protected by a specific lock (see below) |

All are in `include/linux/seqlock.h`; the structures are in `include/linux/seqlock_types.h`. A seqlock is two things glued together, which is why it has its own spin lock: writers must not run concurrently, because two interleaved increments would break the odd/even rule.

```c
/* simplified: a seqlock_t protecting a pair of values */
static DEFINE_SEQLOCK(pair_lock);
static u64 a, b;

void set_pair(u64 x, u64 y)
{
	write_seqlock(&pair_lock);   /* takes the spin lock, counter becomes odd */
	a = x;
	b = y;
	write_sequnlock(&pair_lock); /* counter becomes even again */
}

u64 sum_pair(void)
{
	unsigned seq;
	u64 r;
	do {
		seq = read_seqbegin(&pair_lock);
		r = a + b;                      /* only copy; no side effects */
	} while (read_seqretry(&pair_lock, seq));
	return r;
}
```

The bare counter has the same shape with `write_seqcount_begin()` / `write_seqcount_end()` and `read_seqcount_begin()` / `read_seqcount_retry()`. There are also `write_seqlock_irq()`, `write_seqlock_irqsave()` and `write_seqlock_bh()` for when an interrupt handler writes too.

## Why the LOCKNAME variants exist

A bare `seqcount_t` has a trap. If the writer's lock is a preemptible one (a mutex, or a `spinlock_t` on `PREEMPT_RT`), a reader that spins while the writer is preempted can loop for a long time. The `seqcount_LOCKNAME_t` types remember which lock protects the writes: `seqcount_raw_spinlock_t`, `seqcount_spinlock_t`, `seqcount_rwlock_t` and `seqcount_mutex_t` (`include/linux/seqlock_types.h`). A reader that sees an odd counter then takes and releases that lock, which blocks it until the writer is done, instead of burning CPU. lockdep also checks that the writer really holds the named lock. This is `Documentation/locking/seqlock.rst`.

## The rules for a reader

1. **Copy, then check.** Read the protected data into locals inside the loop. Use the copy only after `read_seqretry()` says it is valid.
2. **No pointers followed.** The data may change under you. A pointer read in the middle may point to freed memory. Seqlocks suit plain values, not linked structures (for those, see the RCU module).
3. **No side effects** in the loop. It can run several times.
4. Writers can't be starved by readers, but readers *can* be starved by a constant stream of writers. That is why the data must be written rarely.

## Where the kernel uses it

| User | What is protected |
|---|---|
| `jiffies_seq` in `kernel/time/jiffies.c` | the 64-bit jiffies counter on 32-bit CPUs, where one 64-bit read is two loads |
| timekeeping, `kernel/time/timekeeping.c` | the current time: a `seqcount_raw_spinlock_t` in the timekeeper, and a *latch* variant, `seqcount_latch_t`, for the fast clocks usable from NMIs |
| `rename_lock` in `fs/dcache.c` | path lookups racing with a rename |

The book uses `jiffies_64` as the textbook case with `get_jiffies_64()`. That is still so on 32-bit; on 64-bit CPUs one load is atomic, so the function is not needed. The vDSO (see [Crossing over]({{ site.baseurl }}{% link _modules/22-03-crossing-over.md %})) reads the time the same way, in user space: that is how `clock_gettime()` needs no system call.

## Try it

Time readers retry too fast to catch. But you can see that reading the clock needs no system call at all, because the vDSO runs the seqcount loop in user space. Trace 100000 reads; only the exit line comes back:

```
$ strace -f -e trace=clock_gettime python3 -c 'import time; [time.time() for _ in range(100000)]' 2>&1 | grep -c clock_gettime
0
```

Now watch kernel readers. `d_lookup()` in `fs/dcache.c` wraps the dentry hash lookup in `read_seqbegin(&rename_lock)`. Count calls while a command walks a tree:

```
$ sudo bpftrace -e 'kprobe:d_lookup { @ = count(); } interval:s:2 { exit(); }' &
$ find /usr/share -maxdepth 3 >/dev/null
@: 667
```

Each of those calls took no lock to read; it would only have looped again if a rename ran at the same moment.

> **Key idea:** a seqlock lets the writer go first and makes readers prove their copy was stable: odd or changed counter means retry. It is for small, rarely written plain data where readers must never block, such as the clock.
