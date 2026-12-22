---
title: "Completions"
order: 7
level: locking
summary: "One task waits, another announces 'done': struct completion, wait_for_completion() and complete(), and the vfork() wait that uses one."
topics: ["completion", "wait_for_completion", "complete_all", "vfork"]
takeaways:
  - "A completion answers \"has that finished?\": the waiter calls `wait_for_completion()`, the other side calls `complete()`."
  - "An early `complete()` is remembered, so the order of waiter and signaller does not matter."
  - "`complete()` wakes one waiter; `complete_all()` wakes everyone, now and later, and needs `reinit_completion()` before reuse."
  - "Use `wait_for_completion_timeout()` to give up; it returns 0 on timeout."
  - "`complete()` can run in an interrupt handler, but the waiting side must be able to sleep."
---

## Not a lock, a signal

A lock answers "may I touch this data?". Sometimes the question is different: "has that other thing finished yet?". A driver starts a DMA transfer and must wait for the interrupt. A parent starts a helper thread and must wait until it is ready. You could use a semaphore starting at 0 for this, and old kernels did. A **completion** says what you mean, with a clearer name, and it is cheaper and safer.

A completion is one flag plus a list of sleepers (`include/linux/completion.h`):

| Field | Meaning |
|---|---|
| `done` | counter: how many `complete()` calls have not yet been consumed (`UINT_MAX` means "done for good") |
| `wait` | a `swait_queue_head`: the tasks sleeping until done |

## The API

| Function | Who calls it | What it does |
|---|---|---|
| `DECLARE_COMPLETION(c)` | setup | static completion, ready to use |
| `DECLARE_COMPLETION_ONSTACK(c)` | setup | the same for a variable on the stack |
| `init_completion(&c)` | setup | for one inside an allocated structure |
| `reinit_completion(&c)` | setup | reuse after a finished round (resets `done`) |
| `wait_for_completion(&c)` | the waiter | sleep until `done` is non-zero, then consume one |
| `wait_for_completion_timeout(&c, jiffies)` | the waiter | give up after the timeout; returns 0 on timeout, else the jiffies left |
| `wait_for_completion_interruptible(&c)` | the waiter | a signal ends the wait with `-ERESTARTSYS` |
| `wait_for_completion_killable(&c)` | the waiter | only a fatal signal can |
| `try_wait_for_completion(&c)` | anyone | never sleeps; true if it could consume one |
| `complete(&c)` | the signaller | wake one waiter |
| `complete_all(&c)` | the signaller | wake all waiters, now and later |

All the sources are in `kernel/sched/completion.c`, built on the scheduler's wait queues (see [Sleeping and waking up]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %})).

## The usual pattern

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="Two tasks. The waiter calls init_completion, starts the work, then calls wait_for_completion and sleeps. The worker finishes its job and calls complete, which wakes the waiter, and the waiter continues.">
    <defs><marker id="cmp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H201" marker-end="url(#cmp-head)" />
    <path class="edge" d="M371 30H401" marker-end="url(#cmp-head)" />
    <path class="edge" d="M571 30H601" marker-end="url(#cmp-head)" />
    <path class="edge" d="M171 150H201" marker-end="url(#cmp-head)" />
    <path class="edge" d="M371 150H401" marker-end="url(#cmp-head)" />
    <path class="edge" d="M486 130V50" marker-end="url(#cmp-head)" />
    <text class="edge-label" x="540" y="95">wakes</text>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">init_completion</text></g>
    <g class="node node--proc"><rect x="203" y="10" width="168" height="40" rx="8" /><text x="287" y="30">start the work</text></g>
    <g class="node node--call"><rect x="403" y="10" width="168" height="40" rx="8" /><text x="487" y="30" style="font-size: 13px">wait_for_completion</text></g>
    <g class="node node--ok"><rect x="603" y="10" width="136" height="40" rx="8" /><text x="671" y="30">continues</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="170" height="40" rx="8" /><text x="86" y="150">worker starts</text></g>
    <g class="node node--muted"><rect x="203" y="130" width="168" height="40" rx="8" /><text x="287" y="150">does the job</text></g>
    <g class="node node--call"><rect x="403" y="130" width="168" height="40" rx="8" /><text x="487" y="150">complete()</text></g>
  </svg>
  <figcaption>Top row: the task that waits. Bottom row: the task that signals</figcaption>
</figure>

```c
/* simplified */
DECLARE_COMPLETION_ONSTACK(done);

start_transfer(dev, &done);              /* IRQ handler will call complete(&done) */
if (!wait_for_completion_timeout(&done, msecs_to_jiffies(500)))
	return -ETIMEDOUT;
```

If `complete()` runs *before* the waiter reaches `wait_for_completion()`, nothing is lost: `done` stays at 1 and the wait returns at once. That is the main reason to prefer completions over a bare wait queue and a flag.

## One shot, or many

`complete()` releases one waiter per call. Use it when one event wakes one task. `complete_all()` is for "ready for everybody": it sets `done` so high that every present and future waiter passes. Once you have used `complete_all()`, call `reinit_completion()` before the next round.

> **Note:** do not call `reinit_completion()` while someone may still be waiting. A completion on the waiter's stack is safe: `complete()` does all its work under the completion's internal lock, and `wait_for_completion()` has to take that same lock before it returns, so the waiter's stack frame cannot go away while `complete()` still uses it.

`complete()` can be called from an interrupt handler, because it only takes a spin lock and wakes a task. The waiting side must be able to sleep.

## Who uses them

Thousands of places, mostly for "wait for the device or thread". One everyone runs through: `vfork()`. The parent calls `wait_for_vfork_done()` in `kernel/fork.c`, which sleeps in `wait_for_completion_state()` on a completion stored in the child's `vfork_done` field. When the child execs or exits, `complete_vfork_done()` calls `complete()` and the parent wakes. See [fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %}) for the rest.

## Try it

Python's `subprocess` starts programs with a vfork-style `clone()`, so each spawn makes the parent sleep on that completion. Count the waits per process while you start three programs:

```
$ sudo bpftrace -e 'kprobe:wait_for_completion_state { @[comm] = count(); } interval:s:3 { exit(); }' &
$ for i in 1 2 3; do python3 -c 'import subprocess; subprocess.run(["/bin/true"])'; done
@[kworker/2:1]: 2
@[systemd]: 4
@[python3]: 3
```

`python3: 3` is one wait per `subprocess.run()`. Other names are other users of the same primitive.

> **Key idea:** a completion turns "wait until that is done" into a primitive. The waiter sleeps in `wait_for_completion()`, the other side calls `complete()`, and an early `complete()` is remembered, so the order does not matter.
