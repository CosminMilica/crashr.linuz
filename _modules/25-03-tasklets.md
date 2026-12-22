---
title: "Tasklets"
order: 3
level: deferred-work
summary: "Tasklets on top of two softirqs, their API, the one-CPU rule, and why BH workqueues are replacing them."
topics: ["tasklet", "BH workqueue", "softirq", "deprecation"]
takeaways:
  - "A tasklet is built on `HI_SOFTIRQ` and `TASKLET_SOFTIRQ`: one tasklet never runs on two CPUs at once, different ones can."
  - "Like softirqs, tasklets can't sleep, and they run on the CPU that called `tasklet_schedule()`."
  - "Use `tasklet_setup()` and `from_tasklet()` in the callback, and call `tasklet_kill()` before freeing the structure."
  - "Tasklets are deprecated because they can't sleep, can hog a CPU, and `tasklet_disable()` busy-waits."
  - "Convert to a workqueue or threaded IRQ if the work can wait, or to a `WQ_BH` queue (`system_bh_wq`) if it must stay in softirq."
---

## A softirq with training wheels

Writing a softirq handler is hard: it can run on every CPU at once, so all its data needs locking or must be per-CPU. A **tasklet** is a convenience layer that removes that burden. It is not a separate mechanism. Tasklets are built on two softirq slots, `HI_SOFTIRQ` and `TASKLET_SOFTIRQ`, and differ only in priority: `HI` runs first.

The rule a tasklet adds:

- **One instance runs on one CPU at a time.** If the same tasklet is scheduled on CPU 1 while it runs on CPU 0, the second run waits.
- **Different tasklets can run in parallel** on different CPUs.
- **It is scheduled on the CPU that called `tasklet_schedule()`** and normally runs there.
- Like a softirq, it cannot sleep.

So a driver can write its handler as if it were single-threaded with respect to itself, and only needs locks against *other* code. That is why 20 years of drivers used them.

## What a tasklet looks like

`struct tasklet_struct` is in `include/linux/interrupt.h`. It holds a `next` pointer for the per-CPU list, a `state` word and a callback. The state has two bits: `TASKLET_STATE_SCHED` (queued) and `TASKLET_STATE_RUN` (running). The second bit is what enforces the one-CPU rule: `tasklet_trylock()` tries to set it, and if it is already set the tasklet is put back for later.

The API today:

| Call | Does |
|---|---|
| `tasklet_setup(t, callback)` | initialize at run time |
| `DECLARE_TASKLET(name, callback)` | initialize at compile time |
| `tasklet_schedule(t)` | queue on this CPU (`TASKLET_SOFTIRQ`) |
| `tasklet_hi_schedule(t)` | queue with high priority (`HI_SOFTIRQ`) |
| `tasklet_disable(t)` / `tasklet_enable(t)` | block runs; disable waits for a running copy |
| `tasklet_kill(t)` | wait until it has finished and make sure it is not queued |

The callback takes the tasklet itself, and finds its own data with a `container_of()` wrapper:

```c
/* simplified; see include/linux/interrupt.h */
struct my_dev { struct tasklet_struct tl; int pending; };

static void my_tasklet_fn(struct tasklet_struct *t)
{
	struct my_dev *d = from_tasklet(d, t, tl);   /* container_of() */
	process(d->pending);
}

tasklet_setup(&dev->tl, my_tasklet_fn);   /* at probe */
tasklet_schedule(&dev->tl);               /* in the IRQ handler */
tasklet_kill(&dev->tl);                   /* at remove */
```

The book shows an older style, `tasklet_init(t, func, unsigned long data)`, with a `data` argument. That form still exists but is legacy, and the callback form above replaced it. Always call `tasklet_kill()` before freeing the structure, or the softirq may touch freed memory.

## Why they are deprecated

The header comment above the tasklet code in `include/linux/interrupt.h` says it plainly: *this API is deprecated, use threaded IRQs*. Three reasons:

| Problem | Why it hurts |
|---|---|
| runs in softirq context | cannot sleep, blocks the CPU for everything else, unbounded latency on PREEMPT_RT |
| one tasklet can monopolize a CPU | a slow callback delays every other softirq behind it |
| disabling is awkward | `tasklet_disable()` busy-waits for a copy running on another CPU |

The work itself is fine; it is the interface (a thread-less, no-sleep callback on a global per-CPU list) that has no future. Most of the tree's tasklets are being converted, and the conversion target depends on what the code does.

## Where tasklets go

- **If the callback can wait**, make it a plain workqueue item or a threaded IRQ (next modules).
- **If it must stay in softirq context for speed**, use a **BH workqueue**. This is the direct, mechanical replacement.

A BH workqueue is a normal workqueue created with the flag `WQ_BH`. Work items queued to it run in softirq context on the CPU that queued them, in queue order, one after another. The tree gives you two ready-made ones in `include/linux/workqueue.h`: `system_bh_wq` and `system_bh_highpri_wq`. Under the hood they run from the very same softirq slots (see `workqueue_softirq_action()` in `kernel/workqueue.c`).

The conversion table:

| Tasklet | BH workqueue |
|---|---|
| `struct tasklet_struct` | `struct work_struct` |
| `tasklet_setup()` | `INIT_WORK()` |
| `tasklet_schedule(&t)` | `queue_work(system_bh_wq, &w)` |
| `tasklet_hi_schedule(&t)` | `queue_work(system_bh_highpri_wq, &w)` |
| `tasklet_kill(&t)` | `cancel_work_sync(&w)` |
| callback gets the tasklet | callback gets the work item; use `container_of()` |

The advantages come from sharing the workqueue code: the same item can be cancelled, flushed and queued with the same calls as any other, and a driver can later move to a thread by changing one queue name.

> **Note:** a BH work item must not sleep, exactly like a tasklet. The workqueue documentation (`Documentation/core-api/workqueue.rst`, flag `WQ_BH`) says so. If you queue a sleeping function there, you get "scheduling while atomic".

## Try it

Count tasklet softirq activity. These two rows only grow if drivers on your machine still use tasklets or BH work:

```
$ grep -E "^ *(HI|TASKLET):" /proc/softirqs | cut -c1-60
          HI:          0          0          0
     TASKLET:      41812       2203        190
```

See which interrupt paths schedule tasklets right now (root, with `bpftrace`):

```
$ sudo bpftrace -e 'kprobe:__tasklet_schedule { @[kstack(3)] = count(); } interval:s:5 { exit(); }'
@[
    my_driver_irq_handler+0x5c/0x90
    __handle_irq_event_percpu+0x6e/0x1c0
    handle_irq_event+0x3c/0x90
]: 37
```

If the kprobe attaches but nothing is counted, no tasklet was scheduled in that window; that is normal on a quiet machine.

> **Key idea:** a tasklet is a softirq that never runs twice at once, convenient but deprecated. For code that must stay in softirq context, the replacement is a BH workqueue, which uses the same slots but the ordinary work-item API.
