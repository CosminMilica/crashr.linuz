---
title: "Why benchmark"
order: 1
level: benchmarking
summary: "What benchmarks are for, what makes one useful, and the four things you must know before trusting a result."
topics: ["benchmark", "price/performance", "limiter"]
takeaways:
  - "Benchmarks let you compare choices, catch regressions and find limits before production does."
  - "A good benchmark is repeatable, observable, portable, easy to present, realistic and runnable."
  - "Compare systems on price/performance, or flip it to performance/price so bigger is better."
  - "Before trusting a number, ask what was tested, what limited it, what perturbed it and what you can conclude."
---

## What benchmarks are for

A **benchmark** runs a known workload in a controlled way, so you can compare choices, catch regressions and find limits before production finds them for you. The limit may be a hardware resource, a cloud quota or throttle, or the application itself.

| Reason | What you learn |
|---|---|
| **System design** | which system, component or application to pick, often as price/performance |
| **Proof of concept** | whether new hardware or software holds up under load before you commit |
| **Tuning** | which tunables are worth trying on the real workload |
| **Development** | non-regression tests on every change, and where the product hits its limits |
| **Capacity planning** | how far a system scales, as input for models or as a direct limit |
| **Troubleshooting** | whether a component still reaches its maximum, e.g. network throughput between two hosts |
| **Marketing** | the best number the product can reach ("benchmarketing") |

On premises, a hardware evaluation can take weeks: ship, rack, install, test. In the cloud you create a large environment in minutes, benchmark it and delete it for little money. You can even try a new instance type directly with production traffic, and keep micro-benchmarks to explain any difference you see.

## What makes a benchmark good

A useful benchmark is:

| Property | Why |
|---|---|
| **repeatable** | so two runs can be compared |
| **observable** | so you can analyze what happened during the run |
| **portable** | so it runs on competitors and across product versions |
| **easy to present** | so everyone understands the result |
| **realistic** | so it reflects what users will see |
| **runnable** | so developers can test a change quickly |

When you compare systems to buy one, add **price/performance**: the cost of the system (for example over five years) divided by its benchmark score. Inverting it as **performance/price** is easier to read, because bigger is better.

## A number is not a result

A study of hundreds of file system and storage benchmarks in research papers found most of them flawed. The usual mistake is to stop at the number. Before you trust a result, you need four answers:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 186" role="img" aria-label="Run the benchmark, get a number, analyze it, then draw a conclusion. The analysis asks what was tested, what limited it, what perturbed it, and what it means for your environment.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M153 40H211" marker-end="url(#why-head)" />
    <path class="edge" d="M325 40H383" marker-end="url(#why-head)" />
    <path class="edge" d="M507 40H565" marker-end="url(#why-head)" />
    <path class="edge" d="M445 62V82" />
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">run benchmark</text></g>
    <g class="node node--muted"><rect x="213" y="20" width="110" height="40" rx="8" /><text x="268" y="40">a number</text></g>
    <g class="node node--call"><rect x="385" y="20" width="120" height="40" rx="8" /><text x="445" y="40">analysis</text></g>
    <g class="node node--ok"><rect x="567" y="20" width="130" height="40" rx="8" /><text x="632" y="40">conclusion</text></g>
    <g class="node node--muted"><rect x="335" y="84" width="220" height="96" rx="8" /><text x="445" y="104">what was tested?</text><text x="445" y="126">what limited it?</text><text x="445" y="148">what perturbed it?</text><text x="445" y="170">what does it mean?</text></g>
  </svg>
  <figcaption>The analysis step is what turns a number into a result</figcaption>
</figure>

| Question | Meaning |
|---|---|
| What was tested? | the code paths and resources the workload really exercised |
| What was the limiter? | the resource or software that stopped it going faster |
| Any perturbations? | anything else running, or changing, during the run |
| What can you conclude? | how the result applies to *your* environment |

The best time to answer them is **while the benchmark runs**, with the usual observability tools. A common anti-pattern is to let someone run the benchmark alone and bring in an expert afterwards to explain a number nobody can look at anymore.

> **Note:** a benchmark tells you how fast the system runs *that benchmark*. Whether that predicts your workload is a separate question, and it is yours to answer.

A small custom load generator is often easier to analyze than a big off-the-shelf suite. When you only have someone else's result, ask the same four questions of whatever they published (see [Questions to ask]({{ site.baseurl }}{% link _perf/12-06-questions-to-ask.md %})).

> **Key idea:** benchmarks exist to compare, catch regressions and find limits. A result counts only when you know what it tested and what limited it.
