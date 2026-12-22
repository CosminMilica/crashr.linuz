---
title: "Query cost"
order: 9
level: promql
summary: "Find out why a query is slow: series touched, samples read, the TSDB status page, query stats and the limits that stop runaway queries."
topics: ["cardinality", "query stats", "tsdb status", "limits"]
takeaways:
  - "Cost is series touched times samples read, repeated by subqueries and by dashboards that refresh."
  - "The TSDB status page shows which metric or label explodes the series count; one label with thousands of values is usual."
  - "Add `stats=all` to a query to see `seriesTouched`, `samplesRead` and `peakSamples`; `peakSamples` drives memory."
  - "`query_log_file` records who runs the slow queries."
  - "Never raise `--query.max-samples` or the timeout just to pass a slow query; narrow it or record it."
---

A query is expensive for three reasons: it touches many **series**, it reads many **samples** per series, or it repeats work (subqueries, dashboards that refresh). Measure which one before you change anything.

<figure class="flow" style="--w: 687px">
  <svg viewBox="-2 -2 687 45" role="img" aria-label="Query cost is the number of series touched, times the samples read per series, times how many times the expression is evaluated.">
    <defs><marker id="o0809-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="90" height="40" rx="8" /><text x="46" y="21">series</text></g>
    <g class="node node--proc"><rect x="141" y="1" width="192" height="40" rx="8" /><text x="237" y="21">samples per series</text></g>
    <g class="node node--proc"><rect x="383" y="1" width="129" height="40" rx="8" /><text x="447" y="21">evaluations</text></g>
    <g class="node node--call"><rect x="562" y="1" width="120" height="40" rx="8" /><text x="622" y="21">query cost</text></g>
    <path class="edge" d="M91 21H141" marker-end="url(#o0809-arrow)" />
    <text class="edge-label" x="116" y="13">x</text>
    <path class="edge" d="M333 21H383" marker-end="url(#o0809-arrow)" />
    <text class="edge-label" x="358" y="13">x</text>
    <path class="edge" d="M512 21H562" marker-end="url(#o0809-arrow)" />
    <text class="edge-label" x="537" y="13">=</text>
  </svg>
  <figcaption>Three multipliers, so find which one is large</figcaption>
</figure>

## 1. Cost = series x window

| What grows | Effect | Typical fix |
|---|---|---|
| series matched by the selector | index lookups, memory | add label matchers, aggregate at the source, drop useless labels ([cardinality]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %})) |
| range length `[w]` and number of graph steps | samples read | shorter window, larger step, recording rule |
| inner evaluations (subquery, nested functions) | CPU and memory | record the inner expression ([subqueries]({{ site.baseurl }}{% link _obs/08-07-subqueries.md %})) |
| dashboards x viewers x refresh rate | repeated cost | recording rules, longer refresh, query caching in front |

## 2. Look at the TSDB first

The status page (`/tsdb-status` in the UI, `GET /api/v1/status/tsdb` for scripts) shows the top contributors to cardinality. On the test server:

```
$ curl -s localhost:9090/api/v1/status/tsdb      # abridged
headStats                  numSeries 3222, chunkCount 3281
seriesCountByMetricName    prometheus_http_requests_total 276
                           prometheus_http_response_size_bytes_bucket 189
                           prometheus_http_request_duration_seconds_bucket 140
labelValueCountByLabelName __name__ 379, le 95, handler 66, quantile 9
```

The same lists exist for label-value pairs and label memory. Look for one metric that dominates the series count, and one label with thousands of values (user ids, URLs, pod names that churn). That label is almost always the answer to "why is everything slow". You can also ask PromQL: `topk(10, count by (__name__) ({job="checkout"}))` lists the 10 biggest metrics of a job, but scans every series of it, so run it rarely.

## 3. Ask the query itself

Add `stats=all` to an API call (the "stats" checkbox in the UI shows the same) to get the cost of one query:

```
curl -s -G localhost:9090/api/v1/query \
  --data-urlencode 'query=sum by (code) (rate(prometheus_http_requests_total[1h]))' -d stats=all
```

The response contains a `stats` object:

| Field | Meaning |
|---|---|
| `timings.evalTotalTime` | seconds spent evaluating |
| `samples.seriesTouched` | series read, summed over all selectors |
| `samples.samplesRead` | samples the evaluator read |
| `samples.totalQueryableSamples` | logical samples, windows that overlap are counted again |
| `samples.peakSamples` | the most samples held in memory at once; this drives memory use |

Same panel, three shapes, on the test server (about 7 minutes of data):

| Query | seriesTouched | samplesRead | time |
|---|---|---|---|
| `sum by (code) (rate(...{job="prometheus"}[1m]))` | 69 | 828 | 0.3 ms |
| the same, without the `job` matcher, window `[1h]` | 276 | 22,808 | 4.8 ms |
| `max_over_time(code:prometheus_http_requests:rate1m[1h])` (recorded) | 4 | 303 | 0.09 ms |

The recorded series ([recording rules]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})) touches 4 series where the raw query touches 69. For a whole server, track `rate(prometheus_engine_query_samples_total[5m])` and the evaluation time `histogram_quantile(0.99, sum by (le) (rate(prometheus_engine_query_duration_histogram_seconds_bucket{slice="inner_eval"}[5m])))`.

To find **who** runs the slow ones, set `query_log_file` under `global:` in `prometheus.yml`. Every query is written as a JSON line with its timings and expression.

## 4. Estimate before you run

Behind the experimental flag `--enable-feature=query-cost` Prometheus can estimate cost without executing the query and compare estimate with reality:

```
$ curl -s -G localhost:9090/api/v1/query_cost --data-urlencode 'query=sum(rate(prometheus_http_requests_total[5m]))'
{"status":"success","data":{"estimate":{"seriesTouched":272,"samplesRead":5712}}}

$ curl -s -G localhost:9090/api/v1/query --data-urlencode 'query=...' -d cost=true      # estimated vs actual
{"estimated":{"seriesTouched":272,"samplesRead":5712},"actual":{"seriesTouched":272,"samplesRead":5508,"peakSamples":292}}
```

`/api/v1/query_range_cost` does the same for graph queries. Estimates are approximate and never reject anything by themselves. Use them in a proxy, a CI check for dashboards, or by hand before a big range.

## 5. Limits that protect the server

| Setting | Default | Effect |
|---|---|---|
| `--query.timeout` | `2m` | abort a query after this long |
| `--query.max-samples` | `50000000` | abort when one query holds this many samples in memory |
| `--query.max-concurrency` | `20` | queries run at once, the rest wait in a queue |
| `--query.lookback-delta` | `5m` | staleness window ([selectors]({{ site.baseurl }}{% link _obs/08-01-selectors.md %})) |
| `global.query_max_series`, `query_max_samples_read`, `query_max_duration` | off | with `query-cost`: reject a query once it loads too many series or reads too many samples |

With `query_max_series: 100` the unfiltered query above fails at once, while the filtered one still works:

```
{"status":"error","errorType":"cost_limit","error":"query would load too many series into memory in query execution"}
```

These limits also apply to rule queries. A rule that exceeds one fails to evaluate and its recorded series gets a gap, so watch `prometheus_rule_group_iterations_missed_total` and `prometheus_rule_evaluation_failures_total`.

> **Note:** Never raise `--query.max-samples` or the timeout just to make a slow query pass. A query that needs them is the problem: narrow it, record it or shorten its range.

> **Key idea:** Measure before tuning: the TSDB status page shows which metric or label explodes the series count, `stats=all` shows series touched and samples read per query, and recording rules plus limits keep expensive queries off the server.
