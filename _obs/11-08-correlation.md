---
title: "Correlation"
order: 8
level: lgtm
summary: "Jump between signals: exemplars, trace to logs, trace to metrics, derived fields, profiles and Grafana correlations."
topics: ["exemplars", "derived fields", "trace to logs", "correlations"]
takeaways:
  - "Correlation needs one shared key stored on both sides: trace ID, `service.name` or span ID; Grafana only needs to know which one."
  - "Exemplars attach a trace ID to a metric sample; enable exemplar storage and set `exemplarTraceIdDestinations` to Tempo."
  - "A Loki derived field runs a regex on each line to link to the trace, so the trace ID must be in the line or structured metadata."
  - "Trace to logs maps `service.name` to the Loki label `service_name` and widens the window by a few minutes."
  - "If a link opens nothing, check whether the trace was sampled out, label names differ, or Tempo retention passed."
---

Four signals in four backends are only useful if you can move between them in a click. The trick is a **shared key** that each side stores. Then Grafana only needs to know which key to use.

<figure class="flow" style="--w: 685px">
  <svg viewBox="-2 -2 685 203" role="img" aria-label="Four signals linked in Grafana. Metrics link to traces through exemplars, and traces link back to metrics through trace to metrics. Traces link to logs through trace to logs, and logs link back to traces through derived fields. Traces link down to profiles through span profiles.">
    <defs><marker id="o1108-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M100 20H270" marker-end="url(#o1108-arrow)" />
    <path class="edge" d="M270 48H100" marker-end="url(#o1108-arrow)" />
    <path class="edge" d="M400 20H550" marker-end="url(#o1108-arrow)" />
    <path class="edge" d="M550 48H400" marker-end="url(#o1108-arrow)" />
    <path class="edge" d="M335 68V130" marker-end="url(#o1108-arrow)" />
    <text class="edge-label" x="185" y="12">exemplar</text>
    <text class="edge-label" x="185" y="64">trace to metrics</text>
    <text class="edge-label" x="475" y="12">trace to logs</text>
    <text class="edge-label" x="475" y="64">derived field</text>
    <text class="edge-label" x="420" y="102">span profile</text>
    <g class="node node--proc"><rect x="0" y="0" width="100" height="68" rx="8" />
      <text x="50" y="23">Metrics</text>
      <text x="50" y="45">Mimir</text>
    </g>
    <g class="node node--proc"><rect x="270" y="0" width="130" height="68" rx="8" />
      <text x="335" y="23">Traces</text>
      <text x="335" y="45">Tempo</text>
    </g>
    <g class="node node--proc"><rect x="550" y="0" width="130" height="68" rx="8" />
      <text x="615" y="23">Logs</text>
      <text x="615" y="45">Loki</text>
    </g>
    <g class="node node--proc"><rect x="270" y="130" width="130" height="68" rx="8" />
      <text x="335" y="153">Profiles</text>
      <text x="335" y="175">Pyroscope</text>
    </g>
  </svg>
  <figcaption>Each arrow is a link you configure once, on one data source</figcaption>
</figure>

| Jump | Shared key | Configured on |
|---|---|---|
| metric to trace | `trace_id` in an **exemplar** | Prometheus data source |
| trace to logs | `service.name` and the trace ID | Tempo data source |
| logs to trace | trace ID found in the line | Loki data source (**derived field**) |
| trace to metrics | `service.name` | Tempo data source |
| trace to profile | span ID (`pyroscope.profile.id`) | Tempo data source |

## Metric to trace: exemplars

An **exemplar** is a trace ID attached to one metric sample, usually the bucket a request fell in ([metrics model]({{ site.baseurl }}{% link _obs/04-03-metrics-model.md %})). On a latency graph you see the spike and click the dot for a real slow trace.

1. The SDK records exemplars from sampled spans.
2. Prometheus scrapes them and stores them: start it with `--enable-feature=exemplar-storage` (or send them to Mimir with `send_exemplars: true`).
3. The data source maps the exemplar label to Tempo:

```yaml
jsonData:
  exemplarTraceIdDestinations:
    - name: trace_id
      datasourceUid: tempo
```

> **Note:** Exemplars point at traces. If [sampling]({{ site.baseurl }}{% link _obs/04-08-sampling.md %}) dropped that trace, the link opens nothing. Tail sampling that keeps slow and error traces ([tail sampling]({{ site.baseurl }}{% link _obs/06-06-tail-sampling.md %})) keeps the interesting dots useful.

