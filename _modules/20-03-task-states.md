---
title: "Task states"
order: 3
level: processes
summary: "Every state a task can be in, how a task puts itself to sleep safely, and how each state shows up as a ps letter."
topics: ["__state", "TASK_KILLABLE", "set_current_state()", "ps STAT"]
takeaways:
  - "`__state` says whether a task can run and what it waits for; `exit_state` tracks death (`Z` zombie, `X` dead)."
  - "`S` wakes on any signal, `D` ignores signals and counts in load average, and `TASK_KILLABLE` is `D` that a fatal signal can wake."
  - "`TASK_IDLE` is `D` without the load: idle kernel threads such as `kworker` show as `I`."
  - "A task sleeps by setting its state first, then checking the condition, then calling `schedule()`; the reverse loses wake-ups."
  - "Only the first letter of `ps` `STAT` is the kernel state; `s`, `l`, `<`, `N` and `+` are added by `ps`."
---

## Two state fields

Part I showed the `STAT` column of `ps` (see [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %})), and [Kernel subsystems]({{ site.baseurl }}{% link _perf/03-03-kernel-subsystems.md %}) the life cycle a performance engineer cares about. Here is where those letters come from.

A task's condition is stored in two fields of `task_struct`, with constants in `include/linux/sched.h`:

- `__state`: can it run, and if not, what is it waiting for?
- `exit_state`: has it died, and has someone collected it yet?

Most states are single bits, so a task can be in a combination, and wake-up code can test for a whole group at once.

| Constant | `ps` | Meaning |
|---|---|---|
| `TASK_RUNNING` | `R` | runnable: on a CPU now, or waiting in a run queue. `ps` can't tell the two apart |
| `TASK_INTERRUPTIBLE` | `S` | asleep until an event **or any signal** |
| `TASK_UNINTERRUPTIBLE` | `D` | asleep until the event; signals wait. Counts in the load average |
| `TASK_KILLABLE` | `D` | like `D`, but a fatal signal (`SIGKILL`) still wakes it |
| `TASK_IDLE` | `I` | like `D`, but not counted in the load average. Idle kernel threads such as `kworker` |
| `__TASK_STOPPED` | `T` | stopped by `SIGSTOP`, `SIGTSTP` (`Ctrl-Z`), `SIGTTIN` or `SIGTTOU` |
| `__TASK_TRACED` | `t` | stopped by a debugger through `ptrace` |
| `TASK_PARKED` | `P` | a per-CPU kernel thread put aside, e.g. while its CPU goes offline |
| `EXIT_ZOMBIE` | `Z` | dead, waiting for the parent to read its exit status |
| `EXIT_DEAD` | `X` | being freed; you almost never catch it |

