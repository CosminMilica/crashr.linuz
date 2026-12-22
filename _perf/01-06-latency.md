---
title: "Latency"
order: 6
level: introduction
summary: "Time spent waiting: the metric that tells you how much faster things could get."
topics: ["latency", "speedup", "IOPS", "percentiles"]
takeaways:
  - "Latency is time spent waiting, and time adds up, so it shows how big a problem is."
  - "A 100 ms query with 80 ms blocked on disk can speed up at most 5x: 100 / (100 - 80)."
  - "IOPS cannot tell you this, because a change can cut IOPS while each I/O grows larger."
  - "Say which latency you mean: connection, request, disk I/O or query."
  - "Look at the distribution: 9 I/Os over 16 ms hide behind a fine-looking average."
---

## Time spent waiting

**Latency** is time spent waiting. In a broad sense it is how long any operation takes: a page load from click to paint, a database query, a file read. Users feel it directly, and high latency drives them away.

## Estimating the speedup

Latency lets you work out the best possible gain before you change anything. Take a query that takes 100 ms, of which 80 ms is spent blocked on disk reads:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="A 100 millisecond query: 80 milliseconds blocked on disk reads and 20 milliseconds on CPU. Removing the disk reads leaves 20 milliseconds, up to five times faster.">
    <path class="edge" d="M10 38V28H710V38" />
    <text class="edge-label" x="360" y="18">query latency: 100 ms</text>
    <g class="node node--call"><rect x="10" y="44" width="558" height="40" rx="6" /><text x="289" y="64">blocked on disk reads: 80 ms</text></g>
    <g class="node node--proc"><rect x="572" y="44" width="138" height="40" rx="6" /><text x="641" y="64">CPU: 20 ms</text></g>
    <text class="edge-label" x="360" y="114">cache the reads: 100 ms becomes 20 ms, up to 5x faster</text>
  </svg>
  <figcaption>The latency breakdown gives both the size of the problem and the most you can win</figcaption>
</figure>

```
maximum speedup = 100 ms / (100 ms - 80 ms) = 5x
```

The same number tells you how big the problem is: disk reads make the query up to 5 times slower.

## Why not IOPS?

Other metrics can't do this. Say a change cuts **IOPS** (I/O operations per second) by 80%. Is that good? You can't tell: if each I/O also became 10 times larger, the disks now move more data than before. IOPS depend on the type and size of the I/O; latency is time, and time adds up.

## Say which latency

"Latency" alone is ambiguous. In networking it might mean only the time to set up a connection, or the whole exchange including the data transfer. Add a word:

| Term | Measures |
|---|---|
| connection latency | time to establish a connection |
| request latency | time for a whole request, data included |
| disk I/O latency | time for one disk I/O to complete |
| query latency | time for one database query |

## Averages hide things

Some parts of a system report only an average latency, some none at all. BPF tools (see [Looking inside]({{ site.baseurl }}{% link _perf/01-07-looking-inside.md %})) can measure latency at any point you choose and show the whole **distribution**. Here BCC's `biolatency` shows disk I/O latency as a histogram:

```
# biolatency-bpfcc 10 1
Tracing block device I/O... Hit Ctrl-C to end.

     usecs               : count     distribution
        64 -> 127        : 214      |*****                                   |
       128 -> 255        : 1490     |****************************************|
       256 -> 511        : 903      |************************                |
       512 -> 1023       : 121      |***                                     |
      1024 -> 2047       : 20       |                                        |
      2048 -> 4095       : 0        |                                        |
      4096 -> 8191       : 0        |                                        |
      8192 -> 16383      : 0        |                                        |
     16384 -> 32767      : 9        |                                        |
```

Most I/O finishes in under half a millisecond, but 9 took over 16 ms. The average looks fine; those 9 are the slow requests users complain about.

> **Key idea:** latency is time, and time adds up, so it tells you both how big a problem is and how much you can gain. Always say which latency you mean, and look at the distribution, not just the average.