## Trace to logs, logs to trace

The log line needs the trace ID: put it in as a field (`trace_id=...`) or as [structured metadata]({{ site.baseurl }}{% link _obs/11-02-loki.md %}), as the OTel [logs bridge]({{ site.baseurl }}{% link _obs/05-05-logs-bridge.md %}) does. Then configure both directions. One provisioning file shows all of them:

```yaml
apiVersion: 1
datasources:
  - name: Loki
    type: loki
    uid: loki
    url: http://loki-gateway.monitoring.svc
    jsonData:
      derivedFields:
        - name: TraceID
          matcherRegex: 'trace_id=(\w+)'
          datasourceUid: tempo
          url: '$${__value.raw}'
  - name: Tempo
    type: tempo
    uid: tempo
    url: http://tempo-query-frontend.monitoring.svc:3200
    jsonData:
      tracesToLogsV2:
        datasourceUid: loki
        spanStartTimeShift: '-5m'
        spanEndTimeShift: '5m'
        tags: [{ key: 'service.name', value: 'service_name' }]
        filterByTraceID: true
      tracesToMetrics:
        datasourceUid: prometheus
        tags: [{ key: 'service.name', value: 'service_name' }]
        queries:
          - name: Request rate
            query: 'sum(rate(traces_spanmetrics_calls_total{$$__tags}[5m]))'
      tracesToProfiles:
        datasourceUid: pyroscope
        profileTypeId: 'process_cpu:cpu:nanoseconds:cpu:nanoseconds'
        tags: [{ key: 'service.name', value: 'service_name' }]
      serviceMap:
        datasourceUid: prometheus
  - name: Prometheus
    type: prometheus
    uid: prometheus
    url: http://mimir-nginx.monitoring.svc/prometheus
    jsonData:
      httpHeaderName1: X-Scope-OrgID
      exemplarTraceIdDestinations:
        - name: trace_id
          datasourceUid: tempo
    secureJsonData:
      httpHeaderValue1: team-a
```

- `tags` maps a span attribute to a Loki label: `service.name` to `service_name`. Use labels that exist on the stream.
- `filterByTraceID: true` adds the trace ID filter to the LogQL query. The window `-5m` to `+5m` widens the span's time, because log lines are often a little late.
- A **derived field** runs a regex on each log line. The first group becomes the value, and `url` decides where it goes: an internal link to the Tempo data source here.
- `$$` is how provisioning files escape Grafana's own `$`. Inside the UI you write one `$`.

Newer Grafana versions can also take a derived field from a label or structured metadata, not only from the text. Check the current Loki data source docs if your trace ID is not in the line.

## Trace to metrics and profiles

`tracesToMetrics` runs a PromQL query for the span's service. `$__tags` expands to the tags you mapped. Pair it with the metrics-generator series from [Tempo]({{ site.baseurl }}{% link _obs/11-04-tempo.md %}). `tracesToProfiles` opens the [Pyroscope]({{ site.baseurl }}{% link _obs/11-07-pyroscope.md %}) flame graph for a span that carries a profile.

## Grafana correlations

For links that the data source settings cannot express, use **Correlations** (Administration, Plugins and data). A correlation takes a field from one source and builds a query or an external URL for another.

- Works in Explore for the logs panel and tables. Trace correlations in the trace view need Grafana 12 or later.
- Variables for traces: `traceId`, `spanID`, `serviceName`, `tags`, `serviceTags`. Parse object variables with a regex transformation.
- Example target in Loki, using the variables: ``{service_name="$serviceName"} | trace_id=`$traceID` ``. Note that the trace ID sits **after** the selector, as a filter, never as a stream label.

## When a link does not show

| Symptom | Check |
|---|---|
| no dots on the graph | exemplar storage on, histograms instrumented, "Exemplars" toggle on in the panel |
| click opens an empty trace | the trace was sampled out, or Tempo retention passed |
| trace to logs finds nothing | label names differ (`service_name` vs `service.name`), time window too narrow |
| derived field missing | regex does not match, or the ID is only in structured metadata |

> **Key idea:** Correlation is one shared key (trace ID, service name, span ID) stored on both sides; Grafana's data source settings turn it into clickable links.
