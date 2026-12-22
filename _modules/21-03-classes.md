---
title: "Classes"
order: 3
level: scheduling
summary: "Scheduler classes in their real order today, how the core walks them to pick a task, and the proportional-share idea behind the fair class."
topics: ["sched_class", "pick_next_task", "struct rq", "fair share"]
takeaways:
  - "Each scheduler class is a table of hooks (`enqueue_task`, `pick_task`, `wakeup_preempt`, ...) that the core asks in a fixed order."
  - "The order is stop, deadline, rt, fair, ext, idle; a class runs only if every class above has nothing runnable on that CPU."
  - "`SCHED_NORMAL`, `SCHED_BATCH` and `SCHED_IDLE` all live in the fair class, and `chrt` moves a task to another class."
  - "Each CPU has its own `struct rq`, and a task sits on exactly one CPU's queue until load balancing moves it."
  - "The fair class shares CPU by weight, so a task that used little runs quickly, with no interactivity heuristics."
---

## Pluggable algorithms

There is no single scheduling algorithm in Linux. The core code in `kernel/sched/core.c` knows how to switch tasks, keep run queues and handle wakeups, but it asks a **scheduler class** what to run. Each class is one algorithm for one kind of task, packaged as a table of function pointers, `struct sched_class` (`kernel/sched/sched.h`):

| Hook | Called when |
|---|---|
| `enqueue_task()` / `dequeue_task()` | a task becomes runnable / stops being runnable |
| `pick_task()` | the core wants this class's best task, or `NULL` if it has none |
| `put_prev_task()` / `set_next_task()` | a task leaves / takes the CPU |
| `wakeup_preempt()` | a task woke up: should it preempt the one running? |
| `task_tick()` | the timer interrupt fires while one of this class's tasks runs |
| `select_task_rq()` | choose a CPU for a waking or new task |
| `yield_task()` | the running task called `sched_yield()` |

Every task points to its class through `p->sched_class`. Changing a task's policy with `chrt` moves it to another class.

## Six classes, in a fixed order

The book had two classes, real-time and fair. Today there are six, and the order between them is strict: a class runs a task only if every class above it has nothing runnable on this CPU.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 262" role="img" aria-label="__pick_next_task asks the classes in order: stop, which holds a single stopper task; deadline, an rbtree sorted by deadline; rt, a bitmap plus 100 lists; fair, an rbtree sorted by virtual deadline; ext, BPF dispatch queues; and idle, the idle task. The first class with a runnable task wins.">
    <defs><marker id="classes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 25H258" marker-end="url(#classes-head)" />
    <path class="edge" d="M330 40V50" marker-end="url(#classes-head)" />
    <path class="edge" d="M330 82V92" marker-end="url(#classes-head)" />
    <path class="edge" d="M330 124V134" marker-end="url(#classes-head)" />
    <path class="edge" d="M330 166V176" marker-end="url(#classes-head)" />
    <path class="edge" d="M330 208V218" marker-end="url(#classes-head)" />
    <text class="edge-label" x="575" y="29">one task: the CPU stopper</text>
    <text class="edge-label" x="575" y="71">rbtree sorted by deadline</text>
    <text class="edge-label" x="575" y="113">bitmap + 100 priority lists</text>
    <text class="edge-label" x="575" y="155">rbtree sorted by virtual deadline</text>
    <text class="edge-label" x="575" y="197">BPF dispatch queues</text>
    <text class="edge-label" x="575" y="239">the per-CPU idle task</text>
    <text class="edge-label" x="101" y="64">first class with</text>
    <text class="edge-label" x="101" y="82">a task wins</text>
    <g class="node node--call"><rect x="1" y="8" width="200" height="34" rx="8" /><text x="101" y="25">__pick_next_task</text></g>
    <g class="node node--muted"><rect x="260" y="10" width="140" height="30" rx="8" /><text x="330" y="25">stop</text></g>
    <g class="node node--call"><rect x="260" y="52" width="140" height="30" rx="8" /><text x="330" y="67">deadline</text></g>
    <g class="node node--call"><rect x="260" y="94" width="140" height="30" rx="8" /><text x="330" y="109">rt</text></g>
    <g class="node node--proc"><rect x="260" y="136" width="140" height="30" rx="8" /><text x="330" y="151">fair</text></g>
    <g class="node node--ok"><rect x="260" y="178" width="140" height="30" rx="8" /><text x="330" y="193">ext</text></g>
    <g class="node node--muted"><rect x="260" y="220" width="140" height="30" rx="8" /><text x="330" y="235">idle</text></g>
  </svg>
  <figcaption>Each class keeps its own queue inside the CPU's run queue</figcaption>
</figure>

| Class | Policies | What it's for |
|---|---|---|
| **stop** | none (kernel only) | the `migration/N` thread that moves tasks off a CPU or stops all CPUs; preempts everything |
| **deadline** | `SCHED_DEADLINE` | tasks that declare runtime, deadline and period ([Real time]({{ site.baseurl }}{% link _modules/21-07-real-time.md %})) |
| **rt** | `SCHED_FIFO`, `SCHED_RR` | fixed real-time priorities 1 to 99 |
| **fair** | `SCHED_NORMAL`, `SCHED_BATCH`, `SCHED_IDLE` | almost every task: EEVDF |
| **ext** | `SCHED_EXT` | a scheduler loaded as a BPF program (sched_ext) |
| **idle** | none | the idle task (PID 0) when nothing else is runnable |

