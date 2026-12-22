---
title: "Active benchmarking"
order: 4
level: benchmarking
summary: "Analyze the system while the benchmark runs: confirm what it tests, profile it, find the limiter with USE, and compare it with production."
topics: ["active benchmarking", "perf", "bpftrace", "USE method"]
takeaways:
  - "Passive benchmarking is fire and forget; active benchmarking analyzes the system during the run."
  - "A \"disk\" test showing 1M IOPS with an idle `iostat` and 100% cache hits measured the page cache."
  - "Profile CPUs with `perf record -F 99 -a -g` on both target and client to see what burns time."
  - "Apply USE to every resource, clients included; if none is busy, the limit is software."
  - "Compare the benchmark to production on mix, I/O size, working set and concurrency."
---

## Passive vs active

**Passive benchmarking** is fire and forget: pick a tool, run it with a few options, paste the numbers into slides. Nobody looks at the system while it runs. It is easy, and its results may be:

- wrong, because of a bug in the tool
- limited by the tool itself, e.g. one thread
- limited by something unrelated, like a congested network
- limited by configuration: features off, not the biggest setup
- disturbed by other activity, so not repeatable
- a test of the wrong thing entirely

**Active benchmarking** analyzes the system *during* the run with the normal observability tools. You confirm what is being tested, and you find the real limiter: of the system, or of the benchmark itself.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 256" role="img" aria-label="Passive benchmarking: pick a tool, run it and walk away, collect numbers, make slides. Active benchmarking: while the benchmark runs in steady state, iostat, perf and bpftrace watch it, and the output is a result together with its limiter.">
    <defs><marker id="act-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="4" y="4" width="712" height="84" rx="10" />
    <rect class="band" x="4" y="98" width="712" height="154" rx="10" />
    <text class="band-label" x="20" y="20">passive</text>
    <text class="band-label" x="20" y="114">active</text>
    <path class="edge" d="M156 56H194" marker-end="url(#act-head)" />
    <path class="edge" d="M366 56H404" marker-end="url(#act-head)" />
    <path class="edge" d="M526 56H564" marker-end="url(#act-head)" />
    <g class="node node--muted"><rect x="24" y="36" width="130" height="40" rx="8" /><text x="89" y="56">pick a tool</text></g>
    <g class="node node--muted"><rect x="196" y="36" width="168" height="40" rx="8" /><text x="280" y="56">run, walk away</text></g>
    <g class="node node--muted"><rect x="406" y="36" width="118" height="40" rx="8" /><text x="465" y="56">numbers</text></g>
    <g class="node node--muted"><rect x="566" y="36" width="110" height="40" rx="8" /><text x="621" y="56">slides</text></g>
    <path class="edge" d="M100 168V198" marker-end="url(#act-head)" />
    <path class="edge" d="M247 168V198" marker-end="url(#act-head)" />
    <path class="edge" d="M395 168V198" marker-end="url(#act-head)" />
    <path class="edge" d="M472 148H518" marker-end="url(#act-head)" />
    <text class="edge-label" x="590" y="224">watch while it runs</text>
    <g class="node node--proc"><rect x="24" y="128" width="446" height="40" rx="8" /><text x="247" y="148">benchmark running, steady state</text></g>
    <g class="node node--call"><rect x="40" y="200" width="120" height="40" rx="8" /><text x="100" y="220">iostat</text></g>
    <g class="node node--call"><rect x="187" y="200" width="120" height="40" rx="8" /><text x="247" y="220">perf</text></g>
    <g class="node node--call"><rect x="335" y="200" width="120" height="40" rx="8" /><text x="395" y="220">bpftrace</text></g>
    <g class="node node--ok"><rect x="520" y="128" width="180" height="40" rx="8" /><text x="610" y="148">result + limiter</text></g>
  </svg>
  <figcaption>Active benchmarking reports the limit it hit, not just a number</figcaption>
</figure>

Configure the benchmark to run in steady state for a long time, so you can take your time with the tools. It is also good practice: you know the load, so you learn what each tool shows for it.

## An example: the "disk" test that wasn't

A 4 KiB random read test on a 2 GiB file reports more than a million IOPS from one NVMe drive:

