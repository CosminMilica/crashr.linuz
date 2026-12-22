---
title: "Two cases"
order: 11
level: introduction
summary: "Two short investigations: slow disks that were really a memory problem, and a load test limited by its own client."
topics: ["case study", "page cache", "non-regression", "cachestat"]
takeaways:
  - "Write a problem statement before touching anything: what, since when, what changed, why blame this."
  - "One-minute averages hide short peaks; check at one-second resolution."
  - "Compare with a healthy twin: page cache hit ratio 91% vs 98% pointed at memory, not disks."
  - "If the server is idle at the throughput ceiling, the limit is elsewhere, such as the load generator."
---

## Case 1: "the disks are slow"

A database team files a ticket: slow disks on one server.

| Step | What the admin did | Lesson |
|---|---|---|
| 1 | Asked: is there a real database problem, how is it measured, since when, what changed, why blame the disks? | write a problem statement before touching anything |
| 2 | Answer: queries over 1 s went from none to dozens per hour this week; a dashboard showed busy disks | the problem is real, the cause is a guess |
| 3 | Checked all resources (USE method): disks ~80% busy and climbing, CPU and network steady | check every resource, not only the suspect |
| 4 | `iostat 1`: at one-second resolution the disks often hit 100% and queue | 1-minute averages hide short peaks |
| 5 | `offcputime`: the database blocks on file system reads during queries | prove the slow part is on the request path |
| 6 | Query rate steady, file system only 30% full, but page cache hit ratio (`cachestat`) 91% vs 98% on similar servers | compare with a healthy twin |
| 7 | Found a prototype app on the box with growing memory use | the cause was memory, not disks |

<figure class="flow" style="--w: 724px">
  <svg viewBox="0 0 724 150" role="img" aria-label="A prototype app grows in memory, so the page cache shrinks, so the cache hit ratio drops, so there are more disk reads, so the disks hit 100 percent busy, so database queries are slow.">
    <defs><marker id="cases-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 30H249" marker-end="url(#cases-head)" />
    <path class="edge" d="M472 30H499" marker-end="url(#cases-head)" />
    <path class="edge" d="M611 50V98" marker-end="url(#cases-head)" />
    <path class="edge" d="M500 120H474" marker-end="url(#cases-head)" />
    <path class="edge" d="M250 120H224" marker-end="url(#cases-head)" />
    <g class="node node--call"><rect x="1" y="10" width="220" height="40" rx="8" /><text x="111" y="30">prototype app grows</text></g>
    <g class="node node--muted"><rect x="251" y="10" width="220" height="40" rx="8" /><text x="361" y="30">page cache shrinks</text></g>
    <g class="node node--muted"><rect x="501" y="10" width="220" height="40" rx="8" /><text x="611" y="30">hit ratio drops</text></g>
    <g class="node node--muted"><rect x="501" y="100" width="220" height="40" rx="8" /><text x="611" y="120">more disk reads</text></g>
    <g class="node node--muted"><rect x="251" y="100" width="220" height="40" rx="8" /><text x="361" y="120">disks hit 100%</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="220" height="40" rx="8" /><text x="111" y="120">slow DB queries</text></g>
  </svg>
  <figcaption>The disks only carried the symptom; the cause was memory, several steps earlier</figcaption>
</figure>

The app was moved to another server, the page cache grew back, and the slow queries went to zero.

## Case 2: is the new version slower?

Before a release, an engineer runs a **non-regression test**: is the new version slower than the current one?

| Step | What happened | Lesson |
|---|---|---|
| 1 | Used an old in-house load generator; compared its requests with production access logs | check that the test load looks like the real one (here: average load, no peaks) |
| 2 | Raised the load in steps of 100 req/s: both versions flattened at ~700 req/s, server mostly idle | if the server is idle at the ceiling, the limit is elsewhere |
| 3 | Ran both versions at a fixed 700 req/s: CPU 20% vs 30% | cost per request reveals a regression that throughput hid |
| 4 | Looked at the client: a single thread at 100% CPU | the load generator was the bottleneck |
| 5 | Ran the client on several machines: 3,500 vs 2,300 req/s at 100% server CPU | confirmed: the new version is about 35% slower |

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 70" role="img" aria-label="A load generator with one thread at 100 percent CPU can send at most 700 requests per second, while the server it tests is mostly idle.">
    <defs><marker id="cases2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 45H418" marker-end="url(#cases2-head)" />
    <text class="edge-label" x="320" y="35">700 req/s, no more</text>
    <g class="node node--call"><rect x="1" y="25" width="220" height="40" rx="8" /><text x="111" y="45">client: 1 thread</text></g>
    <g class="node node--muted"><rect x="420" y="25" width="218" height="40" rx="8" /><text x="529" y="45">server: idle</text></g>
  </svg>
  <figcaption>The ceiling was in the test tool, not in the software under test</figcaption>
</figure>

Next steps: a CPU flame graph of the new version to find which code costs more, and a bug filed against the single-threaded load generator.

> **Key idea:** question the first suspect, check every resource, and compare with a healthy baseline. In a benchmark, make sure the thing you are testing is the real limit.
