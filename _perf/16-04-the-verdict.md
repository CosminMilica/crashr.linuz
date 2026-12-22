---
title: "The verdict"
order: 4
level: case-study
summary: "Tracing shows VM threads are switched out after microseconds instead of milliseconds; the gap comes from saturation, cache misses and a test host with no neighbours."
topics: ["cpudist", "pidstat -w", "involuntary switches", "conclusion"]
takeaways:
  - "`cpudist` showed VM threads run under 8 µs per slice; on the host, 2 to 4 ms."
  - "Slices that short cannot warm the caches before another thread evicts them, linking switches to cache misses."
  - "`pidstat -wt` showed involuntary switches over ten times voluntary ones: threads were preempted, not waiting."
  - "Without `-t`, `pidstat -w` and `/proc/PID/status` show only the main thread, which is nearly idle for Java."
  - "The 3 to 4x was no-neighbour bursting, CPU saturation and lower IPC, none of which comes from containers alone."
---

## How long do threads stay on CPU?

Two million switches per second means each slice of CPU time is short. `cpudist` (bcc; `cpudist-bpfcc` on Ubuntu) measures exactly that: a histogram of how long the process's threads run each time they get a CPU. See the [BPF tools]({{ site.baseurl }}{% link _perf/06-10-bpf-tools.md %}) for its options.

```
vm# cpudist -p 4127 10 1
Tracing on-CPU time... Hit Ctrl-C to end.
     usecs               : count     distribution
         0 -> 1          : 9804112  |****************************************|
         2 -> 3          : 8120551  |*********************************       |
         4 -> 7          : 1402937  |*****                                   |
         8 -> 15         : 301885   |*                                       |
        16 -> 31         : 52410    |                                        |
        32 -> 63         : 19877    |                                        |
[...]
      8192 -> 16383      : 31264    |                                        |
     16384 -> 32767      : 3810     |                                        |

host# cpudist -p 2210745 10 1
Tracing on-CPU time... Hit Ctrl-C to end.
     usecs               : count     distribution
         0 -> 1          : 0        |                                        |
         2 -> 3          : 14       |                                        |
[...]
       256 -> 511        : 102      |                                        |
       512 -> 1023       : 348      |*                                       |
      1024 -> 2047       : 530      |**                                      |
      2048 -> 4095       : 9412     |****************************************|
      4096 -> 8191       : 610      |**                                      |
      8192 -> 16383      : 541      |**                                      |
     16384 -> 32767      : 166      |                                        |
```

On the VM, most slices last **under 8 microseconds**. On the host, most last **2 to 4 milliseconds**, hundreds of times longer.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="On the VM, a CPU's time is cut into many tiny slices, each under 8 microseconds, separated by context switches. On the container host, a thread keeps the CPU for 2 to 4 milliseconds before the next switch.">
    <g class="node node--muted"><rect x="1" y="19" width="110" height="40" rx="8" /><text x="56" y="39">VM</text></g>
    <g class="node node--proc"><rect x="130" y="22" width="628" height="34" rx="4" /></g>
    <path class="edge" d="M150 22V56M170 22V56M190 22V56M210 22V56M230 22V56M250 22V56M270 22V56M290 22V56M310 22V56M330 22V56M350 22V56M370 22V56M390 22V56M410 22V56M430 22V56M450 22V56M470 22V56M490 22V56M510 22V56M530 22V56M550 22V56M570 22V56M590 22V56M610 22V56M630 22V56M650 22V56M670 22V56M690 22V56M710 22V56M730 22V56M750 22V56" />
    <text class="edge-label" x="444" y="80">slices under 8 µs, 2M switches/s</text>
    <g class="node node--muted"><rect x="1" y="99" width="110" height="40" rx="8" /><text x="56" y="119">host</text></g>
    <g class="node node--proc"><rect x="130" y="102" width="628" height="34" rx="4" /></g>
    <path class="edge" d="M520 102V136" />
    <text class="edge-label" x="444" y="160">slices of 2–4 ms, 1k switches/s</text>
  </svg>
  <figcaption>Not to scale. Each line is a context switch: on the VM, caches never get a chance to warm up</figcaption>
</figure>

A thread that runs for a few microseconds can't warm the caches for its own code and data before the next thread replaces them. That links the context switch rate to the low cache hit ratio.

## Why do they leave the CPU?

A thread leaves the CPU **voluntarily** when it blocks (on I/O, a lock, a sleep) or **involuntarily** when the scheduler preempts it to run someone else. The kernel counts both per thread, and `pidstat -w` shows the rates:

