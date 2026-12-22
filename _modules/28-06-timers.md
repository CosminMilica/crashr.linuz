---
title: "Timers"
order: 6
level: timers
summary: "Run a function later: struct timer_list and the timer wheel, the timer_delete_sync() rules, and hrtimers when you need precision."
topics: ["timer_list", "mod_timer()", "timer_delete_sync()", "hrtimer"]
takeaways:
  - "A `timer_list` counts in jiffies, is cheap to arm and cancel, and suits timeouts that are usually cancelled."
  - "An `hrtimer` counts in nanoseconds and programs the clock device for that exact moment."
  - "Timer callbacks run in softirq: no sleeping and no mutexes."
  - "Cancel with `timer_delete_sync()` before freeing the object; use `timer_shutdown_sync()` at teardown so no re-arm sneaks in."
  - "Never call the `_sync` cancel while holding a lock the callback also takes: it deadlocks."
---

## Do this, but later

A **timer** runs a function at a time in the future, without any process waiting for it. Typical uses: a timeout for a request that may never be answered, a retry, or a periodic poll of a device. The kernel has two kinds, built for different jobs:

| | Timer wheel (`timer_list`) | `hrtimer` |
|---|---|---|
| Header | `include/linux/timer.h` | `include/linux/hrtimer.h` |
| Unit | jiffies | nanoseconds (`ktime_t`) |
| Precision | coarse: late by up to a fraction of the delay | as precise as the hardware |
| Cost | very cheap to arm and cancel | a little more |
| Typical use | timeouts that are usually cancelled | precise wake-ups, `nanosleep()`, the tick itself |

Both run the callback in [interrupt context]({{ site.baseurl }}{% link _modules/24-05-interrupt-context.md %}) (by default, a softirq): no sleeping, no taking a mutex.

## timer_list: set up, arm, cancel

The structure is small: when it fires (`expires`, in jiffies), what to call (`function`), and some `flags`. You normally embed it in your own object, set it up once, and arm it:

```c
/* simplified: a timeout inside a driver object */
struct my_dev { struct timer_list timeout; /* ... */ };

static void my_timeout(struct timer_list *t)
{
	struct my_dev *d = timer_container_of(d, t, timeout);
	/* runs in softirq: no sleeping */
}

timer_setup(&d->timeout, my_timeout, 0);        /* once, at init */
mod_timer(&d->timeout, jiffies + 2 * HZ);       /* arm or re-arm: two seconds */
timer_delete_sync(&d->timeout);                 /* before freeing d */
```

The book's `init_timer()` and `data` field are gone: the callback now receives the `timer_list` pointer and gets its object with `timer_container_of()` (named `from_timer()` in older kernels).

| Call | What it does |
|---|---|
| `timer_setup(timer, fn, flags)` | initialise; flags like `TIMER_DEFERRABLE` (may fire late on idle CPUs, to save power) or `TIMER_PINNED` |
| `mod_timer(timer, expires)` | set a new expiry and arm if needed; returns 1 if the timer was already pending. Safe to call from anywhere |
| `add_timer(timer)` | arm a timer whose `expires` you already wrote; it must not be pending |
| `timer_delete(timer)` | cancel; does not wait for a callback that is running right now |
| `timer_delete_sync(timer)` | cancel **and** wait until a running callback has finished |
| `timer_shutdown_sync(timer)` | like `timer_delete_sync()`, and the timer can never be armed again |

> **Note:** the book's `del_timer()` and `del_timer_sync()` no longer exist in the tree. They were renamed `timer_delete()` and `timer_delete_sync()`, with `timer_shutdown*()` added for tear-down.

## Why the _sync variant

On a multi-CPU system, the callback may be running on another CPU at the moment you cancel. `timer_delete()` returns while it still runs. If you then free the object, the callback uses freed memory. `timer_delete_sync()` waits for it, so after it returns you can free. Two rules:

- Do not call it while holding a lock the callback also takes: it waits for the callback, and the callback waits for the lock. Deadlock.
- A callback that re-arms itself can sneak in after the cancel. At teardown use `timer_shutdown_sync()`: any later `mod_timer()` is ignored.

## The timer wheel

