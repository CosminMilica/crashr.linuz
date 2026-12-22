---
title: "Work queues"
order: 4
level: deferred-work
summary: "Concurrency-managed workqueues: work items, worker pools, kworker threads, the alloc_workqueue flags and the sysfs knobs."
topics: ["workqueue", "kworker", "cmwq", "worker pool"]
takeaways:
  - "A work item runs later in a `kworker` thread in process context, so it may take mutexes, use `GFP_KERNEL` and sleep."
  - "Work queues are only labels with flags; the threads come from shared worker pools (two bound pools per CPU, plus unbound ones)."
  - "The API is `INIT_WORK()`, `schedule_work()` and `cancel_work_sync()` at teardown, with `container_of()` to find your struct."
  - "Items may run on a different CPU than the one that queued them, so lock your data; `schedule_delayed_work()` adds a delay."
  - "Create your own queue only for flags: `WQ_UNBOUND` for heavy work, `WQ_MEM_RECLAIM` if the work is needed to free memory."
---

## Deferred work in a thread

The work queue is the bottom half that can sleep. You hand the kernel a function; a kernel thread calls it later, in process context. It may take mutexes, allocate with `GFP_KERNEL`, wait for I/O, even `msleep()`.

The book describes it as per-CPU threads called `events/0`, `events/1`, one thread set per work queue. That design is gone. Since 2.6.36 the kernel uses **concurrency-managed workqueues** (cmwq). Work queues no longer own threads. They are only a label that carries flags, and the threads belong to **shared worker pools**. `Documentation/core-api/workqueue.rst` explains why: the old design wasted threads and still could not avoid deadlocks.

## The path of a work item

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="Code calls queue_work with a work item and a workqueue. The item is added to the list of a worker pool chosen by the workqueue flags. A kworker thread of that pool takes the item off the list and calls its function.">
    <defs><marker id="defer-wq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 55H199" marker-end="url(#defer-wq-head)" />
    <path class="edge" d="M351 55H399" marker-end="url(#defer-wq-head)" />
    <path class="edge" d="M551 55H599" marker-end="url(#defer-wq-head)" />
    <g class="node node--proc"><rect x="1" y="35" width="150" height="40" rx="8" /><text x="76" y="55">work_struct</text></g>
    <g class="node node--call"><rect x="201" y="35" width="150" height="40" rx="8" /><text x="276" y="55">queue_work</text></g>
    <g class="node node--call"><rect x="401" y="35" width="150" height="40" rx="8" /><text x="476" y="55">worker pool</text></g>
    <g class="node node--ok"><rect x="601" y="35" width="138" height="40" rx="8" /><text x="670" y="55">kworker</text></g>
    <text class="edge-label" x="276" y="105">flags pick the pool</text>
    <text class="edge-label" x="476" y="105">shared worklist</text>
    <text class="edge-label" x="670" y="105">runs work-&gt;func()</text>
  </svg>
  <figcaption>A work item is a callback and a list node; the thread that runs it is borrowed from a pool</figcaption>
</figure>

The pieces, from `include/linux/workqueue.h` and `kernel/workqueue.c`:

| Piece | What it is |
|---|---|
| `struct work_struct` | one work item: a function pointer and queue bits; embed it in your own struct |
| `struct workqueue_struct` | the label: name, flags, `max_active`, which pools to use |
| worker pool | a worklist plus a set of `kworker` threads that run it |
| `kworker` | an ordinary kernel thread that pulls items and calls them |

Each CPU has **two bound pools**: normal and high priority (nice -20). Unbound workqueues get pools that are not tied to a CPU, created on demand and shared between queues with the same attributes.

## The API

```c
/* simplified; see include/linux/workqueue.h */
struct my_dev { struct work_struct work; /* ... */ };

static void my_work_fn(struct work_struct *w)
{
	struct my_dev *d = container_of(w, struct my_dev, work);
	mutex_lock(&d->lock);          /* may sleep: we are in a kworker */
	do_the_slow_part(d);
	mutex_unlock(&d->lock);
}

INIT_WORK(&d->work, my_work_fn);     /* once */
schedule_work(&d->work);             /* queue it, e.g. from the IRQ handler */
cancel_work_sync(&d->work);          /* at teardown */
```

