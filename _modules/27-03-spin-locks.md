---
title: "Spin locks"
order: 3
level: locking
summary: "The kernel's basic lock: spinlock_t, the irq and bh variants, which one to pick from process, softirq and hardirq context, the queued implementation, PREEMPT_RT, and guard()."
topics: ["spinlock_t", "spin_lock_irqsave()", "qspinlock", "guard()"]
takeaways:
  - "A spin lock makes waiters busy-loop, so keep the region short and never sleep while holding one."
  - "It is not recursive: taking a spin lock you already hold spins forever."
  - "If an interrupt handler takes the lock too, hold it with `spin_lock_irqsave()`; it is correct anywhere."
  - "`spin_lock_bh()` blocks only softirqs and tasklets; hardirqs stay enabled."
  - "Today's lock is a fair queued lock in 4 bytes; on PREEMPT_RT `spinlock_t` sleeps, and `guard(spinlock)` unlocks at scope end."
---

## Waiting by spinning

Atomics protect one variable. A **critical region** that touches several fields needs a lock. The simplest lock is a **spin lock**: one holder at a time, and a task that finds it taken **busy-loops** until it is free. It never sleeps.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 246" role="img" aria-label="Two timelines. With a spin lock, CPU B burns cycles in a loop while CPU A holds the lock, then takes it right after the release. With a sleeping lock, the waiter is put on a wait queue, the CPU runs other work, and the waiter is woken after the release and needs a context switch to get going again.">
    <defs><marker id="lock-spin-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="370" y="14">spin lock: the waiter keeps the CPU, and burns it</text>
    <g class="node node--call"><rect x="100" y="24" width="300" height="34" rx="8" /><text x="250" y="41">A holds the lock</text></g>
    <g class="node node--muted"><rect x="100" y="76" width="300" height="34" rx="8" /><text x="250" y="93">B: spin, spin, spin</text></g>
    <g class="node node--ok"><rect x="402" y="76" width="200" height="34" rx="8" /><text x="502" y="93">B runs at once</text></g>
    <text class="band-label" x="10" y="45">CPU A</text>
    <text class="band-label" x="10" y="97">CPU B</text>
    <text class="edge-label" x="370" y="138">sleeping lock: the waiter gives the CPU away, and pays a context switch</text>
    <g class="node node--call"><rect x="100" y="148" width="300" height="34" rx="8" /><text x="250" y="165">A holds the lock</text></g>
    <g class="node node--muted"><rect x="100" y="200" width="90" height="34" rx="8" /><text x="145" y="217">sleep</text></g>
    <g class="node node--proc"><rect x="192" y="200" width="210" height="34" rx="8" /><text x="297" y="217">CPU runs other tasks</text></g>
    <g class="node node--ok"><rect x="404" y="200" width="198" height="34" rx="8" /><text x="503" y="217">B woken, runs later</text></g>
    <text class="band-label" x="10" y="169">CPU A</text>
    <text class="band-label" x="10" y="221">CPU B</text>
    <path class="edge" d="M401 58V76" marker-end="url(#lock-spin-head)" />
    <path class="edge" d="M401 182V200" marker-end="url(#lock-spin-head)" />
  </svg>
  <figcaption>Spinning wastes cycles but costs nothing to start; sleeping saves cycles but costs two context switches</figcaption>
</figure>

Spinning only pays when the lock is held for less time than a context switch takes. So the rules are strict:

| Rule | Why |
|---|---|
| keep the region short | every waiting CPU is burning cycles |
| **never sleep** while holding one | the waiter spins, and the sleeper may never run again to release it |
| it is **not recursive** | taking a lock you already hold spins forever: a deadlock with yourself |
| on a single CPU without preemption, there is nothing to spin against | the kernel then only disables preemption |

Holding a spin lock also disables preemption on that CPU (`preempt_disable()` inside the lock call), so the holder can't be scheduled away in the middle.

```c
/* simplified: a lock and the data it covers */
static DEFINE_SPINLOCK(stats_lock);
static unsigned long hits, bytes;

spin_lock(&stats_lock);
hits++;
bytes += len;
spin_unlock(&stats_lock);
```

`DEFINE_SPINLOCK()` and `spin_lock_init()` create it. A lock protects **data**, not code: write down which fields each lock covers, as a comment next to the declaration. `lockdep_assert_held()` makes the kernel check that claim at runtime.