Timers are stored in a **wheel** (`kernel/time/timer.c`): nine levels of 64 buckets each (eight when `HZ` is 100). Level 0 has one bucket per jiffy. Each level up is 8 times coarser and covers 8 times the range:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="The timer wheel has levels. Level 0 has buckets one jiffy wide and covers up to 63 jiffies. Level 1 has buckets 8 jiffies wide and covers up to 511. Level 2 has buckets 64 jiffies wide. Higher levels continue at 8 times the granularity. A timer goes to the level matching how far in the future it expires, so far-away timers fire with more slack.">
    <defs><marker id="timers-whl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="10" width="200" height="40" rx="8" /><text x="101" y="30">level 0: 1 ms</text></g>
    <g class="node node--call"><rect x="1" y="60" width="300" height="40" rx="8" /><text x="151" y="80">level 1: 8 ms</text></g>
    <g class="node node--call"><rect x="1" y="110" width="420" height="40" rx="8" /><text x="211" y="130">level 2: 64 ms</text></g>
    <g class="node node--proc"><rect x="1" y="160" width="560" height="40" rx="8" /><text x="281" y="180">level 3: 512 ms</text></g>
    <g class="node node--muted"><rect x="1" y="210" width="739" height="34" rx="8" /><text x="370" y="227">levels 4 to 8: up to about 12 days</text></g>
    <text class="edge-label" x="470" y="30">near: exact</text>
    <text class="edge-label" x="650" y="130">far: coarser, batched</text>
  </svg>
  <figcaption>Granularity per level at HZ=1000: the farther away, the more a timer may be delayed</figcaption>
</figure>

A timer lands in the level that fits its distance, and fires when that bucket's turn comes. That means a timer can run up to about 12.5 % late: a 10-second timeout may fire 10 to 11.25 seconds out. The design assumes most timers are timeouts, cancelled before they fire, so precision is wasted effort. The book's cascading (moving timers down to finer levels) has been removed, which makes arming and cancelling cheaper still.

Each CPU has its own wheel. Every tick, `run_local_timers()` checks the current bucket, and `run_timer_softirq()` runs the callbacks (see [The timer interrupt]({{ site.baseurl }}{% link _modules/28-04-timer-interrupt.md %})). A CPU that goes idle works out its next expiry and sleeps until then.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 130" role="img" aria-label="Life cycle of a timer. timer_setup initialises it, mod_timer arms it. When the expiry comes the timer softirq calls the callback, and the timer is idle again; the callback may call mod_timer to re-arm. Alternatively, timer_delete_sync cancels it and waits for a running callback.">
    <defs><marker id="timers-life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H198" marker-end="url(#timers-life-head)" />
    <path class="edge" d="M351 40H378" marker-end="url(#timers-life-head)" />
    <path class="edge" d="M531 40H558" marker-end="url(#timers-life-head)" />
    <path class="edge" d="M280 80V104H650V80" marker-end="url(#timers-life-head)" />
    <text class="edge-label" x="465" y="98">timer_delete_sync()</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">timer_setup</text></g>
    <g class="node node--call"><rect x="200" y="20" width="150" height="40" rx="8" /><text x="275" y="40">mod_timer</text></g>
    <g class="node node--muted"><rect x="380" y="20" width="150" height="40" rx="8" /><text x="455" y="40">pending</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="179" height="40" rx="8" /><text x="650" y="40">callback runs</text></g>
  </svg>
  <figcaption>A callback can arm the timer again; delete_sync stops it and waits</figcaption>
</figure>

## hrtimer: when jiffies are too coarse

An `hrtimer` is armed with a `ktime_t`, and a clock event device is programmed for exactly that moment. Timers sit in a per-CPU, per-clock red-black tree. The callback returns whether to repeat:

```c
/* simplified */
static enum hrtimer_restart my_fn(struct hrtimer *t)
{
	return HRTIMER_NORESTART;               /* or HRTIMER_RESTART after hrtimer_forward_now() */
}

hrtimer_setup(&d->ht, my_fn, CLOCK_MONOTONIC, HRTIMER_MODE_REL);
hrtimer_start(&d->ht, ms_to_ktime(5), HRTIMER_MODE_REL);   /* 5 ms from now */
hrtimer_cancel(&d->ht);                                    /* waits for a running callback */
```

The book's `hrtimer_init()` is replaced in newer kernels by `hrtimer_setup()`, which also takes the callback. `HRTIMER_MODE_REL` means relative to now; `HRTIMER_MODE_ABS` means a fixed point on that clock.

## Try it

How many timers are pending, and which handlers are armed? (root):

```
$ sudo grep -c 'tick_nohz_handler' /proc/timer_list
4
$ sudo grep -E '^ #[0-9]+:' /proc/timer_list | head -3
 #0: <00000000e45f9fd2>, tick_nohz_handler, S:01
 #1: <0000000067fa1b8c>, hrtimer_wakeup, S:01
```

The `hrtimer_wakeup` line is a task sleeping in `nanosleep()` or a similar call. Count hrtimer expiries per second with `bpftrace`:

```
$ sudo bpftrace -e 'tracepoint:timer:hrtimer_expire_entry { @[args.function] = count(); } interval:s:1 { exit(); }'
@[tick_nohz_handler]: 12
@[hrtimer_wakeup]: 31
```

> **Key idea:** use a `timer_list` for cheap, coarse timeouts that are usually cancelled, and an `hrtimer` when you need nanosecond precision. Always cancel with `timer_delete_sync()` (or `timer_shutdown_sync()` at teardown) before freeing the object the callback uses.
