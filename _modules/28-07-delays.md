---
title: "Delays"
order: 7
level: timers
summary: "Waiting a short time in kernel code: udelay() busy-waits, msleep() and usleep_range() sleep, fsleep() chooses, schedule_timeout() is the base."
topics: ["udelay()", "usleep_range()", "msleep()", "fsleep()"]
takeaways:
  - "Busy-waiting (`ndelay()`, `udelay()`, `mdelay()`) works anywhere, even with interrupts off, but burns the CPU the whole time."
  - "Sleep whenever you may: `fsleep()` when unsure, `usleep_range()` for short waits, `msleep()` for many ticks."
  - "`usleep_range()` lets the kernel merge your wake-up with a nearby timer, so make the range as wide as the hardware allows."
  - "`msleep()` rides the timer wheel and can be up to 12.5 % late."
  - "Sleeping in atomic context triggers `BUG: scheduling while atomic`; waiting for an event calls for a completion, not a delay."
---

## Why a delay at all

Drivers often have to wait: the hardware needs 50 microseconds after a reset, or a register settles after 2 ms. Timers do not fit here, since the code wants to carry on in the same function after the wait. The kernel offers two very different ways to wait, and picking wrongly is a classic driver bug.

| Way | What the CPU does | Context |
|---|---|---|
| **busy-wait** | spins in a loop until the time is over | any, including interrupt handlers and under a spin lock |
| **sleep** | the task is taken off the CPU; a timer wakes it | process context only, no spin lock held |

## Busy-wait: the *delay() family

`include/linux/delay.h` and `include/asm-generic/delay.h` declare the three:

| Function | Unit | Note |
|---|---|---|
| `ndelay(n)` | nanoseconds | only as precise as the hardware loop allows |
| `udelay(n)` | microseconds | the basic one |
| `mdelay(n)` | milliseconds | a loop of `udelay()`; avoid |

The kernel counts CPU cycles for the delay (using a calibrated loop, or the timer counter on many platforms), so it works with interrupts off and in atomic context. It may also return a little early, so ask for slightly more than the minimum you need. These calls burn the CPU for the whole time and nothing else runs on that CPU (except interrupts). Keep them to a few microseconds, with `mdelay()` as a last resort. Very large constants make the build fail on purpose: a compile-time check (`__bad_udelay()`) rejects them.

The book's `jiffies`-based busy loop (`while (time_before(jiffies, delay)) cond_resched();`) works, but a sleep is nearly always better.

## Sleeping: msleep(), usleep_range(), fsleep()

When you may sleep, sleep. The CPU is free for other tasks while you wait:

| Function | Based on | Precision | Use for |
|---|---|---|---|
| `msleep(ms)` | timer wheel (jiffies) | up to 12.5 % late; a short sleep can be up to a jiffy late | waits of several ticks or more |
| `msleep_interruptible(ms)` | same | returns early on a signal; returns the ms left | waits a user may interrupt |
| `ssleep(s)` | `msleep()` | same | whole seconds |
| `usleep_range(min, max)` | hrtimer | wakes somewhere between `min` and `max` microseconds | about 10 us up to a few ms |
| `fsleep(us)` | picks one of the above | at most 25 % slack | when you are not sure |

`usleep_range()` is the best tool for short waits because the range lets the kernel merge your wake-up with another timer that fires nearby, saving a separate interrupt. Make the range as wide as the hardware tolerates.

