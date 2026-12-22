---
title: "Time of day"
order: 5
level: timers
summary: "How the kernel keeps wall-clock and monotonic time: ktime_t, the POSIX clocks, the ktime_get family, the vDSO fast path and NTP adjustments."
topics: ["timekeeping", "ktime_t", "CLOCK_MONOTONIC", "vDSO"]
takeaways:
  - "The timekeeping core turns the clocksource count into nanosecond `ktime_t` values, accurate beyond one tick."
  - "`CLOCK_MONOTONIC` measures intervals; `CLOCK_REALTIME` labels events and can be set back, so never time a duration with it."
  - "`CLOCK_BOOTTIME` is monotonic time that also counts suspend."
  - "NTP slews the clock through `adjtimex()` instead of jumping; `CLOCK_MONOTONIC_RAW` is not slewed."
  - "The vDSO answers `clock_gettime()` in user space with no system call, when the clocksource is readable there."
---

## Counting ticks is not enough

Jiffies tell you how many ticks have passed, but only to a resolution of one tick, and they stop moving while a tickless CPU sleeps. Time of day needs more: the **timekeeping core** in `kernel/time/timekeeping.c`. It reads the current clocksource (see [Clocks]({{ site.baseurl }}{% link _modules/28-03-clocks.md %})), turns the cycle count into nanoseconds, and adds it to a base value it keeps up to date on every tick. Between ticks, a read adds the cycles since the last update, so the answer is accurate to the counter's resolution, not the tick's.

The book keeps wall time in a global `xtime` guarded by a sequence lock. That variable is gone. The state lives in `struct timekeeper` (`include/linux/timekeeper_internal.h`), reached through `tk_core`, and readers still retry on a sequence count rather than take a lock. You never touch it directly: you call the `ktime_get*()` functions.

## ktime_t

All modern kernel time values use one type, `ktime_t` (`include/linux/types.h`). It is a signed 64-bit count of **nanoseconds**. Plain arithmetic works: `ktime_add()`, `ktime_sub()`, `ktime_set(secs, nsecs)`, and conversions such as `ktime_to_ms()`. It holds about 292 years in either direction. The older `struct timespec64` (seconds plus nanoseconds, 64-bit seconds) is still used at the system call boundary.

## Which clock?

There is not one "time", but several clocks, all with the same unit and different meaning. They are the same ones user space can ask for with `clock_gettime()`:

| Clock | Starts at | Jumps when the date is set | Counts suspend | Use it for |
|---|---|---|---|---|
| `CLOCK_REALTIME` | 1970-01-01 UTC | yes | n/a | the date and time on the wall; timestamps in files |
| `CLOCK_MONOTONIC` | some point at boot | no | no | measuring intervals; timeouts |
| `CLOCK_MONOTONIC_RAW` | same | no | no | like monotonic, but not slewed by NTP |
| `CLOCK_BOOTTIME` | same | no | **yes** | monotonic time that includes sleep |
| `CLOCK_TAI` | 1970 + leap seconds | like realtime, but no leap-second jumps | n/a | systems that cannot afford a repeated second |

Each also has a `_COARSE` variant for realtime and monotonic: it returns the value from the last tick, which is cheap and good to about one jiffy. The rule for your own code: **never measure a duration with `CLOCK_REALTIME`**. An administrator or NTP can set it back, and your "elapsed" time turns negative.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="CLOCK_MONOTONIC is the base clock. CLOCK_BOOTTIME is monotonic plus the time spent in suspend. CLOCK_REALTIME is monotonic plus an offset that changes when the date is set. CLOCK_TAI is realtime plus the TAI offset in seconds. CLOCK_MONOTONIC_RAW reads the same counter without NTP rate corrections.">
    <defs><marker id="timers-tod-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 70H298" marker-end="url(#timers-tod-head)" />
    <path class="edge" d="M481 70H598" marker-end="url(#timers-tod-head)" />
    <path class="edge" d="M91 90V128" marker-end="url(#timers-tod-head)" />
    <text class="edge-label" x="240" y="58">+ offset</text>
    <text class="edge-label" x="540" y="58">+ leap s</text>
    <text class="edge-label" x="160" y="114">+ suspend</text>
    <text class="edge-label" x="590" y="150">same counter, no NTP slew</text>
    <g class="node node--ok"><rect x="1" y="50" width="180" height="40" rx="8" /><text x="91" y="70">MONOTONIC</text></g>
    <g class="node node--proc"><rect x="300" y="50" width="181" height="40" rx="8" /><text x="390" y="70">REALTIME</text></g>
    <g class="node node--proc"><rect x="600" y="50" width="139" height="40" rx="8" /><text x="670" y="70">TAI</text></g>
    <g class="node node--call"><rect x="1" y="130" width="180" height="40" rx="8" /><text x="91" y="150">BOOTTIME</text></g>
    <g class="node node--muted"><rect x="300" y="130" width="181" height="40" rx="8" /><text x="390" y="150">MONOTONIC_RAW</text></g>
  </svg>
  <figcaption>One counter, several views: they differ by offsets or by NTP corrections</figcaption>
