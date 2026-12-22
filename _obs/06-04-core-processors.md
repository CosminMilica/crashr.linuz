---
title: "Core processors"
order: 4
level: collector
summary: "The processors almost every pipeline uses, the order to put them in, and the batch processor's deprecation in favour of exporter-side batching."
topics: ["processors", "memory_limiter", "batching"]
takeaways:
  - "Put `memory_limiter` first, then enrich, drop, rewrite and sample; enrichment after a sampler loses request context."
  - "`filter` drops when its condition matches, so health-check noise is the cheapest saving."
  - "When the memory limiter refuses data it returns a retryable error; OTLP SDKs retry, so they lose nothing."
  - "The `batch` processor is deprecated; batch in the exporter's `sending_queue` instead."
  - "After moving batching, size the queue in `items` or `bytes`, and never keep both the `batch` processor and exporter batching."
---

## Order matters

Each processor receives what the previous one returned. A good default order:

1. `memory_limiter`: refuse data before the Collector runs out of memory.
2. Enrichment: `k8s_attributes`, `resource_detection`, `resource`.
3. Dropping: `filter`, so you do not pay to process noise.
4. Rewriting: `attributes` or `transform`.
5. Sampling, if you sample here.

<figure class="flow" style="--w: 695px">
  <svg viewBox="-2 -2 695 209" role="img" aria-label="Processors run in list order: memory_limiter first, then enrichment with k8s_attributes and resource_detection, then filter, then attributes or transform, then sampling, and last the exporter with its sending queue and batching.">
    <defs><marker id="o0604-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 22L230 22" marker-end="url(#o0604-arrow)" />
    <path class="edge" d="M420 22L460 22" marker-end="url(#o0604-arrow)" />
    <path class="edge" d="M575 44V70H55V80" marker-end="url(#o0604-arrow)" />
    <path class="edge" d="M110 102L150 102" marker-end="url(#o0604-arrow)" />
    <path class="edge" d="M400 102L440 102" marker-end="url(#o0604-arrow)" />
    <path class="edge" d="M525 124V142H165V160" marker-end="url(#o0604-arrow)" />
    <g class="node node--proc"><rect x="0" y="0" width="190" height="44" rx="8" />
      <text x="95" y="22">memory_limiter</text>
    </g>
    <g class="node node--proc"><rect x="230" y="0" width="190" height="44" rx="8" />
      <text x="325" y="22">k8s_attributes</text>
    </g>
    <g class="node node--proc"><rect x="460" y="0" width="230" height="44" rx="8" />
      <text x="575" y="22">resource_detection</text>
    </g>
    <g class="node node--proc"><rect x="0" y="80" width="110" height="44" rx="8" />
      <text x="55" y="102">filter</text>
    </g>
    <g class="node node--proc"><rect x="150" y="80" width="250" height="44" rx="8" />
      <text x="275" y="102">attributes / transform</text>
    </g>
    <g class="node node--call"><rect x="440" y="80" width="170" height="44" rx="8" />
      <text x="525" y="102">tail_sampling</text>
    </g>
    <g class="node node--ok"><rect x="0" y="160" width="330" height="44" rx="8" />
      <text x="165" y="182">exporter: sending_queue + batch</text>
    </g>
  </svg>
  <figcaption>A sensible order: protect, enrich, drop, rewrite, sample, then export</figcaption>
</figure>

Two orders to avoid: enrichment **after** a sampler (the sampler regroups spans and loses request context), and `memory_limiter` anywhere but first (data would already have been processed when it refuses).

## What each one does

| Processor | Use it to | Tip |
|---|---|---|
| `memory_limiter` | start refusing data when heap passes a soft limit | set `check_interval: 1s`; prefer `limit_percentage` in containers; also set `GOMEMLIMIT` to about 80% of the container limit |
| `k8s_attributes` | add `k8s.pod.name`, `k8s.namespace.name`, ... | needs RBAC; on agents filter to the node |
| `resource_detection` | add host, cloud and region attributes | `override: false` keeps what the app set |
| `resource` | set or delete resource attributes | for fixed values such as an environment name |
| `attributes` | insert, update, hash or delete span, log or metric attributes | simple actions; use `transform` for logic |
| `filter` | drop whole spans, metrics or log records by an OTTL condition | a condition that matches means **drop** |

A full pipeline using them:

```yaml
processors:
  memory_limiter:
    check_interval: 1s
    limit_percentage: 75
    spike_limit_percentage: 20
  k8s_attributes:
    filter:
      node_from_env_var: KUBE_NODE_NAME
    extract:
      metadata:
        - k8s.namespace.name
        - k8s.pod.name
        - k8s.deployment.name
        - k8s.node.name
    pod_association:
      - sources:
          - from: connection
  resource_detection:
    detectors: [env, system]
    timeout: 2s
    override: false
  filter/noise:
    error_mode: ignore
    trace_conditions:
      - 'span.attributes["url.path"] == "/healthz"'

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, k8s_attributes, resource_detection, filter/noise]
      exporters: [otlp_grpc]
```

When the memory limiter refuses data it returns a retryable error. Senders that retry (OTLP SDKs do) lose nothing; senders that do not will drop.

## Batching: the old habit changed

For years every example ended with `processors: [memory_limiter, batch]`. **The `batch` processor is now deprecated** for traces, metrics and logs (deprecation date 2026-11-24). The recommended replacement is batching inside the exporter's `sending_queue`:

```yaml
exporters:
  otlp_grpc:
    endpoint: gateway.observability:4317
    sending_queue:
      sizer: items
      queue_size: 100000
      num_consumers: 10
      batch:
        min_size: 5000
        max_size: 10000
        flush_timeout: 2s
```

| Question | Answer |
|---|---|
| What is the replacement? | `sending_queue.batch` on each exporter that supports it |
| And if I need batches before another processor, or shared by exporters? | the `queue_batch` processor |
| When is batching on by default? | planned for v0.171.0 (February 2027) |
| When is the old processor removed? | planned for v0.177.0 (May 2027) |

Moving batching after the queue changes what the queue holds. It now stores many small requests, so the default `queue_size: 1000` requests can be too small. Size the queue in `items` or `bytes`, and watch `otelcol_exporter_queue_size` against `otelcol_exporter_queue_capacity` after the change. Do not keep both: the Collector warns when a pipeline has the `batch` processor and exporter batching.

> **Note:** The Helm chart's default values still list `batch` at the time of writing. Remove it from your own pipelines and check the chart's current defaults.

> **Key idea:** Put `memory_limiter` first, enrich, then drop, rewrite and sample; and move batching from the deprecated `batch` processor into the exporter's `sending_queue`.
