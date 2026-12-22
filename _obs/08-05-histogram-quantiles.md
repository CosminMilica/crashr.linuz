---
title: "Histogram quantiles"
order: 5
level: promql
summary: "Percentiles from classic and native histograms with histogram_quantile, plus histogram_fraction for SLIs, and the aggregation rule that keeps them honest."
topics: ["histogram_quantile", "histogram_fraction", "percentiles", "le"]
takeaways:
  - "Classic quantile recipe: `rate()` per bucket, `sum by (le)`, then `histogram_quantile`, always in that order."
  - "Forget `le` in the `by` clause and you get an empty result and a warning; never average percentiles."
  - "The result is an estimate bounded by bucket layout: a 0.099 s answer can hide a real 0.0004 s."
  - "Native histograms drop `le`: `histogram_quantile(0.99, sum(rate(metric[5m])))`."
  - "For SLOs, prefer a bucket ratio at an exact edge or `histogram_fraction` over a percentile."
---

Latency is a distribution, so you read it with percentiles ([tail latency]({{ site.baseurl }}{% link _obs/03-07-tail-latency.md %})). Prometheus stores the distribution as a histogram and PromQL estimates the percentile from it.

<figure class="flow" style="--w: 501px">
  <svg viewBox="-2 -2 501 145" role="img" aria-label="Classic bucket series go through rate, then a sum that keeps the le label, then histogram_quantile, which returns the percentile estimate.">
    <defs><marker id="o0805-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="156" height="40" rx="8" /><text x="79" y="21">_bucket series</text></g>
    <g class="node node--proc"><rect x="217" y="1" width="90" height="40" rx="8" /><text x="262" y="21">rate()</text></g>
    <g class="node node--call"><rect x="367" y="1" width="129" height="40" rx="8" /><text x="431" y="21">sum by (le)</text></g>
    <g class="node node--proc"><rect x="53" y="101" width="192" height="40" rx="8" /><text x="149" y="121">histogram_quantile</text></g>
    <g class="node node--ok"><rect x="305" y="101" width="138" height="40" rx="8" /><text x="374" y="121">p99 estimate</text></g>
    <path class="edge" d="M157 21H217" marker-end="url(#o0805-arrow)" />
    <path class="edge" d="M307 21H367" marker-end="url(#o0805-arrow)" />
    <path class="edge" d="M245 121H305" marker-end="url(#o0805-arrow)" />
    <path class="edge" d="M431 41V71H149V101" marker-end="url(#o0805-arrow)" />
  </svg>
  <figcaption>The classic histogram pipeline: rate, sum by le, quantile</figcaption>
</figure>

## 1. Classic histograms

A classic histogram is a set of `_bucket` series with an `le` ("less or equal") label, plus `_sum` and `_count` ([metric types]({{ site.baseurl }}{% link _obs/07-03-metric-types.md %})). The 99th percentile over the last minute, for all instances of a job:

```
histogram_quantile(0.99,
  sum by (le) (rate(prometheus_http_request_duration_seconds_bucket{job="prometheus", handler="/api/v1/query"}[1m]))
)
```

Three steps, always in this order: `rate()` per bucket, `sum` while **keeping `le`**, then `histogram_quantile`. Add other labels you want to keep: `sum by (le, handler)`.

> **Note:** Forget `le` in the `by` clause and the buckets are merged into nonsense. Prometheus answers with an empty result and a warning: `bucket label "le" is missing or has a malformed value`. Aggregating the percentiles afterwards (`avg(histogram_quantile(...))`) is also wrong: you cannot average percentiles.

## 2. Why the answer is only an estimate

The function does not know individual requests, only bucket counts, so it assumes values are spread evenly inside a bucket. The estimate is as good as your bucket layout. This server's request-duration buckets start at 0.1 s and every request is far faster:

| Source | `histogram_quantile(0.99, ...)` |
|---|---|
| classic buckets | 0.099 s |
| native histogram, same traffic | 0.0004 s |

The classic result says "somewhere in the first 100 ms bucket" and reports its top edge, which is about 250 times too high. The number cannot tell you whether the service got faster or slower inside that bucket. Put bucket edges at and around your SLO thresholds, or move to native histograms.

## 3. Native histograms

With native histograms ([native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %})) there are no `_bucket` series and no `le`. The metric name alone selects the histogram and `sum` aggregates it:

```
histogram_quantile(0.99,
  sum(rate(prometheus_http_request_duration_seconds{job="prom-native", handler="/api/v1/query"}[1m])))
```

Result: `0.000408`. Group with `sum by (handler)` as for any other metric. Classic histograms converted on scrape (`convert_classic_histograms_to_nhcb`) also work this way, but keep their coarse bucket layout, so the same query gave `0.099` again.

The related helpers read the same data:

| Function | Returns |
|---|---|
| `histogram_count(h)` / `histogram_sum(h)` | number and sum of observations |
| `histogram_avg(h)` | `histogram_sum / histogram_count` |
| `histogram_fraction(lo, hi, h)` | share of observations between `lo` and `hi` |
| `histogram_quantiles(h, "quantile", 0.5, 0.99)` | several quantiles at once (experimental) |

## 4. Ratios instead of percentiles

For an SLO you rarely need the percentile. You need "what share of requests were fast enough". The ratio is a direct SLI ([choosing indicators]({{ site.baseurl }}{% link _obs/02-02-choosing-indicators.md %})):

```
# classic: the bucket whose le is exactly your threshold, divided by the count
sum(rate(http_request_duration_seconds_bucket{le="0.3"}[5m]))
  /
sum(rate(http_request_duration_seconds_count[5m]))

# native: any threshold, no pre-chosen bucket needed
histogram_fraction(0, 0.3, sum(rate(http_request_duration_seconds[5m])))
```

The classic form works only when `0.3` is an actual bucket edge. It is exact where `histogram_quantile` is not, so prefer it for SLOs. An "Apdex-like" score is the same idea with two thresholds: requests under `T` count fully, requests under `4T` count half. With `T = 0.1` and `4T = 0.4`:

```
(
  sum(rate(http_request_duration_seconds_bucket{le="0.1"}[5m]))
  + sum(rate(http_request_duration_seconds_bucket{le="0.4"}[5m]))
) / 2
  /
sum(rate(http_request_duration_seconds_count[5m]))
```

## 5. Mistakes to avoid

- Mixing classic and native series under one name in one expression: select by `job` or migrate with `always_scrape_classic_histograms` ([native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %})).
- Using a window that is too short: a percentile from 10 samples per bucket is noise. Use `[5m]` or more for alerts, and shorter windows only on busy services.
- A mean needs sums too: `sum(rate(x_sum[5m])) / sum(rate(x_count[5m]))` (`0.00026` s on the test server), or `histogram_avg` for native histograms.
- Treating the top bucket as data: when the percentile falls in the `+Inf` bucket, the answer is the highest finite edge. Add a bigger bucket or look at the maximum.

> **Key idea:** Compute percentiles as `histogram_quantile` over `sum by (le) (rate(...))` (native: just `sum(rate(...))`), remember the result is an estimate bounded by bucket layout, and use bucket ratios or `histogram_fraction` for SLO thresholds.
