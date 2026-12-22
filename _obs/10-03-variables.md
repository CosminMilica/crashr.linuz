---
title: "Variables"
order: 3
level: grafana
summary: "Use template variables so one dashboard serves every cluster, namespace and service: types, chaining, formats, filters and repeats."
topics: ["variables", "templating", "filters", "repeat"]
takeaways:
  - "A variable is a drop-down pasted into queries, so one dashboard replaces ten copies."
  - "Multi-value and All become a regex like `a|b|c`, so use `=~`, never `=`."
  - "Give a Prometheus label-values variable a metric name, or Grafana scans every series."
  - "Chain variables broad to narrow, and make the first a data source variable so staging and production share a file."
  - "Use `$__rate_interval` for `rate()` and `$__range` for `increase()` in stat panels; repeat panels only for short lists."
---

A variable is a drop-down at the top of the dashboard whose value is pasted into your queries before they run. One dashboard with variables replaces ten copies.

## Variable types

| Type | Values come from | Use it for |
|---|---|---|
| **Query** | a data source query | clusters, namespaces, services |
| **Custom** | a list you type (CSV or JSON) | a short fixed list such as environments |
| **Data source** | the list of data sources of one type | the same dashboard on several Prometheus servers |
| **Interval** | a list of time spans, optional `auto` | choose the resolution |
| **Text box** | free text | a trace ID, a customer ID |
| **Constant** | one hidden value | a prefix reused in many queries |
| **Switch** | two values | show or hide a condition, for example `canary` |
| **Filters** | label keys and values of the data source | any-label drill-down, see below |

## A query variable on Prometheus

In the editor choose the Prometheus data source and the query type **Label values**: label `namespace`, metric `kube_pod_info`. Always give the metric: without it Grafana scans every series. Inside a dashboard JSON the same variable looks like this (this file loaded in a Grafana 13.4 test instance):

```json
{
  "name": "job",
  "type": "query",
  "datasource": { "type": "prometheus", "uid": "${ds}" },
  "query": { "qryType": 1, "query": "label_values(http_server_request_duration_seconds_count, job)" },
  "refresh": 2,
  "multi": true,
  "includeAll": true
}
```

`refresh: 1` reloads the list when the dashboard loads, `2` also when the time range changes. Prefer 1 unless the list depends on time: every refresh is a query.

## Use a variable in a query

```promql
sum by (job) (rate(http_server_request_duration_seconds_count{job=~"$job"}[$__rate_interval]))
```

- With **multi-value** or **All**, the value becomes a regex such as `a|b|c`. Use `=~`, never `=`.
- The syntax `${job}` works in the middle of a word; `$job` does not. `[[job]]` is deprecated.
- A format option changes the join: `${job:csv}`, `${job:pipe}`, `${job:regex}`, `${job:json}`.
- Set a **custom all value** such as `.+` if the generated list of every value would be huge.

> **Note:** variables are for dashboards. In an [alert rule]({{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %}) there is no drop-down, so write the real label values, or let the rule create one instance per series.

## Chain them

<figure class="flow" style="--w: 729px">
  <svg viewBox="-2 -2 729 46" role="img" aria-label="Chained variables: the data source variable feeds the cluster variable, which feeds the namespace variable, which feeds the service variable used by the panel queries.">
    <defs><marker id="o1003-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="46" height="40" rx="8" /><text x="24" y="21">ds</text></g>
    <g class="node node--proc"><rect x="111" y="1" width="91" height="40" rx="8" /><text x="156.5" y="21">cluster</text></g>
    <g class="node node--proc"><rect x="282" y="1" width="109" height="40" rx="8" /><text x="336.5" y="21">namespace</text></g>
    <g class="node node--proc"><rect x="471" y="1" width="91" height="40" rx="8" /><text x="516.5" y="21">service</text></g>
    <g class="node node--ok"><rect x="642" y="1" width="82" height="40" rx="8" /><text x="683" y="21">panels</text></g>
    <path class="edge" d="M47 21H111" marker-end="url(#o1003-arrow)" />
    <text class="edge-label" x="79" y="13">picks</text>
    <path class="edge" d="M202 21H282" marker-end="url(#o1003-arrow)" />
    <text class="edge-label" x="242" y="13">filters</text>
    <path class="edge" d="M391 21H471" marker-end="url(#o1003-arrow)" />
    <text class="edge-label" x="431" y="13">filters</text>
    <path class="edge" d="M562 21H642" marker-end="url(#o1003-arrow)" />
    <text class="edge-label" x="602" y="13">queries</text>
  </svg>
  <figcaption>Each variable query uses the one before it, so the lists narrow down</figcaption>
</figure>

Query expressions may mention other variables, and Grafana refreshes the downstream ones when an upstream one changes:

| Variable | Label values query |
|---|---|
| `cluster` | `label_values(kube_pod_info, cluster)` |
| `namespace` | `label_values(kube_pod_info{cluster="$cluster"}, namespace)` |
| `service` | `label_values(http_server_request_duration_seconds_count{namespace="$namespace"}, job)` |

Put the variable people change most at the left. Make the first one a **data source** variable so that the same file works in staging and production.

## Interval and time macros

| Name | Meaning |
|---|---|
| `$__interval` | step derived from the panel width and the time range |
| `$__rate_interval` | safe range for `rate()`: at least 4 scrape intervals |
| `$__range` | the whole dashboard time range, for example for `increase()` in a stat panel |
| interval variable | a choice such as `1m`, `5m`, `1h` for your own `avg_over_time` windows |

## Filters (ad hoc)

The **Filters** variable (called ad hoc filters before 13.0) adds `label = value` conditions to every query of that data source, without you writing a variable for each label. In 13.1 it was extended into **Filter and Group by**, which can also group by labels for Prometheus and Loki. The schema still names it `AdhocVariable`.

## Repeating panels

Select a panel (or a row) and set **Repeat by variable** in its layout options. With a multi-value variable you get one copy per selected value, laid out horizontally or vertically. Use it for a short list (3 to 8 services); with 40 copies the page becomes slow.

> **Key idea:** put the part of the query that changes into a variable, chain the lists from broad to narrow, and use `=~` with `$__rate_interval` so that one dashboard works for any selection.
