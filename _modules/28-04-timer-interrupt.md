---
title: "Timer interrupt"
order: 4
level: timers
summary: "What runs on every tick: the tick handler, update_process_times(), the scheduler tick, the timer softirq, and who updates jiffies."
topics: ["tick_handle_periodic()", "update_process_times()", "tick_nohz_handler()", "TIMER_SOFTIRQ"]
takeaways:
  - "On each tick one CPU, `tick_do_timer_cpu`, advances `jiffies_64` and the wall clock."
  - "Every CPU calls `update_process_times()` to charge CPU time, run the scheduler tick, RCU and POSIX CPU timers."
  - "`run_local_timers()` only raises `TIMER_SOFTIRQ` when a timer is due."
  - "Timer callbacks run in the softirq afterwards, in interrupt context, so they must not sleep."
  - "In the usual setup the tick is an `hrtimer` that re-arms itself every `1/HZ` and stops when the CPU idles."
---

## One interrupt, several jobs

On each tick, the clock event device raises an interrupt, and its handler (the `event_handler` field in `struct clock_event_device`) runs. Which handler is installed depends on the mode:

| Mode | Handler | File |
|---|---|---|
| plain periodic tick, no tickless, no high resolution | `tick_handle_periodic()` | `kernel/time/tick-common.c` |
| tickless with low-resolution timers | `tick_nohz_lowres_handler()`, which calls `tick_nohz_handler()` | `kernel/time/tick-sched.c` |
| tickless with high-resolution timers (the usual case) | the tick is an `hrtimer` (`sched_timer` in `struct tick_sched`) whose callback is `tick_nohz_handler()` | `kernel/time/tick-sched.c` |

The book has one function, `timer_interrupt()`, that does the whole job. Today the work is the same, but it is spread over these generic handlers so that every architecture shares them. In the usual setup the tick is just an hrtimer that re-arms itself every `1/HZ` seconds, and that stops being re-armed when the CPU goes idle.

## Two parts: global and local

The work splits into one job done by one CPU, and a set of jobs every CPU does for itself.

**Global, one CPU only.** The CPU named in `tick_do_timer_cpu` advances the global clock: it adds to `jiffies_64` and updates the wall time (`update_wall_time()`). The periodic handler does it through `do_timer()`; the tickless handler calls `tick_do_update_jiffies64()`, which adds as many ticks as were missed. A CPU that wakes from a long idle also calls it to catch up. It first checks the time without a lock, so most callers return at once.

**Local, every CPU.** Each CPU calls `update_process_times()` in `kernel/time/timer.c`. Its body is short:

```c
/* simplified from update_process_times() */
account_process_tick(p, user_tick);  /* charge this tick to user or system time */
run_local_timers();                  /* raise TIMER_SOFTIRQ if a timer is due */
rcu_sched_clock_irq(user_tick);      /* RCU: note a quiescent state */
sched_tick();                        /* scheduler: update_curr, maybe set need_resched */
run_posix_cpu_timers();              /* RLIMIT_CPU and POSIX CPU-time timers */
```

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 330" role="img" aria-label="The clock event device raises an interrupt, which calls the tick handler. If this CPU is the tick_do_timer_cpu it first advances jiffies and the wall time. Then every CPU runs update_process_times, which does account_process_tick, run_local_timers which may raise the timer softirq, sched_tick and RCU. When the interrupt returns, the timer softirq runs the expired timers.">
    <defs><marker id="timers-irq-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 50V78" marker-end="url(#timers-irq-head)" />
    <path class="edge" d="M181 120V148" marker-end="url(#timers-irq-head)" />
    <path class="edge" d="M341 98H398" marker-end="url(#timers-irq-head)" />
        <path class="edge" d="M181 190V218" marker-end="url(#timers-irq-head)" />
    <path class="edge" d="M341 170H398" marker-end="url(#timers-irq-head)" />
    <text class="edge-label" x="370" y="74">one CPU</text>
    <g class="node node--muted"><rect x="1" y="10" width="340" height="40" rx="8" /><text x="181" y="30">timer interrupt (hardirq)</text></g>
    <g class="node node--call"><rect x="1" y="80" width="340" height="40" rx="8" /><text x="171" y="100">tick handler</text></g>
    <g class="node node--ok"><rect x="400" y="80" width="339" height="40" rx="8" /><text x="570" y="100">jiffies + wall time</text></g>
    <g class="node node--call"><rect x="1" y="150" width="340" height="40" rx="8" /><text x="181" y="170">update_process_times()</text></g>
    <g class="node node--proc"><rect x="400" y="150" width="339" height="140" rx="8" /><text x="570" y="180">account_process_tick</text><text x="570" y="212">sched_tick, RCU</text><text x="570" y="244">run_local_timers</text><text x="570" y="276">posix cpu timers</text></g>
    <g class="node node--call"><rect x="1" y="220" width="340" height="40" rx="8" /><text x="171" y="240">return from irq</text></g>
    <g class="node node--ok"><rect x="1" y="280" width="340" height="40" rx="8" /><text x="171" y="300">TIMER_SOFTIRQ: timers</text></g>
  </svg>
  <figcaption>The interrupt itself is short; expired timer callbacks run later, in the softirq</figcaption>
