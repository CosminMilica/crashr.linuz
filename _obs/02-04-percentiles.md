---
title: "Percentiles"
order: 4
level: slos
summary: "Why averages hide slow requests, how to turn latency into a good-over-valid ratio, and what to write down so everyone computes the SLI the same way."
topics: ["percentiles", "histograms", "latency SLI", "definitions"]
takeaways:
  - "The mean describes nobody: 950 requests at 120 ms and 50 at 4 s average 314 ms, yet 5% of users wait four seconds."
  - "Write a latency SLI as a ratio (\"99% of requests within 300 ms\"), not a percentile; ratios aggregate and give a budget."
  - "A classic histogram only answers for its bucket boundaries, so add a `0.3` bucket before you promise 300 ms."
  - "`sum` the buckets across instances before you divide or take a quantile."
  - "Write down valid events, good events, measurement point, aggregation, evaluation and window, then put it in one recording rule."
---

## The average hides the tail

Take 1,000 checkout requests: 950 finish in 120 ms and 50 take 4 s (a slow payment provider).

| Statistic | Value | Looks like |
|---|---|---|
| mean | 0.95 x 0.12 + 0.05 x 4 = 0.314 s | "a bit slow" |
| median (p50) | 0.12 s | "fine" |
| p99 | 4 s | "5% of customers wait four seconds" |

The mean describes nobody: no real request took 314 ms. Users remember the slow ones, and a page that fires ten calls meets at least one slow call far more often than one in a hundred. Latency data is lumpy, so summarize it with **percentiles** or with **counts under a threshold**, never with the mean alone. The background is in [averages and percentiles]({{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}) and [tail latency]({{ site.baseurl }}{% link _obs/03-07-tail-latency.md %}).

## Two ways to write a latency SLI

| Form | Reads as | Problem |
|---|---|---|
| percentile target | "p99 below 300 ms" | cannot be summed across instances; says nothing about how bad the slow ones are; no clean error budget |
| threshold ratio | "99% of requests finish within 300 ms" | none: it is good over valid events like every other SLI |

The book states latency SLOs as percentiles. Today's tools (Sloth, Pyrra, Grafana SLO) expect the second form, and Grafana's own guidance says to avoid percentiles in SLIs. The two forms carry the same information; the ratio just aggregates correctly and gives you a budget.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Latency becomes an SLI in three steps. The application exports a histogram with cumulative bucket counters. The SLI is the count in the 0.3 second bucket divided by the total count. The result, for example 95 percent, is compared with the objective.">
    <defs><marker id="o0204-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 50H266" marker-end="url(#o0204-arrow)" />
    <path class="edge" d="M516 50H591" marker-end="url(#o0204-arrow)" />
    <text class="edge-label" x="224" y="38">rate()</text>
    <text class="edge-label" x="553" y="38">divide</text>
    <g class="node node--proc"><rect x="1" y="20" width="180" height="60" rx="8" /><text x="91" y="40">histogram</text><text x="91" y="62">buckets, le=...</text></g>
    <g class="node node--call"><rect x="266" y="20" width="250" height="60" rx="8" /><text x="391" y="40">good: bucket le=0.3</text><text x="391" y="62">total: _count</text></g>
    <g class="node node--ok"><rect x="591" y="20" width="170" height="60" rx="8" /><text x="676" y="40">SLI = 95%</text><text x="676" y="62">vs objective 99%</text></g>
  </svg>
  <figcaption>The bucket boundary is the latency threshold, so choose a boundary that exists in the histogram</figcaption>
</figure>

```
# classic histogram: share of requests at or below 300 ms
sum(rate(http_request_duration_seconds_bucket{job="checkout", le="0.3"}[5m]))
/
sum(rate(http_request_duration_seconds_count{job="checkout"}[5m]))

# native histogram (stable since Prometheus 3.8): no boundary to line up
histogram_fraction(0, 0.3, sum(rate(http_request_duration_seconds{job="checkout"}[5m])))

# percentile: fine for a dashboard, not for the SLO
histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket{job="checkout"}[5m])))
```

> **Note:** A classic histogram can only answer for the boundaries it has. If your SLO says 300 ms and the buckets are 0.25 and 0.5, the number is wrong. Add a `0.3` bucket before you promise 300 ms. Native histograms remove this constraint ([native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %})). Always `sum` the buckets across instances **before** you divide or take a quantile ([histogram quantiles]({{ site.baseurl }}{% link _obs/08-05-histogram-quantiles.md %})).

## Write the definition down

Two people will compute "availability" differently unless the definition is fixed. For each SLI, record:

| Field | Decide | Example |
|---|---|---|
| Valid events | what counts | `POST /pay`, `GET /cart`; no health checks, no `4xx` caused by the client |
| Good events | the quality bar | status below 500, and under 300 ms for the latency SLI |
| Measurement point | where | ingress metrics, not client retries |
| Aggregation | across what | all regions together, or per region? |
| Evaluation | how often | recording rule every 30 s, over a 5 minute rate |
| Window | for the SLO | rolling 28 days |

The same definition then goes into a recording rule, so the dashboard, the alert and the report all read one number (validated with `promtool check rules`):

```yaml
groups:
  - name: checkout-sli
    interval: 30s
    rules:
      - record: job:http_requests_good:ratio_rate5m
        expr: |
          sum by (job) (rate(http_requests_total{job="checkout", route!="/healthz", code!~"5.."}[5m]))
          /
          sum by (job) (rate(http_requests_total{job="checkout", route!="/healthz"}[5m]))
```

> **Key idea:** Do not summarize latency with an average: count the requests under a threshold and divide by all valid requests, and write down exactly which events count.
