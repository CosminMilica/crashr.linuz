---
title: "Sleep & wake"
order: 5
level: scheduling
summary: "What __schedule() does, how a task sleeps on a wait queue without missing its wake-up, and what try_to_wake_up() does to bring it back."
topics: ["__schedule()", "wait queues", "wait_event()", "try_to_wake_up()"]
takeaways:
  - "`schedule()` is entered by blocking (voluntary), by preemption (involuntary) or by the idle task; wakeups only enqueue."
  - "A wait queue lists tasks waiting for one event; `wait_event*()` sleeps on it and `wake_up()` is called by the event's source."
  - "The sleep loop: `prepare_to_wait()`, check the condition, `schedule()`, repeat; checking after setting state avoids lost wakeups."
  - "A wake-up only means look again, so sleep in a loop; exclusive waiters wake one at a time to avoid a herd."
  - "`try_to_wake_up()` picks a CPU, enqueues the task and may set need-resched, but never calls `schedule()` itself."
---

## The scheduler entry point

The rest of the kernel calls the scheduler through `schedule()` (`kernel/sched/core.c`). It is a thin wrapper that loops over `__schedule()` until no reschedule is pending. `__schedule()` is reached in three ways, as the comment above it lists:

| Way in | Example | Counted as |
|---|---|---|
| **blocking**: the task can't continue | waiting for a pipe, a lock, a timer | voluntary switch (`nvcsw`) |
| **preemption**: the task is told to stop | its slice ended, a more important task woke up | involuntary switch (`nivcsw`) |
| **idle**: the idle task looks for work | a task became runnable on an idle CPU | |

Wakeups don't call it: they only put a task back on a run queue and, if needed, ask the running task to reschedule.

What `__schedule()` does, in order:

