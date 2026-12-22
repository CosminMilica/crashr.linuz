---
title: "Aggregation"
order: 3
level: promql
summary: "Collapse many series into few with sum, avg, max, topk and count, and decide which labels survive with by and without."
topics: ["aggregation", "by", "without", "topk"]
takeaways:
  - "`by` keeps only the labels you name, `without` drops the listed ones, and no clause leaves a single series."
  - "Aggregation also drops the metric name, and a typo in a `by` label silently returns one unlabeled series."
  - "Aggregate rates, never raw counters, and sum numerator and denominator before dividing instead of averaging ratios."
  - "`count(count by (label) (metric))` counts distinct label values; `quantile` ranks series, it is not a latency percentile."
  - "A `sum` over nothing returns nothing, so add `or vector(0)` when the series may not exist yet."
---

One service has dozens of series per metric: one per instance, per route, per status code. Aggregation operators fold them into the few you want to look at or alert on.

<figure class="flow" style="--w: 729px">
  <svg viewBox="-2 -2 729 45" role="img" aria-label="Counter series first go through rate, then through an aggregation that keeps only the labels you name, leaving one series per label value.">
    <defs><marker id="o0803-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="156" height="40" rx="8" /><text x="79" y="21">counter series</text></g>
    <g class="node node--proc"><rect x="212" y="1" width="90" height="40" rx="8" /><text x="257" y="21">rate()</text></g>
    <g class="node node--proc"><rect x="357" y="1" width="147" height="40" rx="8" /><text x="430" y="21">sum by (code)</text></g>
    <g class="node node--ok"><rect x="559" y="1" width="165" height="40" rx="8" /><text x="641" y="21">series per code</text></g>
    <path class="edge" d="M157 21H212" marker-end="url(#o0803-arrow)" />
    <path class="edge" d="M302 21H357" marker-end="url(#o0803-arrow)" />
    <path class="edge" d="M504 21H559" marker-end="url(#o0803-arrow)" />
  </svg>
  <figcaption>Rate first, then aggregate: the order matters</figcaption>
</figure>

## 1. The operators

| Operator | Result per group |
|---|---|
| `sum` / `avg` / `min` / `max` | the usual arithmetic over the group |
| `count` | how many series are in the group |
| `group` | always 1: "does this group exist?" |
| `stddev` / `stdvar` | spread of values |
| `quantile(0.9, v)` | the 90th percentile **of the sample values** across series |
| `count_values("v", x)` | how many series have each distinct value |
| `topk(3, v)` / `bottomk(3, v)` | the whole series with the 3 highest / lowest values, original labels kept |
| `limitk(2, v)` / `limit_ratio(r, v)` | a sample of series; experimental, need `--enable-feature=promql-experimental-functions` |

`quantile` here is not the latency percentile. It ranks series against each other. For latency percentiles use `histogram_quantile` ([histogram quantiles]({{ site.baseurl }}{% link _obs/08-05-histogram-quantiles.md %})).

## 2. by and without

An aggregation keeps only the labels you name:

```
sum by (code) (rate(prometheus_http_requests_total{job="prometheus"}[1m]))
```

```
{code="200"}  3.71
{code="302"}  2.91
{code="400"}  2.91
{code="422"}  0
```

`without` is the mirror: drop the listed labels, keep all others.

```
sum without (instance, handler) (rate(prometheus_http_requests_total{job="prometheus"}[1m]))
```

```
{code="200", job="prometheus"}  3.71
{code="302", job="prometheus"}  2.91
{code="400", job="prometheus"}  2.91
{code="422", job="prometheus"}  0
```

| Form | Keeps | Prefer when |
|---|---|---|
| `by (a, b)` | only `a` and `b` | you know the final shape of the answer |
| `without (x)` | everything but `x` | you add instances or labels later and want them to flow through (recording rules, [naming]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})) |
| no clause | nothing: one series, no labels | a single number for a stat panel |

Aggregation also drops the metric name (`__name__`), because the result is a different quantity. Writing the clause after the expression, `sum(x) by (code)`, is equally valid.

> **Note:** A typo in a `by` label does not fail. `sum(rate(...)) by (nonexist)` just returns one series with no labels. When a graph shows a single flat line instead of a line per label, check the label spelling.

## 3. Rate first, aggregate second

Aggregate the output of `rate()`, never the raw counter, and never average a ratio:

```
# right: the share of failing requests across the whole job
sum(rate(prometheus_http_requests_total{code=~"4..|5.."}[1m]))
  /
sum(rate(prometheus_http_requests_total[1m]))

# wrong: the average of per-series ratios gives a quiet instance the same weight as a busy one
avg(
  rate(prometheus_http_requests_total{code=~"4..|5.."}[1m])
  / rate(prometheus_http_requests_total[1m])
)
```

The same trap catches `avg` over unequal groups. On the test server, `/graph` has a `200` series at 0 req/s and a `302` series at 2.9 req/s. `avg(rate(...))` over both says 1.45 per series, which describes neither. Sum numerator and denominator first, then divide.

## 4. Useful patterns

```
topk(3, sum by (handler) (rate(prometheus_http_requests_total[1m])))   # busiest routes
count by (job) (up)                                                    # targets per job
count(count by (handler) (prometheus_http_requests_total))             # distinct values of a label: 66 here
sum by (job) (up) == 0                                                 # a job with no healthy target
```

The nested `count(count by (...))` is the standard way to count distinct label values. It also answers the cardinality question of [query cost]({{ site.baseurl }}{% link _obs/08-09-query-cost.md %}).

A `sum` over nothing returns nothing, not 0. For an error rate that may not exist yet, add `or vector(0)`:

```
sum(rate(prometheus_http_requests_total{code=~"5.."}[5m])) or vector(0)
```

`topk` returns different series at every evaluation step, so a graph of it shows series appearing and disappearing. Pin the selection with `@ end()` ([selectors]({{ site.baseurl }}{% link _obs/08-01-selectors.md %})) when you graph it.

> **Key idea:** Pick the labels that survive with `by` or `without`, aggregate rates (never raw counters or averaged ratios), and sum numerator and denominator separately before dividing.
