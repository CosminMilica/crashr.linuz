---
title: "Three signals"
order: 1
level: observability
summary: "Logs, metrics and traces answer different questions. What a cluster emits, what it leaves for you to collect, and where to look first."
topics: ["logs", "metrics", "traces", "observability"]
takeaways:
  - "Logs say what happened, metrics say how much and when, traces say where one request spent its time."
  - "Kubernetes emits all three but stores none, so you build the collect, store and query pipeline yourself."
  - "Start with `kubectl logs --previous` for restarts, metrics for trends, a trace for one slow request across services."
  - "Kubelet and runtime problems live in node system logs, because those components do not run as Pods."
  - "Alert on metrics and parsed fields, since Kubernetes does not guarantee the text of its log lines or span names."
---

## Looking inside a cluster

A running cluster is a lot of moving parts: containers, kubelets, a scheduler, controllers, an API server. When something is slow or broken you cannot attach a debugger to all of them. You read what they report about themselves. Those reports come in three kinds, often called the three pillars of **observability**.

| Signal | Shape | Question it answers | Example in a cluster |
|---|---|---|---|
| **Log** | a time-ordered line of text (or JSON) per event | what happened, in this process, at this moment? | the `orders` container printed a stack trace |
| **Metric** | a number sampled over time | how much, how often, how fast? Is it getting worse? | the API server answered 4 000 requests in the last minute |
| **Trace** | a tree of timed steps for one request | where did the time go, and which component called which? | one `create Pod` request: API server, then etcd, then a webhook |

No signal replaces the others. A metric tells you the error rate rose at 14:03, a log tells you which error, and a trace tells you which of five services in the chain caused it.

## Kubernetes emits, you collect

Kubernetes components produce all three signals, but the cluster **does not store them for you**. There is no built-in log database, no time series database and no trace viewer. You add a pipeline: something that gathers the signal from every node and component, something that keeps it, and something that lets people query it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="Three parallel pipelines. Logs: container output is tailed by a node log agent and stored in a log store. Metrics: component metrics endpoints are pulled by a scraper such as Prometheus and kept in a time series database. Traces: component spans are pushed over OTLP to an OpenTelemetry Collector and stored in a trace backend. All three stores feed dashboards and alerts.">
    <defs><marker id="sig-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 32H201" marker-end="url(#sig-head)" />
    <path class="edge" d="M161 102H201" marker-end="url(#sig-head)" />
    <path class="edge" d="M161 172H201" marker-end="url(#sig-head)" />
    <path class="edge" d="M361 32H401" marker-end="url(#sig-head)" />
    <path class="edge" d="M361 102H401" marker-end="url(#sig-head)" />
    <path class="edge" d="M361 172H401" marker-end="url(#sig-head)" />
    <path class="edge" d="M561 32H581V92H601" marker-end="url(#sig-head)" />
    <path class="edge" d="M561 102H601" marker-end="url(#sig-head)" />
    <path class="edge" d="M561 172H581V112H601" marker-end="url(#sig-head)" />
    <text class="edge-label" x="181" y="22">tail</text>
    <text class="edge-label" x="181" y="92">pull</text>
    <text class="edge-label" x="181" y="162">push</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="44" rx="8" /><text x="81" y="32">container logs</text></g>
    <g class="node node--proc"><rect x="1" y="80" width="160" height="44" rx="8" /><text x="81" y="102">/metrics</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="160" height="44" rx="8" /><text x="81" y="172">spans (OTLP)</text></g>
    <g class="node node--call"><rect x="201" y="10" width="160" height="44" rx="8" /><text x="281" y="32">node log agent</text></g>
    <g class="node node--call"><rect x="201" y="80" width="160" height="44" rx="8" /><text x="281" y="102">scraper</text></g>
    <g class="node node--call"><rect x="201" y="150" width="160" height="44" rx="8" /><text x="281" y="172">collector</text></g>
    <g class="node node--muted"><rect x="401" y="10" width="160" height="44" rx="8" /><text x="481" y="32">log store</text></g>
    <g class="node node--muted"><rect x="401" y="80" width="160" height="44" rx="8" /><text x="481" y="102">time series DB</text></g>
    <g class="node node--muted"><rect x="401" y="150" width="160" height="44" rx="8" /><text x="481" y="172">trace backend</text></g>
    <g class="node node--ok"><rect x="601" y="80" width="158" height="44" rx="8" /><text x="680" y="102">dashboards</text></g>
  </svg>
  <figcaption>Three pipelines, one pattern: emit, collect, store, query. Logs are tailed from files, metrics are pulled, spans are pushed</figcaption>
</figure>

The Kubernetes project names tools for each stage and leaves the choice to you. The list is not a recommendation.

| Stage | Logs | Metrics | Traces |
|---|---|---|---|
| collect | Fluent Bit, Fluentd | Prometheus (scrapes) | OpenTelemetry Collector |
| store and query | Grafana Loki, Elasticsearch, OpenSearch | Prometheus, Thanos, Cortex, Grafana Mimir | Grafana Tempo, Jaeger, Zipkin |

## What each module covers

- **Logs**: what the container runtime and kubelet do with `stdout`, how to read and rotate them, three ways to ship them off the node, and how the control plane's own logs work.
- **Metrics**: the `/metrics` endpoints, how a metric lives and dies across releases, the Metrics API behind `kubectl top`, kube-state-metrics and pressure stall information.
- **Traces**: how the API server and kubelet export spans.

Audit logs, which record every API request, are a log too, but they have their own module: see [Audit logging]({{ site.baseurl }}{% link _ctr/15-01-audit-logging.md %}) in the container security course. For the methods used to read the numbers (utilization, saturation, errors; rate, errors, duration) see [USE and RED]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}) in the performance course.

## Where to look first

| Symptom | Start with | Why |
|---|---|---|
| a container keeps restarting | `kubectl logs --previous`, then Events | the crash message is in the last run's output |
| the whole service is slower since 14:00 | metrics (error rate, latency, saturation) | you need a trend, not one line |
| one request is slow, many services involved | a trace | it shows the slow hop |
| a node is odd, kubelet or runtime errors | system logs on the node | those components do not run as Pods |
| "what is the cluster state right now?" | `kubectl get`, or kube-state-metrics over time | the API is the source of truth |

> **Note:** Kubernetes does not guarantee the exact text of its log lines or the span names of its traces. Build alerts on metrics and on parsed fields, not on a message you copied from today's log.

> **Key idea:** logs say what happened, metrics say how much and when, traces say where the time went. Kubernetes emits all three but stores none of them: you build the collect, store and query pipeline yourself.
