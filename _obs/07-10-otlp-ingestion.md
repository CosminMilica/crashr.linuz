---
title: "OTLP ingestion"
order: 10
level: prometheus
summary: "Let Prometheus receive OpenTelemetry metrics directly: enable the receiver, map names, promote resource attributes."
topics: ["OTLP receiver", "translation", "target_info", "delta temporality"]
takeaways:
  - "The OTLP receiver is off by default; enable it with `--web.enable-otlp-receiver`, and it has no authentication."
  - "It takes HTTP protobuf on `/api/v1/otlp/v1/metrics`, not gRPC 4317."
  - "`promote_resource_attributes` copies chosen attributes onto every series, so promote only the few you filter by."
  - "`service.name` becomes `job`, `service.instance.id` becomes `instance`, and the rest land on `target_info`."
  - "Join `target_info` at query time for other attributes; delta points are dropped by default, so send cumulative."
---

Prometheus can also be an OpenTelemetry backend. Applications (or a Collector, see [deployment patterns]({{ site.baseurl }}{% link _obs/06-03-deployment-patterns.md %})) **push** OTLP over HTTP to it, and Prometheus turns the data into normal series.

<figure class="flow" style="--w: 722px">
  <svg viewBox="-2 -2 722 135" role="img" aria-label="An OpenTelemetry SDK or Collector posts OTLP metrics over HTTP to the Prometheus OTLP receiver. Prometheus stores the metrics as series with job and instance labels, and the resource attributes as a target_info series.">
    <defs><marker id="o0710-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="51" width="219" height="40" rx="8" /><text x="110.5" y="71">OTel SDK or Collector</text></g>
    <g class="node node--proc"><rect x="321" y="51" width="147" height="40" rx="8" /><text x="394.5" y="71">OTLP receiver</text></g>
    <g class="node node--ok"><rect x="571" y="11" width="147" height="40" rx="8" /><text x="644.5" y="31">metric series</text></g>
    <g class="node node--proc"><rect x="571" y="91" width="129" height="40" rx="8" /><text x="635.5" y="111">target_info</text></g>
    <path class="edge" d="M220 71H320" marker-end="url(#o0710-arrow)" />
    <text class="edge-label" x="255" y="63">OTLP/HTTP</text>
    <path class="edge" d="M468 61L570 31" marker-end="url(#o0710-arrow)" />
    <path class="edge" d="M468 81L570 111" marker-end="url(#o0710-arrow)" />
  </svg>
  <figcaption>Prometheus translates OTLP metrics into its own series</figcaption>
</figure>

## 1. Turn it on

The receiver is **off** by default, because Prometheus has no authentication of its own.

```
prometheus --web.enable-otlp-receiver
```

It listens on `POST /api/v1/otlp/v1/metrics`, HTTP with protobuf only (not gRPC 4317, see [OTLP]({{ site.baseurl }}{% link _obs/04-07-otlp.md %})). SDK setup with the standard environment variables:

```
export OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
export OTEL_EXPORTER_OTLP_METRICS_ENDPOINT=http://localhost:9090/api/v1/otlp
export OTEL_METRIC_EXPORT_INTERVAL=15000
```

The SDK adds `/v1/metrics` itself, so the endpoint stops at `/api/v1/otlp`. Give every instance a unique `service.instance.id`.

## 2. Configuration

```yaml
global:
  scrape_interval: 30s

otlp:
  promote_resource_attributes:
    - service.instance.id
    - service.name
    - service.namespace
    - k8s.namespace.name
    - k8s.pod.name
  translation_strategy: UnderscoreEscapingWithSuffixes

storage:
  tsdb:
    out_of_order_time_window: 30m
```

- `promote_resource_attributes` copies chosen resource attributes onto **every** series as labels. Promote only the few you filter by.
- `out_of_order_time_window` accepts late samples; several Collector replicas can send batches slightly out of order.
- `translation_strategy` controls names.

| Strategy | Result for `http.server.request.duration` (seconds histogram) |
|---|---|
| `UnderscoreEscapingWithSuffixes` (default) | dots become `_`, unit suffix added: `http_server_request_duration_seconds` |
| `UnderscoreEscapingWithoutSuffixes` | escaped, but no unit or `_total` suffix; risk of collisions |
| `NoUTF8EscapingWithSuffixes` | keeps dots, adds suffixes |
| `NoTranslation` | name exactly as sent |

The last two need UTF-8 names, which Prometheus 3 has ([data model]({{ site.baseurl }}{% link _obs/07-02-data-model.md %})).

## 3. What you get

A test with one counter point, sent as JSON to a throwaway server with the receiver on, produced these series:

```
http_server_request_count_total{http_route="/pay", instance="abc-1", job="checkout"}
target_info{instance="abc-1", job="checkout", k8s_pod_name="checkout-0"}
```

`service.name` became `job`, `service.instance.id` became `instance`. All other resource attributes (here the pod) landed on **`target_info`**, one series per resource, instead of on every metric.

## 4. Joining target_info

To filter metrics by a non-promoted attribute, join at query time:

```
rate(http_server_request_duration_seconds_count[5m])
  * on (job, instance) group_left (k8s_pod_name) target_info
```

The experimental `info()` function (`--enable-feature=promql-experimental-functions`) does the same join more safely when attributes change. See [vector matching]({{ site.baseurl }}{% link _obs/08-04-vector-matching.md %}).

## 5. Delta temporality

Prometheus expects **cumulative** counters. OTLP also allows deltas (each point is the change since the last). By default, delta points are dropped. Two experimental flags exist: `otlp-native-delta-ingestion` (recommended, stores raw deltas) and the deprecated `otlp-deltatocumulative`. The better fix is to configure the SDK or Collector for cumulative output.

> **Note:** Check the current docs for the status of these flags; they are experimental and have changed between releases. And remember there is no authentication: put the receiver behind a proxy or network policy.

> **Key idea:** `--web.enable-otlp-receiver` lets applications push OTLP metrics to Prometheus; set the translation and the few resource attributes to promote, and read the rest through `target_info`.
