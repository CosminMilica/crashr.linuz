---
title: "Event types"
order: 3
level: perf
summary: "What perf list shows: hardware, cache, PMU and vendor events, software events, tracepoints and SDT events."
topics: ["perf list", "PMU", "tracepoint", "SDT"]
takeaways:
  - "Every `-e` argument is an event; `perf list` shows what your kernel, CPU and build support."
  - "Filter the huge list with a keyword or substring, like `perf list mem_load_l3` or `perf list 'sched:*'`."
  - "Event types: hardware, cache, PMU, vendor, metric, raw, breakpoint, software, tracepoint and SDT."
  - "`(Precise event)` means PEBS-style sampling that points at the exact instruction."
  - "A kprobe made with `perf probe` appears afterward as a Tracepoint event."
---

## perf list

Everything you pass to `-e` is an **event**, and `perf list` shows the events your kernel, CPU and perf build support. On a modern server the full list runs to thousands of lines, so filter it:

```
# perf list
List of pre-defined events (to be used in -e or -M):

  branch-instructions OR branches                    [Hardware event]
  branch-misses                                      [Hardware event]
  cpu-cycles OR cycles                               [Hardware event]
  instructions                                       [Hardware event]
[...]
  context-switches OR cs                             [Software event]
  cpu-clock                                          [Software event]
  page-faults OR faults                              [Software event]
[...]
  L1-dcache-load-misses                              [Hardware cache event]
  LLC-load-misses                                    [Hardware cache event]
[...]
cache:
  mem_load_retired.l3_miss
       [Retired load instructions missed L3 cache as data sources]
[...]
  sched:sched_switch                                 [Tracepoint event]
  block:block_rq_issue                               [Tracepoint event]
[...]
```

The type in brackets, or the heading above a block, tells you where the event comes from. `perf list` also takes a keyword or a substring:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="perf list groups events in three families. Hardware events come from the CPU and are listed with the keywords hw, cache, pmu and metric. Software events come from kernel counters and are listed with sw. Tracing events are listed with tracepoint and sdt.">
    <path class="edge" d="M380 40V66M170 66H620M170 66V86M380 66V86M620 66V86" />
    <path class="edge" d="M170 120V150M50 150H290M50 150V170M130 150V170M210 150V170M290 150V170" />
    <path class="edge" d="M380 120V170" />
    <path class="edge" d="M620 120V150M560 150H690M560 150V170M690 150V170" />
    <g class="node node--call"><rect x="320" y="6" width="120" height="34" rx="8" /><text x="380" y="23">perf list</text></g>
    <g class="node node--proc"><rect x="95" y="86" width="150" height="34" rx="8" /><text x="170" y="103">hardware</text></g>
    <g class="node node--proc"><rect x="305" y="86" width="150" height="34" rx="8" /><text x="380" y="103">software</text></g>
    <g class="node node--proc"><rect x="545" y="86" width="150" height="34" rx="8" /><text x="620" y="103">tracing</text></g>
    <g class="node node--muted"><rect x="22" y="170" width="56" height="34" rx="8" /><text x="50" y="187">hw</text></g>
    <g class="node node--muted"><rect x="94" y="170" width="72" height="34" rx="8" /><text x="130" y="187">cache</text></g>
    <g class="node node--muted"><rect x="182" y="170" width="56" height="34" rx="8" /><text x="210" y="187">pmu</text></g>
    <g class="node node--muted"><rect x="250" y="170" width="80" height="34" rx="8" /><text x="290" y="187">metric</text></g>
    <g class="node node--muted"><rect x="352" y="170" width="56" height="34" rx="8" /><text x="380" y="187">sw</text></g>
    <g class="node node--muted"><rect x="503" y="170" width="114" height="34" rx="8" /><text x="560" y="187">tracepoint</text></g>
    <g class="node node--muted"><rect x="662" y="170" width="56" height="34" rx="8" /><text x="690" y="187">sdt</text></g>
  </svg>
  <figcaption>The grey boxes are the keywords: perf list hw, perf list tracepoint, ...</figcaption>
</figure>

```
# perf list mem_load_l3
cache:
  mem_load_l3_hit_retired.xsnp_fwd
       [Loads served by a modified line in another core's cache (Precise event)]
  mem_load_l3_hit_retired.xsnp_miss
       [Loads that hit L3 after a snoop of other cores missed (Precise event)]
[...]
```

**(Precise event)** means the event supports precise sampling (Intel PEBS), so samples point at the exact instruction.

## The event types

| Type in `perf list` | Source | Example |
|---|---|---|
| Hardware event | generic names perf maps to this CPU's PMCs | `cycles`, `instructions`, `branch-misses` |
| Hardware cache event | generic cache and TLB names, mapped to PMCs | `L1-dcache-load-misses`, `dTLB-load-misses` |
| Kernel PMU event | events the kernel's PMU driver publishes in `/sys/bus/event_source/devices/` | `cpu/branch-misses/`, `msr/tsc/` |
| vendor groups (`cache:`, `memory:`, `pipeline:`, `uncore:` ...) | the CPU vendor's own event names, with a short description | `mem_load_retired.l3_miss` |
| Metric (`-M`) | formulas over several PMCs, printed by `perf stat` | `TopdownL1`, `tma_backend_bound` |
| Raw event descriptor | a PMC by its numeric code | `r003c`, `cpu/event=0x3c,umask=0x0/` |
| Hardware breakpoint | a debug register firing on a memory access | `mem:0x1000:rw` |
| Software event | counters kept by the kernel | `context-switches`, `page-faults` |
| Tracepoint event | kernel static instrumentation, plus probes you created | `sched:sched_switch`, `probe:do_nanosleep` |
| SDT event | USDT probes in user binaries perf has scanned | `sdt_node:http__server__request` |

PMC-based types (the first six) are covered in [Hardware events]({{ site.baseurl }}{% link _perf/13-04-hardware-events.md %}), software events in [Software events]({{ site.baseurl }}{% link _perf/13-05-software-events.md %}), tracepoints in [Tracepoints]({{ site.baseurl }}{% link _perf/13-06-tracepoints.md %}), and probes and SDT events in [Probes]({{ site.baseurl }}{% link _perf/13-07-probes.md %}).

> **Note:** dynamic probes are not in the list until you create them. A kprobe made with `perf probe` then shows up as a **Tracepoint event** (for example `probe:do_nanosleep`), because the kernel turns it into a trace event.

## Useful perf list options

| Option | Effect |
|---|---|
| `--no-desc` / `-v` | drop the descriptions / print longer ones |
| `--details` | show how a named event or metric is encoded |
| `--unit cpu_core` | only one PMU, e.g. the performance cores of a hybrid Intel CPU |
| `-j` | JSON output, for scripts |
| `--deprecated` | include old vendor names that are hidden by default |

> **Note:** a perf built with libpfm4 also accepts libpfm's event names through `--pfm-events` (Linux 5.8+). Most people never need it.

> **Key idea:** every `-e` argument is an event of one type: PMC (hardware, cache, PMU, vendor, raw), software counter, tracepoint, or SDT. `perf list` with a keyword or substring finds the one you need.
