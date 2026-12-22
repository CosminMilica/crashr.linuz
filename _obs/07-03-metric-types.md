---
title: "Metric types"
order: 3
level: prometheus
summary: "Counter, gauge, histogram and summary, and what the text exposition format looks like."
topics: ["counter", "gauge", "histogram", "exposition format"]
takeaways:
  - "Counter for things that happen, gauge for levels, histogram for distributions, summary for app-side quantiles."
  - "Never graph a raw counter; `rate()` makes it per-second and survives restarts."
  - "Classic histogram buckets are cumulative, and every bucket is its own series."
  - "You cannot average or add summary quantiles across instances, so histograms are the default."
  - "Prometheus 3 fails a scrape with a missing or unknown `Content-Type`; `fallback_scrape_protocol` is the escape hatch."
---

Prometheus has four metric types. The server stores them all as plain series; the type is a **convention** that tells you which queries make sense.

<figure class="flow" style="--w: 615px">
  <svg viewBox="-2 -2 615 235" role="img" aria-label="Choose by question: events counted go in a counter and are read with rate, a current level is a gauge, a spread of values is a histogram, and a summary is only for quantiles on a single instance.">
    <defs><marker id="o0703-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="11" width="310" height="40" rx="8" /><text x="156" y="31">how many events happened?</text></g>
    <g class="node node--ok"><rect x="511" y="11" width="100" height="40" rx="8" /><text x="561" y="31">counter</text></g>
    <g class="node node--muted"><rect x="1" y="71" width="310" height="40" rx="8" /><text x="156" y="91">what is the level right now?</text></g>
    <g class="node node--ok"><rect x="511" y="71" width="100" height="40" rx="8" /><text x="561" y="91">gauge</text></g>
    <g class="node node--muted"><rect x="1" y="131" width="310" height="40" rx="8" /><text x="156" y="151">how are values spread?</text></g>
    <g class="node node--ok"><rect x="511" y="131" width="100" height="40" rx="8" /><text x="561" y="151">histogram</text></g>
    <g class="node node--muted"><rect x="1" y="191" width="310" height="40" rx="8" /><text x="156" y="211">quantiles, one instance only?</text></g>
    <g class="node node--call"><rect x="511" y="191" width="100" height="40" rx="8" /><text x="561" y="211">summary</text></g>
    <path class="edge" d="M311 31H511" marker-end="url(#o0703-arrow)" />
    <text class="edge-label" x="411" y="23">rate()</text>
    <path class="edge" d="M311 91H511" marker-end="url(#o0703-arrow)" />
    <text class="edge-label" x="411" y="83">use directly</text>
    <path class="edge" d="M311 151H511" marker-end="url(#o0703-arrow)" />
    <text class="edge-label" x="411" y="143">histogram_quantile()</text>
    <path class="edge" d="M311 211H511" marker-end="url(#o0703-arrow)" />
    <text class="edge-label" x="411" y="203">rarely</text>
  </svg>
  <figcaption>Pick the type from the question you want to answer</figcaption>
</figure>

## 1. The four types

| Type | Behavior | Example | Read it with |
|---|---|---|---|
| Counter | only increases; resets to 0 when the process restarts | `http_requests_total` | `rate()`, `increase()` |
| Gauge | goes up and down | `node_memory_MemAvailable_bytes` | the value, `avg_over_time()` |
| Histogram | counts observations into buckets, plus a sum and a count | `http_request_duration_seconds` | `histogram_quantile()` |
| Summary | quantiles computed inside the app, plus a sum and a count | `go_gc_duration_seconds` | the quantile series as they are |

Never graph a raw counter: it only climbs. `rate()` turns it into "per second" and handles restarts. See [rate and increase]({{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %}).

## 2. One histogram is many series

A histogram with three buckets exposes five kinds of line. Real output from a Prometheus 3.17 server, trimmed:

```
# HELP prometheus_http_request_duration_seconds Histogram of latencies for HTTP requests.
# TYPE prometheus_http_request_duration_seconds histogram
prometheus_http_request_duration_seconds_bucket{handler="/metrics",le="0.1"} 4
prometheus_http_request_duration_seconds_bucket{handler="/metrics",le="1"} 4
prometheus_http_request_duration_seconds_bucket{handler="/metrics",le="+Inf"} 4
prometheus_http_request_duration_seconds_sum{handler="/metrics"} 0.011985584
prometheus_http_request_duration_seconds_count{handler="/metrics"} 4
```

- Buckets are **cumulative**: `le="1"` counts everything at or below 1 second, including the smaller buckets.
- `_count` equals the `+Inf` bucket. `_sum / _count` is the mean ([tail latency]({{ site.baseurl }}{% link _obs/03-07-tail-latency.md %}) explains why the mean is not enough).
- Every bucket is its own series, so ten buckets times your label combinations add up. The newer **native histograms** remove this cost: next module.

A quantile from classic buckets, aggregated across all instances:

```
histogram_quantile(0.99, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
```

Summaries look different: `{quantile="0.99"}` series are final numbers. You **cannot average or add them across instances**, which is why histograms are the default choice. More in [averages and percentiles]({{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}).

## 3. The exposition format

Targets answer a scrape with plain text. Each metric has an optional `# HELP`, a `# TYPE` and then its lines:

```
# HELP go_goroutines Number of goroutines that currently exist.
# TYPE go_goroutines gauge
go_goroutines 33
```

Two wire formats exist, and Prometheus negotiates with the `Accept` header (setting `scrape_protocols`):

| Format | Content-Type | Notes |
|---|---|---|
| Prometheus text | `text/plain; version=0.0.4` (or `1.0.0`) | the classic format |
| OpenMetrics text | `application/openmetrics-text; version=1.0.0` | ends with `# EOF`; adds `# UNIT`, exemplars and start timestamps (`_created`) |
| Protobuf | `application/vnd.google.protobuf; ...` | the format Prometheus asks for first when native histograms are scraped |

> **Note:** Prometheus 3 is strict. A target that sends a missing or unknown `Content-Type` now **fails the scrape** instead of being read as classic text. If you cannot fix the target, set the format yourself: `fallback_scrape_protocol: PrometheusText0.0.4` in that scrape config.

Also new in 3: the `le` and `quantile` label values are always normalized to floats (`le="1.0"`), so an alert that matches `le="1"` as text must be updated.

> **Key idea:** Counter for things that happen, gauge for levels, histogram for distributions you want to aggregate; use `rate()` on counters and `histogram_quantile()` on buckets, never average quantiles.
