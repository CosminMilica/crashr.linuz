---
title: "Know the app"
order: 1
level: applications
summary: "What to learn about an application first, how to set a goal, and why the common case and Big O matter."
topics: ["SLO", "Apdex", "common case", "Big O"]
takeaways:
  - "Before measuring, learn what the app does, its operations, SLO, configuration, host and metrics."
  - "Pick one goal, latency, throughput, utilization or price, and put a number on it."
  - "Tune the code paths production runs most: on CPU for CPU-bound apps, leading to I/O for I/O-bound ones."
  - "Prefer software you can observe: you can only remove work you can see."
  - "Big O warns of scale: for 1,000 items O(n²) is 1,000,000 steps while binary search needs about 10."
---

## Questions to ask first

Applications are where the work happens, so tuning them usually pays off most. Before you measure anything, build a picture of what the app is and how it runs:

| Ask about | What you want to know |
|---|---|
| Function | database, web server, load balancer, cache, file server? |
| Operations | what it serves (queries, HTTP requests) and at what rate |
| Target | is there an **SLO**, e.g. "99.9% of requests under 100 ms"? |
| CPU mode | user-level processes (most apps) or kernel code (NFS server, BPF programs) |
| Configuration | which tunables were changed from the defaults (buffers, caches, threads), and why |
| Host | bare metal or cloud instance, CPUs, memory, disks, and their limits |
| Metrics and logs | built-in counters, an API, a slow-request log with latencies |
| Version and bugs | are you on a recent release? Do the release notes or the bug tracker mention your problem? |
| Source and people | is the code open? Who writes about its performance? |

The goal is a high-level view: what it does, how it is built, how it behaves. A diagram of its internal components is worth a lot if you can find one.

## Pick a goal

Without a goal, analysis becomes a fishing trip. Pick one of four kinds:

| Goal | Means |
|---|---|
| latency | short or steady response times |
| throughput | more operations or bytes per second |
| resource utilization | doing the same work with less CPU, memory or I/O |
| price | better performance per dollar |

Then put a number on it:

- average request latency of 5 ms
- 95% of requests in 100 ms or less (a **percentile** target)
- no request slower than 1 s (no outliers)
- at least 10,000 requests/s per server of a given size, or per CPU if the size varies
- disks under 50% busy at 10,000 requests/s

With a goal, you go looking for its **limiter**: often disk or network I/O for latency, CPU for throughput. Keep the goal in mind when you pick techniques, since some trade one goal for another: a bigger I/O size helps throughput but can hurt latency. For a throughput target, also say which operations you mean, because a cheap lookup and an expensive report are not equal.

### Apdex

Some teams track an **Apdex** score: each request is rated satisfied, tolerating or frustrated against a latency threshold, then:

```
Apdex = (satisfied + 0.5 × tolerating) / total
```

It runs from 0 (everyone frustrated) to 1 (everyone satisfied).

## Optimize the common case

An app has thousands of code paths; tuning a random one is a lot of work for little gain. Find the path the **production** workload runs most and start there:

- CPU-bound app: the code paths most often on CPU.
- I/O-bound app: the code paths that most often lead to I/O.

Profiles and flame graphs, covered in [Where time goes]({{ site.baseurl }}{% link _perf/05-04-where-time-goes.md %}), show you which paths those are.

## Prefer what you can see

The biggest wins usually come from removing work that should not happen at all, and you can only remove what you can see. If app A benchmarks 10% faster than app B but is a black box, while B comes with good observability, B is often the better long-term choice: what you find with its tools can easily beat 10%. The same goes for languages and runtimes: mature ones (C, Java) have far more tools than brand-new ones.

## Big O

**Big O notation** describes how an algorithm's cost grows with the input size *n*. It helps you spot code that will fall over at scale.

| Notation | Example | Steps for n = 1,000 |
|---|---|---|
| O(1) | a flag check, a hash lookup | 1 |
| O(log n) | binary search in a sorted array | ~10 |
| O(n) | walking a linked list | 1,000 |
| O(n log n) | quicksort, average case | ~10,000 |
| O(n²) | bubble sort, nested loops over the same list | 1,000,000 |
| O(2ⁿ) | brute-force subsets | astronomical |
| O(n!) | brute-force travelling salesman | worse still |

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 260" role="img" aria-label="Run time against input size for five orders of growth. O of 1 stays flat, O of log n barely rises, O of n climbs steadily, O of n log n and O of n squared shoot off the top of the chart early.">
    <defs><marker id="bigo-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M60 225H600" marker-end="url(#bigo-head)" />
    <path class="edge" d="M60 225V18" marker-end="url(#bigo-head)" />
    <text class="edge-label" x="330" y="250">input size n</text>
    <text class="edge-label" x="30" y="125">time</text>
    <path class="edge" d="M70 212 L590 212" />
    <path class="edge" d="M70 212 L87 209 L104 207 L120 206 L137 205 L154 204 L187 203 L221 202 L271 201 L322 200 L372 199 L439 198 L523 198 L590 197" />
    <path class="edge" d="M70 212 L590 119" />
    <path class="edge" d="M70 214 L87 209 L104 201 L120 191 L137 180 L154 168 L171 156 L187 143 L204 129 L221 115 L238 101 L255 86 L271 71 L288 55 L305 39 L322 25" />
    <path class="edge" d="M70 212 L87 203 L104 188 L120 167 L137 140 L154 107 L171 68 L187 25" />
    <text class="edge-label" x="640" y="222">O(1)</text>
    <text class="edge-label" x="645" y="196">O(log n)</text>
    <text class="edge-label" x="630" y="123">O(n)</text>
    <text class="edge-label" x="190" y="16">O(n²)</text>
    <text class="edge-label" x="330" y="16">O(n log n)</text>
  </svg>
  <figcaption>Small inputs hide the difference; large inputs make it dominate</figcaption>
</figure>

Use it to estimate the gain of a better algorithm: for 1,000 sorted items, binary search needs about 10 comparisons where a linear scan needs up to 1,000. Trouble often appears the first time an app serves more users or objects than ever before and an O(n²) path turns pathological. The fix is a better algorithm or splitting the data into smaller groups.

> **Note:** Big O ignores constant costs. For small *n*, a "worse" algorithm with less overhead per step can be faster.

> **Key idea:** learn what the app does, set a measurable goal, then work on the code paths production runs most. Choose software you can observe, and watch for algorithms that scale badly.
