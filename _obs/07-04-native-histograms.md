---
title: "Native histograms"
order: 4
level: prometheus
summary: "Histograms as one series with automatic exponential buckets: stable since Prometheus 3.8, off until you scrape them."
topics: ["native histograms", "exponential buckets", "NHCB", "scrape_native_histograms"]
takeaways:
  - "A native histogram is one series with exponential buckets, instead of one series per bucket."
  - "They aggregate across instances by dropping to the lowest common resolution, which classic buckets cannot do."
  - "Scraping is off by default: set `scrape_native_histograms`, and use `send_native_histograms: true` for remote write."
  - "`convert_classic_histograms_to_nhcb` stores fixed classic buckets as one series when you cannot change the app yet."
  - "During migration, `always_scrape_classic_histograms: true` keeps old dashboards and alerts working."
---

Classic histograms (module before) make you pick bucket limits up front, and charge one series per bucket. **Native histograms** fix both.

<figure class="flow" style="--w: 605px">
  <svg viewBox="-2 -2 605 135" role="img" aria-label="One latency histogram stored two ways. Classic buckets create one series per bucket plus sum and count, for example 13 series with 10 buckets. A native histogram is a single series with buckets created on demand.">
    <defs><marker id="o0704-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="51" width="110" height="40" rx="8" /><text x="56" y="71">histogram</text></g>
    <g class="node node--call"><rect x="181" y="11" width="100" height="40" rx="8" /><text x="231" y="31">classic</text></g>
    <g class="node node--call"><rect x="341" y="11" width="260" height="40" rx="8" /><text x="471" y="31">13 series with 10 buckets</text></g>
    <g class="node node--ok"><rect x="181" y="91" width="100" height="40" rx="8" /><text x="231" y="111">native</text></g>
    <g class="node node--ok"><rect x="341" y="91" width="260" height="40" rx="8" /><text x="471" y="111">1 series, any range</text></g>
    <path class="edge" d="M281 31H341" marker-end="url(#o0704-arrow)" />
    <path class="edge" d="M281 111H341" marker-end="url(#o0704-arrow)" />
    <path class="edge" d="M111 61L180 31" marker-end="url(#o0704-arrow)" />
    <path class="edge" d="M111 81L180 111" marker-end="url(#o0704-arrow)" />
  </svg>
  <figcaption>Same observations, very different series count</figcaption>
</figure>

## 1. What changes

| | Classic | Native |
|---|---|---|
| Series per histogram | one per bucket, plus `_sum`, `_count` | one |
| Bucket limits | chosen by you, fixed in code | exponential, created when needed |
| Resolution | whatever you picked | set by a growth factor (about 10% wide buckets is typical) |
| Aggregate across instances | works only if bucket layouts match | always, resolution is reduced to the lowest common one |
| Query | `..._bucket`, label `le` | the plain metric name, no `le` |

Because buckets follow a fixed exponential scheme, the same data can answer "how many requests took under 300 ms" and, later, "under 250 ms", without redeploying code.

## 2. Status and switch

- Native histograms are a **stable** feature since Prometheus 3.8 (November 2025).
- Scraping them is still **off by default**. Turn it on globally or per job with `scrape_native_histograms`.
- The old feature flag `native-histograms` does nothing from 3.9 on. Remove it from your arguments.
- Over remote write, add `send_native_histograms: true` ([module 11]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %})).
- The Prometheus docs say version 4 will turn both options on by default. Until then, set them yourself.

Native histograms travel in protobuf. When `scrape_native_histograms` is true, Prometheus asks for protobuf first, so the target needs a client library that can expose it.

## 3. Scrape configuration

```yaml
global:
  scrape_native_histograms: true

scrape_configs:
  - job_name: checkout
    static_configs:
      - targets: ["checkout:8080"]
  - job_name: legacy-search
    convert_classic_histograms_to_nhcb: true
    static_configs:
      - targets: ["search:8080"]
  - job_name: migration
    always_scrape_classic_histograms: true
    static_configs:
      - targets: ["billing:8080"]
```

Three jobs, three situations:

| Job | What it does |
|---|---|
| `checkout` | target exposes a native histogram: stored as one native series |
| `legacy-search` | target only has classic buckets: they are converted into a native histogram with **custom buckets** (NHCB) |
| `migration` | also keep the classic `_bucket` series while dashboards and alerts are rewritten |

An NHCB keeps your fixed bucket limits but stores them as one series, a cheap first step if you cannot change the application yet. Mixing layouts across instances can leave one bucket after aggregation, so prefer real exponential histograms once code is updated.

## 4. Instrument and query

In the Go client, a native histogram is switched on by a factor on the options (check the docs of your client library for its equivalent):

```go
prometheus.NewHistogram(prometheus.HistogramOpts{
    Name:                        "http_request_duration_seconds",
    NativeHistogramBucketFactor: 1.1,
})
```

PromQL uses the metric name directly. Compare with the classic form from the last module:

```
histogram_quantile(0.99, sum by (job) (rate(http_request_duration_seconds[5m])))
histogram_fraction(0, 0.3, sum by (job) (rate(http_request_duration_seconds[5m])))
histogram_count(rate(http_request_duration_seconds[5m]))
```

The second line returns the share of requests faster than 0.3 s, a ready-made SLI. More in [histogram quantiles]({{ site.baseurl }}{% link _obs/08-05-histogram-quantiles.md %}).

> **Note:** Changing between classic and native for the same metric name changes what dashboards must query. Run both with `always_scrape_classic_histograms: true` during the move, then drop the classic series.

> **Key idea:** A native histogram stores a latency distribution as one series with exponential buckets, cheaper and easier to aggregate than classic buckets, but you must enable scraping explicitly.
