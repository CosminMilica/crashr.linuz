---
title: "SDK configuration"
order: 6
level: instrumentation
summary: "Configure any OpenTelemetry SDK from outside the code: the OTEL_* variables that matter, endpoint rules, sampling, and the YAML declarative configuration file and its status."
topics: ["OTEL_* variables", "OTLP exporter", "sampler", "declarative config"]
takeaways:
  - "Configure from outside with `OTEL_*` variables so the same image runs in every environment."
  - "Set `OTEL_SERVICE_NAME`, `service.version` and the environment, or you cannot tell a bad release from a bad cluster."
  - "Over HTTP the SDK appends the `/v1/...` signal path to the base endpoint; over gRPC never add paths."
  - "Use `parentbased_traceidratio` so a root is kept at the given probability and children follow, keeping traces whole."
  - "Declarative YAML via `OTEL_CONFIG_FILE` ignores `OTEL_*` variables unless read with `${NAME}`; SDK support is still experimental."
---

## Why configure from outside

The same image runs in dev, staging and production. What changes is the **destination**, the **sampling rate** and the **identity** of the process. Environment variables carry that without a rebuild, and they work the same for agents, SDKs and the Kubernetes Operator. Names are standard across languages, though support varies: check the compliance matrix of your SDK for an exotic one.

## The variables you use every week

| Variable | Meaning | Default |
|---|---|---|
| `OTEL_SERVICE_NAME` | `service.name`, the most important label you set | `unknown_service` |
| `OTEL_RESOURCE_ATTRIBUTES` | `k=v,k=v` resource attributes (version, environment) | empty |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | base URL for all signals | `localhost:4317` (gRPC) or `:4318` (HTTP) |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `grpc`, `http/protobuf`, `http/json` | SDK-dependent |
| `OTEL_EXPORTER_OTLP_HEADERS` | `k=v,k=v`, for auth tokens | none |
| `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` | `otlp`, `console`, `prometheus` (metrics), `none` | `otlp` |
| `OTEL_TRACES_SAMPLER`, `OTEL_TRACES_SAMPLER_ARG` | sampler and its argument | `parentbased_always_on` |
| `OTEL_PROPAGATORS` | context formats | `tracecontext,baggage` |
| `OTEL_SDK_DISABLED` | turn the SDK into a no-op | `false` |

A typical production block:

```
OTEL_SERVICE_NAME=checkout
OTEL_RESOURCE_ATTRIBUTES=service.version=1.4.0,deployment.environment.name=prod
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-agent.observability:4318
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1
```

Rules that trip people:

- With HTTP, the SDK appends `/v1/traces`, `/v1/metrics`, `/v1/logs` to the **base** endpoint. Use the per-signal variable (`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`) only when you give the full path.
- With gRPC, never add those paths: the endpoint is a host and port.
- `OTEL_SERVICE_NAME` wins over a `service.name` inside `OTEL_RESOURCE_ATTRIBUTES`.
- Set `service.version` and the environment, or you cannot tell a bad release from a bad cluster.

## Sampling at the SDK

`parentbased_traceidratio` is the usual head sampler: a root span is kept with the given probability, and every child follows its parent's decision, so traces stay whole across services. `always_on` keeps all; `always_off` keeps none. Use `parentbased_*` so a service never breaks a trace another service started. Deciding after you see the whole trace is tail sampling, in the Collector: see [Sampling]({{ site.baseurl }}{% link _obs/04-08-sampling.md %}) and [Tail sampling]({{ site.baseurl }}{% link _obs/06-06-tail-sampling.md %}).

## Declarative configuration: a YAML file

Variables get awkward when you need processors, several exporters or a per-instrument view. **Declarative configuration** replaces them with one YAML file; point the SDK at it with `OTEL_CONFIG_FILE`.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 164" role="img" aria-label="At startup the SDK checks whether OTEL_CONFIG_FILE is set. If yes, the YAML file is the only source of configuration and environment variables are read only where the file refers to them with dollar-brace syntax. If no, the OTEL_ variables are read and defaults fill the rest.">
    <defs><marker id="o0506-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 70H221" marker-end="url(#o0506-arrow)" />
    <path class="edge" d="M431 60H476V30H521" marker-end="url(#o0506-arrow)" />
    <path class="edge" d="M431 80H476V130H521" marker-end="url(#o0506-arrow)" />
    <text class="edge-label" x="496" y="18">yes</text>
    <text class="edge-label" x="496" y="118">no</text>
    <g class="node node--proc"><rect x="1" y="45" width="130" height="50" rx="8" /><text x="66" y="70">SDK starts</text></g>
    <g class="node node--call"><rect x="221" y="40" width="210" height="60" rx="8" /><text x="326" y="70">OTEL_CONFIG_FILE set?</text></g>
    <g class="node node--ok"><rect x="521" y="0" width="240" height="60" rx="8" /><text x="641" y="20">YAML file only;</text><text x="641" y="42">env via ${VAR}</text></g>
    <g class="node node--muted"><rect x="521" y="100" width="240" height="60" rx="8" /><text x="641" y="120">OTEL_* variables,</text><text x="641" y="142">then defaults</text></g>
  </svg>
  <figcaption>When a config file is present it is the single source of truth</figcaption>
</figure>

```yaml
file_format: "1.2"
resource:
  attributes_list: ${OTEL_RESOURCE_ATTRIBUTES}
  attributes:
    - name: service.name
      value: checkout
propagator:
  composite:
    - tracecontext:
    - baggage:
tracer_provider:
  sampler:
    parent_based:
      root:
        trace_id_ratio_based:
          ratio: 0.1
  processors:
    - batch:
        exporter:
          otlp_http:
            endpoint: ${OTEL_EXPORTER_OTLP_ENDPOINT:-http://localhost:4318}/v1/traces
```

Key behaviours: every `OTEL_*` variable is **ignored** unless the file reads it with `${NAME}` or `${NAME:-default}`; fields suffixed `/development` are experimental; and the metrics and logs providers have their own sections.

**Status (December 2026):** the file schema is stable, but SDK support is still marked experimental and differs per language. We ran the file above with `OTEL_CONFIG_FILE` and `opentelemetry-instrument` on Python 1.46 with the beta `opentelemetry-configuration` package installed; it worked with a console exporter. Java and the OBI project have their own support. Before you adopt it, check the compliance matrix for your language. Until then, environment variables remain the portable choice, and the Operator sets them for you ([next module]({{ site.baseurl }}{% link _obs/05-07-kubernetes-operator.md %})).

> **Key idea:** Configure SDKs from the outside: service name, resource attributes, endpoint and sampler as `OTEL_*` variables; reach for the declarative YAML file when variables run out, and verify your language supports it first.
