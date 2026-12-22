---
title: "Rate and increase"
order: 2
level: promql
summary: "Turn ever-growing counters into per-second rates: rate, irate, increase, resets, and how to pick the window."
topics: ["rate", "increase", "counters", "range window"]
takeaways:
  - "`rate()` gives per-second growth, `increase()` the total over the window, `irate()` only the last two samples."
  - "Never alert on `irate`: a short spike between scrapes can vanish."
  - "Use a window of at least 4 times the scrape interval, so `[1m]` for a 15s scrape and `[5m]` for the default 1m."
  - "`rate()` treats any drop as a reset; a restart that climbs past its old value within one scrape gap goes unseen."
  - "Rate first, then sum: `sum(rate(x[5m]))`, and initialize error counters to 0 so the first failure counts."
---

A counter only goes up, so its raw value tells you almost nothing. What you want is how fast it grows. That is the job of `rate()` and its relatives.

<figure class="flow" style="--w: 735px">
  <svg viewBox="-2 -2 735 45" role="img" aria-label="Counter samples inside the window are corrected for resets and turned into a per-second rate.">
    <defs><marker id="o0802-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="165" height="40" rx="8" /><text x="83" y="21">counter samples</text></g>
    <g class="node node--proc"><rect x="216" y="1" width="129" height="40" rx="8" /><text x="280" y="21">window [5m]</text></g>
    <g class="node node--call"><rect x="395" y="1" width="120" height="40" rx="8" /><text x="455" y="21">fix resets</text></g>
    <g class="node node--ok"><rect x="565" y="1" width="165" height="40" rx="8" /><text x="647" y="21">per-second rate</text></g>
    <path class="edge" d="M166 21H216" marker-end="url(#o0802-arrow)" />
    <path class="edge" d="M345 21H395" marker-end="url(#o0802-arrow)" />
    <path class="edge" d="M515 21H565" marker-end="url(#o0802-arrow)" />
  </svg>
  <figcaption>What rate() does to the samples in its window</figcaption>
</figure>

## 1. The three functions

| Function | Returns | Use it for |
|---|---|---|
| `rate(v[w])` | average per-second increase over the window | graphs, alerts, SLIs: almost always the right one |
| `increase(v[w])` | total increase over the window (`rate` x seconds) | "how many in the last hour" in a table or stat panel |
| `irate(v[w])` | per-second rate from the **last two samples** only | zoomed-in graphs of fast, spiky counters |

Real output from a test server receiving about three redirected requests per second on `/graph`:

```
rate(prometheus_http_requests_total{handler="/graph", code="302"}[1m])      2.818
irate(prometheus_http_requests_total{handler="/graph", code="302"}[1m])     2.800
increase(prometheus_http_requests_total{handler="/graph", code="302"}[1m])  169.1
```

`increase` is just `rate` times 60 here. The odd decimals (169.1 requests) come from extrapolation: both functions extend the line to the edges of the window, so the result is an estimate, not an exact count.

> **Note:** `irate` ignores everything in the window except the last two samples. A short spike between scrapes can vanish, and a graph of it jumps around. Never alert on `irate`.

## 2. Counter resets

When a process restarts, its counters start again at zero. `rate()` treats any drop as a reset and carries on from zero, so the line stays smooth instead of showing a huge negative value. You can prove it offline with `promtool test rules`:

```yaml
# rate-test.yml
evaluation_interval: 15s
tests:
  - interval: 15s
    input_series:
      - series: 'jobs_total{app="checkout"}'
        values: '0+15x7 0+15x7'
    promql_expr_test:
      - expr: resets(jobs_total[3m])
        eval_time: 210s
        exp_samples:
          - labels: '{app="checkout"}'
            value: 1
      - expr: round(rate(jobs_total[3m]), 0.01)
        eval_time: 210s
        exp_samples:
          - labels: '{app="checkout"}'
            value: 0.91
```

The series grows by 1 per second and is restarted once. The rate reads 0.91, not 1: whatever the counter did between its last sample before the restart and its first one after is lost. That is the price of a reset, and it is small. The opposite risk is real, though: a reset is detected only as a drop, so if the counter restarts and climbs above its old value within one scrape gap, you see no reset and the rate under-reports.

## 3. Choosing the window

The window must hold at least **two samples**, and you want slack for a missed scrape. The common rule: window = at least 4 x scrape interval.

| Scrape interval | Smallest sensible window |
|---|---|
| 15 s | `[1m]` |
| 30 s | `[2m]` |
| 1 m (the default) | `[4m]`, usually written `[5m]` |

Try it with a 5 s scrape interval: `rate(x[5s])` returns nothing, because the window is left-open and holds a single sample; `[10s]` already works. Beyond that minimum, a longer window means a smoother, slower-reacting line. Alerts usually use `[5m]`; for error-budget math see [the burn-rate module]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %}).

In Grafana, do not hardcode the window: use the variable `$__rate_interval`, which Grafana sets from the panel's step and the data source scrape interval ([template variables]({{ site.baseurl }}{% link _obs/10-03-variables.md %})).

## 4. anchored and smoothed

Two modifiers (stable since Prometheus 3.16) change how the window edges are treated:

```
increase(http_requests_total[5m] anchored)
rate(http_requests_total[5m] smoothed)
```

- `anchored` uses real samples at both edges and no extrapolation. The result is the exact difference, so `increase` on integer counters gives integers: `increase(...[1m] anchored)` returned `170` where the plain version returned `169.1`.
- `smoothed` interpolates the values at the edges. It copes with irregular scrapes and gaps, but needs a sample **after** the evaluation time. In rules that means under-estimates unless the group sets `query_offset` ([recording rules]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})).

Use them for billing-like numbers and when exact counts matter. For plain dashboards, `rate()` is fine.

## 5. Habits that avoid wrong numbers

- **Rate first, then sum.** `sum(rate(x[5m]))`, never `rate(sum(x)[5m:])` ([aggregation]({{ site.baseurl }}{% link _obs/08-03-aggregation.md %})): once series are summed, a reset in one of them looks like a drop of the total and the math breaks.
- Only counters (and histogram buckets) go into `rate`. For a gauge use `delta()` or `deriv()` ([functions]({{ site.baseurl }}{% link _obs/08-06-functions.md %})).
- A counter that appears already at value 100 gives no increase from 0 to 100: the first sample is only a starting point. Initialize error counters to 0 in code so the first failure counts.

> **Key idea:** Use `rate()` over a window of at least four scrape intervals for counters, `increase()` for totals, and `irate()` only for zoomed graphs; `anchored` and `smoothed` give exact or interpolated edges when extrapolation is not good enough.
