---
title: "Benchmark types"
order: 3
level: benchmarking
summary: "Micro-benchmarks, simulations, trace replay and industry-standard benchmarks: what each is good for and where each misleads."
topics: ["micro-benchmark", "fio", "simulation", "SPEC"]
takeaways:
  - "Micro-benchmarks repeat one operation: clear and repeatable, but you must map them back to your workload."
  - "Use `fio` for storage and `iperf3` for networks rather than `dd` or `hdparm -t`."
  - "Multiply each `fio` test by working set size (cache vs disk) and thread count (one vs saturating)."
  - "Simulations model production mixes; replays cannot react, so the trace level matters."
  - "TPC and SPEC publish audited industry benchmarks; TPC results include price/performance."
---

## From simple to real

Benchmarks sit on a line between one artificial operation and the real production workload:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 132" role="img" aria-label="Four kinds of workload from left to right: micro-benchmark, simulation, replay and production. Toward the left tests are simpler, repeatable and easy to explain. Toward the right they are more realistic and harder to analyze.">
    <defs>
      <marker id="types-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker>
      <marker id="types-tail" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M10 0L0 5L10 10z" /></marker>
    </defs>
    <path class="edge" d="M163 30H183" marker-end="url(#types-head)" />
    <path class="edge" d="M349 30H369" marker-end="url(#types-head)" />
    <path class="edge" d="M535 30H555" marker-end="url(#types-head)" />
    <path class="edge" d="M10 82H710" marker-start="url(#types-tail)" marker-end="url(#types-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">micro-benchmark</text></g>
    <g class="node node--proc"><rect x="187" y="10" width="160" height="40" rx="8" /><text x="267" y="30">simulation</text></g>
    <g class="node node--proc"><rect x="373" y="10" width="160" height="40" rx="8" /><text x="453" y="30">replay</text></g>
    <g class="node node--ok"><rect x="559" y="10" width="160" height="40" rx="8" /><text x="639" y="30">production</text></g>
    <text class="edge-label" x="150" y="110">simpler, repeatable, easy to explain</text>
    <text class="edge-label" x="580" y="110">realistic, hard to analyze</text>
  </svg>
  <figcaption>Every step to the right buys realism and costs clarity</figcaption>
</figure>

Industry-standard benchmarks are collections of the first two kinds, run under fixed rules.

## Micro-benchmarks

A **micro-benchmark** repeats one kind of operation: a file read, a system call, a query, an instruction. Few components are involved, so the result is repeatable, quick to run on many systems, and a difference is quick to root-cause. Nobody mistakes it for real traffic. The work is in mapping it back: which of the dimensions it tests matter for your workload?

| Resource | Tool (current) |
|---|---|
| CPU | `sysbench cpu`, `stress-ng --metrics` |
| Memory bandwidth | `sysbench memory`, STREAM |
| File system | `fio` (buffered I/O) |
| Disk | `fio --direct=1` |
| Network throughput | `iperf3` |
| Network latency | `netperf -t TCP_RR`, `sockperf` |
| A command or script | `hyperfine` |

> **Note:** the book lists `lmbench`, `hdparm`, `dd` and `iperf`. `lmbench` is unmaintained, and `dd` and `hdparm -t` test one sequential pattern with no queue depth control. Use `fio` for storage and `iperf3` for networks.

### Designing one

Test one attribute per run. A file system micro-benchmark could look like this:

| Test | Intent | `fio` options |
|---|---|---|
| sequential 4 KiB reads | most IOPS | `--rw=read --bs=4k` |
| sequential 1 MiB reads | most read throughput | `--rw=read --bs=1m` |
| sequential 1 MiB writes | most write throughput | `--rw=write --bs=1m` |
| random 4 KiB reads | cost of random I/O | `--rw=randread --bs=4k` |
| random 4 KiB writes | cost of rewrites | `--rw=randwrite --bs=4k` |

Then multiply each test by two factors:

| Factor | Settings | Tests |
|---|---|---|
| **working set size** (`--size`) | much smaller than RAM / much larger than RAM | file system code from cache / the disks |
| **threads** (`--numjobs`) | one / enough to saturate all CPUs | single-thread speed / the system maximum |