`fsleep()` removes the thinking. It decides like this:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="fsleep chooses by duration. Up to 10 microseconds it calls udelay, a busy-wait. For durations under four ticks, where msleep would be too coarse, it calls usleep_range with 25 percent slack. For longer durations it calls msleep.">
    <defs><marker id="timers-fsl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 100H238" marker-end="url(#timers-fsl-head)" />
    <path class="edge" d="M451 60C480 60 480 40 508 40" marker-end="url(#timers-fsl-head)" />
    <path class="edge" d="M451 100H508" marker-end="url(#timers-fsl-head)" />
    <path class="edge" d="M451 140C480 140 480 160 508 160" marker-end="url(#timers-fsl-head)" />
    <text class="edge-label" x="476" y="30">&#8804; 10 us</text>
    <text class="edge-label" x="565" y="82">short (under 4 ticks)</text>
    <text class="edge-label" x="478" y="176">longer</text>
    <g class="node node--call"><rect x="1" y="80" width="170" height="40" rx="8" /><text x="86" y="100">fsleep(us)</text></g>
    <g class="node node--muted"><rect x="240" y="80" width="211" height="40" rx="8" /><text x="345" y="100">how long?</text></g>
    <g class="node node--muted"><rect x="510" y="25" width="229" height="30" rx="8" /><text x="625" y="40">udelay(us)</text></g>
    <g class="node node--ok"><rect x="510" y="95" width="229" height="30" rx="8" /><text x="625" y="110">usleep_range(us, +25%)</text></g>
    <g class="node node--ok"><rect x="510" y="145" width="229" height="30" rx="8" /><text x="625" y="160">msleep(ms)</text></g>
  </svg>
  <figcaption>busy-wait for tiny waits, hrtimer for short ones, timer wheel for long ones</figcaption>
</figure>

## Underneath: schedule_timeout()

All sleeps end up in one function, `schedule_timeout()` in `kernel/time/sleep_timeout.c`. You first set the task state, then call it with a timeout **in jiffies**. It arms a timer, calls `schedule()`, and the timer's callback wakes the task. If something else wakes the task first, it returns the jiffies still left:

```c
/* simplified; msleep() does exactly this */
set_current_state(TASK_UNINTERRUPTIBLE);   /* or TASK_INTERRUPTIBLE */
timeout = schedule_timeout(msecs_to_jiffies(ms));
```

Convenience wrappers exist for the usual states: `schedule_timeout_interruptible()`, `_killable()`, `_uninterruptible()` and `_idle()`. See [Sleep and wake]({{ site.baseurl }}{% link _modules/21-05-sleep-and-wake.md %}) for what the state does. The book has `schedule_timeout()` as the main tool; today you reach for `msleep()` or `fsleep()` first.

## Which one?

The kernel's own guide is `Documentation/timers/delay_sleep_functions.rst`. The book's `timers-howto.rst` no longer exists. The advice there, in a table:

| Situation | Use |
|---|---|
| atomic context (irq handler, spin lock held) | `ndelay()` / `udelay()`, as short as possible |
| process context, not sure | `fsleep()` |
| process context, long (many ticks) | `msleep()` |
| process context, microseconds to a few ms | `usleep_range()` |
| must stop on a signal | `msleep_interruptible()` |
| waiting for an event, not a time | not a delay: a completion or wait queue |

> **Note:** a busy-wait is the only choice with interrupts disabled, and the wrong choice nearly everywhere else. Sleeping in atomic context triggers `BUG: scheduling while atomic`.

## Try it

Measure what a sleep really costs from user space. `strace -T` shows `nanosleep` taking longer than asked, because the wake-up and the scheduling take time:

```
$ strace -T -e trace=clock_nanosleep python3 -c 'import time; time.sleep(0.001)' 2>&1 | grep nanosleep
clock_nanosleep(CLOCK_REALTIME, 0, {tv_sec=0, tv_nsec=1000000}, NULL) = 0 <0.001094>
```

The kernel's `nanosleep` path is an hrtimer (`hrtimer_nanosleep()`), so it is accurate to tens of microseconds, even at low `HZ`. Compare with the timer slack of your shell, which the kernel adds to non-realtime tasks to batch wake-ups (50 microseconds by default):

```
$ cat /proc/self/timerslack_ns
50000
```

> **Key idea:** busy-wait with `udelay()` only when you cannot sleep, and keep it tiny. Otherwise sleep: `fsleep()` when unsure, `usleep_range()` for short precise waits, `msleep()` for long ones.
