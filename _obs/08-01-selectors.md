---
title: "Selectors"
order: 1
level: promql
summary: "Instant and range vectors, label matchers, offset and @, and how staleness decides which samples a query sees."
topics: ["selectors", "range vectors", "offset", "staleness"]
takeaways:
  - "The four value types are instant vector, range vector, scalar and string; a range vector must go through a function like `rate()`."
  - "Regex matchers are fully anchored, so `handler=~\"/api\"` never matches `/api/v1`."
  - "A selector needs one matcher that cannot match empty, and a missing label equals the empty string."
  - "`offset` and `@` go right after the selector: `rate(x[5m] offset 1h)`, not after the call."
  - "An instant query takes the newest sample within the 5m lookback, but stale markers remove a vanished series at once."
---

Every PromQL query starts from a **selector**: a metric name plus label matchers. Learn the four value types first, because every error message talks about them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 45" role="img" aria-label="A selector returns an instant vector. Adding a duration in square brackets turns it into a range vector. A range function such as rate reduces the range vector back to an instant vector.">
    <defs><marker id="o0801-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="164" height="40" rx="8" /><text x="83" y="21">instant selector</text></g>
    <g class="node node--proc"><rect x="223" y="1" width="128" height="40" rx="8" /><text x="287" y="21">range vector</text></g>
    <g class="node node--call"><rect x="409" y="1" width="146" height="40" rx="8" /><text x="482" y="21">range function</text></g>
    <g class="node node--ok"><rect x="613" y="1" width="146" height="40" rx="8" /><text x="686" y="21">instant vector</text></g>
    <path class="edge" d="M165 21H223" marker-end="url(#o0801-arrow)" />
    <text class="edge-label" x="194" y="13">[5m]</text>
    <path class="edge" d="M351 21H409" marker-end="url(#o0801-arrow)" />
    <text class="edge-label" x="380" y="13">rate()</text>
    <path class="edge" d="M555 21H613" marker-end="url(#o0801-arrow)" />
    <text class="edge-label" x="584" y="13">output</text>
  </svg>
  <figcaption>Types flow from selector to range vector to function and back to an instant vector</figcaption>
</figure>

## 1. The four types

| Type | What it is | Example |
|---|---|---|
| Instant vector | one sample per series, all at the same moment | `up` |
| Range vector | a list of samples per series over a time window | `up[5m]` |
| Scalar | one plain number | `time()` |
| String | a literal, only used as a function argument | `"instance"` |

Graphs, alerts and arithmetic all work on instant vectors. A range vector cannot be graphed or compared: you must feed it to a function such as `rate()` or `max_over_time()` that turns it back into an instant vector.

```
rate(up[1m])     # fine: range in, instant out
rate(up)         # parse error: expected type range vector in call to function "rate"
```

## 2. Label matchers

Four operators, written inside braces after the metric name:

| Operator | Meaning |
|---|---|
| `=` / `!=` | label equals / does not equal the string |
| `=~` / `!~` | label matches / does not match the regular expression |

Regular expressions are **fully anchored**: `handler=~"/api"` only matches the value `/api`, never `/api/v1`. Write `handler=~"/api.*"` for a prefix.

```
prometheus_http_requests_total{job="prometheus", handler="/graph"}
prometheus_http_requests_total{job="prometheus", code!~"2.."}
{__name__=~"go_gc_duration_seconds.*", job="prometheus"}
```

Three rules save you hours:

- **A selector needs one matcher that cannot match the empty string.** `{job=~".*"}` is rejected (`vector selector must contain at least one non-empty matcher`), `{job=~".+"}` is accepted.
- **A missing label equals the empty string.** `up{env=""}` returns every series that has no `env` label. `up{env!=""}` returns only the ones that have it. Both are handy for finding unlabeled series.
- **The metric name is the label `__name__`.** That is why `{__name__=~"..."}` works, and why a matcher on it is the way to look at several metrics at once. Use it for exploring, not in dashboards: it scans every series.

Since Prometheus 3.0 metric and label names may contain any UTF-8 character. In 3.17 dotted names such as `http.server.duration` work unquoted, and anything stranger needs quotes: `{"my metric", job="x"}`.

## 3. Range selectors

Append a duration in square brackets to get a range vector:

```
prometheus_http_requests_total{job="prometheus"}[5m]
```

The window is **left-open, right-closed**: a sample exactly at the start is excluded, one exactly at the evaluation time is included. Durations combine units (`1h30m`) and use `ms s m h d w y`. With a 5 s scrape interval, `[5s]` contains one sample at most, and `rate()` of it returns nothing: a function that needs two points needs a window with at least two samples.

## 4. offset and @

Both modifiers go right after the selector, inside the function call.

| Modifier | Use | Example |
|---|---|---|
| `offset 1h` | the same selector, one hour earlier | `rate(http_requests_total[5m] offset 1h)` |
| `offset -5m` | a moment in the future (compare backfilled data) | `up offset -5m` |
| `@ 1797942600` | pin the evaluation to a Unix timestamp | `up @ 1797942600` |
| `@ start()` / `@ end()` | pin to the start or end of the graph range | `up @ end()` |

> **Note:** `offset` binds to the selector, not to the whole expression. `rate(x[5m]) offset 1h` is a parse error: write `rate(x[5m] offset 1h)`.

A classic use is a week-over-week comparison: `sum(rate(x[5m])) / sum(rate(x[5m] offset 1w))`. The `@` modifier gives you a stable "top N" graph. The right side below picks the two busiest handlers at the end of the graph range, the left side then draws only those over the whole range:

```
sum by (handler) (rate(prometheus_http_requests_total[1m]))
  and
topk(2, sum by (handler) (rate(prometheus_http_requests_total[1m] @ end())))
```

## 5. Staleness and lookback

An instant query at time `t` does not need a sample exactly at `t`. For each series it takes the **newest sample no older than 5 minutes** (the lookback delta). Two things can make a series disappear before that:

- the target went away or the series vanished from a scrape: Prometheus writes a **stale marker**, and the series is gone immediately, without waiting 5 minutes;
- the series was never marked stale (for example it came through remote write): it lingers for the whole lookback.

You can see the lookback with the API parameter `lookback_delta`. Against the local test server:

```
$ curl -s -G localhost:9090/api/v1/query --data-urlencode 'query=up' --data-urlencode 'lookback_delta=1ms'
{"status":"success","data":{"resultType":"vector","result":[]}}
```

With a 1 ms lookback no stored sample is "recent enough", so the result is empty. The default is a server flag (`--query.lookback-delta`, default `5m`). Lowering it globally is rarely a good idea: it breaks queries on series scraped less often than the new value.

> **Key idea:** A selector picks series by labels (regexes are anchored, a missing label is the empty string), `[5m]` turns it into a range vector for functions, and staleness plus the lookback delta decide which sample an instant query sees.