A few more exist only for the kernel's own bookkeeping and never reach `ps` under their own name: `TASK_NEW` (being created by fork), `TASK_WAKING` (in the middle of a wake-up), `TASK_DEAD` (the last switch away from an exited task), `TASK_FROZEN` (frozen for suspend, shown as `D`) and `TASK_RTLOCK_WAIT` (waiting on a lock under `PREEMPT_RT`, also shown as `D`).

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 260" role="img" aria-label="A new task becomes runnable. The scheduler moves it from runnable to on-CPU and preemption moves it back. On the CPU it can go to sleep in state S, D or I, and a wake-up makes it runnable again. SIGSTOP moves it to stopped, SIGCONT back to runnable. When it exits it becomes a zombie, and when the parent waits for it, it is dead and freed.">
    <defs><marker id="proc-st-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H168" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M320 32H408" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M410 48H322" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M460 60V140H342" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M230 120V62" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M520 60V220H342" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M170 230H135V52H168" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M560 40H618" marker-end="url(#proc-st-head)" />
    <path class="edge" d="M679 60V198" marker-end="url(#proc-st-head)" />
    <text class="edge-label" x="145" y="30">fork</text>
    <text class="edge-label" x="364" y="22">schedule</text>
    <text class="edge-label" x="364" y="66">preempt</text>
    <text class="edge-label" x="400" y="132">wait</text>
    <text class="edge-label" x="196" y="95">wake up</text>
    <text class="edge-label" x="430" y="212">SIGSTOP</text>
    <text class="edge-label" x="96" y="150">SIGCONT</text>
    <text class="edge-label" x="589" y="30">exit</text>
    <text class="edge-label" x="712" y="134">wait4</text>
    <g class="node node--muted"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">new</text></g>
    <g class="node node--proc"><rect x="170" y="20" width="150" height="40" rx="8" /><text x="245" y="40">R runnable</text></g>
    <g class="node node--ok"><rect x="410" y="20" width="150" height="40" rx="8" /><text x="485" y="40">R on CPU</text></g>
    <g class="node node--muted"><rect x="620" y="20" width="118" height="40" rx="8" /><text x="679" y="40">Z zombie</text></g>
    <g class="node node--call"><rect x="170" y="120" width="170" height="40" rx="8" /><text x="255" y="140">S/D/I sleep</text></g>
    <g class="node node--call"><rect x="170" y="200" width="170" height="40" rx="8" /><text x="255" y="220">T stopped</text></g>
    <g class="node node--muted"><rect x="620" y="200" width="118" height="40" rx="8" /><text x="679" y="220">X dead</text></g>
  </svg>
  <figcaption>The main transitions; only the on-CPU task can put itself to sleep or exit</figcaption>
</figure>

## Changing state

The book's `task->state` field is now `__state`, an `unsigned int`. The underscores say "don't touch directly": readers use `READ_ONCE(p->__state)` or helpers like `task_is_running(p)`. The book's `set_task_state()` is gone, because only a task itself may put itself to sleep. What remains:

| Macro | What it does |
|---|---|
| `set_current_state(s)` | writes `current->__state` and adds a full memory barrier |
| `__set_current_state(s)` | the same without the barrier; fine for going back to `TASK_RUNNING` |
| `set_special_state(s)` | for stopped, traced and dead, which must not race with a normal wake-up |

Going to sleep is always the same loop. Here it is simplified; the `wait_event*()` macros in `include/linux/wait.h` wrap it for you:

```c
/* the classic sleep loop (simplified; the wait-queue calls are left out) */
for (;;) {
        set_current_state(TASK_INTERRUPTIBLE);  /* 1. announce: about to sleep */
        if (condition)                          /* 2. then check */
                break;
        if (signal_pending(current))
                return -ERESTARTSYS;            /* a signal woke us */
        schedule();                             /* 3. really sleep */
}
__set_current_state(TASK_RUNNING);
```

The order matters. The waker first sets `condition`, then calls `wake_up_process()`, which sets the task back to `TASK_RUNNING` if its state matches. If the task checked `condition` *before* announcing its state, a wake-up that came in between would be lost and the task could sleep forever. The barrier in `set_current_state()` keeps the CPU from reordering steps 1 and 2.

## Choosing a sleep

| Sleep | Use when | Cost of getting it wrong |
|---|---|---|
| `TASK_INTERRUPTIBLE` | waiting for something that may never come: input, a socket, a timer | the code must handle being woken early by a signal |
| `TASK_UNINTERRUPTIBLE` | the wait is short and must finish, e.g. a disk read the kernel itself started | a stuck device makes an unkillable `D` process, and raises the load average |
| `TASK_KILLABLE` | the code can clean up after a fatal signal but not after any signal | none: you can always `kill -9` it |
| `TASK_IDLE` | a kernel thread waiting for work | none: it doesn't count as load |

`TASK_KILLABLE` and `TASK_IDLE` are newer than the book's five states, and both are built from flags: `TASK_KILLABLE` is `TASK_UNINTERRUPTIBLE | TASK_WAKEKILL`, `TASK_IDLE` is `TASK_UNINTERRUPTIBLE | TASK_NOLOAD`. More and more waits use killable sleeps instead of plain `D`, so fewer processes are truly unkillable. [Load and hardware]({{ site.baseurl }}{% link _perf/16-02-load-and-hardware.md %}) shows why `D` tasks confuse the Linux load average.

## Process context

When a process makes a system call or takes a fault, the kernel runs on its behalf: **process context**. `current` points to that process, and the code may sleep, because there is a task to put to sleep. In interrupt context it may not. [Kernel at work]({{ site.baseurl }}{% link _modules/18-03-kernel-at-work.md %}) covers the three contexts; for this module, remember that every state change above happens in process context, by the task itself.

## Try it

`ps` reads the letter from `/proc/PID/stat` and `/proc/PID/status`, which turn the state bits into a letter in `fs/proc/array.c`. A sleeping `sleep`, and the kernel function it sleeps in (`WCHAN`):

```
$ sleep 100 &
[1] 7311
$ ps -o pid,stat,wchan:20,comm -p 7311
    PID STAT WCHAN                COMMAND
   7311 S    hrtimer_nanosleep    sleep
```

Stop it and continue it:

```
$ kill -STOP 7311; ps -o pid,stat,comm -p 7311
    PID STAT COMMAND
   7311 T    sleep
$ kill -CONT 7311; grep State /proc/7311/status
State:	S (sleeping)
```

Count the processes on the system by state. On an idle machine almost everything sleeps; the many `I` tasks are idle kernel threads:

```
$ ps -eo stat= | cut -c1 | sort | uniq -c
    127 I
      3 R
    155 S
```

> **Note:** the extra letters after the first in `ps`'s `STAT` (`s` session leader, `l` multithreaded, `<` high priority, `N` low priority, `+` foreground) are added by `ps` from other fields. Only the first letter is the kernel's task state.

> **Key idea:** `__state` says whether a task can run and what it waits for; `exit_state` tracks death. A task sleeps by setting its own state *before* checking its condition, then calling `schedule()`; prefer killable or interruptible sleeps so it can still be killed.
