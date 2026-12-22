---
title: "Functions"
order: 6
level: promql
summary: "The functions you reach for after rate: absent, predict_linear, the over_time family, label rewriting, clamp, delta, deriv, changes and resets."
topics: ["absent", "predict_linear", "over_time", "label_replace"]
takeaways:
  - "Pick the function by the question: `rate` for counters, `delta`, `deriv` and `predict_linear` for gauges."
  - "An alert on a missing series can never fire, so use `absent()` or `absent_over_time()` to catch silence."
  - "`predict_linear(g[1h], 4 * 3600) < 0` warns before a disk fills; give it a long window and ticket severity."
  - "`max_over_time` catches peaks that a graph step hides; never use `avg_over_time` on a counter."
  - "`label_replace` and `label_join` only change the output, so fix labels in relabeling when you can."
---

PromQL has dozens of functions. A dozen cover nearly all alerting and dashboards. Group them by the question you are asking.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 145" role="img" aria-label="Pick a function by input: rate or increase for counters, delta, deriv or predict_linear for gauges, absent or absent_over_time to detect missing series.">
    <defs><marker id="o0806-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="287" y="1" width="192" height="40" rx="8" /><text x="383" y="21">what is the input?</text></g>
    <g class="node node--proc"><rect x="1" y="101" width="156" height="40" rx="8" /><text x="79" y="121">rate, increase</text></g>
    <g class="node node--proc"><rect x="191" y="101" width="282" height="40" rx="8" /><text x="332" y="121">delta, deriv, predict_linear</text></g>
    <g class="node node--call"><rect x="513" y="101" width="246" height="40" rx="8" /><text x="636" y="121">absent, absent_over_time</text></g>
    <path class="edge" d="M383 41V71H79V101" marker-end="url(#o0806-arrow)" />
    <text class="edge-label" x="231" y="63">counter</text>
    <path class="edge" d="M383 41V71H332V101" marker-end="url(#o0806-arrow)" />
    <text class="edge-label" x="355" y="63">gauge</text>
    <path class="edge" d="M383 41V71H636V101" marker-end="url(#o0806-arrow)" />
    <text class="edge-label" x="512" y="63">silence</text>
  </svg>
  <figcaption>Choose the function by what you are looking at</figcaption>
</figure>

## 1. Which function for which question

| Question | Function | Input |
|---|---|---|
| How fast does this counter grow? | `rate`, `increase` | counter ([rate and increase]({{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %})) |
| How much did this gauge change? | `delta(g[w])` | gauge |
| What is the trend of this gauge? | `deriv(g[w])`, `predict_linear(g[w], secs)` | gauge |
| Did it restart or flip? | `resets(c[w])`, `changes(v[w])` | counter / any |
| Is the data missing? | `absent(v)`, `absent_over_time(v[w])` | selector |
| What was the peak, mean, p90 over time? | `max_over_time`, `avg_over_time`, `quantile_over_time` | gauge |
| Reshape or fix labels | `label_replace`, `label_join` | any |
| Limit a value | `clamp`, `clamp_min`, `clamp_max` | any |

## 2. absent: alert on silence

An alert that selects a metric cannot fire when the metric is gone: no series, no alert. `absent()` turns that around. It returns one series with value 1 when its argument returns nothing.

```
absent(up{job="checkout"} == 1)
```

This is true when no checkout target is up, whether the targets are down or missing. The result carries labels (`job="checkout"`) only if the argument is a plain selector with `=` matchers: the expression above returns an unlabeled series, so add the labels in the alert rule yourself. `absent_over_time(m[1h])` is the same check over a window, so a short gap does not trigger it.

## 3. predict_linear: alert before it breaks

`predict_linear(g[w], t)` fits a straight line through the gauge over the last `w` and returns the value `t` seconds ahead. The classic use is a disk that fills up. This rule fires when the free space is predicted to hit zero within four hours, and was checked with `promtool test rules` using a series that loses 1 GB per minute:

```yaml
groups:
  - name: functions
    rules:
      - alert: DiskFillsInFourHours
        expr: predict_linear(node_filesystem_avail_bytes{fstype!="tmpfs"}[1h], 4 * 3600) < 0
        for: 15m
        labels:
          severity: ticket
      - alert: CheckoutTargetsMissing
        expr: absent(up{job="checkout"} == 1)
        for: 5m
        labels:
          severity: page
          job: checkout
```

Use a long enough window (an hour) so a short burst of writes does not look like a trend, and ticket-level severity: a prediction is a warning, not an outage ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})). Related: `deriv(g[w])` is the slope per second, `delta(g[w])` the plain difference between first and last point.

Real output on the test server, memory of the Prometheus process:

```
deriv(process_resident_memory_bytes{job="prometheus"}[5m])              247126     # bytes per second
predict_linear(process_resident_memory_bytes{job="prometheus"}[5m], 3600)  1.02e+09  # bytes in an hour
```

## 4. The over_time family

These squash a range vector of one series into one number. You choose the window; use gauges as input:

| Function | Result |
|---|---|
| `avg_over_time`, `min_over_time`, `max_over_time`, `sum_over_time` | the aggregate of all samples |
| `count_over_time` | how many samples (12 for a 5 s scrape in `[1m]`) |
| `quantile_over_time(0.9, g[w])` | the 90th percentile of the samples |
| `stddev_over_time`, `mad_over_time` | spread; `mad` (median absolute deviation) resists outliers but is experimental |
| `last_over_time`, `first_over_time` | newest / oldest sample (`first_over_time` is stable since 3.14) |
| `ts_of_max_over_time` and the other `ts_of_*` | the timestamp of that sample (experimental) |

`max_over_time(go_goroutines{job="prometheus"}[5m])` returned `47` where the instant value was `46`: it catches the peaks a once-per-minute graph misses. For a gauge scraped every 15 s, a spike shorter than the graph step is invisible without it.

Do not use `avg_over_time` on a counter: it averages a number that only grows.

## 5. Label functions

```
label_replace(up, "host", "$1", "instance", "(.*):.*")
label_join(up, "id", "-", "job", "instance")
```

The first copies the part of `instance` before the colon into a new label `host`. The second glues labels together. Both only change the output, never the stored data, and a regex that does not match leaves the series unchanged. Do such renaming in [relabeling]({{ site.baseurl }}{% link _obs/07-07-relabeling.md %}) when you can, so every query benefits.

## 6. clamp, rounding, sorting and time

| Function | Use |
|---|---|
| `clamp_min(v, 0.1)`, `clamp_max(v, 1)`, `clamp(v, 0, 10)` | avoid divide-by-zero, cap a ratio at 100% |
| `round(v, 0.5)`, `ceil`, `floor` | nicer numbers |
| `sort_desc(v)`, `sort_by_label(v, "x")` | order table panels and instant queries only (`sort_by_label` is experimental) |
| `time()`, `timestamp(v)` | `time() - timestamp(up)` is the age of a sample in seconds |
| `scalar(v)`, `vector(s)` | convert between a one-element vector and a number |

> **Note:** `rate` and most functions drop the metric name from the result, while `last_over_time`, `first_over_time` and the selectors keep it. If a join fails oddly, print the labels of both sides.

> **Key idea:** Pick the function by the question: `rate` for counters, `delta`, `deriv` and `predict_linear` for gauges, `*_over_time` to squash a window, and `absent` to catch silence, since an alert on a missing series can never fire by itself.
