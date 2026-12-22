---
title: "Resolution"
order: 8
level: monitoring
summary: "How often to measure, what a scrape interval can miss, what it costs, and why histograms keep short spikes visible."
topics: ["scrape interval", "resolution", "cost", "rate windows"]
takeaways:
  - "Choose the coarsest interval that answers the question: 15 to 30 s for alert counters, 1 to 5 min for disk, hours for trends."
  - "A gauge misses a spike between scrapes, while counters and histograms keep its shape."
  - "Use a `rate()` window of at least four scrape intervals: `rate(x[1m])` on a 30 s scrape goes blank when one scrape fails."
  - "Halving the interval doubles ingestion and storage; 100,000 series at 15 s is about 6,700 samples per second."
  - "Alert delay is scrape interval plus rule evaluation plus `for:` plus notification grouping; add them up."
---

Not everything needs the same sampling rate. The goal is the coarsest resolution that still answers your question.

## Match the interval to the question

| Thing you watch | Reasonable interval | Why |
|---|---|---|
| request counters and histograms for alerts | 15 to 30 s | alerts react within a minute or two |
| CPU or load, to catch hot spikes | 15 s, or use histograms | a one-minute average hides short bursts |
| a black-box probe for a 99.9% target | 30 to 60 s | more often adds cost, not information |
| disk usage | 1 to 5 min | it changes slowly |
| capacity trends | hours, from downsampled data | you only want the slope |

Prometheus defaults to a 1 minute `scrape_interval` and a 1 minute `evaluation_interval`. Override them per job when a target needs something different:

```yaml
global:
  scrape_interval: 30s
  scrape_timeout: 10s
  evaluation_interval: 30s
scrape_configs:
  - job_name: checkout
    static_configs:
      - targets: ["checkout:8080"]
  - job_name: node
    scrape_interval: 15s
    static_configs:
      - targets: ["node1:9100"]
```

`scrape_timeout` must be shorter than the interval.

## What a scrape can miss

<figure class="flow" style="--w: 545px">
  <svg viewBox="-2 -2 545 115" role="img" aria-label="A five second spike at 17 seconds is missed by a gauge sampled every 60 seconds, but a counter or histogram still counts it.">
    <defs><marker id="o0308-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="31" width="117" height="48" rx="8" /><text x="59.5" y="45.5">5 s spike</text><text x="59.5" y="64.5">at t=17 s</text></g>
    <g class="node node--call"><rect x="228" y="1" width="312" height="40" rx="8" /><text x="384" y="22">gauge sampled every 60 s: missed</text></g>
    <g class="node node--ok"><rect x="228" y="71" width="312" height="40" rx="8" /><text x="384" y="92">counter or histogram: counted</text></g>
    <path class="edge" d="M118 55H173V21H228" marker-end="url(#o0308-arrow)" />
    <path class="edge" d="M118 55H173V91H228" marker-end="url(#o0308-arrow)" />
  </svg>
  <figcaption>Cumulative metrics remember events between scrapes, gauges do not</figcaption>
</figure>

A **gauge** shows only its value at scrape time. A 5 second CPU spike between two scrapes never appears. A **counter** keeps adding up, so the next scrape still shows how much happened in between; a **histogram** is a set of counters, so it keeps the shape of the spike too. That is the cheap, modern form of the book's trick of counting into buckets inside the process and shipping only the buckets: instead of sampling CPU once a second yourself, record durations or utilisation into a histogram and let Prometheus read it every 30 s.

## Rate windows and the interval

`rate()` needs at least two samples in its window. A common rule is to use a window of at least four scrape intervals:

| Scrape interval | Smallest sensible `rate()` window |
|---|---|
| 15 s | 1m |
| 30 s | 2m |
| 60 s | 4m |

With a 30 s interval, `rate(x[1m])` has two samples and goes blank when one scrape fails. In Grafana, `$__rate_interval` picks a safe window for you. More in [rate and increase]({{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %}).

A query looks back five minutes by default for the latest sample, so a target that stopped answering can still show its last value for a while. If a gauge looks frozen, check `up` first.

## What resolution costs

Cost is series times samples per second:

| Series | Interval | Samples per second |
|---|---|---|
| 100,000 | 60 s | about 1,700 |
| 100,000 | 30 s | about 3,300 |
| 100,000 | 15 s | about 6,700 |

Halving the interval doubles ingestion, storage and the load on queries. Before you go to 5 s, ask which alert needs it.

Tools to keep the cost down:

- **Recording rules** precompute slow queries, so dashboards read one series instead of aggregating thousands ([recording rules]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})).
- **Fewer, more useful series**: see [cardinality]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %}).
- **Long-term stores** can downsample old data, for example Thanos keeps coarser copies for long ranges. Check your backend's docs for what it offers.
- **Short retention for raw data**, long retention for the few series that feed trends.

## Freshness is part of resolution

A fast interval does not help if data takes minutes to arrive. Alert delay is roughly scrape interval, plus rule evaluation, plus the rule's `for:`, plus notification grouping. Add them up for your pager path and make sure the total fits your response goal.

> **Key idea:** choose the coarsest interval that answers the question, prefer counters and histograms because they keep spikes visible between scrapes, and use a rate window of about four scrape intervals.
