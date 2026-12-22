---
title: "Mutexes"
order: 6
level: locking
summary: "The sleeping lock you reach for first: struct mutex, its strict rules, optimistic spinning, guard(mutex), and how to choose between mutex, semaphore and spin lock."
topics: ["mutex", "struct mutex", "guard()", "optimistic spinning"]
takeaways:
  - "A mutex is the default sleeping lock: waiters sleep, so use it only in process context."
  - "The task that locked a mutex must unlock it; no recursion, and never in an interrupt handler, tasklet or timer."
  - "`mutex_trylock()` returns 1 on success, unlike `down_trylock()`."
  - "Use `mutex_lock_interruptible()` in user-driven paths and always check its return value."
  - "Mutex by default; spin lock when you cannot sleep; semaphore almost never. `guard(mutex)` prevents leaked locks."
---

## The default sleeping lock

A spin lock burns CPU while it waits. That is fine for a few instructions and wrong for anything longer, or anything that might sleep. For those cases the kernel has the **mutex** (mutual exclusion): a lock where a waiter goes to sleep and is woken when the lock is free.

A `struct mutex` is small. The fields that matter (`include/linux/mutex_types.h`):

| Field | Role |
|---|---|
| `owner` | an atomic word holding the owning `task_struct` pointer, with a few flag bits in the low bits (waiters present, handoff) |
| `wait_lock` | a raw spin lock protecting the list of sleeping waiters |
| `first_waiter` | the head of that list of sleepers |
| `osq` | queue for tasks that are *spinning* before they sleep (see below) |

The book describes a mutex as a simpler sleeping lock that arrived in 2.6.16, with a `count` field. Today the counter is gone: the `owner` word is both the lock state and the owner's identity, so the unlocked fast path is one atomic compare-and-exchange.

## The API

```c
/* simplified: a mutex protecting a config structure */
static DEFINE_MUTEX(cfg_lock);

mutex_lock(&cfg_lock);          /* may sleep until the lock is free */
update_config();
mutex_unlock(&cfg_lock);
```

| Call | Behavior |
|---|---|
| `mutex_lock()` | sleep (uninterruptibly) until you own it |
| `mutex_lock_interruptible()` | sleep, but a signal ends the wait: returns `-EINTR` instead of the lock |
| `mutex_lock_killable()` | like the above, but only a fatal signal ends the wait |
| `mutex_trylock()` | never sleeps; returns 1 if you got the lock, 0 if not (same convention as `spin_trylock()`, the opposite of `down_trylock()`) |
| `mutex_unlock()` | release; wakes a waiter if there is one |
| `mutex_is_locked()` | a snapshot, for assertions and debugging only |

Use the interruptible forms in code that runs for a user process, such as a system call: if the user presses Ctrl-C, the task should not stay stuck behind a slow lock. Always test the return value of those two.

Declare a static mutex with `DEFINE_MUTEX()`. For one inside a dynamically allocated structure, call `mutex_init()`.

## The rules

A mutex is stricter than a semaphore, and the kernel can check each rule (`Documentation/locking/mutex-design.rst`, with `CONFIG_DEBUG_MUTEXES` and lockdep):

- Only one task holds it at a time.
- **The task that locked it must unlock it.** No locking in one thread and unlocking in another.
- No recursion: locking a mutex you already hold deadlocks (lockdep reports it).
- A task may not exit while holding one.
- Never use it in an interrupt handler, tasklet or timer callback: those cannot sleep.
- Use only the API to initialize it, never a `memset()` or a copy.

> **Note:** the **Big Kernel Lock** the book spends a section on is gone. It was a recursive, sleep-tolerant global lock from the first SMP days, removed completely in 2.6.39. No `lock_kernel()` is left in the tree. If old documentation mentions it, replace it with real, per-subsystem locks.

## Why a mutex is fast: optimistic spinning

Sleeping and waking cost two context switches. If the holder is running on another CPU and about to unlock, sleeping is slower than a short wait. So the mutex slow path first **spins**, as long as the owner is on a CPU (`mutex_spin_on_owner()`, `mutex_optimistic_spin()` in `kernel/locking/mutex.c`). When several tasks spin, they queue up in the `osq` so only one polls the owner. If the owner sleeps or the spinner needs to reschedule, it gives up and sleeps. This is `CONFIG_MUTEX_SPIN_ON_OWNER`. It gives a mutex spin-lock speed on short holds and sleeping behavior on long ones.

