---
title: "Reading metrics"
order: 4
level: methods
summary: "What utilization and saturation really measure, how profiling samples, how caches pay off, and what you don't know yet."
topics: ["utilization", "saturation", "hit ratio", "profiling"]
takeaways:
  - "100% busy is not 100% capacity: `%util` in `iostat` is busy time, and an SSD or RAID can still take more."
  - "Any saturation costs time, because requests wait in a queue."
  - "Going from a 98% to a 99% cache hit ratio halves the misses, so judge caches by miss rate."
  - "A cache warms only as fast as the slow tier fills it, so expect slow performance after a restart."
  - "Unknown-unknowns turn into known-unknowns as you learn what could be checked."
---

## Common metrics

A **metric** is a statistic the system, an application or a tool produces about some activity. The usual types:

| Metric | Measures | Example |
|---|---|---|
| throughput | operations or bytes per second | 4,200 queries/s, 900 MB/s |
| IOPS | I/O operations (reads, writes) per second | 12,000 IOPS on a disk |
| utilization | how busy a resource is, in percent | CPU 75% |
| latency | time per operation, as an average or a percentile | p99 = 18 ms |

Read them in context: "throughput" means queries per second to a database team and bytes per second to a network team.

Two warnings before you trust any number:

- **Measuring costs something.** Collecting and storing metrics uses CPU and memory, which can slow the thing you measure (the **observer effect**). Tracing every event is the most expensive.
- **Metrics can be wrong.** They can be confusing, incomplete or plain buggy, for example a counter that was right until a new code path skipped it.

## Utilization

There are two definitions, and tools mix them:

| | Time-based | Capacity-based |
|---|---|---|
| definition | share of time the resource was busy: U = B / T (busy time over the interval) | share of its capacity in use |
| at 100% | busy all the time, but **may still accept more work** | full: **cannot** accept more |
| typical for | CPUs, disks (`%util` in `iostat`) | memory, file systems |

Picture an elevator. It is 100% *busy* if it is always moving between floors, yet it can still pick up more people. It is at 100% *capacity* only when it is full.

> **Note:** **100% busy is not 100% capacity.** `iostat -x` shows `%util` as busy time. An NVMe SSD or a RAID volume serves many requests in parallel, so it can show 100% and still take more work. Check latency and queue length before calling it full.

In this course, "utilization" means the time-based version (non-idle time), except for capacity resources such as memory.

## Saturation

**Saturation** is work the resource can't serve yet, usually waiting in a queue. It starts when capacity runs out:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 198" role="img" aria-label="As load grows, utilization rises until it reaches 100 percent capacity and then stays flat. Saturation is zero until that point and then grows with the extra load.">
    <path class="edge" d="M60 20V170H700" />
    <path class="edge" d="M60 170L360 50H690" />
    <path class="edge" d="M60 170H360L690 60" style="stroke-dasharray: 6 4" />
    <path class="edge" d="M360 50V170" style="stroke-dasharray: 2 4" />
    <text class="edge-label" x="36" y="54">100%</text>
    <text class="edge-label" x="530" y="40">utilization</text>
    <text class="edge-label" x="645" y="114">saturation</text>
    <text class="edge-label" x="360" y="190">100% capacity</text>
    <text class="edge-label" x="675" y="190">load</text>
  </svg>
  <figcaption>Past full capacity, extra load turns into queueing</figcaption>
</figure>

- **Any** saturation costs time: requests wait, so latency grows.
- With time-based utilization, queueing may start before or after 100%, depending on how much the resource can do in parallel.

## Profiling

**Profiling** builds a picture of what a target is doing by **sampling** its state at regular intervals and counting the samples. For CPUs, you sample the instruction pointer or the whole stack trace many times per second; the code paths that show up most often are the ones using the CPU.

```
# perf record -F 99 -a -g -- sleep 10    # sample all CPUs at 99 Hz for 10 s
# perf report                            # code paths, most samples first
```

Sampling is coarse: anything shorter or rarer than the sample interval can be missed. A higher rate sees more but costs more.

## Caching

A **cache** keeps data from a slow tier in a faster one, like disk blocks in RAM. Systems stack many caches: CPU L1, L2 and L3 in front of DRAM, the page cache in front of disks, application caches in front of databases.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="The application looks up data in the cache. On a hit the cache answers at once. On a miss the request goes on to the slower tier, such as a disk.">
    <defs><marker id="metrics-cache-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M134 50H226" marker-end="url(#metrics-cache-head)" />
    <path class="edge" d="M392 50H516" marker-end="url(#metrics-cache-head)" />
    <path class="edge" d="M310 74V116H68V78" marker-end="url(#metrics-cache-head)" />
    <text class="edge-label" x="180" y="40">lookup</text>
    <text class="edge-label" x="454" y="40">miss: slow</text>
    <text class="edge-label" x="190" y="136">hit: fast</text>
    <g class="node node--proc"><rect x="2" y="28" width="130" height="44" rx="8" /><text x="67" y="50">app</text></g>
    <g class="node node--ok"><rect x="228" y="28" width="162" height="44" rx="8" /><text x="309" y="50">cache (RAM)</text></g>
    <g class="node node--call"><rect x="518" y="28" width="198" height="44" rx="8" /><text x="617" y="50">slower tier (disk)</text></g>
  </svg>
  <figcaption>Every miss pays the price of the slower tier</figcaption>
</figure>

```
hit ratio = hits / (hits + misses)
runtime   = hits × hit latency + misses × miss latency
```

The gain is **not linear**, because a miss costs far more than a hit:

| Hit ratio | Misses per 100 accesses |
|---|---|
| 90% | 10 |
| 98% | 2 |
| 99% | 1 |

Going from 98% to 99% halves the slow accesses; going from 10% to 11% changes almost nothing. The **miss rate** (misses per second) is often easier to reason about, because it maps straight to the cost: workload A with a 95% hit ratio and 500 misses/s does 10x more disk reads than workload B with 85% and 50 misses/s.

A cache's **policy** decides what to keep when space runs out: keep the most recently used (MRU) or evict the least recently used (LRU), or the same by frequency (MFU, LFU). NFU is a cheaper, rougher LRU.

| State | Meaning |
|---|---|
| cold | empty or full of useless data; hit ratio near 0 |
| warm | some useful data, hit ratio not yet high |
| hot | mostly what's requested; hit ratio very high (say 99%) |

A cache warms only as fast as the slow tier can fill it. At 2,000 random reads/s of 8 KB, a disk delivers 16 MB/s, so filling 100 GB of cache takes almost 2 hours. Expect slow performance after every restart.

## Known and unknown

| Kind | Meaning | Example |
|---|---|---|
| known-knowns | you know to check it, and you know its value | CPU utilization is 10% |
| known-unknowns | you know you could check it, but haven't | what is keeping the CPUs busy? (you haven't profiled yet) |
| unknown-unknowns | you don't know it exists | device interrupts can eat a lot of CPU |

The more you learn, the more unknown-unknowns turn into known-unknowns you can go and check.

> **Key idea:** 100% busy is not 100% full; saturation, any amount of it, means waiting. Judge caches by their miss rate, and remember there are always things you haven't checked yet.
