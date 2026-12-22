---
title: "Traces"
order: 8
level: observability
summary: "Spans from the API server and kubelet over OpenTelemetry: what a trace shows, how to enable tracing and set a sampling rate, and where the spans go."
topics: ["OpenTelemetry", "OTLP", "TracingConfiguration", "sampling"]
takeaways:
  - "A trace is the tree of timed spans for one request; use it to find which hop was slow."
  - "The API server and kubelet export spans over OTLP gRPC, default `localhost:4317`, to a collector or straight to a backend."
  - "Configure it with `--tracing-config-file` on the API server or a `tracing` block in the kubelet config, with a sampling rate."
  - "The kubelet passes trace context to the runtime, so one trace shows a Pod start from kubelet down to containerd or CRI-O."
  - "With no tracing configuration nothing is exported; sample low in production and never alert on span names."
---

## What a trace shows

A **span** is one timed operation with a name, a start, a duration and a parent. A **trace** is the tree of spans that belong to one request. Where a log says what a component did and a metric says how long requests take on average, a trace shows the path of one request: which component called which, and which hop was slow.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 180" role="img" aria-label="A timeline of one trace. A long parent span for the API server handling a create Pod request covers the whole time. Inside it, a shorter span for a call to an admission webhook starts first and a span for a write to etcd starts later. The webhook call is the longest child, so it is where most of the time went.">
    <g class="node node--proc"><rect x="1" y="10" width="758" height="34" rx="6" /><text x="380" y="27">kube-apiserver: create Pod</text></g>
    <g class="node node--call"><rect x="101" y="54" width="360" height="34" rx="6" /><text x="281" y="71">call to admission webhook</text></g>
    <g class="node node--ok"><rect x="501" y="98" width="200" height="34" rx="6" /><text x="601" y="115">write to etcd</text></g>
    <text class="edge-label" x="380" y="160">time, left to right: the widest child span is where the request waited</text>
  </svg>
  <figcaption>Each bar is a span. Nesting shows who called whom, and width shows how long it took</figcaption>
</figure>

For a cluster operator the useful traces come from two places: the API server (why was this request slow: the webhook, etcd, or the server itself?) and the kubelet (where did starting this Pod spend its time?).

## How spans leave a component

Kubernetes components export spans with the **OpenTelemetry Protocol** (OTLP) over gRPC, using exporters built into the component. By default they send to the standard OpenTelemetry port, `4317`, on the same host. There are two ways to use that.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 104" role="img" aria-label="The API server and the kubelet push spans over OTLP gRPC to port 4317. In the usual setup an OpenTelemetry Collector receives them, can sample or redact, and forwards them to a tracing backend. A component can also be pointed straight at a backend, skipping the collector.">
    <defs><marker id="trc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 30H251" marker-end="url(#trc-head)" />
    <path class="edge" d="M441 30H521" marker-end="url(#trc-head)" />
    <path class="edge" d="M96 52V72H590V52" marker-end="url(#trc-head)" stroke-dasharray="6 5" />
    <text class="edge-label" x="221" y="18">OTLP</text>
    <text class="edge-label" x="481" y="18">export</text>
    <text class="edge-label" x="338" y="90">without a collector: set the endpoint to the backend</text>
    <g class="node node--proc"><rect x="1" y="8" width="190" height="44" rx="8" /><text x="96" y="30">apiserver, kubelet</text></g>
    <g class="node node--call"><rect x="251" y="8" width="190" height="44" rx="8" /><text x="346" y="30">OTel Collector</text></g>
    <g class="node node--ok"><rect x="521" y="8" width="170" height="44" rx="8" /><text x="606" y="30">tracing backend</text></g>
  </svg>
  <figcaption>The collector is optional, but it is the place to sample, redact and route</figcaption>
</figure>

- **Through a collector** (the common choice): the component sends to a collector, which processes and forwards. The collector can run, for example, as a sidecar next to the component. A minimal collector configuration that receives spans and prints them is useful to prove the path works:

  ```
  receivers:
    otlp:
      protocols:
        grpc:
  exporters:
    debug:
      verbosity: detailed
  service:
    pipelines:
      traces:
        receivers: [otlp]
        exporters: [debug]
  ```

  Replace the `debug` exporter with the one for your backend (Tempo, Jaeger, Zipkin) for real use.
- **Straight to a backend**: put the backend's address in the `endpoint` field of the component's tracing configuration. It skips the collector, which keeps the setup small but loses the place where sampling and redaction would run.

For authentication headers and for resource attributes such as cluster name, namespace and Pod name, the standard OpenTelemetry environment variables `OTEL_EXPORTER_OTLP_HEADERS` and `OTEL_RESOURCE_ATTRIBUTES` work for these exporters too.

## Tracing the API server

The API server creates spans for incoming HTTP requests, and for its outgoing calls to webhooks and etcd, and for re-entrant requests. It passes the W3C Trace Context on those outgoing calls. It does **not** trust the trace context of incoming requests, since the API server is often a public endpoint.

Tracing is enabled by a file given with `--tracing-config-file`. This one samples 1 request in 10 000, which is `100` per million, and sends to the default endpoint:

```yaml
apiVersion: apiserver.config.k8s.io/v1
kind: TracingConfiguration
# endpoint: localhost:4317   # the default
samplingRatePerMillion: 100
```

## Tracing the kubelet

The kubelet instruments its CRI client and its authenticated HTTP servers. It records spans for garbage collection, the Pod synchronization routine and every gRPC method. It passes the trace context on its CRI calls, so a runtime with tracing (containerd, CRI-O) attaches its spans as children of the kubelet's. One trace then shows a Pod start from the kubelet down into the runtime, which is the view you want for slow starts.

The setting lives in the kubelet configuration file:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
tracing:
  # endpoint: localhost:4317   # the default
  samplingRatePerMillion: 100
```

The kubelet always respects the sampling decision of a parent span. The configured rate applies only to spans that have no parent. A value of `1000000` exports every span.

| Setting | Where | Meaning |
|---|---|---|
| `endpoint` | both configuration files | the OTLP gRPC address, default `localhost:4317` (no TLS) |
| `samplingRatePerMillion` | both | spans sampled per million; `100` is 1 in 10 000, `1000000` is all |
| `--tracing-config-file` | API server flag | path to the `TracingConfiguration` file |
| `tracing` | kubelet config field | the same two settings, inside `KubeletConfiguration` |

Both tracing features are **stable since v1.34** (gates `APIServerTracing` and `KubeletTracing`, on by default). With no configuration file or `tracing` block, nothing is exported.

> **Note:** exporting spans costs some CPU and network. If a cluster that traces becomes slow, lower `samplingRatePerMillion` or remove the tracing configuration. And although the feature is stable, the trace instrumentation itself, meaning span names, attributes and which endpoints are instrumented, can change between releases. Do not build alerts on span names.

> **Key idea:** a trace is a tree of timed spans for one request. The API server and kubelet export spans over OTLP to an OpenTelemetry Collector or straight to a backend, controlled by a `TracingConfiguration` with an endpoint and a sampling rate: sample low in production, because exporting is not free.
