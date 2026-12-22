---
title: "The tick"
order: 1
level: timers
summary: "The kernel's heartbeat: what HZ means, why 1000 is not always better, and how tickless kernels stop the tick on idle CPUs."
topics: ["HZ", "tick", "NO_HZ_IDLE", "NO_HZ_FULL"]
takeaways:
  - "The tick fires `HZ` times per second per CPU; one tick is one jiffy, `1/HZ` seconds."
  - "A higher `HZ` gives finer scheduling and timeouts but more interrupt overhead; a lower one saves power."
  - "`CONFIG_NO_HZ_IDLE` is the default: an idle CPU stops its tick and wakes at the next timer."
  - "`nohz_full=` on the boot line lets chosen CPUs running one task drop the tick, but at least one housekeeping CPU keeps it."
  - "Tickless means no periodic timer interrupts, not no timer interrupts at all."
---

## A heartbeat for the kernel

The kernel needs a regular beat. Something has to charge CPU time to the running task, check whether its slice is over, run due timers and keep the clock moving. The beat is the **tick**: a timer interrupt that fires `HZ` times per second on each CPU. The time between two ticks is one **jiffy**, `1/HZ` seconds.

`HZ` is not fixed. You pick it when you configure the kernel (`kernel/Kconfig.hz`):

| Option | `HZ` | One tick is |
|---|---|---|
| `CONFIG_HZ_100` | 100 | 10 ms |
| `CONFIG_HZ_250` | 250 (the Kconfig default) | 4 ms |
| `CONFIG_HZ_300` | 300 | 3.33 ms |
| `CONFIG_HZ_1000` | 1000 | 1 ms |

The book describes a fixed value per architecture, 100 on x86 at the time. Today it is a menu, and distributions choose: many desktop and cloud kernels use 1000, others 250.

## What a higher HZ buys and costs

| Higher `HZ` | Lower `HZ` |
|---|---|
| scheduler decisions every 1 ms: better response for interactive work | fewer interrupts: less overhead, less cache pollution |
| timeouts based on jiffies are more precise | idle CPUs and laptops use less power |
| more time spent in tick code on every busy CPU | scheduling slices and timeouts are coarser |

On a busy machine, 1000 ticks a second is a small but real tax. On a quiet one it used to be worse: an idle CPU woke up 1000 times a second just to find nothing to do. That is why the idle part of the story changed.

## The tick on an idle CPU

A **periodic tick** fires always, even on a CPU with nothing to run. Today that is the exception. The default is `CONFIG_NO_HZ_IDLE` (`kernel/time/Kconfig`): when a CPU goes idle, the kernel looks at its next timer, stops the tick and programs a single wake-up at that time (or none at all, if nothing is pending). An interrupt from any device wakes the CPU sooner. The book mentions a tickless option as a late addition; today it is the normal mode.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 220" role="img" aria-label="Two timelines of one CPU. With a periodic tick, a tick fires at regular intervals during both the busy and the idle period. With NO_HZ_IDLE, ticks fire only while the CPU is busy; during the idle period there are none until a device interrupt or the next timer wakes the CPU, after which ticks resume.">
    <defs><marker id="timers-tick-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="370" y="16">periodic tick</text>
    <g class="node node--proc"><rect x="1" y="26" width="300" height="30" rx="6" /><text x="151" y="41">busy</text></g>
    <g class="node node--muted"><rect x="303" y="26" width="300" height="30" rx="6" /><text x="453" y="41">idle</text></g>
    <g class="node node--proc"><rect x="605" y="26" width="134" height="30" rx="6" /><text x="672" y="41">busy</text></g>
    <g class="node node--call">
      <rect x="21" y="66" width="8" height="26" /><rect x="81" y="66" width="8" height="26" /><rect x="141" y="66" width="8" height="26" /><rect x="201" y="66" width="8" height="26" /><rect x="261" y="66" width="8" height="26" />
      <rect x="321" y="66" width="8" height="26" /><rect x="381" y="66" width="8" height="26" /><rect x="441" y="66" width="8" height="26" /><rect x="501" y="66" width="8" height="26" /><rect x="561" y="66" width="8" height="26" />
      <rect x="621" y="66" width="8" height="26" /><rect x="681" y="66" width="8" height="26" />
    </g>
    <text class="edge-label" x="370" y="126">NO_HZ_IDLE</text>
    <g class="node node--proc"><rect x="1" y="136" width="300" height="30" rx="6" /><text x="151" y="151">busy</text></g>
    <g class="node node--muted"><rect x="303" y="136" width="300" height="30" rx="6" /><text x="453" y="151">idle, tick stopped</text></g>
    <g class="node node--proc"><rect x="605" y="136" width="134" height="30" rx="6" /><text x="672" y="151">busy</text></g>
    <g class="node node--call">
      <rect x="21" y="176" width="8" height="26" /><rect x="81" y="176" width="8" height="26" /><rect x="141" y="176" width="8" height="26" /><rect x="201" y="176" width="8" height="26" /><rect x="261" y="176" width="8" height="26" />
      <rect x="621" y="176" width="8" height="26" /><rect x="681" y="176" width="8" height="26" />
    </g>
    <g class="node node--ok"><rect x="574" y="176" width="10" height="26" /></g>
    <text class="edge-label" x="450" y="196">wake-up (irq or timer)</text>
  </svg>
  <figcaption><span class="flow-key flow-key--call"></span>tick <span class="flow-key flow-key--proc"></span>busy: with NO_HZ_IDLE the idle stretch has no ticks at all</figcaption>
