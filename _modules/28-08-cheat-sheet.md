---
title: "Cheat sheet"
order: 8
level: timers
summary: "Section 28 on one page: the tick, jiffies, clocks, the timer interrupt, time of day, timers and delays."
topics: ["cheat sheet"]
---

## Timers on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-01-the-tick.md %}">The tick</a></h3>
    <dl>
      <dt><code>HZ</code></dt><dd>ticks per second: 100, 250, 300 or 1000 (<code>kernel/Kconfig.hz</code>)</dd>
      <dt>jiffy</dt><dd>one tick, <code>1/HZ</code> seconds</dd>
      <dt><code>NO_HZ_IDLE</code></dt><dd>default: no tick on idle CPUs</dd>
      <dt><code>NO_HZ_FULL</code></dt><dd>no tick on busy CPUs running one task; boot with <code>nohz_full=</code></dd>
      <dt>check</dt><dd><code>zcat /proc/config.gz | grep -E '^CONFIG_(HZ|NO_HZ)'</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-02-jiffies.md %}">Jiffies</a></h3>
    <dl>
      <dt><code>jiffies</code></dt><dd>ticks since boot; wraps on 32-bit</dd>
      <dt><code>jiffies_64</code></dt><dd>always 64 bits; <code>get_jiffies_64()</code></dd>
      <dt><code>time_after(a, b)</code></dt><dd>wrap-safe "a is later than b"; also <code>time_before</code>, <code>time_after_eq</code></dd>
      <dt><code>msecs_to_jiffies()</code></dt><dd>convert; rounds up</dd>
      <dt><code>USER_HZ</code></dt><dd>100 for user space; <code>getconf CLK_TCK</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-03-clocks.md %}">Clocks</a></h3>
    <dl>
      <dt>RTC</dt><dd>battery clock, <code>/dev/rtc0</code>, <code>hwclock</code>; read at boot only</dd>
      <dt><code>struct clocksource</code></dt><dd>a counter that reads time; TSC, <code>arch_sys_counter</code></dd>
      <dt><code>struct clock_event_device</code></dt><dd>an alarm that raises an interrupt: LAPIC, generic timer</dd>
      <dt><code>rating</code></dt><dd>higher wins; unstable sources are demoted</dd>
      <dt>sysfs</dt><dd><code>/sys/devices/system/clocksource/clocksource0/</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-04-timer-interrupt.md %}">Timer interrupt</a></h3>
    <dl>
      <dt><code>tick_handle_periodic()</code></dt><dd>plain tick handler</dd>
      <dt><code>tick_nohz_handler()</code></dt><dd>tickless tick, run from an hrtimer</dd>
      <dt><code>tick_do_timer_cpu</code></dt><dd>the one CPU that updates <code>jiffies_64</code> and wall time</dd>
      <dt><code>update_process_times()</code></dt><dd>every CPU: accounting, <code>sched_tick()</code>, RCU, timers</dd>
      <dt><code>TIMER_SOFTIRQ</code></dt><dd>runs expired timer callbacks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-05-time-of-day.md %}">Time of day</a></h3>
    <dl>
      <dt><code>ktime_t</code></dt><dd>signed 64-bit nanoseconds</dd>
      <dt><code>ktime_get()</code></dt><dd><code>CLOCK_MONOTONIC</code>: intervals, timeouts</dd>
      <dt><code>ktime_get_real_ns()</code></dt><dd><code>CLOCK_REALTIME</code>: wall time, can jump</dd>
      <dt><code>ktime_get_boottime()</code></dt><dd>monotonic plus suspend time</dd>
      <dt>vDSO</dt><dd><code>clock_gettime()</code> without a system call</dd>
      <dt><code>adjtimex()</code></dt><dd>NTP slews the clock</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-06-timers.md %}">Timers</a></h3>
    <dl>
      <dt><code>timer_setup()</code></dt><dd>init; callback gets the <code>timer_list *</code></dd>
      <dt><code>mod_timer()</code></dt><dd>arm or re-arm, in jiffies</dd>
      <dt><code>timer_delete_sync()</code></dt><dd>cancel and wait; <code>timer_shutdown_sync()</code> at teardown</dd>
      <dt>timer wheel</dt><dd>coarse, up to about 12.5 % late, for timeouts</dd>
      <dt><code>hrtimer_setup()</code></dt><dd>precise: <code>hrtimer_start()</code> with <code>HRTIMER_MODE_REL</code></dd>
      <dt>context</dt><dd>callbacks run in softirq: no sleeping</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/28-07-delays.md %}">Delays</a></h3>
    <dl>
      <dt><code>udelay()</code> <code>ndelay()</code></dt><dd>busy-wait; the only choice in atomic context</dd>
      <dt><code>msleep()</code></dt><dd>sleep, jiffy-based: long waits</dd>
      <dt><code>usleep_range()</code></dt><dd>hrtimer sleep with a window: short waits</dd>
      <dt><code>fsleep()</code></dt><dd>picks one of the above; use when unsure</dd>
      <dt><code>schedule_timeout()</code></dt><dd>the base; set state first, timeout in jiffies</dd>
    </dl>
  </section>
</div>