| Call | Does |
|---|---|
| `schedule_work(w)` | queue on the default per-CPU queue, `system_percpu_wq` |
| `queue_work(wq, w)` | queue on a queue you choose |
| `INIT_DELAYED_WORK()`, `schedule_delayed_work(dw, ticks)` | run no sooner than a delay (a timer feeds the queue) |
| `flush_work(w)` | wait until this item has run |
| `cancel_work_sync(w)` / `cancel_delayed_work_sync(dw)` | cancel; if it is running, wait for it |

Queuing an item that is already waiting does nothing and returns false. Items are not run twice at once on the same queue, but nothing keeps an item from running on a different CPU than the one that queued it, so lock your data.

> **Note:** the book's `schedule_work()` runs on the global queue named "events". Newer kernels rename the system queues: `system_wq` is now `system_percpu_wq`, with `system_dfl_wq` the unbound default. The comment in `include/linux/workqueue.h` marks the old name for removal.

## Creating your own queue

Most code just calls `schedule_work()`. Make your own queue when you need special behaviour:

```c
wq = alloc_workqueue("mydrv", WQ_UNBOUND | WQ_MEM_RECLAIM, 0);
```

| Flag | Effect |
|---|---|
| `WQ_PERCPU` | explicit "bound to a CPU"; being added to make this choice visible |
| `WQ_UNBOUND` | run on any CPU: good for long or CPU-heavy items, and the scheduler can place them |
| `WQ_HIGHPRI` | use the nice -20 pool |
| `WQ_MEM_RECLAIM` | keeps one reserved thread (a rescuer) so the queue can make progress when memory is short. Required if this work is needed to free memory |
| `WQ_FREEZABLE` | stop during suspend |
| `WQ_CPU_INTENSIVE` | do not count against the pool's concurrency |
| `WQ_SYSFS` | create a directory in `/sys/devices/virtual/workqueue/` |
| `WQ_BH` | softirq context, see the tasklet module |

The third argument, `max_active`, limits how many items from this queue run at once; 0 means the default. Create a queue only when you need the flags; a new queue costs memory, and a thread-less label is cheap.

## Reading kworker names

`ps` shows workers as `kworker/<pool>:<id>` plus a suffix:

| Name | Reads as |
|---|---|
| `kworker/1:2` | bound pool of CPU 1, worker number 2 |
| `kworker/1:0H` | the same CPU's **high-priority** pool (`H`) |
| `kworker/u8:3` | an **unbound** pool (`u`), pool number 8, worker 3 |
| `kworker/R-name` | the rescuer for a `WQ_MEM_RECLAIM` queue |

Newer kernels append the queue of the item being run, like `kworker/1:0H-events_highpri`, so `top` tells you what the thread is doing, not just that it exists.

Pools add workers when the busy ones sleep. The pool watches the scheduler: if the running worker blocks and work is waiting, it wakes another. That is the "concurrency management", and it keeps one CPU busy without hundreds of idle threads.

## Try it

Queues that have a sysfs directory (`WQ_SYSFS`):

```
$ ls /sys/devices/virtual/workqueue/
blkcg_punt_bio  cpumask  cpumask_isolated  cpumask_requested  uevent  writeback
$ ls /sys/devices/virtual/workqueue/writeback
affinity_scope  affinity_strict  cpumask  max_active  nice  per_cpu  subsystem  uevent
```

See your workers and what they are doing:

```
$ ps -eo pid,comm | grep kworker | head -4
   20 kworker/0:0H-events_highpri
   47 kworker/u16:2-events_unbound
   89 kworker/3:1-events
  210 kworker/R-ext4-rsv-conver
```

Count which work functions run in two seconds (root):

```
$ sudo bpftrace -e 'tracepoint:workqueue:workqueue_execute_start { @[ksym(args->function)] = count(); } interval:s:2 { exit(); }'
@[linkwatch_event]: 1
@[wq_barrier_func]: 1
@[fsnotify_mark_destroy_workfn]: 1
```

> **Key idea:** a work item runs in a `kworker` thread and may sleep. Work queues are only labels; the threads come from shared pools managed by the kernel, so you pick flags, not thread counts.
