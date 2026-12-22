---
title: "CPU experiments"
order: 12
level: cpus
summary: "Generate a known CPU load to check your tools, and run a simple CPU benchmark with SysBench."
topics: ["sysbench", "stress-ng", "known load"]
takeaways:
  - "Before trusting a tool, give it a load you understand and check that it reports it."
  - "A shell loop `while :; do :; done &` should show exactly one CPU near 100% `%usr` in `mpstat -P ALL 1`."
  - "`stress-ng --cpu 8 --taskset 0-1` builds a run queue to test `runqlat` and PSI."
  - "SysBench events per second is the result to compare; max latency shows outliers like throttling or a noisy neighbor."
  - "SysBench fits in CPU caches, so use it to compare CPUs and settings, not to predict application speed."
---

## Test the tools with a known load

Observability tools can be wrong: a bug, a VM that hides counters, a column you misread. Before you trust a number in an investigation, apply a load you understand and check that the tool shows what it should.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="Start a known load, watch it with the tool you want to test, and compare with what you expect. If it matches, trust the tool. If not, the tool, your reading of it, or the system is not what you thought.">
    <defs><marker id="exp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 70H205" marker-end="url(#exp-head)" />
    <path class="edge" d="M368 70H411" marker-end="url(#exp-head)" />
    <path class="edge" d="M574 58L610 32" marker-end="url(#exp-head)" />
    <path class="edge" d="M574 82L610 108" marker-end="url(#exp-head)" />
    <text class="edge-label" x="582" y="34">yes</text>
    <text class="edge-label" x="582" y="118">no</text>
    <g class="node node--proc"><rect x="1" y="50" width="160" height="40" rx="8" /><text x="81" y="70">known load</text></g>
    <g class="node node--proc"><rect x="207" y="50" width="160" height="40" rx="8" /><text x="287" y="70">your tool</text></g>
    <g class="node node--muted"><rect x="413" y="50" width="160" height="40" rx="8" /><text x="493" y="70">as expected?</text></g>
    <g class="node node--ok"><rect x="612" y="10" width="106" height="40" rx="8" /><text x="665" y="30">trust it</text></g>
    <g class="node node--call"><rect x="612" y="90" width="106" height="40" rx="8" /><text x="665" y="110">dig in</text></g>
  </svg>
  <figcaption>A known load turns a tool into something you can check</figcaption>
</figure>

The simplest load is one shell loop, which keeps one CPU at 100% in user mode:

```
$ while :; do :; done &
[1] 30512
$ mpstat -P ALL 1          # one CPU near 100% %usr, the others unchanged
$ pidstat -p 30512 1       # %usr near 100, %CPU near 100
$ kill %1
```

Leave `mpstat -P ALL 1` running in another terminal during every experiment, to confirm how many CPUs the load really uses.

`stress-ng` (package `stress-ng`) gives more control over the kind of load:

| Command | Load |
|---|---|
| `stress-ng --cpu 4 --timeout 60s` | 4 workers computing, 100% user time |
| `stress-ng --cpu 4 --cpu-load 50 --timeout 60s` | 4 workers at about 50% each |
| `stress-ng --switch 4 --timeout 60s` | heavy context switching |
| `stress-ng --cpu 8 --taskset 0-1 --timeout 60s` | 8 workers on 2 CPUs: a run queue, to test `runqlat` and PSI |

## SysBench: a simple CPU benchmark

SysBench's CPU test computes prime numbers in a loop. Each loop is one **event**, so the result is events per second and the time per event:

```
$ sysbench cpu --threads=8 --cpu-max-prime=100000 --time=30 run
sysbench 1.0.20 (using system LuaJIT 2.1.0-beta3)

Running the test with following options:
Number of threads: 8
[...]
CPU speed:
    events per second:  3874.18

General statistics:
    total time:                          30.0021s
    total number of events:              116232

Latency (ms):
         min:                                    1.91
         avg:                                    2.06
         max:                                   14.37
         95th percentile:                        2.18
         sum:                               239812.40

Threads fairness:
    events (avg/stddev):           14529.0000/21.37
    execution time (avg/stddev):   29.9766/0.01
```

| Field | What it tells you |
|---|---|
| events per second | the result to compare between systems or settings |
| latency avg and 95th percentile | time per event: close together means steady CPU speed |
| latency max | outliers: preemption, throttling, a noisy neighbor |
| threads fairness | whether every thread got the same share |

> **Note:** SysBench 1.0 changed the syntax: the old `--test=cpu --num-threads=8` options are deprecated, so pass the test name and `--threads`. Runs now last a fixed time (`--time`, 10 s by default) instead of a fixed number of events.

The test is tiny and fits in the CPU caches, so it measures clock rate and core count more than anything a real application does. Compare results only between runs with the same SysBench build and compiler, and watch the clock rate (`turbostat`) while it runs: turbo and thermal limits change the result. The Benchmarking section covers how to run benchmarks you can trust.

> **Key idea:** before you trust a tool, show it a load you understand, like a one-line busy loop, and check that it reports one busy CPU. Use SysBench only to compare CPUs and settings with each other, not to predict application speed.
