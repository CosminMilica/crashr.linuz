---
title: "TraceQL"
order: 5
level: lgtm
summary: "TraceQL: spansets, intrinsic and attribute scopes, structural operators, aggregates and TraceQL metrics."
topics: ["TraceQL", "spansets", "structural operators", "metrics"]
takeaways:
  - "A TraceQL filter is `{ condition }` with scopes: `span:` intrinsics, `span.` and `resource.` attributes, `trace:` fields."
  - "Use prefixed intrinsics like `span:duration`; bare `duration` means the span, not the trace."
  - "Put one aggregate per `|` stage; to require two spansets in a trace use `{ a } && { b }`."
  - "Structural operators match tree position: `>` direct child, `>>` any descendant, `~` sibling."
  - "Add `rate()` or `quantile_over_time()` to get a metric; use the metrics-generator for stable dashboards and alerts."
---

TraceQL selects **traces** by what their spans look like. A query returns a **spanset**: the spans of one trace that matched. Syntax borrows from PromQL and LogQL.

## Spansets and scopes

A spanset filter is `{ condition }`. Inside, you name a field with a **scope**:

| Prefix | Meaning | Example |
|---|---|---|
| `span:` | intrinsic span field | `span:name`, `span:status`, `span:kind`, `span:duration` |
| `span.` | span attribute | `span.http.response.status_code` |
| `resource.` | attribute of the service or pod | `resource.service.name` |
| `trace:` | whole-trace intrinsic | `trace:duration`, `trace:rootService` |

```traceql
{ resource.service.name = "checkout" && span:status = error }
{ span.http.response.status_code >= 500 && span:duration > 500ms }
```

Older guides write intrinsics without the prefix (`status = error`), and Tempo 3.1 still accepts that. Use the prefixed form: `duration` alone means the span's own duration, not the trace's.

Operators: `=`, `!=`, `>`, `>=`, `<`, `<=`, `=~`, `!~` (regex), and `&&`, `||` to combine. Attribute names follow the [semantic conventions]({{ site.baseurl }}{% link _obs/04-06-resources-and-semconv.md %}). Tempo can only search fast on attributes that live in **dedicated columns** or small blocks, so ask your platform team which ones are promoted.

## Pipelines: aggregate and select

A pipe `|` passes the spanset on. Scalar filters compare a function of the spans:

```traceql
{ span.http.route = "/checkout" } | count() > 2
{ span:name = "POST /checkout" } | avg(span:duration) > 100ms
{ resource.service.name = "payments" } | by(resource.service.name) | count() > 0
{ span.db.system.name = "postgresql" } | select(span.db.system.name, span:duration)
```

Functions: `count()`, `avg()`, `min()`, `max()`, `sum()`. Group with `by()`, and add columns to the result with `select()`.

> **Note:** Put one aggregate per `|` stage. `| count() > 0 && avg(span:duration) > 100ms` is a syntax error. To require two spansets in one trace, use `{ a } && { b }`.

## Structural operators

The best part: relationships between spans.

<figure class="flow" style="--w: 605px">
  <svg viewBox="-2 -2 605 123" role="img" aria-label="A trace tree with three spans. The checkout root span has a child span named charge, which has a child span in the payments service that ended in error. The operator greater-than links a parent to its direct child, and double greater-than links a span to any descendant, so the root reaches the error span through a double greater-than.">
    <defs><marker id="o1105-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 84H230" marker-end="url(#o1105-arrow)" />
    <path class="edge" d="M350 84H430" marker-end="url(#o1105-arrow)" />
    <path class="edge" d="M76 50V24H515V50" marker-end="url(#o1105-arrow)" />
    <text class="edge-label" x="191" y="76">&gt;</text>
    <text class="edge-label" x="390" y="76">&gt;</text>
    <text class="edge-label" x="296" y="12">&gt;&gt; any depth</text>
    <g class="node node--proc"><rect x="0" y="50" width="152" height="68" rx="8" />
      <text x="76" y="73">POST /checkout</text>
      <text x="76" y="95">checkout</text>
    </g>
    <g class="node node--proc"><rect x="230" y="50" width="120" height="68" rx="8" />
      <text x="290" y="73">charge</text>
      <text x="290" y="95">checkout</text>
    </g>
    <g class="node node--call"><rect x="430" y="50" width="170" height="68" rx="8" />
      <text x="515" y="73">POST /charge</text>
      <text x="515" y="95">payments, error</text>
    </g>
  </svg>
  <figcaption>Structural operators walk the tree: &gt; is one step down, &gt;&gt; is any number of steps</figcaption>
</figure>

| Operator | Matches the right-hand span when it is... |
|---|---|
| `{A} > {B}` | a direct child of A |
| `{A} >> {B}` | any descendant of A |
| `{A} ~ {B}` | a sibling of A |
| `{A} < {B}`, `<<` | the parent / any ancestor |
| `!>`, `!>>`, `!~` | **not** such a relation |

"Checkout calls payments and payments failed, at any depth":

```traceql
{ resource.service.name = "checkout" && span:name = "charge" }
  >> { resource.service.name = "payments" && span:status = error }
```

"A server span in checkout that has a slow child call to payments":

```traceql
{ resource.service.name = "checkout" && span:kind = server } > { span.peer.service = "payments" && span:duration > 500ms }
```

## TraceQL metrics

Add a metrics function at the end and the query returns a **time series** computed from spans, with no pre-built span-metrics:

```traceql
{ span.http.route = "/checkout" } | rate() by (span.http.response.status_code)
{ span.http.route = "/checkout" } | quantile_over_time(span:duration, .95, .99)
100 * ({ span:status = error } | rate()) / ({ } | rate())
{ span:status = error } | rate() by (resource.service.name) with (exemplars=true)
```

Functions: `rate`, `count_over_time`, `sum_over_time`, `min/max/avg_over_time`, `quantile_over_time`, `histogram_over_time` and `compare`. You can also use `topk`, `bottomk` and arithmetic, with each sub-query in parentheses. In Tempo 3 the feature is generally available and Grafana draws it in Explore; alerting on TraceQL metrics is still experimental.

| Use | Pick |
|---|---|
| Dashboards and alerts that must be cheap and stable | [metrics-generator]({{ site.baseurl }}{% link _obs/11-04-tempo.md %}) series in Mimir |
| Ad hoc "break it down by any attribute" | TraceQL metrics |


> **Key idea:** TraceQL filters spans by attribute and by position in the tree, and the same query plus `rate()` or `quantile_over_time()` turns into a metric.