</figure>

## What each piece does

| Call | What it does |
|---|---|
| `account_process_tick()` | adds one tick to the task's user or system time (the book's `account_process_tick` was the same idea); with `NO_HZ_FULL` the kernel uses exact accounting instead |
| `sched_tick()` | calls the scheduling class's `task_tick`, which updates the task's runtime and may set `TIF_NEED_RESCHED` (see [Preemption]({{ site.baseurl }}{% link _modules/21-06-preemption.md %})) |
| `run_local_timers()` | looks at the CPU's timer wheel; if a timer is due, it raises `TIMER_SOFTIRQ` |
| `rcu_sched_clock_irq()` | tells RCU this CPU is alive and is not holding a read lock across the tick (see [RCU]({{ site.baseurl }}{% link _modules/27-11-rcu.md %})) |
| `run_posix_cpu_timers()` | checks CPU-time limits such as `RLIMIT_CPU` and `timer_create()` with a CPU clock |

Timer callbacks do not run in the hard interrupt. `run_timer_softirq()` runs them in the softirq right after, as described in [Softirqs]({{ site.baseurl }}{% link _modules/25-02-softirqs.md %}). That keeps the time with interrupts off short, and means timer callbacks run in [interrupt context]({{ site.baseurl }}{% link _modules/24-05-interrupt-context.md %}): they must not sleep.

> **Note:** the book updates `jiffies` and the clock on every CPU's tick. Today only one CPU does, and which one can change. On a `nohz_full` system that CPU is a housekeeping CPU.

## Try it

Count timer interrupts per CPU over one second (an idle box gives small numbers, a busy one gives about `HZ`):

```
$ grep -E 'LOC|arch_timer' /proc/interrupts; sleep 1; grep -E 'LOC|arch_timer' /proc/interrupts
LOC:  1829441  1730052  1905511  1812907   Local timer interrupts
LOC:  1829449  1730055  1905513  1812912   Local timer interrupts
```

See the tick handler registered per CPU, and whether that CPU's tick is stopped (root):

```
$ sudo grep -E 'cpu:|tick_nohz_handler|tick_stopped' /proc/timer_list | head -6
cpu: 0
 #0: <00000000e45f9fd2>, tick_nohz_handler, S:01
  .tick_stopped   : 1
cpu: 1
 #0: <00000000b3a19c04>, tick_nohz_handler, S:01
  .tick_stopped   : 1
```

Watch time being charged by ticks. The fields `utime` and `stime` of a busy process grow in whole ticks (`USER_HZ` units):

```
$ yes > /dev/null & sleep 2; awk '{print "utime", $14, "stime", $15}' /proc/$!/stat; kill $!
utime 198 stime 1
```

> **Key idea:** every tick runs a short interrupt handler: one CPU advances `jiffies` and the wall clock, and every CPU calls `update_process_times()` to account CPU time, drive the scheduler and RCU, and raise the timer softirq. The timer callbacks themselves run afterwards in that softirq.
