---
title: "Policy"
order: 2
level: scheduling
summary: "I/O-bound and CPU-bound tasks, how nice values and real-time priorities map to one kernel priority, and why weights beat fixed timeslices."
topics: ["nice", "prio", "sched_prio_to_weight", "timeslice"]
takeaways:
  - "I/O-bound tasks want low latency and CPU-bound tasks want throughput; Linux favors latency without guessing who is interactive."
  - "Nice runs -20 to 19 (lower is better) for normal tasks; real-time priorities 1 to 99 always beat every normal task."
  - "One kernel number, `prio`, covers both ranges and lower means more important: `120 + nice` or `99 - rt_priority`."
  - "Nice sets a weight (1024 at nice 0, about 1.25x per step); only the nice difference matters, and only under contention."
  - "Fixed timeslices tie fairness to the tick; Linux gives each task a share by weight and lets the switch rate follow."
---

## Two kinds of task

The scheduler's **policy** is the set of rules that decides what runs when. It has to serve two very different kinds of task:

| | I/O-bound | CPU-bound |
|---|---|---|
| spends its time | waiting: for keys, the network, the disk | computing |
| runs for | short bursts, then blocks again | as long as it is allowed |
| wants | to run *soon* after it wakes (low latency) | long uninterrupted runs, warm caches (throughput) |
| examples | editor, shell, web server | compiler, video encoder, `ssh-keygen` |

Many programs switch between the two: a word processor waits for keys, then spends a second spell-checking. The two goals pull in opposite directions: switching often helps latency and hurts throughput.

Linux leans toward latency, but without guessing which tasks are interactive. As you'll see, a task that sleeps a lot has simply used less than its share, so it gets picked quickly when it wakes up. The CPU-bound task loses nothing: it gets everything the sleeper didn't use.

## Two priority ranges, one number

You set priority in two separate ranges:

| Range | Values | Better is | Used by | You see it as |
|---|---|---|---|---|
| **nice value** | -20 to 19, default 0 | lower | normal tasks | `NI` in `ps`, `top` ([Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})) |
| **real-time priority** | 1 to 99 | higher | `SCHED_FIFO`, `SCHED_RR` | `RTPRIO` in `ps -eo pid,cls,rtprio,ni,comm` |

Every real-time task beats every normal task, whatever the nice value. Inside the kernel both ranges map onto one integer, `p->prio`, where **lower means more important**. The constants are in `include/linux/sched/prio.h` and the mapping in `__normal_prio()` (`kernel/sched/syscalls.c`):

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="The kernel priority line. Deadline tasks have prio minus 1. Real-time tasks occupy prio 0 to 98, mapped from rt_priority 99 down to 1. Normal tasks occupy prio 100 to 139, mapped from nice minus 20 to 19. Lower prio values are more important.">
    <defs><marker id="policy-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="61" y="26">prio -1</text>
    <text class="edge-label" x="281" y="26">prio 0 ... 98</text>
    <text class="edge-label" x="590" y="26">prio 100 ... 139</text>
    <g class="node node--call"><rect x="1" y="38" width="120" height="40" rx="8" /><text x="61" y="58">deadline</text></g>
    <g class="node node--call"><rect x="131" y="38" width="300" height="40" rx="8" /><text x="281" y="58">SCHED_FIFO, SCHED_RR</text></g>
    <g class="node node--proc"><rect x="441" y="38" width="298" height="40" rx="8" /><text x="590" y="58">NORMAL, BATCH, IDLE</text></g>
    <text class="edge-label" x="61" y="102">runtime/period</text>
    <text class="edge-label" x="281" y="102">rt_priority 99 ... 1</text>
    <text class="edge-label" x="590" y="102">nice -20 ... 19</text>
    <path class="edge" d="M720 148H22" marker-end="url(#policy-head)" />
    <text class="edge-label" x="370" y="138">lower prio = runs first</text>
  </svg>
  <figcaption>Above: the kernel's prio. Below: what you set from user space.</figcaption>
</figure>

```c
/* kernel/sched/syscalls.c */
if (dl_policy(policy))
	prio = MAX_DL_PRIO - 1;			/* -1 */
else if (rt_policy(policy))
	prio = MAX_RT_PRIO - 1 - rt_prio;	/* 99 - rt_priority */
else
	prio = NICE_TO_PRIO(nice);		/* 120 + nice */
```

