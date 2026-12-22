---
title: "Recording rules"
order: 8
level: promql
summary: "Precompute expensive queries with recording rules: group layout, naming as level:metric:operations, and the SLO ratio rules."
topics: ["recording rules", "naming", "rule groups", "SLO ratios"]
takeaways:
  - "A recording rule runs an expensive query once per interval and stores the result as a cheap new series."
  - "Name rules `level:metric:operations`, like `job:http_requests:rate5m`; colons are reserved for recording rules."
  - "Aggregate with `without`, not `by`, so extra labels such as `env` flow through."
  - "For SLO ratios, record 5m numerator and denominator, then divide `sum_over_time` of each over longer windows."
  - "Rules in a group run in order, but a group slower than its interval skips runs and leaves gaps; test with `promtool test rules`."
---

A dashboard that runs `sum by (job) (rate(...[5m]))` over thousands of series every 10 seconds repeats the same work for every viewer. A **recording rule** does the work once per interval and stores the result as a new, cheap series.

<figure class="flow" style="--w: 753px">
  <svg viewBox="-2 -2 753 45" role="img" aria-label="A rule group evaluates a query on a timer and stores the result as a new series that dashboards and alerts read.">
    <defs><marker id="o0808-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="120" height="40" rx="8" /><text x="61" y="21">raw series</text></g>
    <g class="node node--proc"><rect x="171" y="1" width="120" height="40" rx="8" /><text x="231" y="21">rule group</text></g>
    <g class="node node--ok"><rect x="341" y="1" width="165" height="40" rx="8" /><text x="423" y="21">recorded series</text></g>
    <g class="node node--proc"><rect x="556" y="1" width="192" height="40" rx="8" /><text x="652" y="21">dashboards, alerts</text></g>
    <path class="edge" d="M121 21H171" marker-end="url(#o0808-arrow)" />
    <path class="edge" d="M291 21H341" marker-end="url(#o0808-arrow)" />
    <path class="edge" d="M506 21H556" marker-end="url(#o0808-arrow)" />
  </svg>
  <figcaption>The group does the work once; readers get the cheap result</figcaption>
</figure>

## 1. Rule file anatomy

```yaml
groups:
  - name: checkout-http
    interval: 30s
    rules:
      - record: job:http_requests:rate5m
        expr: sum without (instance) (rate(http_requests_total{job="checkout"}[5m]))
```

| Field | Meaning |
|---|---|
| group `name` | unique within the file |
| group `interval` | how often the group runs; defaults to the global `evaluation_interval` (1 m) |
| group `query_offset` | evaluate this far in the past, so late samples have arrived (also needed for `smoothed`) |
| group `limit` | maximum series per rule; the rule fails above it |
| `record` | the new metric name |
| `expr` | the query, evaluated at each tick |
| `labels` | labels to add or overwrite on the output |

Load the file with `rule_files:` in `prometheus.yml`, check it before deploying (`promtool check rules rules.yml`, [testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %})), reload with `SIGHUP` or `POST /-/reload`. Rules in one group run **in order** at the same timestamp, so a rule can use the output of the one above it. Do not rely on any order between groups. If a group takes longer than its interval, the next run is skipped and the recorded series has a gap: watch `prometheus_rule_group_iterations_missed_total`.

> **Note:** Prometheus also evaluates **alerting rules** in the same groups. This module covers recording rules, [alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) come in the next section.

## 2. Naming: level:metric:operations

Use the colon scheme, so a name tells you what the series is. Colons are reserved for recording rules: instrumented metrics never have them.

| Part | Meaning | Example |
|---|---|---|
| level | the labels that remain | `job`, `job_route`, `instance_path` |
| metric | the source metric, name unchanged except `_total` removed | `http_requests` |
| operations | what you did, newest first | `rate5m`, `sum`, `ratio_rate5m` |

Examples: `job:http_requests:rate5m`, `job_route:http_requests:rate5m`. For a ratio write `_per_` between the metrics, for example `job:http_errors_per_requests:ratio_rate5m`.

Always aggregate with `without` and name the labels you remove, never with `by`, so extra labels (`env`, `region`) flow through. When you aggregate a ratio, sum numerator and denominator separately and divide at the end ([aggregation]({{ site.baseurl }}{% link _obs/08-03-aggregation.md %})). A chain is the usual shape:

```yaml
      - record: instance_route:http_requests:rate5m
        expr: rate(http_requests_total[5m])
      - record: route:http_requests:rate5m
        expr: sum without (instance) (instance_route:http_requests:rate5m)
```

## 3. SLO ratio rules

A burn-rate alert ([SLO control loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %})) reads the error ratio over several windows: 5 m, 30 m, 1 h, 6 h. Computing `rate(...[6h])` on every evaluation is costly. Record the 5-minute ratio and average it over longer windows, which is cheaper and gives the same shape:

```yaml
groups:
  - name: checkout-slo
    interval: 1m
    rules:
      - record: job:http_requests:rate5m
        expr: sum without (instance, route, code) (rate(http_requests_total{job="checkout"}[5m]))
      - record: job:http_errors:rate5m
        expr: sum without (instance, route, code) (rate(http_requests_total{job="checkout", code=~"5.."}[5m]))
      - record: job:http_errors_per_requests:ratio_rate5m
        expr: job:http_errors:rate5m / job:http_requests:rate5m
      - record: job:http_errors_per_requests:ratio_rate1h
        expr: sum_over_time(job:http_errors:rate5m[1h]) / sum_over_time(job:http_requests:rate5m[1h])
```

The 1-hour ratio sums the numerator and the denominator over the hour, then divides (not an average of ratios, which would weigh quiet minutes like busy ones). Sloth and Pyrra generate rule sets of this kind ([SLO tools]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %})).

Check the rules without a server, with a `promtool test rules` unit test (10 errors per 100 requests must give 0.1):

```yaml
rule_files:
  - slo-rules.yml
evaluation_interval: 1m
tests:
  - interval: 1m
    input_series:
      - series: 'http_requests_total{job="checkout", code="200"}'
        values: '0+90x20'
      - series: 'http_requests_total{job="checkout", code="500"}'
        values: '0+10x20'
    promql_expr_test:
      - expr: round(job:http_errors_per_requests:ratio_rate5m, 0.001)
        eval_time: 15m
        exp_samples:
          - labels: '{job="checkout"}'
            value: 0.1
```

## 4. Good habits

- Record what is **reused**: dashboard panels and alert expressions that appear more than once.
- Record at the aggregation level your consumers need, no lower. A rule that keeps `instance` gives little saving.
- Keep names stable: dashboards and alerts depend on them. Changing a rule's output is a breaking change.
- Interval versus window: the interval should not be longer than the window. A `[5m]` rule evaluated every minute is normal.
- A recorded series is subject to the same retention and costs a series of its own ([query cost]({{ site.baseurl }}{% link _obs/08-09-query-cost.md %})).

Historic note: the book's Borgmon evaluated rules the same way, and its naming convention is the root of `level:metric:operations`. Borgmon itself is Google-internal; the open source way is the rule files above.

> **Key idea:** A recording rule runs an expensive query once per interval and stores the result under a `level:metric:operations` name; record the reused aggregates (rates, ratios for SLOs), always aggregate with `without`, and test rules with `promtool`.
