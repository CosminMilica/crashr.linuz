---
title: "Vector matching"
order: 4
level: promql
summary: "Combine two vectors with arithmetic, comparison and set operators; match labels with on and ignoring; join metadata with group_left or info()."
topics: ["binary operators", "on", "group_left", "info()"]
takeaways:
  - "A binary operator pairs series with identical labels, ignoring the metric name; no partner means the sample is dropped."
  - "Use `on (...)` or `ignoring (...)` to shape the match, and `group_left` when the left side has many series."
  - "The error `many-to-many matching not allowed` usually means aggregate the one side down first, then use `group_left`."
  - "A comparison filters by default; add `bool` to get 0 or 1 instead."
  - "Join info metrics with `* on (job, instance) group_left (version) metric_info`; the value 1 leaves numbers unchanged."
---

Two vectors can only be combined when Prometheus knows which series belongs with which. It pairs them by their **labels**, and most binary-operator errors are really matching errors.

<figure class="flow" style="--w: 657px">
  <svg viewBox="-2 -2 657 145" role="img" aria-label="A left vector with one series per code and a right vector with a single series are joined with on() and group_left, giving one ratio per code.">
    <defs><marker id="o0804-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="201" height="40" rx="8" /><text x="101" y="21">left: sum by (code)</text></g>
    <g class="node node--call"><rect x="262" y="1" width="174" height="40" rx="8" /><text x="349" y="21">on () group_left</text></g>
    <g class="node node--ok"><rect x="496" y="1" width="156" height="40" rx="8" /><text x="574" y="21">ratio per code</text></g>
    <g class="node node--proc"><rect x="257" y="101" width="138" height="40" rx="8" /><text x="326" y="121">right: sum()</text></g>
    <path class="edge" d="M202 21H262" marker-end="url(#o0804-arrow)" />
    <path class="edge" d="M436 21H496" marker-end="url(#o0804-arrow)" />
    <path class="edge" d="M326 101V71H349V41" marker-end="url(#o0804-arrow)" />
    <text class="edge-label" x="375" y="60">one</text>
  </svg>
  <figcaption>Many series on the left, one on the right: group_left says which side is many</figcaption>
</figure>

## 1. One-to-one matching

For `a / b`, each series on the left looks for a series on the right with exactly the same labels (the metric name is ignored). No partner means the sample is dropped. That is why the "wrong" ratio below comes back empty:

```
sum by (code) (rate(prometheus_http_requests_total{job="prometheus"}[1m]))
  / sum(rate(prometheus_http_requests_total{job="prometheus"}[1m]))
```

The left side has labels `{code="200"}`, the right side has `{}`. No pair matches. Tell Prometheus to ignore the difference with `on()` or `ignoring()`:

| Modifier | Meaning |
|---|---|
| `on (l1, l2)` | match using **only** these labels |
| `ignoring (l1, l2)` | match using **all but** these labels |
| `on ()` | match on nothing: everything pairs with everything (needs a single series on one side) |

## 2. Many-to-one with group_left and group_right

Matching fails when more than one series on a side has the same match key. Take each code's share of the total: the right side is one series, the left side has one per code, so you must say which side has "many":

```
sum by (code) (rate(prometheus_http_requests_total{job="prometheus"}[1m]))
  / on () group_left
sum(rate(prometheus_http_requests_total{job="prometheus"}[1m]))
```

```
{code="200"}  0.41
{code="302"}  0.30
{code="400"}  0.30
{code="422"}  0
```

`group_left` means the left side has many; the result keeps the left labels. `group_right` is the mirror. Without the modifier you get an error you will meet often:

```
found duplicate series for the match group {job="prometheus"} on the right hand-side of the operation: [...];
many-to-many matching not allowed: matching labels must be unique on one side
```

The fix is almost always to aggregate the "one" side down (`sum by (job)`), then use `on (job) group_left`. Many-to-many matching does not exist for arithmetic.

## 3. Comparison and filtering

A comparison **filters** by default: series that fail the test disappear.

```
sum by (code) (rate(prometheus_http_requests_total{job="prometheus"}[1m])) > 1     # keeps 200, 302, 400
sum by (code) (rate(prometheus_http_requests_total{job="prometheus"}[1m])) > bool 1  # keeps all, values 1 or 0
```

Use plain `>` in alert rules (no series means no alert) and `bool` when you want a 0/1 gauge to graph.

## 4. Set operators

`and`, `or` and `unless` match on labels, not on values:

| Expression | Returns |
|---|---|
| `a and b` | series of `a` that also exist in `b` |
| `a unless b` | series of `a` with no match in `b` |
| `a or b` | everything in `a`, plus series of `b` with no match in `a` |

A useful pattern is a conditional alert: "high error rate, but only for routes that really get traffic":

```
  (sum by (handler) (rate(http_errors_total[5m])) > 0.5)
and on (handler)
  (sum by (handler) (rate(http_requests_total[5m])) > 5)
```

## 5. Joining metadata

Info-style metrics carry labels as data and always have the value 1 (`prometheus_build_info{version="3.17.0", ...}`, or `target_info` from OpenTelemetry resources, [OTLP ingestion]({{ site.baseurl }}{% link _obs/07-10-otlp-ingestion.md %})). The classic way to attach a label from them is a join:

```
rate(prometheus_http_requests_total{handler="/graph", code="302"}[1m])
  * on (job, instance) group_left (version)
prometheus_build_info
```

```
{code="302", handler="/graph", instance="localhost:9090", job="prometheus", version="3.17.0"}  2.91
```

Multiplying is safe because the info metric's value is 1, so the number does not change. The label list in `group_left (version)` says which labels to copy.

Prometheus 3.17 also has an **experimental** function for this, `info()`. Start the server with `--enable-feature=promql-experimental-functions`:

```
info(
  rate(prometheus_http_requests_total{handler="/graph", code="302"}[1m]),
  {__name__="prometheus_build_info", version=~".+"}
)
```

It returns the same series with `version="3.17.0"` added. You do not name the match labels (it uses `instance` and `job`), and it avoids the "duplicate series" failure when the info series changes labels. By default it looks at `target_info` only, so pass a `__name__` matcher for other info metrics. Because it is experimental, its behaviour may change: check the docs of your version before you put it in a rule.

## 6. Missing partners: fill modifiers

Another experimental feature (flag `promql-binop-fill-modifiers`) fills in a default for a series that has no partner instead of dropping it:

```
  sum by (handler) (rate(prometheus_http_requests_total{code="400"}[1m]))
/ fill_left(0)
  sum by (handler) (rate(prometheus_http_requests_total[1m]))
```

Handlers with no 400s now appear as `0 / x`. A handler with no traffic at all gives `0 / 0 = NaN`: decide how you want idle routes shown.

> **Key idea:** Binary operators pair series by identical labels: shape both sides with `by`, `on` and `ignoring` until they pair one-to-one, use `group_left` when one side has many, and join metadata with `group_left` or the experimental `info()`.
