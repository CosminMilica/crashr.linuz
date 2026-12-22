---
title: "Clocks"
order: 3
level: timers
summary: "The hardware that keeps time, and the two kernel abstractions on top of it: clocksource reads time, clock_event_device fires interrupts."
topics: ["clocksource", "clock_event_device", "TSC", "RTC"]
takeaways:
  - "Time hardware does two jobs: a counter that tells the time and an alarm that fires an interrupt later."
  - "The RTC only seeds the date at boot and saves it at shutdown; a running kernel never asks it the time."
  - "`struct clocksource` reads time, `struct clock_event_device` raises timed interrupts."
  - "The highest `rating` wins (TSC 300, HPET 250, `acpi_pm` 200 on x86), and a watchdog demotes unstable sources."
  - "One-shot clock events are what make tickless idle and `hrtimer` microsecond timers possible."
---

## Two jobs, two kinds of hardware

A computer has to do two different things with time:

1. **Tell what time it is.** Read a counter that keeps going.
2. **Interrupt me at time T.** Program a device to fire an interrupt later.

Often one chip can do both, but the kernel keeps the two jobs apart, because the best counter and the best alarm are not always the same device.

## The hardware

| Device | Job | Notes |
|---|---|---|
| **RTC** (real-time clock) | keeps the date while the machine is off | battery-backed; read and set with `hwclock`; appears as `/dev/rtc0`; slow to read, low precision |
| **TSC** (x86 time stamp counter) | counter | a register read by one instruction, very fast; on modern CPUs it runs at a constant rate and is synchronised across cores |
| **local APIC timer** (x86) | alarm | one per CPU; the `lapic-deadline` mode fires at an absolute TSC value |
| **HPET**, **ACPI PM timer**, **PIT** (x86) | counter and alarm | older platform timers: slower to access, kept as fallbacks |
| **ARM generic timer** (arm64, `arch_sys_counter`) | counter and alarm | a system counter plus a per-CPU comparator; the interrupt is the `arch_timer` line in `/proc/interrupts` |

The RTC matters only at two moments: at boot, to get a first guess of the date, and at shutdown, when the system may write the corrected time back. While the system runs, the kernel never asks the RTC what time it is.

> **Note:** the book's system timer is the PIT, a 1.19 MHz chip on the old PC. It is still present on many x86 machines, but the kernel normally prefers the TSC and the local APIC.

## Two abstractions

Each kind of hardware is wrapped in a small structure and registered with the generic time code:

| Abstraction | Header | Job | Key members |
|---|---|---|---|
| `struct clocksource` | `include/linux/clocksource.h` | a free-running counter: **read time** | `read()`, `rating`, `mask`, `mult`/`shift` (cycles to nanoseconds) |
| `struct clock_event_device` | `include/linux/clockchips.h` | an alarm: **raise an interrupt later** | `set_next_event()`, `event_handler`, `rating`, `features` (`CLOCK_EVT_FEAT_ONESHOT`, `CLOCK_EVT_FEAT_PERIODIC`) |

Several can exist at once. The `rating` field decides which one the kernel uses: a higher number wins. The TSC rates 300, HPET 250, `acpi_pm` 200 on x86. A clocksource that is found to be unstable is demoted: the *clocksource watchdog* in `kernel/time/clocksource.c` compares it against another one and marks it unreliable if they drift apart.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 300" role="img" aria-label="Hardware at the bottom: TSC or ARM system counter on the left, and the local APIC timer or ARM generic timer comparator on the right. Above them, the clocksource abstraction wraps the counter and feeds the timekeeping core, which provides ktime and the wall clock. The clock_event_device abstraction wraps the alarm and drives the tick and the high resolution timers, which in turn read time from timekeeping.">
    <defs><marker id="timers-clk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 250V218" marker-end="url(#timers-clk-head)" />
    <path class="edge" d="M559 250V218" marker-end="url(#timers-clk-head)" />
    <path class="edge" d="M181 168V138" marker-end="url(#timers-clk-head)" />
    <path class="edge" d="M559 138V168" marker-end="url(#timers-clk-head)" />
    <path class="edge" d="M341 40H398" marker-end="url(#timers-clk-head)" />
    <text class="edge-label" x="95" y="238">counter value</text>
    <text class="edge-label" x="650" y="238">interrupt</text>
    <g class="node node--muted"><rect x="1" y="252" width="360" height="40" rx="8" /><text x="181" y="272">TSC / system counter</text></g>
    <g class="node node--muted"><rect x="379" y="252" width="360" height="40" rx="8" /><text x="559" y="272">LAPIC timer / generic timer</text></g>
    <g class="node node--call"><rect x="1" y="170" width="360" height="46" rx="8" /><text x="181" y="193">struct clocksource</text></g>
    <g class="node node--call"><rect x="379" y="170" width="360" height="46" rx="8" /><text x="559" y="193">struct clock_event_device</text></g>
    <g class="node node--ok"><rect x="1" y="20" width="340" height="118" rx="8" /><text x="171" y="58">timekeeping core</text><text x="171" y="90">ktime_get(), wall clock</text></g>
    <g class="node node--ok"><rect x="400" y="20" width="339" height="118" rx="8" /><text x="570" y="58">tick + hrtimers</text><text x="570" y="90">tick, timer wheel, sleeps</text></g>
  </svg>
  <figcaption>The clocksource answers "what time is it"; the clock event device answers "wake me at T"</figcaption>
</figure>

## How they are used

The **timekeeping core** reads the clocksource and turns cycles into nanoseconds (see [Time of day]({{ site.baseurl }}{% link _modules/28-05-time-of-day.md %})). The **tick and hrtimer code** programs the clock event device. In *one-shot* mode the device is set for exactly the next event, whether that is the next tick or the earliest `hrtimer`. That is what makes tickless idle and microsecond timers possible: a periodic-only device could not do either. Driver authors register new hardware with `clocksource_register_hz()` and `clockevents_config_and_register()`.

## Try it

Which clocksource is in use, and which are available?

```
$ cat /sys/devices/system/clocksource/clocksource0/{current,available}_clocksource
tsc
tsc hpet acpi_pm
```

On an arm64 machine you get `arch_sys_counter` for both. See the per-CPU alarm interrupts (the `arch_timer` line on arm64, `LOC` on x86):

```
$ grep -E 'LOC|arch_timer' /proc/interrupts
LOC:  5389204  5121877  5290311  5201440   Local timer interrupts
```

List the registered tick devices and what they are doing (root; the output is long, so look at the top):

```
$ sudo head -4 /proc/timer_list
Timer List Version: v0.10
HRTIMER_MAX_CLOCK_BASES: 8
now at 391768690052815 nsecs
```

Check the battery-backed hardware clock, which the kernel reads only at boot:

```
$ sudo hwclock -r
2026-12-22 09:14:03.482113+00:00
```

> **Key idea:** the kernel splits time hardware into a `clocksource` that reads time and a `clock_event_device` that raises timed interrupts, and picks the best-rated device for each. The RTC only seeds and saves the date.