</figure>

The savings are large. An idle CPU can now sleep in a deep power state for seconds, not microseconds. The kernel code for this is in `kernel/time/tick-sched.c`: `tick_nohz_idle_stop_tick()` when the idle task starts, `tick_nohz_idle_exit()` when it ends.

## Stopping the tick while busy

`CONFIG_NO_HZ_FULL` goes further: a CPU that runs **one** task can drop the tick even while it computes. This suits workloads that cannot afford interruptions, such as packet processing or real-time loops. Two conditions:

- You choose the CPUs at boot with `nohz_full=` (for example `nohz_full=2-5`). Without it, a `NO_HZ_FULL` kernel behaves like `NO_HZ_IDLE`.
- At least one CPU keeps the tick (the housekeeping CPUs). They do the timekeeping, RCU callbacks and other background jobs for the rest.

The tick comes back as soon as a second task becomes runnable on that CPU. The price is extra work on every entry to and exit from user space, because the kernel must track user time without a tick. `Documentation/timers/no_hz.rst` lists all the caveats.

> **Note:** "tickless" does not mean "no timer interrupts". It means no *periodic* ones. Timers, device interrupts and rescheduling still interrupt the CPU when they must.

## Try it

Read the configuration your kernel was built with. The file is `/boot/config-$(uname -r)` on most distributions, or `/proc/config.gz`:

```
$ zcat /proc/config.gz | grep -E '^CONFIG_(HZ|NO_HZ)'
CONFIG_NO_HZ_COMMON=y
CONFIG_NO_HZ_IDLE=y
CONFIG_NO_HZ=y
CONFIG_HZ_1000=y
CONFIG_HZ=1000
```

Count timer interrupts on an idle machine. The per-CPU counters on the `Local timer interrupts` line (x86) or the `arch_timer` line (arm64) grow far slower than `HZ` per second:

```
$ grep -E 'LOC|arch_timer' /proc/interrupts; sleep 1; grep -E 'LOC|arch_timer' /proc/interrupts
LOC:  1829441  1730052  1905511  1812907   Local timer interrupts
LOC:  1829447  1730055  1905513  1812911   Local timer interrupts
```

Six, three, two and four ticks in one second, not a thousand. See if your boot line asks for full tickless CPUs:

```
$ cat /proc/cmdline
BOOT_IMAGE=/vmlinuz-6.8.0 root=/dev/sda2 ro quiet nohz_full=2-3
```

> **Key idea:** `HZ` sets how often the kernel's heartbeat fires, and it is a build-time trade of response against overhead. Modern kernels stop the heartbeat where it is useless: on idle CPUs by default, and on chosen busy CPUs with `nohz_full=`.
