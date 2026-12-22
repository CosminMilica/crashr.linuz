---
title: "Choosing indicators"
order: 2
level: slos
summary: "Start from what users do, then pick a few SLIs per journey. A menu of SLI types for serving, storage and pipeline systems."
topics: ["SLI types", "user journey", "freshness", "correctness"]
takeaways:
  - "A good SLI describes something users notice, like \"my payment went through\"; CPU and queue depth are causes."
  - "Start with one service, its users, their two or three key actions and the path each takes, then attach one or two SLIs."
  - "Pick SLI types by system: availability and latency for APIs, freshness and coverage for pipelines, durability for storage."
  - "Keep 1 to 3 SLIs per user journey; throughput measures load, not quality, so leave it out of SLOs."
---

## Start from the user, not from the metrics list

Your monitoring system holds thousands of series. Almost none of them is a good SLI. A good SLI describes something a user would notice, such as "my payment went through" or "my search came back". CPU load and queue depth are causes; users never see them (see [symptoms vs causes]({{ site.baseurl }}{% link _obs/03-03-symptoms-vs-causes.md %})).

A practical way to start, adapted from the SRE Workbook:

1. Pick **one** service.
2. Decide who its users are (customers, another team, a batch job).
3. List the two or three things those users do most often or cannot live without.
4. Sketch the path each takes through your components.
5. Attach one or two SLIs to the steps that matter.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="A shopper's journey has three steps: search, add to cart, pay. Under each step hangs the indicator that captures it: share of searches answered fast, share of cart calls that succeed, share of payments that succeed and are fast. Pay is highlighted as the most critical step.">
    <defs><marker id="o0202-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H296" marker-end="url(#o0202-arrow)" />
    <path class="edge" d="M466 40H591" marker-end="url(#o0202-arrow)" />
    <path class="edge" d="M86 70V120" marker-end="url(#o0202-arrow)" />
    <path class="edge" d="M381 70V120" marker-end="url(#o0202-arrow)" />
    <path class="edge" d="M676 70V120" marker-end="url(#o0202-arrow)" />
    <g class="node node--proc"><rect x="1" y="10" width="170" height="60" rx="8" /><text x="86" y="45">1. search</text></g>
    <g class="node node--proc"><rect x="296" y="10" width="170" height="60" rx="8" /><text x="381" y="45">2. add to cart</text></g>
    <g class="node node--call"><rect x="591" y="10" width="170" height="60" rx="8" /><text x="676" y="45">3. pay</text></g>
    <g class="node node--muted"><rect x="1" y="122" width="170" height="64" rx="8" /><text x="86" y="144">searches</text><text x="86" y="166">answered fast</text></g>
    <g class="node node--muted"><rect x="296" y="122" width="170" height="64" rx="8" /><text x="381" y="144">cart calls</text><text x="381" y="166">that succeed</text></g>
    <g class="node node--ok"><rect x="591" y="122" width="170" height="64" rx="8" /><text x="676" y="144">payments ok</text><text x="676" y="166">and fast enough</text></g>
  </svg>
  <figcaption>One indicator per important step of a journey, not one per component</figcaption>
</figure>

## A menu of SLI types

The book groups services into a few kinds; the Workbook turns that into a longer menu. Pick from it instead of inventing names.

| Kind of system | Typical SLIs | A "good event" is... |
|---|---|---|
| Request-driven (API, web) | availability, latency | a request answered without a server error, below a time threshold |
| Storage | availability, latency, durability | a read or write that succeeds and is fast; an object that is still readable |
| Pipeline, stream, ETL | freshness, coverage, throughput | an output no older than N minutes; a record that was processed |
| Scheduled batch job | freshness, run time | the last successful run is younger than the schedule allows |
| Anything that returns data | correctness | an answer that is the right one (checked by a prober or a replayed sample) |

- **Freshness** is the age of the data users see. For a pipeline it is often the best SLI there is.
- **Coverage** is the share of the data or users the system actually handled.
- **Correctness** is hard to measure but worth a sampled check. A fast wrong answer is an error.
- **Durability** for storage is measured by checks and repair statistics, not by request counters.

## How many, and what to leave out

| Too few | About right | Too many |
|---|---|---|
| a blind spot users find first | 1 to 3 SLIs per user journey | nobody knows which one matters |
| "availability only" | availability and latency | 25 dashboards of ratios |

> **Note:** **Throughput** is a measure of load, not of quality. It is set by your users, so you cannot promise a value for it. Use it to size the system and to spot anomalies, and leave it out of your SLOs. The book lists it among SLIs; the Workbook's examples use only ratios. Traffic stays a signal on your dashboards: see [golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}).

Start simple. Your first SLI does not have to be right; it has to exist and be reviewed. You improve it as you learn where it disagrees with what users report.

> **Key idea:** Choose a few indicators that follow user journeys (availability, latency, freshness, correctness), express each as good over valid events, and leave causes and raw load out of your SLOs.
