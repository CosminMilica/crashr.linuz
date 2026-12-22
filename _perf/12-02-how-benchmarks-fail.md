---
title: "How benchmarks fail"
order: 2
level: benchmarking
summary: "Sixteen classic benchmarking mistakes, fallacies and misdeeds, and how to avoid each."
topics: ["casual benchmarking", "variance", "benchmark paradox"]
takeaways:
  - "Casual benchmarking measures A and concludes C, and a wrong number looks just as convincing as a right one."
  - "Check the success/error ratio and the variance; never trust a run shorter than a second."
  - "Change one factor at a time, and copy the production configuration to the test box."
  - "Winning every one of 3 benchmarks at 50% odds each happens only 12.5% of the time."
  - "Treat vendor numbers as an upper bound and read the fine print."
---

## Measure A, conclude C

Most failures come down to one pattern, **casual benchmarking**:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>you benchmark </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>A</code><small>intended target</small></span>
    <span class="part part--plain"><code>, measure </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>B</code><small>what really ran</small></span>
    <span class="part part--plain"><code>, conclude </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>C</code><small>what you report</small></span>
  </div>
  <figcaption>Example: a "disk" test that hits the page cache, reported as disk speed</figcaption>
</figure>

A thermometer that reads 1,000 degrees in your living room is obviously broken. Benchmark numbers give no such hint: you rarely know what a plausible value is, so a wrong one looks just as convincing as a right one. A "disk" benchmark that really measures the file system cache can be off by orders of magnitude, and nothing in its output tells you.

## Mistakes in measuring

| # | Failure | What goes wrong | Do instead |
|---|---|---|---|
| 1 | **Casual benchmarking** | fire and forget; the tool measures something other than what you think | check what was actually exercised, during the run |
| 2 | **Blind faith** | "it's popular and open source, so it's right" | popularity proves nothing; the risk is mostly in how results are read |
| 3 | **Numbers without analysis** | a bare result, no limiter, no explanation | report the limit found; list the assumptions you did not check |
| 4 | **Complex tools** | the tool is too big to understand, or is itself the bottleneck (often single-threaded) | prefer short, readable tools: C for micro-benchmarks, the client's own language for simulations |
| 5 | **Testing the wrong thing** | benchmarking disks for an app that runs from cache; tuning a product for an irrelevant benchmark | characterize the real workload first, then pick the test |
| 6 | **Ignoring the environment** | default tunables and file system on the test box, tuned ones in production | copy the production configuration |
| 7 | **Ignoring errors** | requests failed or timed out, and the error latency became the "result" | check the success/error ratio on every run |
| 8 | **Ignoring variance** | a steady average rate replaces bursts (e.g. writes flushed every few seconds) | model bursts and mixes, not just averages |
| 9 | **Ignoring perturbations** | backups, cron jobs, monitoring agents or noisy cloud neighbors during the run | run minutes not seconds, repeat, check the standard deviation, keep latency distributions |
| 10 | **Changing multiple factors** | the two runs differ in network path, host or instance as well as the thing tested | change one factor; in the cloud, test several instances and take the median or distribution |

> **Note:** never trust a run shorter than a second. Interrupts, scheduler decisions and cold CPU caches can dominate it. Repeat each test several times and look at how much the results spread.

If you have no time to verify a result, attach the open assumptions to it, for example: the tool has no bugs; the disk test really did disk I/O; it drove the disk to its limit; this I/O pattern matters for our app. That list becomes the to-do list if the number turns out to matter.

## The benchmark paradox

Buyers who want certainty run several benchmarks and pick the product only if it wins **all** of them. If your product has an even chance on each:

| Benchmarks to win | Chance of winning all |
|---|---|
| 1 | 50% |
| 2 | 25% |
| 3 | 12.5% |
| 5 | about 3% |

So a product with 50/50 odds per benchmark usually loses the evaluation. Ignoring benchmarks because "they're a coin flip anyway" is itself a failure.

## Misdeeds in the industry

| # | Failure | What goes wrong | Do instead |
|---|---|---|---|
| 11 | **Benchmark paradox** | see above: several coin flips are not a coin flip | take every benchmark seriously |
| 12 | **Benchmarking the competition** | your rival's product is untested and untuned, so the comparison is unrealistic and its users notice | tune theirs seriously (docs, forums, bug trackers, outside experts), then tune yours just as much |
| 13 | **Friendly fire** | your own team publishes numbers from a misconfigured, old or underpowered setup | test the best configuration, drive it to a real limit, and let engineering review before publishing |
| 14 | **Misleading benchmarks** | true numbers, missing context: an unsellable configuration, no price, a vague "2x faster" | read the fine print; treat vendor numbers as an upper bound |
| 15 | **Benchmark specials** | the product is tuned to score on a known benchmark, not to help customers | prefer audited industry benchmarks with rules against it |
| 16 | **Cheating** | made-up results | rare in practice; reproduce what matters to you |

> **Key idea:** a benchmark number is wrong until analysis shows otherwise. Check what really ran, what errored, what varied, and what else changed.
