---
title: "Subqueries"
order: 7
level: promql
summary: "Run an instant expression over a past range with [range:step], know what it costs, and see which tool to use instead."
topics: ["subqueries", "offset", "anchored", "smoothed"]
takeaways:
  - "`expr[range:step]` evaluates an instant expression at many past points so range functions can use the result."
  - "Example: `max_over_time(sum(rate(x[1m]))[5m:30s])` gives the peak rate over 5 minutes."
  - "Cost grows with range divided by step, and every inner series sits in memory."
  - "`anchored` and `smoothed` apply to plain selectors only, but a subquery can contain a selector that uses them."
  - "If you need a subquery often, record the inner expression and use a plain range selector on the recorded series."
---

A range selector only works on a stored series. What if you need "the highest rate seen in the last hour"? The rate is not stored, it is computed. A **subquery** evaluates any instant expression repeatedly over a range, then hands the result to a range function.

<figure class="flow" style="--w: 504px">
  <svg viewBox="-2 -2 504 145" role="img" aria-label="A subquery evaluates the inner expression every 30 seconds over 5 minutes, producing a range vector that max_over_time reduces to one number.">
    <defs><marker id="o0807-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="174" height="40" rx="8" /><text x="88" y="21">sum(rate(x[1m]))</text></g>
    <g class="node node--proc"><rect x="280" y="1" width="219" height="40" rx="8" /><text x="389" y="21">range vector [5m:30s]</text></g>
    <g class="node node--call"><rect x="86" y="101" width="147" height="40" rx="8" /><text x="159" y="121">max_over_time</text></g>
    <g class="node node--ok"><rect x="293" y="101" width="120" height="40" rx="8" /><text x="353" y="121">one number</text></g>
    <path class="edge" d="M175 21H280" marker-end="url(#o0807-arrow)" />
    <text class="edge-label" x="227" y="13">every 30s</text>
    <path class="edge" d="M233 121H293" marker-end="url(#o0807-arrow)" />
    <path class="edge" d="M389 41V71H159V101" marker-end="url(#o0807-arrow)" />
  </svg>
  <figcaption>A subquery turns an expression into a range vector</figcaption>
</figure>

## 1. Syntax

```
<instant expression>[<range>:<step>]
```

| Part | Meaning |
|---|---|
| `<range>` | how far back to look from the evaluation time |
| `<step>` | distance between inner evaluations; leave it empty (`[1h:]`) to use the global evaluation interval |

Peak request rate over the last 5 minutes, sampled every 30 s, on the test server:

```
max_over_time(sum(rate(prometheus_http_requests_total{job="prometheus"}[1m]))[5m:30s])
```

```
{}  9.89
```

The inner `sum(rate(...))` runs at ten points (5 m / 30 s), the outer `max_over_time` takes the largest. An instant query at one moment returned the peak of the last 5 minutes: exactly what an alert on "peak was over X" needs.

## 2. Modifiers and other functions

- `@` and `offset` go after the brackets, as on a selector: `max_over_time(x[1h:1m] offset 1d)` or `max_over_time(x[3m:15s] @ end())`.
- A subquery is a range vector, so any range function takes it: `deriv`, `quantile_over_time`, `changes` and the rest.
- The inner expression can be anything that returns an instant vector, including aggregations and arithmetic.

```
deriv(sum(rate(prometheus_http_requests_total{job="prometheus"}[1m]))[5m:30s])    0.00015
```

The slope is the change of the request rate per second, here about zero: the traffic is flat.

## 3. Extended range selectors

Since Prometheus 3.16 two modifiers change how a plain range selector treats its edges ([rate and increase]({{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %})):

| Modifier | Edge behaviour | Works with |
|---|---|---|
| `anchored` | uses the last sample before the window as the start, no extrapolation | `rate`, `increase`, `delta`, `changes`, `resets` |
| `smoothed` | interpolates values at both edges; needs a sample after the end | `rate`, `increase`, `delta` |

```
increase(http_requests_total[1h] anchored)
rate(http_requests_total[step()] smoothed)
```

They apply to selectors only. A subquery cannot take them, but a subquery can contain a selector that uses them:

```
max_over_time(rate(prometheus_http_requests_total{handler="/graph", code="302"}[1m] smoothed)[5m:])
```

`[step()]` (the width of the graph step) only makes sense in a range query, not in an instant one: the instant query returns `duration must be greater than 0`.

## 4. The cost

A subquery recomputes its inner query at every inner step. Compare two forms of the same idea, using the query statistics ([query cost]({{ site.baseurl }}{% link _obs/08-09-query-cost.md %})):

| Query | samples read | peak samples in memory |
|---|---|---|
| `sum(rate(...[1m]))` | 828 | 81 |
| `max_over_time(sum(rate(...[1m]))[5m:30s])` | 4547 | 702 |
| `max_over_time(sum(rate(...[1m]))[1h:30s])` | 5771 | 974 |

Reads grow with range divided by step, and every inner series is held in memory. The test server held only seven minutes of data, so the 1-hour row is a floor: a subquery over a week with a 15 s step evaluates the inner query 40,320 times. Keep it for instant queries, ad-hoc work and alerts over short ranges.

When you need this often, record the inner expression and use a plain range selector on the recorded series:

```yaml
- record: job:http_requests:rate1m
  expr: sum by (job) (rate(http_requests_total[1m]))
```

```
max_over_time(job:http_requests:rate1m[1h])
```

This reads only already-computed points ([recording rules]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})).

> **Note:** Never put a subquery on a heavy selector inside a dashboard that auto-refreshes. Ten users with a refresh of 10 s repeat the full inner evaluation hundreds of times per minute.

> **Key idea:** `expr[range:step]` evaluates an instant expression at many past points so range functions can use it, which is flexible but multiplies the cost; record the inner expression when you use it repeatedly.
