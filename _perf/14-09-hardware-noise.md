---
title: "Hardware noise"
order: 9
level: ftrace
summary: "The hwlat tracer: catch the CPU being stolen by firmware or the hypervisor, time the kernel can't otherwise see."
topics: ["hwlat", "SMI", "tracing_thresh", "rtla"]
takeaways:
  - "Time stolen by SMIs or a noisy neighbor on the host is invisible to kernel counters."
  - "`hwlat` spins on a CPU with interrupts off and logs any clock gap above the threshold (10 µs by default)."
  - "In `inner/outer(us)` output, a gap like 1311 µs on a VM points at the host; on bare metal, at firmware."
  - "With defaults it busies one CPU half of every second, so run it on a spare machine, not as a monitor."
  - "`osnoise` and `timerlat` (5.14+) and the `rtla` tool extend the idea to OS noise and timer delay."
---

## Time the kernel can't see

Sometimes a CPU simply stops running your code and the kernel never finds out: firmware runs a **system management interrupt** (SMI), or a hypervisor runs another guest on your physical CPU (a noisy neighbor). No kernel counter records it, so ordinary tools show nothing. The **`hwlat`** tracer detects these gaps by measuring them directly.

## How it works

A kernel thread spins on one CPU with interrupts turned off, reading the clock over and over. With interrupts off, nothing in Linux should interrupt it, so two readings should be a fraction of a microsecond apart. A bigger gap means something below the kernel took the CPU.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 156" role="img" aria-label="Each one second window starts with a half second width in which one CPU spins with interrupts off; the rest of the window the CPU is free. Inside the width a loop reads the clock as t1, then t2: the inner gap is t2 minus t1, the outer gap is the time to the next t1. If the largest gap is over the threshold, it is logged.">
    <defs><marker id="hw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">window: 1 s</text>
    <g class="node node--call"><rect x="1" y="24" width="378" height="40" rx="8" /><text x="190" y="44">width 0.5 s: spin, irqs off</text></g>
    <g class="node node--muted"><rect x="381" y="24" width="378" height="40" rx="8" /><text x="570" y="44">rest: CPU free</text></g>
    <text class="edge-label" x="380" y="88">inside the width, in a loop</text>
    <path class="edge" d="M121 124H198" marker-end="url(#hw-head)" />
    <path class="edge" d="M321 124H398" marker-end="url(#hw-head)" />
    <path class="edge" d="M521 124H598" marker-end="url(#hw-head)" />
    <text class="edge-label" x="160" y="116">inner</text>
    <text class="edge-label" x="360" y="116">outer</text>
    <text class="edge-label" x="560" y="116">largest</text>
    <g class="node node--proc"><rect x="1" y="104" width="120" height="40" rx="8" /><text x="61" y="124">t1 = now</text></g>
    <g class="node node--proc"><rect x="200" y="104" width="120" height="40" rx="8" /><text x="260" y="124">t2 = now</text></g>
    <g class="node node--proc"><rect x="400" y="104" width="120" height="40" rx="8" /><text x="460" y="124">next t1</text></g>
    <g class="node node--ok"><rect x="600" y="104" width="159" height="40" rx="8" /><text x="680" y="124">log if &gt; 10 µs</text></g>
  </svg>
  <figcaption>Any gap between two clock reads with interrupts off is time taken by hardware, firmware or the hypervisor</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **inner** | gap between the two reads inside one loop iteration |
| **outer** | gap between the end of one iteration and the start of the next |
| **width** | how long the thread spins per window (default 500,000 µs) |
| **window** | the period that contains one width (default 1,000,000 µs) |
| **threshold** | gaps below it are ignored (`tracing_thresh`, 10 µs if unset) |

The worst gap of each width is logged if it beats the threshold. By default the thread moves to the next CPU every window, so all CPUs get checked in turn.

## Run it

```
# cd /sys/kernel/tracing
# echo hwlat > current_tracer
# cat trace_pipe
  <...>-4127  [003] d...  91833.402118: #1  inner/outer(us):   14/12   ts:1766312040.118402116 count:3
  <...>-4127  [004] d...  91834.426031: #2  inner/outer(us): 1311/1294 ts:1766312041.142315770 count:1
  <...>-4127  [005] d...  91835.449987: #3  inner/outer(us):   21/9    ts:1766312042.166271394 count:2
^C
# echo nop > current_tracer
```

Read the `inner/outer(us)` pair: line 2 shows CPU 4 losing about 1.3 ms, far beyond the 10 µs threshold. `count` is how many gaps over the threshold that width saw. On a VM that points at the host; on bare metal, at firmware (SMIs, often from power or thermal management).

| File in `hwlat_detector/` | Sets |
|---|---|
| `width` | spin time per window, in µs |
| `window` | window length, in µs |
| `mode` | `round-robin` (default), `per-cpu` (one thread on every CPU at once), `none` |

Limit which CPUs it visits with `tracing_cpumask`, and set the threshold in `tracing_thresh` (µs).

> **Note:** hwlat is an experiment, not a passive observer. With the defaults it keeps one CPU busy, interrupts off, half of every second. Don't leave it running on a production server; run it on a spare or drained machine.

## Related tracers

Newer kernels (5.14+) add two tracers in the same spirit, and the `rtla` tool (from the kernel source, usually packaged as `rtla`) wraps all three with summaries:

| Tool | Finds |
|---|---|
| `osnoise` tracer | everything that steals time from a thread: interrupts, softirqs, other threads, plus hardware noise |
| `timerlat` tracer | how late a timer wakes a thread, split into IRQ and thread delay |
| `rtla hwnoise` | hwlat-style hardware noise, with a per-CPU summary |
| `rtla osnoise top`, `rtla timerlat top` | the two tracers above as live per-CPU tables |

> **Key idea:** `hwlat` spins a CPU with interrupts off and reports any gap in the clock, the only way to see time stolen below the kernel by SMIs or a hypervisor. It costs a CPU while it runs, so treat it as a test, not a monitor.
