---
title: "Counting events"
order: 8
level: perf
summary: "perf stat: count any event cheaply, per interval or per CPU, with filters and derived metrics like IPC."
topics: ["perf stat", "-I", "--filter", "IPC"]
takeaways:
  - "`perf stat` is cheap because it only counts in the kernel or CPU; run it before recording anything."
  - "A rate of 8,412 events a second is safe to record; a million a second means very short recordings."
  - "`-I 1000` shows rate over time, `-A` the per-CPU balance, `-r N` repeats a command N times."
  - "`--filter` narrows a tracepoint count, and `-G` limits it to one cgroup."
  - "Metrics such as IPC appear after a `#`; in most cloud VMs hardware events like `cycles` are not supported."
---

## Count before you record

`perf stat` counts events and prints totals: does this event happen at all, and how often? It is cheap because nothing is copied per event. Software events and tracepoints add to a counter in the kernel; hardware events are counted by the CPU's PMC registers.

<figure class="flow" style="--w: 706px">
  <svg viewBox="0 0 706 140" role="img" aria-label="perf stat adds one to a counter for each event and reads the totals at the end. perf record copies a sample for each event and writes them to perf.data in batches, which costs more CPU and disk.">
    <defs><marker id="countev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 40H251" marker-end="url(#countev-head)" />
    <path class="edge" d="M444 40H553" marker-end="url(#countev-head)" />
    <path class="edge" d="M152 110H251" marker-end="url(#countev-head)" />
    <path class="edge" d="M444 110H553" marker-end="url(#countev-head)" />
    <text class="edge-label" x="201" y="30">each event</text>
    <text class="edge-label" x="498" y="30">at the end</text>
    <text class="edge-label" x="201" y="100">each event</text>
    <text class="edge-label" x="498" y="100">in batches</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">perf stat</text></g>
    <g class="node node--ok"><rect x="253" y="20" width="190" height="40" rx="8" /><text x="348" y="40">count += 1</text></g>
    <g class="node node--ok"><rect x="555" y="20" width="150" height="40" rx="8" /><text x="630" y="40">totals</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="150" height="40" rx="8" /><text x="76" y="110">perf record</text></g>
    <g class="node node--call"><rect x="253" y="90" width="190" height="40" rx="8" /><text x="348" y="110">copy a sample</text></g>
    <g class="node node--muted"><rect x="555" y="90" width="150" height="40" rx="8" /><text x="630" y="110">perf.data</text></g>
  </svg>
  <figcaption>Check the event rate with perf stat before you pay for perf record</figcaption>
</figure>

Count context switches on all CPUs for one second:

```
# perf stat -e sched:sched_switch -a -- sleep 1

 Performance counter stats for 'system wide':

             8,412      sched:sched_switch

       1.001536907 seconds time elapsed
```

8,412 a second is safe to record; a million a second would mean keeping any recording very short. `sleep 1` is a dummy command that only sets the duration, and `--` separates perf's options from the command's.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>perf stat </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>-e sched:sched_switch</code><small>event</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>-a</code><small>all CPUs</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>-I 1000</code><small>print every 1 s</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>-- sleep 10</code><small>duration</small></span>
  </div>
  <figcaption>What to count, where, how often to print, and for how long</figcaption>
</figure>

## Options

| Option | What it does |
|---|---|
| `-e EVENT` | count this event; repeat `-e` or separate with commas |
| `-a` | all CPUs (the default when you give no command, PID or CPU) |
| `-p PID` / `-t TID` | only this process / thread |
| `-G CGROUP` | only this cgroup, e.g. one container (needs `-a`) |
| `--filter EXPR` | count a tracepoint only when the expression is true |
| `-I MS` | print counts every `MS` milliseconds |
| `-A` | one line per CPU instead of a total |
| `-r N` | run the command `N` times, print the mean and the variation |

Any event type from earlier in this section works, probes included. Quoted wildcards match many at once (`*` any text, `?` one character):

```
# perf stat -e 'sched:*' -a -- sleep 5          # every scheduler tracepoint
# perf stat -e 'sched:*,block:*' -a -- sleep 5  # scheduler and block I/O
```

With no `-e`, perf counts a default set of hardware and software events (the CPUs section shows that output).

## Counts over time

`-I` prints the count for each interval, so you see how the rate changes:

```
# perf stat -e sched:sched_switch -a -I 1000
#           time             counts unit events
     1.001068432              7,904      sched:sched_switch
     2.002281755              8,377      sched:sched_switch
     3.003410096             21,560      sched:sched_switch
     4.004522311              8,112      sched:sched_switch
^C     4.392617510              3,147      sched:sched_switch
```

Each count covers only its own interval; the third second had a burst. The last line is the partial interval up to Ctrl-C.

## Per CPU

Add `-A` to see the balance across CPUs:

```
# perf stat -e sched:sched_switch -a -A -I 1000
#           time CPU                    counts unit events
     1.000713218 CPU0                    2,214      sched:sched_switch
     1.000713218 CPU1                      402      sched:sched_switch
     1.000713218 CPU2                    3,881      sched:sched_switch
     1.000713218 CPU3                    1,370      sched:sched_switch
[...]
```

To group instead of splitting, aggregate by hardware level:

| Option | One line per |
|---|---|
| `--per-core` | physical core (sums its hardware threads) |
| `--per-cache` | group of CPUs sharing a cache (recent perf) |
| `--per-die` / `--per-socket` | die / processor package |
| `--per-node` | NUMA node |
| `--per-thread` | thread, with `-p` or `-t` |

## Filters

Tracepoints accept a filter on their arguments; only events that match are counted. Count switches away from one process:

```
# perf stat -e sched:sched_switch --filter 'prev_pid == 4120' -a -I 1000
#           time             counts unit events
     1.000812045                318      sched:sched_switch
     2.001933107                297      sched:sched_switch
[...]
```

Argument names differ per tracepoint: read them from its `format` file, e.g. `/sys/kernel/tracing/events/sched/sched_switch/format`. A `--filter` applies to the `-e` just before it, and runs in the kernel.

## Derived metrics

When the events you count allow it, perf adds a computed figure after a `#` on the right. The classic one is instructions per cycle (IPC):

```
# perf stat -e cycles,instructions -a -- sleep 1

 Performance counter stats for 'system wide':

     9,412,301,725      cycles
    13,177,232,416      instructions              #    1.40  insn per cycle

       1.001842120 seconds time elapsed
```

The book calls these "shadow statistics"; current perf calls them **metrics**, defined per CPU model. `perf list metric` lists them, `-M NAME` selects one (e.g. `-M TopdownL1`). Reading IPC is covered in the CPUs section.

> **Note:** most cloud VMs expose few or no hardware counters. Then `cycles` and `instructions` show `<not supported>`, while software events and tracepoints still work.

When a count looks interesting and you want to know *who* or *which code*, move on to [perf record]({{ site.baseurl }}{% link _perf/13-09-recording-samples.md %}).

> **Key idea:** `perf stat` counts events in the kernel or the CPU without copying anything, so it is safe to run first. Use `-I` to see the rate over time, `-A` for the CPU balance, and `--filter` to narrow a tracepoint down.