## Interrupts make it harder

If a process holds a lock and an interrupt handler on the same CPU tries to take it, the handler spins and the process can't resume: deadlock. So any lock that an interrupt handler also takes must be held with **interrupts off**:

| Call | Does |
|---|---|
| `spin_lock()` | take it; interrupts untouched |
| `spin_lock_irq()` / `spin_unlock_irq()` | also disable and re-enable local interrupts: only if you know they were enabled |
| `spin_lock_irqsave(lock, flags)` / `spin_unlock_irqrestore(lock, flags)` | save the interrupt state in `flags`, restore it later: safe anywhere |
| `spin_lock_bh()` / `spin_unlock_bh()` | disable softirqs and tasklets only, hardirqs stay on |
| `spin_trylock()` | try once, return true if you got it, never wait |

All are in `include/linux/spinlock.h`. Which one to use depends on **who else takes the lock**:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="Decision by context. If only process context takes the lock, use spin_lock. If process context and a softirq or tasklet take it, the process side uses spin_lock_bh. If process context and a hardirq take it, the process side uses spin_lock_irqsave or spin_lock_irq. Code already running in a hardirq handler uses plain spin_lock.">
    <defs><marker id="lock-ctx-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M261 30H321" marker-end="url(#lock-ctx-head)" />
    <path class="edge" d="M261 100H321" marker-end="url(#lock-ctx-head)" />
    <path class="edge" d="M261 170H321" marker-end="url(#lock-ctx-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="260" height="40" rx="8" /><text x="131" y="30">only process context</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="260" height="40" rx="8" /><text x="131" y="100">process + softirq/tasklet</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="260" height="40" rx="8" /><text x="131" y="170">process + hardirq handler</text></g>
    <g class="node node--ok"><rect x="323" y="10" width="200" height="40" rx="8" /><text x="423" y="30">spin_lock()</text></g>
    <g class="node node--ok"><rect x="323" y="80" width="200" height="40" rx="8" /><text x="423" y="100">spin_lock_bh()</text></g>
    <g class="node node--ok"><rect x="323" y="150" width="200" height="40" rx="8" /><text x="423" y="170">spin_lock_irqsave()</text></g>
    <text class="edge-label" x="635" y="30">other: spin_lock()</text>
    <text class="edge-label" x="635" y="100">other: spin_lock()</text>
    <text class="edge-label" x="635" y="170">other: spin_lock()</text>
  </svg>
  <figcaption>The process side pays for protection; the interrupt side already has interrupts off on its CPU</figcaption>
</figure>

Why does the handler side use plain `spin_lock()`? A hardirq handler already runs with interrupts disabled on its CPU. And the other CPUs can still take the lock: that is the case spinning handles. When in doubt, `spin_lock_irqsave()` is always correct; the cost is that interrupts stay off for the whole region.

## What spin_lock() really does

`spinlock_t` is a wrapper (`include/linux/spinlock_types.h`) around a `raw_spinlock_t` holding an architecture lock. On every architecture that has it, and that includes x86-64 and arm64, that lock is a **queued spin lock** (`CONFIG_QUEUED_SPINLOCKS`, code in `kernel/locking/qspinlock.c`). The book's older ticket lock is gone.

The old problem: with one shared flag, every waiting CPU hammers the same cache line, and under load the line bounces between all of them. The queued lock fits in 4 bytes: a *locked* byte, a *pending* bit and a *tail* that names the last CPU in a queue. In the uncontended case it is one atomic compare-and-exchange. In the slow path, `queued_spin_lock_slowpath()`:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="The lock word holds a locked byte, a pending bit and a tail. The first CPU to arrive takes the lock. The second sets the pending bit and spins on the lock word. Later CPUs each queue in a per-CPU node and spin on their own node, so every waiter spins on a different cache line. When the owner unlocks, the pending CPU takes over and passes the lock to the head of the queue.">
    <defs><marker id="lock-q-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="30" width="190" height="60" rx="8" /><text x="96" y="50">lock word</text><text x="96" y="70">lock|pend|tail</text></g>
    <g class="node node--ok"><rect x="211" y="10" width="150" height="40" rx="8" /><text x="286" y="30">CPU 2: owner</text></g>
    <g class="node node--proc"><rect x="211" y="70" width="150" height="40" rx="8" /><text x="286" y="90">CPU 5: pending</text></g>
    <g class="node node--muted"><rect x="401" y="70" width="150" height="40" rx="8" /><text x="476" y="90">CPU 0: node</text></g>
    <g class="node node--muted"><rect x="591" y="70" width="148" height="40" rx="8" /><text x="665" y="90">CPU 7: node</text></g>
    <path class="edge" d="M191 50L211 30" marker-end="url(#lock-q-head)" />
    <path class="edge" d="M191 70L211 90" marker-end="url(#lock-q-head)" />
    <path class="edge" d="M361 90H401" marker-end="url(#lock-q-head)" />
    <path class="edge" d="M551 90H591" marker-end="url(#lock-q-head)" />
    <text class="edge-label" x="476" y="135">each queued CPU spins on its own</text>
    <text class="edge-label" x="476" y="155">per-CPU node, a private cache line</text>
    <text class="edge-label" x="665" y="55">tail points here</text>
    <path class="edge" d="M665 60V70" marker-end="url(#lock-q-head)" />
  </svg>
  <figcaption>First waiter spins on the lock word, the rest on private nodes, in arrival order</figcaption>