</figure>

## Reading the clock in the kernel

Pick the function by the clock you want and the format you need:

| Clock | `ktime_t` | Nanoseconds as `u64` | Other |
|---|---|---|---|
| monotonic | `ktime_get()` | `ktime_get_ns()` | `ktime_get_seconds()`, `ktime_get_ts64()` |
| realtime | `ktime_get_real()` | `ktime_get_real_ns()` | `ktime_get_real_seconds()`, `ktime_get_real_ts64()` |
| boottime | `ktime_get_boottime()` | `ktime_get_boottime_ns()` | |
| TAI | `ktime_get_clocktai()` | | |
| monotonic raw | `ktime_get_raw()` | | `ktime_get_raw_ts64()` |

`ktime_get_coarse*()` variants are the cheap ones. The header `include/linux/timekeeping.h` explains the family at its top. Use the monotonic ones for timeouts and the real ones only to stamp events with a date.

## NTP and adjtimex

Hardware oscillators drift. A daemon like chrony or ntpd measures the error against a server and tells the kernel through the `adjtimex()` system call (`do_adjtimex()` in `kernel/time/timekeeping.c`, the algorithm in `kernel/time/ntp.c`). The kernel can **slew** the clock, running it slightly faster or slower so it converges without jumping, or **step** it for large errors. `CLOCK_MONOTONIC` is slewed too, but never steps back; `CLOCK_MONOTONIC_RAW` is not slewed at all.

## Reading time without a system call

`clock_gettime()` is called so often that a full system call would hurt. The kernel maps a small read-only region, the **vDSO**, into every process, together with a data page that the timekeeping core refreshes. The C library calls a function in that region (`__cvdso_clock_gettime()` in `lib/vdso/gettimeofday.c`), which reads the counter and does the same arithmetic in user space. The cost drops from a few hundred nanoseconds to a few tens. The coarse clocks need no counter read at all. This only works when the clocksource can be read from user space, like the TSC or the ARM counter; otherwise the call falls back to the real system call.

## Try it

See the clocks and what the library uses. The vDSO call makes no system call, so `strace` shows no `clock_gettime` here:

```
$ cat /proc/uptime
391768.68 5389609.97
$ python3 -c 'import time; print(time.clock_gettime(time.CLOCK_MONOTONIC), time.clock_gettime(time.CLOCK_BOOTTIME))'
391768.7123 391768.7123
$ strace -e trace=clock_gettime python3 -c 'import time; time.monotonic()' 2>&1 | tail -2
+++ exited with 0 +++
```

The first `/proc/uptime` number is `CLOCK_BOOTTIME`. After a suspend, boottime runs ahead of monotonic. See whether the kernel is being disciplined by NTP (`adjtimex` with no changes just reads):

```
$ timedatectl show -p NTPSynchronized
NTPSynchronized=yes
```

> **Key idea:** timekeeping turns the clocksource counter into nanosecond `ktime_t` values, and offers several clocks. Use `CLOCK_MONOTONIC` (`ktime_get()`) to measure time and `CLOCK_REALTIME` to label events; the vDSO answers both from user space without entering the kernel.