```
vm# pidstat -wt -p 4127 1 1
Linux 6.8.0-1019-aws (vm-a)    12/21/2026    _x86_64_    (48 CPU)

09:31:40 PM   UID      TGID       TID   cswch/s nvcswch/s  Command
09:31:41 PM  1000      4127         -      0.00      0.00  java
09:31:41 PM  1000         -      4127      0.00      0.00  |__java
09:31:41 PM  1000         -      4215    402.00   4871.00  |__java
09:31:41 PM  1000         -      4216    388.00   4902.00  |__java
[...]
```

`nvcswch/s` (involuntary) is more than ten times `cswch/s` (voluntary) on the VM's worker threads: they are not waiting for anything, they are being **preempted** because too many threads want too few CPUs. On the host, involuntary switches are rare.

| Source | What it gives |
|---|---|
| `pidstat -wt -p PID 1` | voluntary and involuntary switches per second, per thread |
| `/proc/PID/task/TID/status` | the totals: `voluntary_ctxt_switches`, `nonvoluntary_ctxt_switches` |
| `stackcount t:sched:sched_switch` (bcc) | the kernel stacks that lead to a switch: blocking calls vs preemption |
| `runqlat -p PID` (bcc) | how long the preempted threads then wait for a CPU |

> **Note:** `pidstat -w` without `-t`, and `/proc/PID/status`, report only the **main thread**. For a Java process the main thread does almost nothing, so you would see zeros. Use `-t` or the per-thread files under `/proc/PID/task/`. And at 2 million switches per second, tracing every switch costs real CPU: keep BPF tools like `runqlat` to a few seconds on such a host.

## The verdict

The pieces now fit together:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Load 86 on 48 CPUs causes a run queue wait of about 1.8 times, and also 2 million switches per second that push the cache hit ratio down. A hit ratio of 30 versus 90 percent causes 2.6 times lower IPC. The container host has no neighbours, so the container has the whole host to itself. Together these explain the 3 to 4 times gap.">
    <defs><marker id="verdict-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M242 30H279" marker-end="url(#verdict-head)" />
    <path class="edge" d="M242 100H279" marker-end="url(#verdict-head)" />
    <path class="edge" d="M242 170H279" marker-end="url(#verdict-head)" />
    <path class="edge" d="M121 51V78" marker-end="url(#verdict-head)" />
    <path class="edge" d="M502 30L559 90" marker-end="url(#verdict-head)" />
    <path class="edge" d="M502 100H559" marker-end="url(#verdict-head)" />
    <path class="edge" d="M502 170L559 110" marker-end="url(#verdict-head)" />
    <text class="edge-label" x="186" y="69">2M switches/s</text>
    <g class="node node--proc"><rect x="1" y="10" width="240" height="40" rx="8" /><text x="121" y="30">load 86 on 48 CPUs</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="240" height="40" rx="8" /><text x="121" y="100">LLC hit 30% vs 90%</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="240" height="40" rx="8" /><text x="121" y="170">host: no neighbours</text></g>
    <g class="node node--call"><rect x="281" y="10" width="220" height="40" rx="8" /><text x="391" y="30">queue wait ~1.8x</text></g>
    <g class="node node--call"><rect x="281" y="80" width="220" height="40" rx="8" /><text x="391" y="100">IPC 2.6x lower</text></g>
    <g class="node node--muted"><rect x="281" y="150" width="220" height="40" rx="8" /><text x="391" y="170">whole host to itself</text></g>
    <g class="node node--ok"><rect x="561" y="80" width="198" height="40" rx="8" /><text x="660" y="100">3–4x explained</text></g>
  </svg>
  <figcaption>Several causes, and they feed each other: saturation drives the switches that hurt the cache</figcaption>
</figure>

| Cause | Evidence | Will it last in production? |
|---|---|---|
| **No neighbours**: the container had the host's caches and idle CPUs to itself | `top` on the host, `cpu.max` = `max` | no: once other containers move in, much of the win may vanish |
| **CPU saturation** on the VM: load 86 on 48 CPUs | `uptime`, PSI, `mpstat`, `vmstat` | only while the VMs get this much load; less load per VM would help them too |
| **Lower IPC** on the VM (2.6x), mostly from a 30% vs 90% LLC hit ratio | `pmcarch` or `perf stat` | partly. Its causes: a smaller L3 (hardware), the whole app vs one component (design), 2M switches/s (load) |

So the answer to "are containers 3 to 4 times faster?" is **no**. The test compared a saturated VM running the whole app with an idle host running one component. The two factors measured (about 1.8x from queueing and 2.6x from IPC) more than cover the gap; they overlap, because the saturation also causes the switches that lower IPC. Real problems often have several causes like this, not one.

> **Key idea:** explain a result with numbers that add up to its size. Here, saturation, cache misses and an empty test host together made the container look 3 to 4 times faster, and none of them comes from containers alone.
