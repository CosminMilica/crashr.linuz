---
title: "Pipelines"
order: 2
level: collector
summary: "How a Collector config is built: declare components, wire them in service.pipelines, expand env vars, merge files and validate before you deploy."
topics: ["configuration", "pipelines", "validate"]
takeaways:
  - "Declaring a component does nothing; the `service` section wires it into a pipeline."
  - "Processor order is execution order, and a processor listed in two pipelines runs as two separate instances."
  - "Name two components of one type `type/name`, such as `otlp_grpc/tempo`, and two pipelines `traces` and `traces/redacted`."
  - "Use `${env:NAME:-default}` for env vars, keep secrets out of committed YAML, and merge files with repeated `--config`."
  - "Run `validate` in CI with the same `--config` flags and env vars as the real pod; it needs no network."
---

## Declare, then wire

A config file has four sections that **declare** components (`receivers`, `processors`, `exporters`, `extensions`, plus `connectors`) and a `service` section that **wires** them.

<figure class="flow" style="--w: 715px">
  <svg viewBox="-2 -2 715 139" role="img" aria-label="Four top-level sections declare components: receivers, processors, exporters and extensions. They do nothing until the service section names them in a pipeline or in its extensions list.">
    <defs><marker id="o0602-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M70 44L70 90" marker-end="url(#o0602-arrow)" />
    <path class="edge" d="M260 44L260 90" marker-end="url(#o0602-arrow)" />
    <path class="edge" d="M450 44L450 90" marker-end="url(#o0602-arrow)" />
    <path class="edge" d="M640 44L640 90" marker-end="url(#o0602-arrow)" />
    <g class="node node--muted"><rect x="0" y="0" width="140" height="44" rx="8" />
      <text x="70" y="22">receivers</text>
    </g>
    <g class="node node--muted"><rect x="190" y="0" width="140" height="44" rx="8" />
      <text x="260" y="22">processors</text>
    </g>
    <g class="node node--muted"><rect x="380" y="0" width="140" height="44" rx="8" />
      <text x="450" y="22">exporters</text>
    </g>
    <g class="node node--muted"><rect x="570" y="0" width="140" height="44" rx="8" />
      <text x="640" y="22">extensions</text>
    </g>
    <g class="node node--proc"><rect x="0" y="90" width="710" height="44" rx="8" />
      <text x="355" y="112">service: pipelines + extensions</text>
    </g>
  </svg>
  <figcaption>Declared above, enabled below: only what the service section names is started</figcaption>
</figure>

A complete, working config. It receives OTLP, limits memory, sends traces to a backend and writes logs to the console:

```yaml
receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
      http:
        endpoint: 0.0.0.0:4318

processors:
  memory_limiter:
    check_interval: 1s
    limit_percentage: 75
    spike_limit_percentage: 20

exporters:
  otlp_grpc:
    endpoint: ${env:BACKEND_ENDPOINT:-tempo.observability:4317}
    sending_queue:
      batch: {}
  debug:
    verbosity: basic

extensions:
  health_check:
    endpoint: 0.0.0.0:13133

service:
  extensions: [health_check]
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter]
      exporters: [otlp_grpc]
    logs:
      receivers: [otlp]
      processors: [memory_limiter]
      exporters: [debug]
```

Rules to remember:

- A component is named `type` or `type/name`. Use `otlp_grpc/tempo` and `otlp_grpc/archive` for two exporters of one type.
- A pipeline is named after its signal, with an optional suffix: `traces`, `traces/redacted`.
- **Processor order is execution order.** The list is read left to right.
- A processor listed in two pipelines runs as two separate instances with separate state.
- Receivers and exporters that do not support a signal cannot join that pipeline; loading fails.

Two pipelines of the same signal can share a receiver and have different exporters. This sends one copy to the main backend and a scrubbed copy to an archive:

```yaml
service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [otlp_grpc/tempo]
    traces/redacted:
      receivers: [otlp]
      processors: [transform]
      exporters: [otlp_grpc/archive]
```

## Env vars, files and merging

| Need | Syntax |
|---|---|
| environment variable | `${env:NAME}` |
| with a default | `${env:NAME:-default}` |
| a literal dollar sign | `$$` |
| a section from another file | `exporters: ${file:/etc/otel/exporters.yaml}` |
| several config files merged in order | `--config=base.yaml --config=extra.yaml` |
| one-off override | `--config="yaml:exporters::debug::verbosity: detailed"` |

Keep secrets in env vars or mounted files, never in the YAML you commit. For nested keys in `yaml:` and `--set`, separate levels with `::`.

## Validate before you ship

`validate` loads the config and builds every component without starting any network listener. It catches wrong keys, unknown components, signal mismatches and bad OTTL.

```
$ docker run --rm -v "$PWD":/w:ro otel/opentelemetry-collector-contrib:0.167.0 \
    validate --config=/w/otel.yaml
$ echo $?
0
```

A pipeline that names a missing component fails with a clear line:

```
Error: service::pipelines::traces: references exporter "missing" which is not configured
```

Run it in CI for every config change. Pass the same `--config` flags the real pod uses, and set the env vars the config reads, or `validate` fails on them.

> **Key idea:** Declaring a component does nothing; the `service` section decides what runs, and the order of the processor list is the order data is processed in.
