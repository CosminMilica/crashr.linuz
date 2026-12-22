---
title: "Self-monitoring"
order: 9
level: collector
summary: "Watch the Collector itself: internal metrics and logs, the few counters that show trouble, health checks and zpages."
topics: ["internal telemetry", "health_check", "alerts"]
takeaways:
  - "The Collector serves its own metrics on port 8888; scrape it, since a Collector that drops data makes dashboards wrong."
  - "Page on `otelcol_exporter_enqueue_failed_spans` (queue full, dropped) and `send_failed_spans` (backend refused after retries)."
  - "`otelcol_receiver_refused_spans` usually means `memory_limiter` said no; scale out or fix a slow exporter."
  - "A queue over 60-70% full with failing sends points at the backend, and more Collectors only add pressure."
  - "`health_check` on 13133 serves Kubernetes probes; bind `zpages` to localhost and use a port-forward."
---

## A Collector you cannot see is a risk

If the Collector drops data, every dashboard downstream is quietly wrong. The Collector reports on itself, so you only need to turn it on and alert on a handful of series.

## Turn on internal telemetry

By default metrics are served in Prometheus format on port 8888 and logs go to stderr. Make it explicit and add what you need:

```yaml
extensions:
  health_check:
    endpoint: 0.0.0.0:13133
  zpages:
    endpoint: 127.0.0.1:55679

service:
  extensions: [health_check, zpages]
  telemetry:
    resource:
      service.namespace: observability
    metrics:
      level: normal
      readers:
        - pull:
            exporter:
              prometheus:
                host: 0.0.0.0
                port: 8888
    logs:
      level: info
      encoding: json
```

- `level` is `none`, `basic`, `normal` (default) or `detailed`.
- To push the metrics over OTLP instead, use a `periodic` reader with an `otlp` exporter.
- The old `service.telemetry.metrics.address` setting has been ignored since v0.123.0.
- Counters keep their raw names by default (`otelcol_exporter_send_failed_spans`, no `_total`). Set `without_type_suffix: false` and `without_units: false` on the Prometheus exporter if you want the classic suffixes.
- This config format follows the OpenTelemetry SDK declarative schema, which is not final. Re-check it when you upgrade.

Scrape it like any other target:

```yaml
scrape_configs:
  - job_name: otel-gateway
    kubernetes_sd_configs:
      - role: pod
        namespaces:
          names: [observability]
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app_kubernetes_io_name]
        regex: opentelemetry-collector
        action: keep
      - source_labels: [__meta_kubernetes_pod_ip]
        target_label: __address__
        replacement: $1:8888
```

Change the label match to fit your pods. `health_check` answers on port 13133 for Kubernetes probes. `zpages` shows live pipeline details in a browser; bind it to localhost and reach it through a port-forward.

<figure class="flow" style="--w: 755px">
  <svg viewBox="-2 -2 755 112" role="img" aria-label="Counters mark each stage: the receiver counts accepted and refused items, the queue reports its size and counts items it failed to enqueue, and the exporter counts sent and send-failed items.">
    <defs><marker id="o0609-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 52L210 52" marker-end="url(#o0609-arrow)" />
    <path class="edge" d="M350 52L430 52" marker-end="url(#o0609-arrow)" />
    <path class="edge" d="M590 52L660 52" marker-end="url(#o0609-arrow)" />
    <text class="edge-label" x="165" y="40">accepted</text>
    <text class="edge-label" x="165" y="98">refused</text>
    <text class="edge-label" x="510" y="98">queue_size</text>
    <text class="edge-label" x="625" y="40">sent</text>
    <text class="edge-label" x="625" y="98">send_failed</text>
    <g class="node node--proc"><rect x="0" y="30" width="120" height="44" rx="8" />
      <text x="60" y="52">receiver</text>
    </g>
    <g class="node node--proc"><rect x="210" y="30" width="140" height="44" rx="8" />
      <text x="280" y="52">processors</text>
    </g>
    <g class="node node--call"><rect x="430" y="30" width="160" height="44" rx="8" />
      <text x="510" y="52">sending queue</text>
    </g>
    <g class="node node--ok"><rect x="660" y="30" width="90" height="44" rx="8" />
      <text x="705" y="52">backend</text>
    </g>
  </svg>
  <figcaption>Refused, enqueue-failed and send-failed each point at a different problem</figcaption>
</figure>

## The series that matter

| Metric | What it tells you | Action |
|---|---|---|
| `otelcol_receiver_refused_spans` (and `_metric_points`, `_log_records`) | the pipeline said no, usually `memory_limiter` | scale out, or fix a slow exporter |
| `otelcol_exporter_queue_size` / `_queue_capacity` | how full the queue is | over 60-70%: look at the backend first |
| `otelcol_exporter_enqueue_failed_spans` | queue full: data **dropped** | page |
| `otelcol_exporter_send_failed_spans` | backend refused or timed out after retries | page; adding Collectors will not help |
| `otelcol_process_memory_rss`, `otelcol_process_cpu_seconds` | resource use | right-size |
| `otelcol_process_uptime` | resets mean a restart | investigate OOM kills |

Before adding replicas, ask whether the **backend** is the bottleneck. A full queue with failing sends means more Collectors only add pressure.

```yaml
groups:
  - name: otel-collector
    rules:
      - alert: CollectorRefusingData
        expr: sum by (job, instance) (rate(otelcol_receiver_refused_spans[5m])) > 0
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "Collector {% raw %}{{ $labels.instance }}{% endraw %} is refusing spans"
      - alert: CollectorQueueNearlyFull
        expr: max by (job, instance, exporter) (otelcol_exporter_queue_size / otelcol_exporter_queue_capacity) > 0.7
        for: 10m
        labels:
          severity: ticket
        annotations:
          summary: "Queue of {% raw %}{{ $labels.exporter }}{% endraw %} is above 70 percent"
```

Alert on symptoms of data loss (`enqueue_failed`, `send_failed`, `refused`), and see [Notifications]({{ site.baseurl }}{% link _gitops/10-03-notifications.md %}) for routing them. Pair them with a rule on the backend ingest rate so a silent Collector is also caught.

> **Key idea:** Scrape the Collector's own port 8888 and alert on refused, enqueue-failed and send-failed counters; a Collector that drops data silently makes every dashboard wrong.
