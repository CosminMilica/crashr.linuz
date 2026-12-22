---
title: "Architecture"
order: 1
level: collector
summary: "What the OpenTelemetry Collector is made of: receivers, processors, exporters, connectors and extensions, and which prebuilt distribution to run."
topics: ["collector", "pipelines", "distributions"]
takeaways:
  - "The Collector is one binary that receives, changes and sends telemetry, so apps speak OTLP and it handles the rest."
  - "The five kinds are receiver, processor, exporter, connector (exporter of one pipeline, receiver of another) and extension."
  - "A pipeline handles one signal; each exporter gets its own copy, and a slow processor stalls pipelines sharing a receiver."
  - "Component names are now `lower_snake_case`, such as `otlp_grpc` and `span_metrics`."
  - "Use contrib to learn and your own `ocb` build in production; the `components` subcommand lists what a binary contains."
---

## What the Collector is

The OpenTelemetry Collector is one vendor-neutral binary that **receives** telemetry, **changes** it and **sends** it on. Your apps speak OTLP to it; it speaks whatever the backend needs. That gives you one place to add metadata, drop noise, redact secrets, sample and retry, without touching app code.

It handles all three signals: traces, metrics and logs. (Profiles are still in development.)

<figure class="flow" style="--w: 725px">
  <svg viewBox="-2 -2 725 159" role="img" aria-label="A pipeline moves telemetry from receivers through processors to exporters and on to a backend. A connector acts as an exporter at the end of one pipeline and as a receiver at the start of another one. Extensions sit beside the pipelines and do not touch telemetry.">
    <defs><marker id="o0601-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 42L200 42" marker-end="url(#o0601-arrow)" />
    <path class="edge" d="M340 42L410 42" marker-end="url(#o0601-arrow)" />
    <path class="edge" d="M540 42L600 42" marker-end="url(#o0601-arrow)" />
    <path class="edge" d="M270 64V87H270V110" marker-end="url(#o0601-arrow)" />
    <path class="edge" d="M340 132L450 132" marker-end="url(#o0601-arrow)" />
    <text class="edge-label" x="170" y="32">push</text>
    <text class="edge-label" x="375" y="32">fan-out</text>
    <text class="edge-label" x="570" y="32">send</text>
    <text class="edge-label" x="395" y="126">as receiver</text>
    <g class="node node--proc"><rect x="0" y="20" width="130" height="44" rx="8" />
      <text x="65" y="42">receivers</text>
    </g>
    <g class="node node--proc"><rect x="200" y="20" width="140" height="44" rx="8" />
      <text x="270" y="42">processors</text>
    </g>
    <g class="node node--proc"><rect x="410" y="20" width="130" height="44" rx="8" />
      <text x="475" y="42">exporters</text>
    </g>
    <g class="node node--ok"><rect x="600" y="20" width="120" height="44" rx="8" />
      <text x="660" y="42">backend</text>
    </g>
    <g class="node node--call"><rect x="200" y="110" width="140" height="44" rx="8" />
      <text x="270" y="132">connector</text>
    </g>
    <g class="node node--muted"><rect x="0" y="110" width="130" height="44" rx="8" />
      <text x="65" y="132">extensions</text>
    </g>
    <g class="node node--proc"><rect x="450" y="110" width="130" height="44" rx="8" />
      <text x="515" y="132">pipeline B</text>
    </g>
  </svg>
  <figcaption>One pipeline carries one signal type; a connector joins two pipelines; extensions stay outside the data path</figcaption>
</figure>

## The five component kinds

| Kind | Job | Examples |
|---|---|---|
| **Receiver** | gets data in, by listening or by scraping | `otlp`, `prometheus`, `filelog`, `kafka` |
| **Processor** | changes or drops data, in order | `memory_limiter`, `k8s_attributes`, `transform`, `tail_sampling` |
| **Exporter** | sends data out | `otlp_grpc`, `otlp_http`, `prometheus_remote_write`, `debug` |
| **Connector** | exporter of one pipeline and receiver of another; can change the signal type | `span_metrics`, `count`, `routing`, `forward` |
| **Extension** | helper outside the data path | `health_check`, `zpages`, `file_storage`, auth extensions |

Declaring a component does nothing. It runs only when a pipeline (or the `extensions` list) names it. The next module shows the wiring.

> **Note:** Component names moved to `lower_snake_case`. The exporter is now `otlp_grpc` (older docs say `otlp`), and `load_balancing`, `span_metrics` and `resource_detection` replace the run-together names. Old names still work as deprecated aliases in 0.167. Prefer the new ones.

## How data flows

- A **pipeline** is one signal type (`traces`, `metrics` or `logs`) with its receivers, an ordered list of processors and its exporters.
- Every exporter gets its **own copy** of each item.
- If one receiver feeds several pipelines, there is still one receiver instance. It calls each pipeline in turn, so a blocked processor in one pipeline stalls the receiver for all of them.
- Each pipeline gets its own instance of a processor, even when the processor has the same name.

> **Note:** The fan-out call is synchronous. A slow processor in pipeline A slows pipeline B too. Keep heavy work out of pipelines that share a receiver, or split them across collectors.

## Which distribution to run

| Distribution | Image | Pick it when |
|---|---|---|
| core `otelcol` | `otel/opentelemetry-collector` | you only need the basics |
| contrib `otelcol-contrib` | `otel/opentelemetry-collector-contrib` | you want the widest set of components; best for learning |
| k8s `otelcol-k8s` | `otel/opentelemetry-collector-k8s` | Kubernetes only; used by the Helm chart |
| otlp `otelcol-otlp` | see the collector-releases repo | an OTLP-in, OTLP-out relay and nothing else |
| your own | built with `ocb` | production, to ship only the components you use |

List what a binary contains with the `components` subcommand:

```
$ docker run --rm otel/opentelemetry-collector-contrib:0.167.0 components | grep -A1 "name: tail_sampling"
    - name: tail_sampling
      module: github.com/open-telemetry/opentelemetry-collector-contrib/processor/tailsamplingprocessor v0.167.0
```

Each component also shows a **stability** per signal (`Development`, `Alpha`, `Beta`, `Stable`). Check it before you build on a component. [Custom distributions]({{ site.baseurl }}{% link _obs/06-10-custom-distributions.md %}) shows how to trim the binary.

> **Key idea:** The Collector is a set of pipelines built from receivers, processors and exporters, joined by connectors and helped by extensions: it moves and reshapes telemetry so apps stay simple.