</figure>

1. The first waiter sets the **pending** bit and spins on the lock word: with only two contenders, no queue is built at all.
2. Further waiters take a per-CPU `qnode` (`kernel/locking/qspinlock.c`), link behind the current tail, and spin on **their own** node.
3. When the owner unlocks, the pending CPU takes over; then the head of the queue.

The result is a fair, first-come-first-served lock with no cache-line storm. Four nodes per CPU are enough, one for each context that can nest: process, softirq, hardirq and NMI. The kernel also has a paravirtual variant for virtual machines, so a vCPU does not spin while the host has descheduled the lock owner.

## On PREEMPT_RT

On a kernel built with `CONFIG_PREEMPT_RT` (see the Real-time module in the scheduler section, [Real-time]({{ site.baseurl }}{% link _modules/21-07-real-time.md %})), spinning with preemption off is too costly for latency. There `spinlock_t` becomes a **sleeping lock** on top of `rt_mutex` (`include/linux/spinlock_types.h`, `kernel/locking/spinlock_rt.c`); interrupt handlers run as threads, so sleeping there is fine. `Documentation/locking/locktypes.rst` has the full matrix.

Code that truly must spin, such as the scheduler's run-queue lock, uses **`raw_spinlock_t`** with `raw_spin_lock()`, which spins on every kernel. The rule for new code: use `spinlock_t`, and `raw_spinlock_t` only when you can explain why.

## guard(): unlock for free

Forgetting `spin_unlock()` on an error path is a classic bug. `include/linux/cleanup.h` provides scope-based unlocking through the compiler's cleanup attribute. Locks have guards defined in their header: `spinlock`, `spinlock_irq`, `spinlock_irqsave`, `raw_spinlock` and more.

```c
/* simplified, after kernel/fork.c and kernel/signal.c */
guard(spinlock_irq)(&pid->wait_pidfd.lock);  /* released at end of scope */
...
scoped_guard(spinlock_irqsave, &lock) {      /* released at the closing brace */
	count++;
}
```

Newer code uses them freely; you will meet both styles.

## Try it

See that the lock calls exist, and watch how often one runs. Count `_raw_spin_lock_irqsave` calls for one second with `bpftrace` (installed in your lab VM, or from your distribution):

```
$ sudo bpftrace -e 'kprobe:_raw_spin_lock_irqsave { @ = count(); } interval:s:1 { exit(); }'
Attaching 2 probes...
@: 107879
```

Over a hundred thousand calls a second on a quiet machine is normal: the scheduler, timers and the page cache all take locks. Which locks are *contended* is `perf lock contention` territory, in your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})). To see which lock implementation you run:

```
$ zcat /proc/config.gz | grep -E 'QUEUED_SPINLOCKS|PREEMPT_RT'
CONFIG_ARCH_USE_QUEUED_SPINLOCKS=y
CONFIG_QUEUED_SPINLOCKS=y
```

`PREEMPT_RT` is not listed: it is off, so spin locks here really spin.

> **Key idea:** a spin lock makes waiters loop instead of sleep, so hold it briefly and never sleep inside it. Add `_irqsave` or `_bh` when an interrupt or softirq takes the same lock. Today's lock is a fair queue (qspinlock); on PREEMPT_RT it sleeps, and `guard()` unlocks for you.
