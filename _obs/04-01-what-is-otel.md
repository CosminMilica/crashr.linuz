---
title: "What is OTel"
order: 1
level: otel-concepts
summary: "OpenTelemetry in one picture: API, SDK, Collector, OTLP and semantic conventions, what it is not, and which signals are stable."
topics: ["OpenTelemetry", "OTLP", "signals", "vendor neutral"]
takeaways:
  - "OpenTelemetry standardizes producing and shipping telemetry; it has no database, dashboards or alerting of its own."
  - "The API is safe for libraries to depend on because it does nothing without an SDK; the application owner configures the SDK."
  - "Instrument once and change backends by configuration; the Collector and OTLP carry the data."
  - "Signal status differs: traces are stable, metrics SDK is mixed, profiles are in development, and language SDKs can lag the spec."
---

## A standard for producing telemetry

OpenTelemetry (OTel) is an open standard and a set of tools for **producing and moving** telemetry: traces, metrics and logs. It is a CNCF project, vendor neutral, and it has no storage or UI of its own.

| It is | It is not |
|---|---|
| a spec for APIs, SDKs and a wire protocol | a backend (no database, no dashboards) |
| libraries for most languages | a replacement for Prometheus, Loki or Tempo |
| a Collector that receives, processes and exports | an alerting system |
| shared names for common data (semantic conventions) | a way to decide what to measure |

The point: you instrument once, then change the backend by changing configuration. Sections 5 to 7 build on this; here you learn the vocabulary.

## The parts

<figure class="flow" style="--w: 674px">
  <svg viewBox="-2 -2 674 164" role="img" aria-label="An application with the OpenTelemetry API and SDK sends data over OTLP to a Collector. The Collector exports to a traces backend, a metrics backend and a logs backend.">
    <defs><marker id="o0401-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M166 85H276" marker-end="url(#o0401-arrow)" />
    <path class="edge" d="M406 85H436V30H506" marker-end="url(#o0401-arrow)" />
    <path class="edge" d="M406 85H506" marker-end="url(#o0401-arrow)" />
    <path class="edge" d="M406 85H436V140H506" marker-end="url(#o0401-arrow)" />
    <text class="edge-label" x="221" y="73">OTLP</text>
    <g class="node node--proc"><rect x="1" y="60" width="165" height="50" rx="8" /><text x="83" y="85">App + API + SDK</text></g>
    <g class="node node--call"><rect x="276" y="60" width="130" height="50" rx="8" /><text x="341" y="85">Collector</text></g>
    <g class="node node--ok"><rect x="506" y="10" width="160" height="40" rx="8" /><text x="586" y="30">traces backend</text></g>
    <g class="node node--ok"><rect x="506" y="65" width="160" height="40" rx="8" /><text x="586" y="85">metrics backend</text></g>
    <g class="node node--ok"><rect x="506" y="120" width="160" height="40" rx="8" /><text x="586" y="140">logs backend</text></g>
  </svg>
  <figcaption>Telemetry leaves the app through the SDK, travels as OTLP, and the Collector fans it out</figcaption>
</figure>

| Part | Job |
|---|---|
| **API** | the calls your code (and libraries) make: start a span, record a value. Safe to depend on: without an SDK it does nothing |
| **SDK** | the implementation: sampling, batching, resource, exporters. The application owner configures it |
| **Instrumentation** | libraries or agents that call the API for you (HTTP server, database client...) |
| **OTLP** | the protocol that carries all signals ([OTLP]({{ site.baseurl }}{% link _obs/04-07-otlp.md %})) |
| **Collector** | a standalone proxy: receive, process, export ([Collector]({{ site.baseurl }}{% link _obs/06-01-collector-architecture.md %})) |
| **Semantic conventions** | agreed attribute and metric names ([semconv]({{ site.baseurl }}{% link _obs/04-06-resources-and-semconv.md %})) |

The split between API and SDK matters for library authors: a library depends only on the API, so it adds no exporter or network code to your app.

## Signals and their status

Each signal has an API, an SDK and OTLP support, and its own stability level. In the specification (v1.64):

| Signal | Status |
|---|---|
| Traces | API, SDK and protocol stable |
| Metrics | API and protocol stable; SDK mixed |
| Logs | bridge API, SDK and protocol stable |
| Baggage | API and SDK stable (no OTLP: it only travels in headers) |
| Profiles | protocol in development |

Stable means backward compatible. Language SDKs are versioned separately and can lag the spec: check the status table of your language in the docs. For example, the logs SDK is stable in Java and Go but still in development in Python and JavaScript at the time of writing.

> **Note:** "OpenTelemetry supports it" does not mean "the backend stores it well". Pick the backend per signal for what it does best; OTel only keeps you free to move.

## What changed since 2016

The SRE book predates OTel. Its "instrument everything with one library" idea had no open answer then; today OTel is the default. Pull-based Prometheus scraping still works next to it, and the two are meant to meet: see [OTLP ingestion]({{ site.baseurl }}{% link _obs/07-10-otlp-ingestion.md %}).

> **Key idea:** OpenTelemetry standardizes how telemetry is produced and shipped (API, SDK, OTLP, Collector, semantic conventions), not where it is stored, so you instrument once and keep the freedom to change backends.