```
$ fio --name=rr --filename=/data/fio.test --size=64G --rw=randread --bs=4k \
      --direct=1 --ioengine=libaio --iodepth=32 --numjobs=4 \
      --runtime=60 --time_based --group_reporting
```

The matrix grows fast; keep only the combinations your workload uses. Peak-speed tests are **sunny-day** testing. Add **rainy-day** runs too: contention, background noise, bursts.

## Simulations

A **simulation**, or **macro-benchmark**, imitates what clients do. Build it from a workload characterization of production: for example 40% reads, 7% writes, 19% `getattr`, and so on for an NFS server. It catches interactions between components that micro-benchmarks miss.

| Kind | How | Example |
|---|---|---|
| stateless | each request is chosen at random by its measured share | pick read or write by 85/15 |
| stateful | each request depends on the previous ones | a **Markov model** of request sequences |

<figure class="flow" style="--w: 560px">
  <svg viewBox="0 0 560 160" role="img" aria-label="A Markov model with two states, read and write. After a read, the next request is a read with probability 0.9 and a write with 0.1. After a write, the next is a write with probability 0.7 and a read with 0.3.">
    <defs><marker id="types-mk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 76H336" marker-end="url(#types-mk)" />
    <path class="edge" d="M338 104H224" marker-end="url(#types-mk)" />
    <path class="edge" d="M120 70C90 20 190 20 162 68" marker-end="url(#types-mk)" />
    <path class="edge" d="M400 70C370 20 470 20 442 68" marker-end="url(#types-mk)" />
    <text class="edge-label" x="280" y="68">0.1</text>
    <text class="edge-label" x="280" y="124">0.3</text>
    <text class="edge-label" x="140" y="22">0.9</text>
    <text class="edge-label" x="420" y="22">0.7</text>
    <g class="node node--proc"><rect x="80" y="70" width="140" height="40" rx="8" /><text x="150" y="90">read</text></g>
    <g class="node node--call"><rect x="340" y="70" width="140" height="40" rx="8" /><text x="410" y="90">write</text></g>
  </svg>
  <figcaption>Writes come in runs: after a write, another write is likely</figcaption>
</figure>

HTTP load generators are the most common simulations:

| Tool | Good for |
|---|---|
| `wrk` | maximum requests/s from a few threads (closed loop) |
| `wrk2`, `vegeta`, `k6` | a fixed request rate, with honest latency percentiles |
| `oha`, `hey` | quick ad-hoc tests |

Simulations can still hide variance, and they age: user behavior changes, but a published benchmark resists updates because new results no longer compare with old ones.

## Replay

**Replay** captures a trace of real operations and plays it back on the target. It sounds as good as production, but the trace cannot react: when the new system answers faster or slower, real clients would change what they send next, and the trace does not.

The level of the trace matters most. Replaying **block I/O** traces on a new storage server with slower disks but far more RAM shows it worse; real clients would have been served from its larger cache, which the block trace skips entirely.

## Industry standards

Independent bodies publish fixed, documented benchmarks with run rules and full disclosure, sometimes audited. If one resembles your workload, its published results save you the work.

| Body | Benchmark | Measures |
|---|---|---|
| TPC | TPC-C, TPC-E | OLTP database transactions |
| TPC | TPC-H, TPC-DS | decision support and analytics queries |
| SPEC | SPEC CPU 2017 | integer and floating point compute |
| SPEC | SPECstorage Solution 2020 | file servers (NFS, SMB) |
| SPEC | SPECvirt Datacenter 2021 | virtualized hosts |
| SPEC | SPEC Cloud IaaS 2018 | provisioning and workloads on a cloud |

TPC results include **price/performance**, and TPC rules forbid "benchmark special" features and discounts no real buyer gets. SPEC results list the tuning and components but usually not the price. Older single-number metrics such as **MIPS** and **FLOPS** compare poorly across architectures, because the work per instruction differs.

> **Key idea:** micro-benchmarks are clear but narrow, simulations and replays are realistic but murky. Pick the simplest type that still tests what your workload does.
