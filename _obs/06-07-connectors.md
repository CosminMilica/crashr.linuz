---
title: "Connectors"
order: 7
level: collector
summary: "Connectors join pipelines: turn spans into metrics, count items, route by attribute and merge pipelines."
topics: ["connectors", "span_metrics", "routing"]
takeaways:
  - "A connector is an exporter in one pipeline and a receiver in the next, and it can change the signal type; a processor cannot."
  - "`span_metrics` turns spans into RED metrics; run it before any sampler and add only low-cardinality dimensions."
  - "`count` turns matching spans, logs or events into a metric; several `conditions` entries are ORed."
  - "`routing` moves matching data (`action: copy` keeps it), `default_pipelines` catches the rest, and `forward` merges pipelines."
  - "`span_metrics`, `routing` and `count` are alpha, so pin the Collector version."
---

## Two pipelines, one component

A processor cannot change a trace into a metric, because it stays inside one pipeline. A **connector** can. You list it under `exporters` of the first pipeline and under `receivers` of the second, and the signal type may change on the way.

<figure class="flow" style="--w: 755px">
  <svg viewBox="-2 -2 755 173" role="img" aria-label="An OTLP receiver feeds the traces pipeline. The traces pipeline has two exporters, a tracing backend and a connector. The connector turns spans into metrics and acts as the receiver of a metrics pipeline, which sends them to a remote write exporter.">
    <defs><marker id="o0607-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M80 34L130 34" marker-end="url(#o0607-arrow)" />
    <path class="edge" d="M240 34L330 34" marker-end="url(#o0607-arrow)" />
    <path class="edge" d="M185 68V84H185V100" marker-end="url(#o0607-arrow)" />
    <path class="edge" d="M480 34L570 34" marker-end="url(#o0607-arrow)" />
    <path class="edge" d="M660 68L660 100" marker-end="url(#o0607-arrow)" />
    <text class="edge-label" x="285" y="22">spans</text>
    <text class="edge-label" x="525" y="22">metrics</text>
    <g class="node node--proc"><rect x="0" y="12" width="80" height="44" rx="8" />
      <text x="40" y="34">otlp</text>
    </g>
    <g class="node node--proc"><rect x="130" y="0" width="110" height="68" rx="8" />
      <text x="185" y="23">pipeline</text>
      <text x="185" y="45">traces</text>
    </g>
    <g class="node node--ok"><rect x="130" y="100" width="110" height="68" rx="8" />
      <text x="185" y="123">exporter</text>
      <text x="185" y="145">tempo</text>
    </g>
    <g class="node node--call"><rect x="330" y="0" width="150" height="68" rx="8" />
      <text x="405" y="23">span_metrics</text>
      <text x="405" y="45">count</text>
    </g>
    <g class="node node--proc"><rect x="570" y="0" width="180" height="68" rx="8" />
      <text x="660" y="23">pipeline</text>
      <text x="660" y="45">metrics/derived</text>
    </g>
    <g class="node node--ok"><rect x="570" y="100" width="180" height="68" rx="8" />
      <text x="660" y="123">exporter</text>
      <text x="660" y="145">remote_write</text>
    </g>
  </svg>
  <figcaption>The connector is the last stop of one pipeline and the first of the next</figcaption>
</figure>

| Connector | Takes | Gives | Use it to |
|---|---|---|---|
| `span_metrics` | traces | metrics | request rate, errors and latency histograms from spans (RED) |
| `count` | traces, metrics or logs | metrics | count spans, log records or events that match a condition |
| `routing` | one signal | the same signal, to chosen pipelines | send data to different backends or tenants |
| `forward` | one signal | the same signal | merge or fan in several pipelines |

## Spans to RED metrics

```yaml
connectors:
  span_metrics:
    namespace: span.metrics
    histogram:
      explicit:
        buckets: [10ms, 50ms, 100ms, 250ms, 500ms, 1s, 2.5s, 5s]
    dimensions:
      - name: http.request.method
      - name: http.response.status_code
    aggregation_cardinality_limit: 5000
    metrics_flush_interval: 30s
    metrics_expiration: 5m

service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [otlp_grpc/tempo, span_metrics]
    metrics/derived:
      receivers: [span_metrics]
      exporters: [prometheus_remote_write]
```

You get a calls counter and a duration histogram per service, span name, kind and status, plus the `dimensions` you add. This is the [RED method]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}) without touching app code.

- Every dimension multiplies series. Add only low-cardinality attributes, and keep `aggregation_cardinality_limit` as a safety net.
- Run it **before** any sampler, or counts will be too low.
- If several Collectors build metrics for the same service, series collide. Route by `service` in tier 1 so each service has one owner.
- The exact metric names depend on `namespace` and on how the exporter translates names. Look at the output once and write your queries from it.

## Count what matters

```yaml
connectors:
  count:
    spans:
      checkout.errors:
        description: Spans with error status in the checkout service
        conditions:
          - 'span.status.code == STATUS_CODE_ERROR and resource.attributes["service.name"] == "checkout"'
```

Several entries in `conditions` are **ORed**. Join tests with `and` inside one condition when you need all of them.

## Route and merge

```yaml
connectors:
  routing:
    default_pipelines: [traces/shared]
    table:
      - condition: resource.attributes["deployment.environment.name"] == "production"
        pipelines: [traces/prod]
  forward/common:
```

A matching route **moves** data by default (`action: copy` keeps it for later routes). `default_pipelines` catches what nothing matched. `forward` does nothing to the data; it only lets two pipelines feed one third pipeline, for example to share one processing chain.

> **Note:** The `span_metrics` connector is alpha, and so are `routing` and `count`. Pin the Collector version and read the release notes before upgrading.

> **Key idea:** A connector is an exporter in one pipeline and a receiver in the next, which is how a Collector derives metrics from traces and routes data without custom code.