`struct task_struct` keeps several versions of the number:

| Field | What it holds |
|---|---|
| `policy` | `SCHED_NORMAL`, `SCHED_FIFO`, ... |
| `static_prio` | 120 + nice; set by `nice()` and `setpriority()` |
| `rt_priority` | 1 to 99 for real-time tasks, 0 otherwise |
| `normal_prio` | the prio computed from the three fields above |
| `prio` | the prio actually used; can be temporarily boosted when a task holds a lock that a more important task waits for (priority inheritance) |

## Weights

For normal tasks the nice value doesn't decide *who runs first*. It sets a **weight**, and each task gets CPU time in proportion to its weight. The table is `sched_prio_to_weight[40]` in `kernel/sched/core.c`:

| nice | -20 | -10 | -5 | 0 | 1 | 5 | 10 | 15 | 19 |
|---|---|---|---|---|---|---|---|---|---|
| weight | 88761 | 9548 | 3121 | **1024** | 820 | 335 | 110 | 36 | 15 |

Each step is a factor of about 1.25. The comment above the table explains the design: one nice level up costs a CPU-bound task about 10% of its CPU, from any starting point. Some consequences:

- Two busy tasks at nice 0 and nice 5 split the CPU 1024 : 335, about 75% and 25%.
- At nice 10 and nice 15 the split is 110 : 36, again 75% and 25%. Only the *difference* in nice matters.
- A lone task gets the whole CPU whatever its nice value: weights only matter under contention.
- `SCHED_IDLE` tasks get weight 3 (`WEIGHT_IDLEPRIO` in `kernel/sched/sched.h`), so they run only on CPU nobody else wants.

## Why not fixed timeslices

The classic Unix approach maps each nice value to a fixed timeslice: nice 0 runs 100 ms, nice 19 runs 5 ms, and so on. The book lists what goes wrong:

| Problem | What happens |
|---|---|
| switching rate depends on the mix | two nice-19 tasks swap every 5 ms, two nice-0 tasks every 100 ms: background work switches the most, the opposite of what you want |
| nice steps are uneven | nice 0 vs 1 (100 vs 95 ms) barely differs; nice 18 vs 19 (10 vs 5 ms) is a factor of two |
| tied to the timer tick | a slice must be a whole number of ticks, so the tick sets the floor and the step size |
| wakeup boosts | giving freshly woken tasks a bonus helps interactivity, but a task can sleep and wake on purpose to grab more than its share |

Fixed slices give a constant switching rate but variable fairness. Linux turned that around: give each task a **proportion** of the CPU based on its weight, and let the switching rate follow from how many tasks are runnable. The fair class still uses a slice, but only as a *request size* that shapes latency (the [EEVDF]({{ site.baseurl }}{% link _modules/21-04-eevdf.md %}) module), not as a share: a task's share comes from its weight alone.

## Try it

`/proc/PID/sched` shows the scheduler's view of a task. On 64-bit kernels weights carry 10 extra bits of precision (`scale_load()`), so nice 0 shows as 1024 × 1024:

```
$ sleep 300 &
[1] 4120
$ grep -E '^(policy|prio|se.load.weight)' /proc/4120/sched
se.load.weight                               :              1048576
policy                                       :                    0
prio                                         :                  120
$ renice -n 5 -p 4120
4120 (process ID) old priority 0, new priority 5
$ grep -E '^(prio|se.load.weight)' /proc/4120/sched
se.load.weight                               :               343040
prio                                         :                  125
```

343040 is 335 × 1024, the nice-5 entry of the table. Now a real-time task (needs root):

```
$ sudo chrt -f 50 sleep 300 &
$ ps -o pid,cls,rtprio,ni,comm -C sleep
    PID CLS RTPRIO  NI COMMAND
   4120  TS      -   5 sleep
   4133  FF     50   - sleep
$ grep -E '^(policy|prio) ' /proc/4133/sched
policy                                       :                    1
prio                                         :                   49
```

`TS` is "time sharing", `SCHED_NORMAL`; `FF` is `SCHED_FIFO`. RT priority 50 became prio 99 − 50 = 49.

> **Key idea:** nice values and real-time priorities map onto one kernel priority where lower wins, and real time always beats normal. For normal tasks the nice value is a weight: CPU is shared in proportion to weights, about 10% per nice step.
