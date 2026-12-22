---
title: "Key terms"
order: 1
level: methods
summary: "The words every performance discussion uses: IOPS, throughput, latency, utilization, saturation, bottleneck."
topics: ["IOPS", "throughput", "latency", "utilization"]
takeaways:
  - "Rates (IOPS, throughput) say how much, times (response time, latency) say how long."
  - "Utilization is how busy a resource is; saturation is work queued because it cannot take more yet."
  - "Latency is the wait before service, response time is the whole operation, so always name what a latency measures."
  - "A high rate is not a problem by itself: 50,000 IOPS at low latency is healthy, 500 IOPS at 200 ms is not."
---

## The vocabulary

Every method in this section uses the same handful of words. Learn them once:

| Term | Meaning |
|---|---|
| **IOPS** | I/O operations per second. For a disk: reads plus writes per second |
| **throughput** | rate of work done. For networks and disks usually bytes (or bits) per second; for databases often operations or transactions per second |
| **response time** | total time for one operation to finish: waiting, being served, and returning the result |
| **latency** | time an operation spends **waiting** before it is served. Often used loosely to mean the whole response time |
| **utilization** | how busy a resource was: the share of an interval it spent doing work. For storage-like resources (memory), the share of capacity in use |
| **saturation** | how much work is **queued** because the resource can't take it yet |
| **bottleneck** | the resource that limits the performance of the whole system |
| **workload** | the load applied to the system: requests, queries, commands sent by clients |
| **cache** | a small, fast storage area that keeps copies of data so you don't have to reach a slower tier |

## Time inside one operation

Three of these words describe the same operation from different angles:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 96" role="img" aria-label="Response time covers one whole operation. It is made of time spent waiting in a queue, called latency in the strict sense, followed by service time, when the resource actually does the work.">
    <path class="edge" d="M2 36V26H718V36" />
    <text class="edge-label" x="360" y="16">response time</text>
    <g class="node node--call"><rect x="2" y="44" width="340" height="44" rx="8" /><text x="172" y="66">waiting (latency)</text></g>
    <g class="node node--proc"><rect x="346" y="44" width="372" height="44" rx="8" /><text x="532" y="66">service time</text></g>
  </svg>
  <figcaption>The wait grows when the resource is saturated; the service time does not</figcaption>
</figure>

Because "latency" is used both ways, always say **what** it measures: disk I/O latency, query latency, TCP connect latency.

## Rates, times and states

The terms fall into three groups. Knowing the group tells you what a number can and can't say:

| Group | Terms | Answers |
|---|---|---|
| rates | IOPS, throughput | how much work is being done |
| times | response time, latency | how long the work takes |
| resource state | utilization, saturation | how close a resource is to its limit |

> **Note:** a high rate is not a problem by itself. A system doing 50,000 IOPS with low latency is healthy; one doing 500 IOPS with 200 ms latency is not.

> **Key idea:** rates say how much, times say how long, utilization and saturation say how close to the limit. Always name what a latency measures.
