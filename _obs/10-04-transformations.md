---
title: "Transformations"
order: 4
level: grafana
summary: "Reshape query results in the panel with transformations, and combine queries with server-side expressions; know when to do it in the query instead."
topics: ["transformations", "expressions", "tables", "join"]
takeaways:
  - "Transformations reshape fetched data frames in the browser, between the query and the drawing."
  - "Typical table recipe: Join by field, Organize fields, Sort by, with units and thresholds in overrides."
  - "Server-side expressions (Math, Reduce, Threshold) run in Grafana and are what alert rules use."
  - "Alert rules are a chain: query A, reduce B, threshold C."
  - "Push real computation back into PromQL or a recording rule; joins only line up when time stamps match."
---

Queries return data frames: tables with typed columns. A **transformation** changes those frames after the query and before the drawing. It runs in the browser, on the data already fetched.

<figure class="flow" style="--w: 757px">
  <svg viewBox="-2 -2 757 110" role="img" aria-label="Two queries A and B are joined by a shared field, a calculation adds a new field, and the result goes to the panel.">
    <defs><marker id="o1004-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="91" height="40" rx="8" /><text x="46.5" y="21">Query A</text></g>
    <g class="node node--proc"><rect x="1" y="65" width="91" height="40" rx="8" /><text x="46.5" y="85">Query B</text></g>
    <g class="node node--proc"><rect x="152" y="1" width="145" height="40" rx="8" /><text x="224.5" y="21">Join by field</text></g>
    <g class="node node--proc"><rect x="357" y="1" width="262" height="40" rx="8" /><text x="488" y="21">Add field from calculation</text></g>
    <g class="node node--ok"><rect x="679" y="1" width="73" height="40" rx="8" /><text x="715.5" y="21">Panel</text></g>
    <path class="edge" d="M92 21H152" marker-end="url(#o1004-arrow)" />
    <path class="edge" d="M92 85H122V21H152" marker-end="url(#o1004-arrow)" />
    <path class="edge" d="M297 21H357" marker-end="url(#o1004-arrow)" />
    <path class="edge" d="M619 21H679" marker-end="url(#o1004-arrow)" />
  </svg>
  <figcaption>Transformations run in the order listed, each one on the result of the one before</figcaption>
</figure>

## The ones you will use

| Transformation | What it does | Typical use |
|---|---|---|
| **Join by field** | outer or inner join of frames on a shared field, usually time | put two queries in one table |
| **Merge** | stack frames that have the same columns into one table | one row per instance from several queries |
| **Organize fields** | rename, reorder and hide columns | a clean table |
| **Add field from calculation** | new column from row maths, a reduce, or a window function | ratio of two columns |
| **Reduce** | collapse a series to Last, Max, Mean... | table of one row per series |
| **Filter data by values** | keep rows that match a condition | only errors above zero |
| **Filter fields by name** | keep columns by regex | drop labels you do not need |
| **Group by** | group rows and aggregate | sum per service |
| **Sort by**, **Limit** | order rows and keep the top N | worst five |
| **Labels to fields** | turn series labels into columns | table with one column per label |
| **Convert field type** | string to time, number, boolean | a timestamp that arrived as text |
| **Extract fields** | parse a JSON or key=value column | structured log lines |
| **Config from query results** | feed min, max, thresholds from another query | a limit that comes from the data |

Transformations apply in the order shown. Drag them to reorder, and use the debug view to see the frame after each step. Variables work inside their options.

## Example: a service table from three queries

Goal: a table with request rate, error ratio and p99 per service. Use three **instant** queries with format **Table**:

1. `sum by (job) (rate(http_server_request_duration_seconds_count[$__rate_interval]))`
2. the error ratio per `job`
3. `histogram_quantile(0.99, sum by (job, le) (rate(http_server_request_duration_seconds_bucket[$__rate_interval])))`

Then add: **Join by field** (field `job`, outer join), **Organize fields** (hide `Time`, rename `Value #A` to `rate`, and so on), **Sort by** error ratio. Add units and thresholds per column with overrides ([panels]({{ site.baseurl }}{% link _obs/10-02-panels.md %})).

## Server-side expressions

Expressions run in the Grafana server, not in the browser, so alert rules can use them. They take query results (by refId) as inputs.

| Expression | Does |
|---|---|
| **Math** | free formulas on series or numbers: `$A / $B * 100` |
| **Reduce** | series to one number per series (Last, Mean, Max...) |
| **Resample** | align two series to a common step before maths |
| **Threshold** | gives 0 or 1 for a condition; the usual alert condition |
| **SQL** | join and filter several results with SQL |

Alert rules in [Grafana alerting]({{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %}) are exactly this chain: query A, reduce B, threshold C.

## Do it in the query when you can

- A join of two Prometheus queries is better written as one PromQL expression with `/` and `on()` ([vector matching]({{ site.baseurl }}{% link _obs/08-04-vector-matching.md %})). Prometheus does it once for everybody; the transformation does it in every browser.
- Expressions copy data from the data source to the Grafana server, so keep them for light work.
- Heavy per-row logic over thousands of rows makes a slow dashboard. Move it to a recording rule ([recording rules]({{ site.baseurl }}{% link _obs/08-08-recording-rules.md %})).

> **Note:** join and math only line up when time stamps match. If two queries use different steps, resample first.

> **Key idea:** use transformations to shape data for display and expressions to combine data for alerts, and push real computation back into PromQL or a recording rule.