On `PREEMPT_RT` kernels a mutex is built on the `rtmutex`, which adds priority inheritance (`include/linux/mutex.h`).

## Which lock when?

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="Decision chart. If the code runs in an interrupt or other atomic context, use a spin lock. Otherwise, if the hold time is very short and nothing inside can sleep, a spin lock is also fine. If the code may sleep while holding the lock, use a mutex. Use a semaphore only for counting resources.">
    <defs><marker id="mtx-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M229 55H301" marker-end="url(#mtx-head)" />
    <path class="edge" d="M551 55H601" marker-end="url(#mtx-head)" />
    <path class="edge" d="M120 80V135H161" marker-end="url(#mtx-head)" />
    <path class="edge" d="M451 80V135H501" marker-end="url(#mtx-head)" />
    <text class="edge-label" x="265" y="46">yes</text>
    <text class="edge-label" x="576" y="46">yes</text>
    <text class="edge-label" x="104" y="110">no</text>
    <text class="edge-label" x="435" y="110">no</text>
    <g class="node node--proc"><rect x="1" y="30" width="228" height="50" rx="8" /><text x="115" y="50">in interrupt or</text><text x="115" y="68">atomic context?</text></g>
    <g class="node node--call"><rect x="301" y="30" width="250" height="50" rx="8" /><text x="426" y="50">hold time tiny and</text><text x="426" y="68">no sleeping inside?</text></g>
    <g class="node node--call"><rect x="161" y="115" width="200" height="40" rx="8" /><text x="261" y="135">may sleep inside?</text></g>
    <g class="node node--ok"><rect x="601" y="35" width="138" height="40" rx="8" /><text x="670" y="55">spin lock</text></g>
    <g class="node node--ok"><rect x="501" y="115" width="238" height="40" rx="8" /><text x="620" y="135">mutex</text></g>
    <g class="node node--muted"><rect x="1" y="185" width="738" height="40" rx="8" /><text x="370" y="205">a semaphore only when you need a count above 1, or from code that must use up()</text></g>
  </svg>
  <figcaption>Start from the context you run in, then from how long you hold the lock</figcaption>
</figure>

| | Spin lock | Mutex | Semaphore |
|---|---|---|---|
| waiting | busy loop | sleeps (after optimistic spin) | sleeps |
| usable in interrupt context | yes (irq-safe variants) | no | only `up()` |
| sleep while holding | never | allowed | allowed |
| unlock from another task | allowed | forbidden | allowed |
| recursion | no | no | no |
| holders at once | 1 | 1 | `count` |
| debugging (lockdep, owner) | yes | yes, best | little |

The rule of thumb: **mutex by default; spin lock when you cannot sleep; semaphore almost never**. See the Spin locks and Semaphores modules of this section for the other two.

## Scoped locking with guard()

Forgetting `mutex_unlock()` on one error path is a classic bug. Newer kernels have C `cleanup` attributes wrapped in `include/linux/cleanup.h`. Declaring `guard(mutex)(&lock)` locks now and unlocks when the variable goes out of scope:

```c
/* simplified */
int cfg_get(struct cfg *c, int *out)
{
	guard(mutex)(&c->lock);          /* unlocked on any return below */
	if (!c->valid)
		return -ENODATA;
	*out = c->value;
	return 0;
}

scoped_guard(mutex, &c->lock) {      /* unlocked at the closing brace */
	c->value++;
}
```

The guard for `mutex` is defined by `DEFINE_LOCK_GUARD_1(mutex, ...)` in `include/linux/mutex.h`. Newer code uses it heavily, so you will meet it in every recent driver.

## Try it

Count which tasks take mutexes in one second. On a quiet system most hits are kernel workers:

```
$ sudo bpftrace -e 'kprobe:mutex_lock { @[comm] = count(); } interval:s:1 { exit(); }'
Attaching 2 probes...

@[kworker/3:0]: 3
@[kworker/u56:3]: 5
@[systemd-journal]: 14
@[bpftrace]: 41
```

Is the optimistic-spin option compiled in? (Needs a kernel config file; the path varies by distribution.)

```
$ zcat /proc/config.gz | grep MUTEX_SPIN
CONFIG_MUTEX_SPIN_ON_OWNER=y
```

> **Key idea:** a mutex is the sleeping lock for process context. It spins briefly while the owner runs, then sleeps; the holder must unlock it, you can't recurse, and it is off-limits in interrupts. Prefer `guard(mutex)` so that no path leaks the lock.
