---
title: "perf at a glance"
order: 1
level: perf
summary: "What perf is, the kernel subsystem behind it, and the subcommands you will use most."
topics: ["perf", "perf_events", "subcommands"]
takeaways:
  - "`perf` is the front end to the kernel's perf_events: counters, tracepoints and probes go in."
  - "Then you count events (`stat`), record them (`record`) or watch them live (`top`, `trace`)."
  - "The classic pair is `perf record -F 99 -a -- sleep 30` then `perf report --stdio`."
  - "`swapper` with `intel_idle` in a report means the CPUs were idle."
  - "Run `perf` alone to list your build's subcommands, and `perf help CMD` for details."
---

## One tool, many jobs

`perf` is the official Linux profiler. Its source lives in the kernel tree (`tools/perf`), and it is the front end to the kernel's **perf_events** subsystem. It started as a way to read CPU hardware counters (PMCs) and grew into a full tracer: it can also use software events, tracepoints, kprobes, uprobes and USDT probes (all introduced in [Event sources]({{ site.baseurl }}{% link _perf/04-04-event-sources.md %})).

It is strongest at CPU work, but it answers questions about any layer:

| Question | perf feature |
|---|---|
| Which code paths burn CPU? | sampling stack traces (`perf record -g`) |
| Is the CPU stalled on memory? | hardware counters (`perf stat`) |
| Why do threads leave the CPU? | scheduler tracepoints (`perf sched`, `sched:sched_switch`) |
| What does disk I/O look like? | block tracepoints (`block:block_rq_issue`) |

Install it and run it as root as shown in [perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %}).

## How the pieces fit

Every subcommand asks perf_events for some events, then either counts them, saves samples to a file, or prints them live:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="Four event sources, PMCs, software events, tracepoints and probes, feed the kernel's perf_events subsystem. perf stat reads totals from it, perf record writes samples to perf.data, and perf top and perf trace print events live to the screen.">
    <defs><marker id="glance-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30L226 110" marker-end="url(#glance-head)" />
    <path class="edge" d="M151 90L226 119" marker-end="url(#glance-head)" />
    <path class="edge" d="M151 150L226 131" marker-end="url(#glance-head)" />
    <path class="edge" d="M151 210L226 140" marker-end="url(#glance-head)" />
    <path class="edge" d="M378 112L448 42" marker-end="url(#glance-head)" />
    <path class="edge" d="M378 125H448" marker-end="url(#glance-head)" />
    <path class="edge" d="M378 138L448 208" marker-end="url(#glance-head)" />
    <path class="edge" d="M600 40H638" marker-end="url(#glance-head)" />
    <path class="edge" d="M600 125H638" marker-end="url(#glance-head)" />
    <path class="edge" d="M600 210H638" marker-end="url(#glance-head)" />
    <text class="edge-label" x="395" y="68">count</text>
    <text class="edge-label" x="413" y="116">sample</text>
    <text class="edge-label" x="395" y="190">live</text>
    <g class="node node--muted"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">PMCs</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="150" height="40" rx="8" /><text x="76" y="90">software</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="150" height="40" rx="8" /><text x="76" y="150">tracepoints</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="150" height="40" rx="8" /><text x="76" y="210">probes</text></g>
    <g class="node node--call"><rect x="228" y="100" width="150" height="50" rx="8" /><text x="303" y="125">perf_events</text></g>
    <g class="node node--proc"><rect x="450" y="20" width="150" height="40" rx="8" /><text x="525" y="40">perf stat</text></g>
    <g class="node node--proc"><rect x="450" y="105" width="150" height="40" rx="8" /><text x="525" y="125">perf record</text></g>
    <g class="node node--proc"><rect x="450" y="190" width="150" height="40" rx="8" /><text x="525" y="210">top, trace</text></g>
    <g class="node node--ok"><rect x="640" y="20" width="118" height="40" rx="8" /><text x="699" y="40">totals</text></g>
    <g class="node node--ok"><rect x="640" y="105" width="118" height="40" rx="8" /><text x="699" y="125">perf.data</text></g>
    <g class="node node--ok"><rect x="640" y="190" width="118" height="40" rx="8" /><text x="699" y="210">screen</text></g>
  </svg>
  <figcaption>perf report, perf script and perf annotate read perf.data afterwards</figcaption>
</figure>

The classic pair is `record` then `report`: sample every CPU at 99 Hz for 30 seconds, then list the hottest functions.

```
# perf record -F 99 -a -- sleep 30
[ perf record: Woken up 4 times to write data ]
[ perf record: Captured and wrote 2.137 MB perf.data (23712 samples) ]
# perf report --stdio
# Overhead  Command   Shared Object      Symbol
    38.42%  swapper   [kernel.kallsyms]  [k] intel_idle
    11.07%  nginx     [kernel.kallsyms]  [k] copy_user_enhanced_fast_string
     6.81%  nginx     libcrypto.so.3     [.] aesni_gcm_encrypt
     3.95%  php-fpm   libphp.so          [.] execute_ex
[...]
```

`swapper` is the idle task: `intel_idle` here means the CPUs were idle 38% of the time.

## The subcommands

Run `perf` with no arguments to see every subcommand your build has, and `perf help CMD` (or `man perf-CMD`) for one of them.

| Subcommand | What it does |
|---|---|
| `list` | list the events you can use with `-e` |
| `stat` | count events and print totals |
| `record` | sample or trace events into `perf.data` |
| `report` | summarize `perf.data` (interactive, or `--stdio`) |
| `script` | print every event in `perf.data`, or feed it to scripts |
| `annotate` | show hot instructions inside a function |
| `top` | live profile, like `top` for functions |
| `trace` | live tracer, system calls by default (like `strace`, but cheaper) |
| `probe` | create and delete dynamic probes (kprobes, uprobes, USDT) |

Specialists, worth knowing exist:

| Subcommand | Analyzes |
|---|---|
| `sched` | scheduler latency per task (see [perf & PMCs]({{ site.baseurl }}{% link _perf/06-09-perf-and-pmcs.md %})) |
| `mem`, `c2c` | memory accesses; `c2c` finds false sharing of cache lines |
| `lock` | lock events; `perf lock contention -ab` uses BPF and works on stock kernels |
| `kmem`, `kvm`, `kwork` | slab allocations, KVM guests, kernel work items (softirqs, workqueues) |
| `diff` | compare two `perf.data` profiles |
| `archive`, `buildid-cache` | carry symbols to another machine; register binaries (needed for USDT) |
| `ftrace` | a perf front end to the Ftrace tracer |
| `bench` | built-in microbenchmarks (scheduler, memory, syscalls) |

The next modules cover the events themselves; `stat`, `record`, `report`, `script`, `trace` and the rest come later in this section.

> **Note:** perf versions follow kernel versions, and the distribution package should match your running kernel. A much older perf may not know your CPU's event names; a much newer one usually works.

> **Key idea:** perf is one front end to the kernel's perf_events. Events go in (counters, tracepoints, probes); you choose to count them (`stat`), record them (`record`) or watch them live (`top`, `trace`).
