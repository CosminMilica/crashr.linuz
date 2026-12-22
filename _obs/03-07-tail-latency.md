---
title: "Tail latency"
order: 7
level: monitoring
summary: "Why you measure latency as a distribution with histograms, how buckets work, and how to get a p99 you can trust."
topics: ["histograms", "percentiles", "buckets", "native histograms"]
takeaways:
  - "Many calls make the tail typical: with 100 calls per page, `1 - 0.99^n` gives about a 63% chance of hitting a slowest-1% call."
  - "Store durations as histogram buckets: they add across instances and you compute the quantile afterwards."
  - "Never average percentiles, and a summary's quantile cannot be aggregated across instances."
  - "Put a bucket boundary at every number you promise (a `0.3` bucket for a 300 ms SLO) and keep `le` in the `sum by`."
  - "Native histograms need no bucket choice and one series per histogram; a p99 flat at your top bucket means the bucket is too low."
---

The mean hides the slowest requests, and those are the ones users remember. Averages and percentiles as statistics are taught in [Averages & percentiles]({{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}). This module is about collecting them correctly.

## The tail adds up

A service with a 100 ms average can still answer 1% of requests in 5 s. That sounds rare, until a page calls many such services:

| Calls per page | Chance that at least one is in the slowest 1% |
|---|---|
| 1 | 1% |
| 10 | about 10% |
| 100 | about 63% |

(It is `1 - 0.99^n`.) A backend's p99 becomes the frontend's typical case. So alert and set objectives on percentiles, not the mean.

## Do not store latencies: store buckets

Storing every duration is too expensive and an average cannot be undone. The trick is to count requests into **buckets** by duration: how many took up to 50 ms, up to 100 ms, up to 250 ms, and so on. You keep a few counters per metric and can still estimate any percentile.

<figure class="flow" style="--w: 741px">
  <svg viewBox="-2 -2 741 53" role="img" aria-label="A request duration is observed into bucket counters, scraped, turned into per-second rates, summed across instances and finally converted into a p99 estimate.">
    <defs><marker id="o0307-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="110" height="48" rx="8" /><text x="56" y="15.5">observe</text><text x="56" y="34.5">0.23 s</text></g>
    <g class="node node--proc"><rect x="166" y="1" width="110" height="48" rx="8" /><text x="221" y="15.5">_bucket</text><text x="221" y="34.5">series</text></g>
    <g class="node node--proc"><rect x="331" y="1" width="110" height="48" rx="8" /><text x="386" y="15.5">per-second</text><text x="386" y="34.5">per le</text></g>
    <g class="node node--proc"><rect x="496" y="1" width="110" height="48" rx="8" /><text x="551" y="15.5">merged</text><text x="551" y="34.5">buckets</text></g>
    <g class="node node--ok"><rect x="676" y="1" width="60" height="48" rx="8" /><text x="706" y="26">p99</text></g>
    <path class="edge" d="M111 25H166" marker-end="url(#o0307-arrow)" />
    <text class="edge-label" x="138.5" y="17">scrape</text>
    <path class="edge" d="M276 25H331" marker-end="url(#o0307-arrow)" />
    <text class="edge-label" x="303.5" y="17">rate</text>
    <path class="edge" d="M441 25H496" marker-end="url(#o0307-arrow)" />
    <text class="edge-label" x="468.5" y="17">sum</text>
    <path class="edge" d="M606 25H676" marker-end="url(#o0307-arrow)" />
    <text class="edge-label" x="641" y="17">quantile</text>
  </svg>
  <figcaption>Quantiles come from bucket counters, which can be added across instances</figcaption>
</figure>

Because buckets are plain counters, you can **add them across pods, instances and regions**, and only then compute the quantile. That is the main reason to prefer histograms.

| Type | Aggregates across instances? | Notes |
|---|---|---|
| Histogram | yes | quantile is estimated at query time |
| Summary | **no** | quantile is calculated in the process; you cannot average p99s |

Never average percentiles from different instances: the result is not a percentile of anything.

## Classic histograms

A classic histogram exposes one series per bucket, with the upper bound in `le` ("less or equal"), plus `_sum` and `_count`:

```
http_server_request_duration_seconds_bucket{http_route="/pay",le="0.1"} 940
http_server_request_duration_seconds_bucket{http_route="/pay",le="0.5"} 1240
http_server_request_duration_seconds_bucket{http_route="/pay",le="+Inf"} 1280
http_server_request_duration_seconds_sum{http_route="/pay"} 143.7
http_server_request_duration_seconds_count{http_route="/pay"} 1280
```

Query them like this, and keep `le` in the `sum by`:

```promql
histogram_quantile(0.99, sum by (le) (rate(http_server_request_duration_seconds_bucket[5m])))
```

The mean is still available and cheap, from the other two series. Use it next to the percentile, not instead of it:

```promql
rate(http_server_request_duration_seconds_sum[5m]) / rate(http_server_request_duration_seconds_count[5m])
```

### Choosing bucket bounds

The result is an interpolation inside one bucket, so the answer is only as exact as the bucket is narrow.

- Space bounds roughly exponentially (each about 2 to 3 times the last), as the book suggests.
- Put a boundary **at every number you promise**: if the SLO is 300 ms, have a bucket at `0.3`, or the "fraction under 300 ms" query cannot be exact.
- The OpenTelemetry HTTP conventions suggest a ready set for `http.server.request.duration`: 14 bounds from 5 ms to 10 s, with 1, 2.5 and 5 per decade plus 7.5 as a midpoint. It is a good default for web APIs; check the current conventions.
- Every bucket is a series for every label combination, so more buckets cost real money.

## Native histograms

Native histograms (stable since Prometheus 3.8) remove the bucket-choosing problem: bounds are generated on an exponential scale, and the whole histogram is stored as one series. You turn them on per scrape config:

```yaml
scrape_configs:
  - job_name: checkout
    scrape_native_histograms: true
    static_configs:
      - targets: ["checkout:8080"]
```

The query loses `_bucket` and `le`:

```promql
histogram_quantile(0.99, sum by (job) (rate(http_server_request_duration_seconds[5m])))
```

Details are in [native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %}), and more quantile recipes in [histogram quantiles]({{ site.baseurl }}{% link _obs/08-05-histogram-quantiles.md %}). Your client library or OpenTelemetry SDK must support them: check its docs.

> **Note:** a quantile far above your highest finite bucket is clamped to that bound. If your p99 flatlines at exactly 10, your top bucket is too low.

> **Key idea:** record latency as histogram buckets, add them across instances, then compute percentiles; never store only a mean and never average percentiles.
