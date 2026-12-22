---
title: "Jiffies"
order: 2
level: timers
summary: "The tick counter: jiffies and jiffies_64, why it wraps and how time_after() copes, and how HZ stays hidden from user space."
topics: ["jiffies", "time_after()", "USER_HZ", "msecs_to_jiffies()"]
takeaways:
  - "`jiffies` counts ticks since boot, so uptime is `jiffies / HZ` seconds and `n` seconds is `n * HZ` jiffies."
  - "A 32-bit counter at `HZ=1000` wraps after about 49.7 days, and it starts near the wrap on purpose."
  - "Compare times only with `time_after()`, `time_before()` and relatives, never with `<` or `>`."
  - "Convert with `msecs_to_jiffies()`, which rounds up: a timeout may run long, never short."
  - "User space sees a fixed `USER_HZ` of 100, whatever the kernel `HZ`; `getconf CLK_TCK` shows it."
---

## One global counter

The kernel counts ticks since boot in a global variable, `jiffies` (declared in `include/linux/jiffies.h`). It goes up by one for every tick. So the time since boot is `jiffies / HZ` seconds, and a duration of `n` seconds is `n * HZ` jiffies.

| Variable | Width | Use |
|---|---|---|
| `jiffies` | `unsigned long`: 32 bits on 32-bit kernels, 64 on 64-bit | the normal one: timeouts, "has enough time passed" |
| `jiffies_64` | always 64 bits | when 32 bits would wrap too fast |

On a 64-bit kernel the two are the same number, so nothing special is needed. On 32-bit, `jiffies` is the low half of `jiffies_64`. Reading all 64 bits there needs care, since a tick could land between the two halves; `get_jiffies_64()` does it safely using the sequence lock from `jiffies_seq` (see [Seqlocks]({{ site.baseurl }}{% link _modules/27-08-seqlocks.md %})).

Only one CPU updates the counter at a time (`do_timer()` in `kernel/time/timekeeping.c`, or `tick_do_update_jiffies64()` in tickless mode). It adds the elapsed ticks to `jiffies_64`. All other CPUs just read it.

## Wraparound

A 32-bit counter at `HZ=1000` wraps after about 49.7 days. At `HZ=100` it takes 497 days. Code written as `if (jiffies > timeout)` breaks the moment the counter wraps, because `timeout` can be a huge number just before the wrap and a small one just after.

The fix is to compare **differences**, using signed arithmetic. Four macros do it correctly:

| Macro | True when |
|---|---|
| `time_after(a, b)` | `a` is later than `b` |
| `time_before(a, b)` | `a` is earlier than `b` |
| `time_after_eq(a, b)` | `a` is later than or equal to `b` |
| `time_before_eq(a, b)` | `a` is earlier than or equal to `b` |

The common use is a timeout:

```c
/* simplified from the pattern used all over the kernel */
unsigned long timeout = jiffies + 2 * HZ;   /* two seconds from now */

while (!device_ready()) {
	if (time_after(jiffies, timeout))
		return -ETIMEDOUT;
	cpu_relax();
}
```

The macros work as long as the two values are less than half the counter's range apart. For 64-bit values there are `time_after64()` and friends. `include/linux/jiffies.h` also sets `INITIAL_JIFFIES` to a value five minutes before the first wrap on 32-bit kernels. The counter does not start at 0: that makes wraparound bugs show up soon after boot, not after seven weeks.

> **Note:** never write `jiffies + timeout < jiffies`, or compare with `<` or `>`. Always use the macros.

## Converting between time units

Code should not guess how many jiffies a duration is, since `HZ` differs between kernels. Use the helpers:

| Function | Converts |
|---|---|
| `msecs_to_jiffies(ms)` | milliseconds to jiffies, rounded up |
| `usecs_to_jiffies(us)` | microseconds to jiffies, rounded up |
| `jiffies_to_msecs(j)` | jiffies to milliseconds |
| `jiffies_to_usecs(j)` | jiffies to microseconds |

Rounding up is deliberate. A timeout of 1 ms at `HZ=100` becomes one jiffy (10 ms): it may be longer than asked, never shorter. That is also why jiffies are a poor tool for short, precise times.

## What user space sees: USER_HZ

If the kernel `HZ` could change, so could the units of every `/proc` file that reports ticks. Programs such as `top` would break whenever someone rebuilt the kernel. So the kernel defines a second, fixed constant for user space, `USER_HZ`, which is 100 on Linux (`include/uapi/asm-generic/param.h`). Anything exported in ticks is converted first, with `jiffies_to_clock_t()`. The C type for those units is `clock_t`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 110" role="img" aria-label="The kernel counts time in jiffies at HZ ticks per second. Before a value is exported to user space, jiffies_to_clock_t converts it to clock ticks at USER_HZ, which is always 100, as seen in the /proc files and in times and sysconf.">
    <defs><marker id="timers-jif-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 50H278" marker-end="url(#timers-jif-head)" />
    <path class="edge" d="M521 50H558" marker-end="url(#timers-jif-head)" />
    <g class="node node--call"><rect x="1" y="30" width="220" height="40" rx="8" /><text x="111" y="50">jiffies (HZ)</text></g>
    <g class="node node--call"><rect x="280" y="30" width="241" height="40" rx="8" /><text x="400" y="50">jiffies_to_clock_t</text></g>
    <g class="node node--proc"><rect x="560" y="30" width="179" height="40" rx="8" /><text x="650" y="50">ticks (100)</text></g>
    <text class="edge-label" x="400" y="98">kernel side &#8594; user space: /proc/PID/stat, times(2)</text>
  </svg>
  <figcaption>User space never sees the real HZ</figcaption>
</figure>

`getconf CLK_TCK` tells you the user-space value. The fields `utime` and `stime` in `/proc/PID/stat` are counted in it.

## Try it

Ask for the user-space tick rate, and compare it to the kernel's real one:

```
$ getconf CLK_TCK
100
$ zcat /proc/config.gz | grep '^CONFIG_HZ='
CONFIG_HZ=1000
```

The two numbers differ on this machine, which is the point. `utime` is field 14 of `/proc/PID/stat`, in `USER_HZ` units:

```
$ awk '{print "utime ticks:", $14, " seconds:", $14/100}' /proc/self/stat
utime ticks: 0  seconds: 0
```

Watch the counter itself: the `jiffies:` line in the per-CPU tick section of `/proc/timer_list` (root) prints it. It starts near 4.29 billion because of `INITIAL_JIFFIES`:

```
$ sudo grep -m1 jiffies /proc/timer_list
jiffies: 4295342861
```

> **Key idea:** `jiffies` counts ticks since boot and wraps on 32-bit systems, so compare times only with `time_after()` and its relatives. Convert durations with `msecs_to_jiffies()`; user space always sees a fixed `USER_HZ` of 100.