```
$ fio --name=rr --filename=/data/fio.test --size=2G --rw=randread --bs=4k \
      --ioengine=psync --numjobs=4 --runtime=60 --time_based --group_reporting
[...]
  read: IOPS=1214k, BW=4742MiB/s (4972MB/s)(278GiB/60001msec)
```

Check it while it runs. With `-z`, `iostat` hides idle devices, and the drive doesn't appear at all:

```
$ iostat -dxz 1
Device     r/s   rkB/s  r_await  aqu-sz  %util
```

Count block I/O requests by process with `bpftrace`: only background kernel threads show up, not `fio`:

```
# bpftrace -e 'tracepoint:block:block_rq_issue { @[comm] = count(); }'
Attaching 1 probe...
^C
@[jbd2/nvme0n1p1]: 2
@[kworker/u16:3]: 5
```

And `cachestat` (from bcc; `cachestat-bpfcc` on Ubuntu) shows the page cache answering everything:

```
# cachestat 1
    HITS   MISSES  DIRTIES HITRATIO   BUFFERS_MB  CACHED_MB
 1209873        0       12  100.00%          312      11840
 1217340        0        4  100.00%          312      11840
```

The file fits in RAM and the reads are buffered: this measured the page cache, not the disk. Rerun with `--direct=1`, a file larger than RAM and `--ioengine=libaio --iodepth=32`, and `iostat` now shows the reads reaching `nvme0n1`.

The book does the same to the first test of `bonnie++`, which calls itself a hard drive benchmark: its "per character" output test turned out to be 1-byte writes into the page cache, with no disk I/O at all.

To see exactly which system calls a tool makes, run [strace]({{ site.baseurl }}{% link _modules/08-03-tracing.md %}) against it briefly (`strace -f -c -p PID`), then throw that run's numbers away: strace slows its target a lot.

## Profile the CPUs

CPU profiling of both the target and the benchmark tool is a quick, cheap check: whatever burns CPU during the run shows up, including things you did not expect.

```
# perf record -F 99 -a -g -- sleep 30
# perf script | stackcollapse-perf.pl | flamegraph.pl > bench.svg
```

`stackcollapse-perf.pl` and `flamegraph.pl` come from the FlameGraph repository. For the benchmark client alone, use `perf record -F 99 -g -p PID`.

For example: a disk benchmark on a new VM image runs 40% slower than on the old one, and the drives are only 30% busy. There is some system time, so you profile anyway. The flame graph is dominated by `kcryptd_crypt` and AES functions: the new image encrypts its disks with dm-crypt, and the CPU spent on encryption is the limiter. No faster disk would have helped.

## Find the limit with USE

During the run, apply the USE method to every resource (CPUs, memory, disks, network, and the client machines too). Either something hits its limit, or you are not pushing the system as hard as you think.

| Resource | Command | Saturated when |
|---|---|---|
| CPUs | `mpstat -P ALL 1` | all CPUs near 100%, or one CPU at 100% (a single thread) |
| Memory | `vmstat 1` | `si`/`so` swapping, or memory pressure in `/proc/pressure/memory` |
| Disks | `iostat -xz 1` | `aqu-sz` and `r_await`/`w_await` climbing |
| Network | `sar -n DEV 1` | throughput near the link speed, or drops and retransmits |

See [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) for reading these tools.

> **Note:** `%util` near 100 does not mean an SSD or NVMe drive is saturated: they serve many requests in parallel. Watch queue size and latency instead.

If no resource is busy, the limit is in software: locks, a thread pool, a connection limit, or the benchmark client.

## Compare with production

Workload characterization tells you whether the benchmark resembles your real workload. Measure the same attributes in production and in the benchmark, and compare:

| Attribute | Production | Benchmark |
|---|---|---|
| read/write mix | 92 / 8 | 50 / 50 |
| I/O size | 16 KiB | 4 KiB |
| access pattern | mostly random | random |
| working set | 40 GiB, mostly cached | 2 GiB, fully cached |
| concurrency | 200 connections | 4 threads |

Every mismatch is a reason the result may not apply to you.

> **Key idea:** analyze the benchmark while it runs. Confirm what it really exercises, profile it, and name the resource or software that stopped it from going faster.
