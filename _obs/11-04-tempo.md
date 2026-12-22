---
title: "Tempo"
order: 4
level: lgtm
summary: "Tempo 3: trace storage on object storage, the new Kafka-based write path, and the metrics-generator behind span metrics and service graphs."
topics: ["Tempo 3", "architecture", "metrics-generator", "service graph"]
takeaways:
  - "Tempo stores traces in object storage and indexes almost nothing: find a trace by ID or search it with TraceQL."
  - "Tempo 3 writes through a Kafka-compatible queue (RF1) and replaces ingesters with live-store and block-builder."
  - "Monolithic mode (`-target=all`) suits labs; production microservices mode needs Kafka."
  - "The optional metrics-generator turns spans into RED metrics and service graph series, remote-written to Prometheus or Mimir."
  - "Add span-metric dimensions one at a time, and remember metrics generated after sampling undercount traffic."
---

**Tempo** stores traces in object storage and indexes almost nothing: you find a trace by ID, or you search with [TraceQL]({{ site.baseurl }}{% link _obs/11-05-traceql.md %}) over columnar blocks. It takes OTLP, Jaeger and Zipkin. The spans come from the instrumentation and Collector pipelines of [section 4]({{ site.baseurl }}{% link _obs/04-02-traces-and-spans.md %}).

## What changed in Tempo 3

Tempo 3.0 (May 2026) replaced the **ingesters** with a new write path, and it is now the only one. If you read an older guide that mentions ingesters, the compactor or `replication_factor: 3`, it describes Tempo 2.

| Tempo 2 | Tempo 3 |
|---|---|
| distributor sends to ingesters (RF3) | distributor writes to a **Kafka-compatible queue** (RF1) |
| ingesters hold recent data and cut blocks | **live-store** serves recent data, **block-builder** cuts blocks |
| compactor | **backend scheduler and worker** |
| TraceQL metrics experimental | TraceQL metrics **generally available** |
| block format vParquet4 | vParquet5 |

The queue is the write-ahead log: once it acknowledges a write the data is durable, so Tempo does not need three copies on the write path.

<figure class="flow" style="--w: 664px">
  <svg viewBox="-2 -2 664 221" role="img" aria-label="In Tempo 3 the distributor writes spans to a Kafka-compatible queue. Three consumers read the queue: the live-store serves recent traces, the block-builder writes blocks to object storage, and the metrics-generator remote-writes metrics to Prometheus or Mimir.">
    <defs><marker id="o1104-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 102H172" marker-end="url(#o1104-arrow)" />
    <path class="edge" d="M282 102H302V22H322" marker-end="url(#o1104-arrow)" />
    <path class="edge" d="M282 102H322" marker-end="url(#o1104-arrow)" />
    <path class="edge" d="M282 102H302V182H322" marker-end="url(#o1104-arrow)" />
    <path class="edge" d="M501 102H541" marker-end="url(#o1104-arrow)" />
    <path class="edge" d="M501 182H541" marker-end="url(#o1104-arrow)" />
    <g class="node node--proc"><rect x="0" y="80" width="132" height="44" rx="8" />
      <text x="66" y="102">distributor</text>
    </g>
    <g class="node node--call"><rect x="172" y="68" width="110" height="68" rx="8" />
      <text x="227" y="91">Kafka-</text>
      <text x="227" y="113">compatible</text>
    </g>
    <g class="node node--proc"><rect x="322" y="0" width="179" height="44" rx="8" />
      <text x="411" y="22">live-store</text>
    </g>
    <g class="node node--proc"><rect x="322" y="80" width="179" height="44" rx="8" />
      <text x="411" y="102">block-builder</text>
    </g>
    <g class="node node--proc"><rect x="322" y="160" width="179" height="44" rx="8" />
      <text x="411" y="182">metrics-generator</text>
    </g>
    <g class="node node--ok"><rect x="541" y="68" width="100" height="68" rx="8" />
      <text x="591" y="91">object</text>
      <text x="591" y="113">storage</text>
    </g>
    <g class="node node--ok"><rect x="541" y="148" width="118" height="68" rx="8" />
      <text x="600" y="171">Prometheus</text>
      <text x="600" y="193">or Mimir</text>
    </g>
  </svg>
  <figcaption>Tempo 3 microservices write path: the queue is the write-ahead log</figcaption>
</figure>

Read path: the **query frontend** splits a query into jobs, **queriers** run them against the live-store (recent) and object storage (older), and the frontend merges the answers.

## Two ways to run it

| Mode | How | Kafka | Use for |
|---|---|---|---|
| Monolithic | one process, `-target=all` (default) | not needed | labs, small installs |
| Microservices | one process per component | required | production |

Both modes support S3, GCS or Azure Blob as the backend. A local disk backend is for development only. Tempo is multi-tenant like Loki and Mimir: send `X-Scope-OrgID` when `multitenancy_enabled` is on.

## Metrics from traces: the metrics-generator

The **metrics-generator** is optional. It reads the same queue and turns spans into Prometheus series that it remote-writes to Prometheus or [Mimir]({{ site.baseurl }}{% link _obs/11-06-mimir.md %}). Its processors:

| Processor | Output | Example series |
|---|---|---|
| `span-metrics` | RED per service, operation, kind, status | `traces_spanmetrics_calls_total`, `traces_spanmetrics_latency` |
| `service-graphs` | requests between two services | `traces_service_graph_request_total` |
| `host-info` | which hosts send traces | `traces_host_info` |

A minimal configuration:

```yaml
metrics_generator:
  storage:
    path: /var/tempo/generator/wal
    remote_write:
      - url: http://prometheus:9090/api/v1/write
        send_exemplars: true

overrides:
  defaults:
    metrics_generator:
      processors: [service-graphs, span-metrics]
```

In 3.0 the old `local-blocks` processor is gone: delete it from older configs.

> **Note:** Span metrics multiply by every dimension you add. Each extra attribute (route, method, tenant) multiplies the series count, so add dimensions one at a time. Also decide where metrics come from if you sample: generated **after** sampling they undercount traffic. See [sampling]({{ site.baseurl }}{% link _obs/04-08-sampling.md %}) and [connectors]({{ site.baseurl }}{% link _obs/06-07-connectors.md %}) for the Collector-side `span_metrics` alternative.

## Service graphs in Grafana

The service graph is built from **edges**: a client span and the server span it calls, matched by the generator. Tell Grafana where the metrics live:

```yaml
apiVersion: 1
datasources:
  - name: Tempo
    type: tempo
    uid: tempo
    url: http://tempo-query-frontend:3200
    jsonData:
      serviceMap:
        datasourceUid: prometheus
      nodeGraph:
        enabled: true
```

Open **Explore**, pick the Tempo data source, and choose the **Service Graph** query. Node size and color come from request rate and error rate. Pair it with the [RED method]({{ site.baseurl }}{% link _obs/03-06-red-and-use.md %}): the graph shows *where* errors start, the traces show *why*.

> **Key idea:** Tempo 3 writes through a Kafka-compatible queue to object storage; turn on the metrics-generator to get RED metrics and the service graph from the same spans.