1. Disable interrupts, lock this CPU's run queue, update its clock.
2. If the task is going to sleep (its state is no longer `TASK_RUNNING` and it wasn't preempted), call `try_to_block_task()`: take it off the run queue, unless a signal is pending, then it stays runnable.
3. `pick_next_task()`: ask the classes for the next task ([Classes]({{ site.baseurl }}{% link _modules/21-03-classes.md %})).
4. Clear the need-resched flag.
5. If the new task is different, count the switch (`rq->nr_switches`, and the task's `nvcsw` or `nivcsw`), set `rq->curr`, and call `context_switch()` ([Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %})).

## Task states

A sleeping task is not runnable, so the scheduler never looks at it. Its state, `task_struct.__state`, says how it may be woken (`include/linux/sched.h`):

| State | `ps` | Woken by |
|---|---|---|
| `TASK_RUNNING` | `R` | (runnable or running: on a run queue) |
| `TASK_INTERRUPTIBLE` | `S` | the event, or any signal |
| `TASK_UNINTERRUPTIBLE` | `D` | only the event; counts in the load average |
| `TASK_KILLABLE` | `D` | the event, or a fatal signal |
| `TASK_IDLE` | `I` | only the event; not counted in the load average |

The Processes section covers the full list. Sleeping is always the same move: set the state, make sure somebody will wake you, call `schedule()`.

## Wait queues

"Make sure somebody will wake you" is a **wait queue**: a list of tasks waiting for one event (`include/linux/wait.h`):

| Type | Fields |
|---|---|
| `wait_queue_head_t` | a spinlock and a list of entries |
| `struct wait_queue_entry` | the waiting task (`private`), a wake function (`func`), flags |

The code that causes the event (an interrupt handler, another task) knows the queue and calls `wake_up()` on it. You rarely touch entries yourself: the `wait_event*()` macros do the whole dance.

```c
static DECLARE_WAIT_QUEUE_HEAD(data_wq);	/* or init_waitqueue_head() */
static bool data_ready;

/* reader, in process context: sleep until data_ready is true */
if (wait_event_interruptible(data_wq, READ_ONCE(data_ready)))
	return -ERESTARTSYS;			/* woken by a signal */

/* writer, e.g. an interrupt handler: set the condition, then wake */
WRITE_ONCE(data_ready, true);
wake_up_interruptible(&data_wq);
```

The variants pick the sleep state and extras: `wait_event()` (uninterruptible), `wait_event_interruptible()`, `wait_event_killable()`, `wait_event_timeout()`, `wait_event_idle()`. A real example: a `read()` on an empty pipe sleeps in `anon_pipe_read()` (`fs/pipe.c`) with `wait_event_interruptible_exclusive(pipe->rd_wait, pipe_readable(pipe))`, and the writer wakes it with `wake_up_interruptible_sync_poll(&pipe->rd_wait, ...)`.

## Inside wait_event()

Underneath, the macro expands to a loop like this one (from `___wait_event()`, simplified). You can write it by hand when the condition needs locks or other work:

```c
DEFINE_WAIT(wait);			/* an entry for current */
for (;;) {
	prepare_to_wait(&wq, &wait, TASK_INTERRUPTIBLE);
	if (condition)
		break;
	if (signal_pending(current))
		break;			/* caller returns -ERESTARTSYS */
	schedule();
}
finish_wait(&wq, &wait);
```

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 300" role="img" aria-label="The sleeper calls prepare_to_wait, which adds it to the wait queue and sets its state. It checks the condition: if true it calls finish_wait and continues. If false it calls schedule and leaves the CPU. Meanwhile the waker sets the condition, calls wake_up on the queue, which calls try_to_wake_up, which puts the task back on a run queue with enqueue_task. Once the sleeper is picked, schedule returns and it loops back to prepare_to_wait and checks again.">
    <defs><marker id="wake-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M210 50V88" marker-end="url(#wake-head)" />
    <path class="edge" d="M210 130V168" marker-end="url(#wake-head)" />
    <path class="edge" d="M210 210V248" marker-end="url(#wake-head)" />
    <path class="edge" d="M320 110H358" marker-end="url(#wake-head)" />
    <path class="edge" d="M100 270H72V30H98" marker-end="url(#wake-head)" />
    <path class="edge" d="M639 50V88" marker-end="url(#wake-head)" />
    <path class="edge" d="M639 130V168" marker-end="url(#wake-head)" />
    <path class="edge" d="M639 210V248" marker-end="url(#wake-head)" />
    <path class="edge" d="M540 270H322" marker-end="url(#wake-head)" />
    <text class="edge-label" x="339" y="100">true</text>
    <text class="edge-label" x="240" y="154">false</text>
    <text class="edge-label" x="431" y="260">runnable again</text>
    <text class="edge-label" x="36" y="132">picked:</text>
    <text class="edge-label" x="36" y="150">check</text>
    <text class="edge-label" x="36" y="168">again</text>
    <g class="node node--proc"><rect x="100" y="10" width="220" height="40" rx="8" /><text x="210" y="30">prepare_to_wait()</text></g>
    <g class="node node--proc"><rect x="100" y="90" width="220" height="40" rx="8" /><text x="210" y="110">condition?</text></g>
    <g class="node node--proc"><rect x="100" y="170" width="220" height="40" rx="8" /><text x="210" y="190">schedule()</text></g>
    <g class="node node--muted"><rect x="100" y="250" width="220" height="40" rx="8" /><text x="210" y="270">asleep, off CPU</text></g>
    <g class="node node--ok"><rect x="360" y="90" width="150" height="40" rx="8" /><text x="435" y="110">finish_wait()</text></g>
    <g class="node node--call"><rect x="540" y="10" width="198" height="40" rx="8" /><text x="639" y="30">condition = true</text></g>
    <g class="node node--call"><rect x="540" y="90" width="198" height="40" rx="8" /><text x="639" y="110">wake_up(&amp;wq)</text></g>
    <g class="node node--call"><rect x="540" y="170" width="198" height="40" rx="8" /><text x="639" y="190">try_to_wake_up()</text></g>
    <g class="node node--call"><rect x="540" y="250" width="198" height="40" rx="8" /><text x="639" y="270">enqueue_task()</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>the sleeping task <span class="flow-key flow-key--call"></span>the waker</figcaption>
</figure>

| Step | Why |
|---|---|
| `prepare_to_wait()` | adds the entry to the queue (if not already there) and sets the state, under the queue's lock |
| check the condition *after* that | if the event happened in between, you see it and don't sleep |
| `schedule()` | gives up the CPU. If a wake-up arrived after the check, the state is already `TASK_RUNNING` again and `schedule()` returns at once: no lost wake-up |
| loop | a wake-up only means "look again": the condition may be false (a signal, another waiter took the data). Wake-ups can be spurious |
| `finish_wait()` | sets `TASK_RUNNING` and removes the entry |

The book also calls `add_wait_queue()` before the loop; `prepare_to_wait()` already adds the entry, so that call isn't needed.

## Waking up

`wake_up()` takes the queue's lock and calls each entry's `func`. For entries made by `DEFINE_WAIT()` that is `autoremove_wake_function()`, which calls `try_to_wake_up()` and removes the entry. Waiters added as **exclusive** (`prepare_to_wait_exclusive()`, the `_exclusive` macros) are woken one at a time, so a single event doesn't wake a herd of tasks that would fight over it.

`try_to_wake_up()` (`kernel/sched/core.c`) does the real work:

1. Check the task's state matches the wake-up (`wake_up_interruptible()` doesn't wake a `D` task).
2. If the task is still on a run queue (it hasn't finished switching out, or it's a delayed dequeue in the fair class), just set it `TASK_RUNNING`. Done.
3. Otherwise pick a CPU for it with `select_task_rq()`, preferring an idle CPU that shares a cache with the old one.
4. `ttwu_do_activate()`: `activate_task()` calls the class's `enqueue_task()`, then `wakeup_preempt()` asks whether the woken task should preempt the running one. If yes, that task gets its need-resched flag set.
5. Set the state to `TASK_RUNNING`.

It never calls `schedule()` itself; the book's figure suggests it does. The actual switch happens later, at the next point where the CPU checks the flag.

## Try it

A `cat` reading from an empty pipe sleeps in `anon_pipe_read()`. `wchan` shows where; `/proc/PID/stack` (root) shows how it got there:

```
$ sleep 600 | cat &
$ ps -o pid,stat,wchan:20,comm -C cat
    PID STAT WCHAN                COMMAND
   5120 S    anon_pipe_read       cat
$ sudo cat /proc/5120/stack
[<0>] anon_pipe_read+0x2a5/0x480
[<0>] vfs_read+0x2f9/0x3b0
[<0>] ksys_read+0x6f/0xf0
[<0>] do_syscall_64+0x82/0x190
[<0>] entry_SYSCALL_64_after_hwframe+0x76/0x7e
```

A loop that sleeps 0.1 s at a time makes about 10 voluntary switches per second and almost no involuntary ones:

```
$ bash -c 'while :; do sleep 0.1; done' &
[2] 5133
$ grep ctxt /proc/5133/status; sleep 1; grep ctxt /proc/5133/status
voluntary_ctxt_switches:	11
nonvoluntary_ctxt_switches:	0
voluntary_ctxt_switches:	21
nonvoluntary_ctxt_switches:	0
```

> **Key idea:** a task sleeps by joining a wait queue, setting its state, re-checking its condition and calling `schedule()`; the waker sets the condition and calls `wake_up()`, which puts the task back on a run queue with `try_to_wake_up()`. Always sleep in a loop: a wake-up only means "check again".