The order isn't written in a list in C. Each class is defined with `DEFINE_SCHED_CLASS(name)`, which puts it in its own linker section, and the linker script lays the sections out in order: `SCHED_DATA` in `include/asm-generic/vmlinux.lds.h` lists stop, dl, rt, fair, ext, idle. Comparing two classes is then a pointer comparison, `sched_class_above(a, b)` is just `a < b`, and walking them is a loop over an array, `for_each_active_class()`. That loop skips ext while no BPF scheduler is loaded, and skips fair when a BPF scheduler has taken over every normal task.

> **Note:** ext sits *below* fair. A BPF scheduler that takes over all normal tasks gets them because they move to the ext class, not because ext outranks fair. With a partial switch, only tasks that set `SCHED_EXT` go to it.

## Picking a task

`schedule()` ends up in `__pick_next_task()` (`kernel/sched/core.c`). Simplified:

```c
/* kernel/sched/core.c (simplified: no sched_ext or retry handling) */
if (rq->nr_running == rq->cfs.h_nr_queued) {	/* only fair tasks */
	p = pick_task_fair(rq, rf);
	if (!p)
		p = pick_task_idle(rq, rf);
	return p;
}
for_each_active_class(class) {
	p = class->pick_task(rq, rf);
	if (p)
		return p;
}
BUG();		/* the idle class always has a task */
```

The first branch is a fast path: on most machines nearly every runnable task is in the fair class, so the core skips asking stop, deadline and rt one by one. The book shows the same trick; the class hook is now `pick_task()` instead of `pick_next_task()`, and separate `put_prev_task()`/`set_next_task()` hooks do the bookkeeping.

## One run queue per CPU

All of this happens per CPU. Each CPU has a `struct rq` (`kernel/sched/sched.h`), defined once per CPU with `DEFINE_PER_CPU_SHARED_ALIGNED(struct rq, runqueues)` and reached with `cpu_rq(cpu)` or `this_rq()`:

| `struct rq` field | What it holds |
|---|---|
| `nr_running` | runnable tasks on this CPU, all classes |
| `curr`, `idle`, `stop` | the running task, this CPU's idle task, its stopper |
| `cfs`, `rt`, `dl`, `scx` | each class's own queue |
| `fair_server` | a deadline entity that guarantees normal tasks some time ([Real time]({{ site.baseurl }}{% link _modules/21-07-real-time.md %})) |
| `nr_switches` | context switches on this CPU |

A task is queued on exactly one CPU's run queue. Moving tasks between queues is load balancing, covered in [CPU scheduler]({{ site.baseurl }}{% link _perf/06-06-cpu-scheduler.md %}).

## The fair idea

The fair class models an **ideal multitasking CPU**: with *n* runnable tasks of equal weight, each would run at 1/*n* of the CPU's speed, all at the same time, in infinitely thin slices. With weights, task *i* would get *wᵢ* / *W* of the CPU, where *W* is the sum of all weights.

A real CPU runs one task at a time, and switching has a cost, so the fair class runs tasks in turns and keeps track of how far each one is from that ideal. Whoever is behind gets to run. That is **proportional share** scheduling, and it gives the behavior the [Policy]({{ site.baseurl }}{% link _modules/21-02-policy.md %}) module wanted:

- An editor and a video encoder at the same nice value are each entitled to 50%.
- The editor sleeps almost all the time and uses maybe 1%. The encoder takes the other 99%: nobody else wants it.
- A key press wakes the editor. It is far behind its share, so it runs almost at once, handles the key and sleeps again.

No heuristics decide that the editor is interactive. It gets low latency because it used little. The next module shows how EEVDF measures "behind".

## Try it

Count tasks per class. `TS` is the fair class, `FF` and `RR` the rt class, `DLN` deadline, `IDL` is `SCHED_IDLE`. The `FF 99` threads are the per-CPU stoppers, shown as FIFO because the stop class has no policy of its own; `irq/` threads run at FIFO 50:

```
$ ps -eLo cls= | sort | uniq -c
     24 FF
      1 IDL
    880 TS
$ ps -eLo cls,rtprio,comm | awk '$1=="FF"' | sort -k2 -n | sed -n '1p;$p'
 FF     50 irq/9-acpi
 FF     99 migration/7
```

Each CPU's run queue, split by class (needs root and debugfs):

```
$ sudo mount -t debugfs none /sys/kernel/debug 2>/dev/null
$ sudo awk '/^cpu#0/,/^cpu#1/' /sys/kernel/debug/sched/debug | grep -E '\.(nr_running|nr_switches|rt_nr_running|dl_nr_running) '
  .nr_running                    : 2
  .nr_switches                   : 194534236
  .rt_nr_running                 : 0
  .dl_nr_running                 : 0
```

> **Key idea:** each scheduling class is a table of hooks, and the core asks them in a fixed order (stop, deadline, rt, fair, ext, idle) for a task to run. The fair class shares the CPU in proportion to weight, so tasks that use little get to run quickly.
