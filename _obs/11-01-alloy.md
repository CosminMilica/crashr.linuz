---
title: "Alloy"
order: 1
level: lgtm
summary: "Grafana Alloy: one collector for logs, metrics, traces and profiles, built from components that you wire into pipelines."
topics: ["Alloy", "components", "pipelines", "migration"]
takeaways:
  - "Alloy is Grafana's Collector distribution for all four signals; Grafana Agent and Promtail are end of life, so install Alloy."
  - "A config is a graph of components: read values from exports (`type.label.export`) and pass data on with `forward_to` receivers."
  - "The family prefix tells the job: `discovery.*`, `prometheus.*`, `loki.*`, `otelcol.*`, `pyroscope.*`."
  - "`loki.source.kubernetes` reads logs through the Kubernetes API, and `tenant_id` becomes the `X-Scope-OrgID` header."
  - "`alloy validate` checks a file and `alloy convert` migrates Promtail configs; read the `--report` for what it could not translate."
---

The LGTM stack is **L**oki (logs), **G**rafana, **T**empo (traces) and **M**imir (metrics), plus Pyroscope for profiles. Something must collect the data and ship it there. In Grafana's world that is **Alloy**.

## What Alloy is

Alloy is Grafana's distribution of the OpenTelemetry Collector (see [Collector architecture]({{ site.baseurl }}{% link _obs/06-01-collector-architecture.md %})). It adds Prometheus scraping and native Loki and Pyroscope components, so one process can handle all four signals.

| Old tool | Status in late 2026 | Use instead |
|---|---|---|
| Grafana Agent | end of life since 2025-11-01 | Alloy |
| Promtail | end of life since 2026-03-02 | Alloy (`loki.source.*`) |
| OpenTelemetry Collector | alive, vendor-neutral | fine, or Alloy if you also want Prometheus and Loki components |

Any guide that tells you to install Promtail or Grafana Agent is out of date.

## Components and pipelines

You write a config as **blocks**. Each block is a **component** with a type and a label, for example `loki.write "default"`. Data moves between components in two ways:

- **Exports**: a component publishes values, and you refer to them as `type.label.export`, such as `discovery.relabel.pods.output`.
- **Receivers**: a component takes data through a `forward_to = [type.label.receiver]` list.

Because you wire the edges yourself, a config is a graph, not a list of jobs. The name prefix tells you the family: `discovery.*` finds targets, `prometheus.*` scrapes and writes metrics, `loki.*` handles logs, `otelcol.*` wraps Collector components, `pyroscope.*` handles profiles.

## Logs from Kubernetes to Loki

This pipeline discovers pods, keeps three low-cardinality labels, tails the logs, moves high-cardinality fields to structured metadata and pushes to Loki:

```alloy
discovery.kubernetes "pods" {
  role = "pod"
}

discovery.relabel "pods" {
  targets = discovery.kubernetes.pods.targets

  rule {
    source_labels = ["__meta_kubernetes_namespace"]
    target_label  = "namespace"
  }

  rule {
    source_labels = ["__meta_kubernetes_pod_label_app_kubernetes_io_name"]
    target_label  = "service_name"
  }

  rule {
    source_labels = ["__meta_kubernetes_pod_container_name"]
    target_label  = "container"
  }
}

loki.source.kubernetes "pods" {
  targets    = discovery.relabel.pods.output
  forward_to = [loki.process.app.receiver]
}

loki.process "app" {
  stage.logfmt {
    mapping = {trace_id = "", level = ""}
  }

  stage.structured_metadata {
    values = {trace_id = "", level = ""}
  }
  forward_to = [loki.write.default.receiver]
}

loki.write "default" {
  endpoint {
    url       = "http://loki-gateway.monitoring.svc/loki/api/v1/push"
    tenant_id = "team-a"
  }
}
```

- `discovery.relabel` is the same relabeling you know from [Prometheus]({{ site.baseurl }}{% link _obs/07-07-relabeling.md %}): `__meta_*` labels in, real labels out.
- `loki.source.kubernetes` reads logs through the Kubernetes API, so it needs no node-level file access.
- `stage.structured_metadata` attaches `trace_id` and `level` to each line without indexing them (see [Loki]({{ site.baseurl }}{% link _obs/11-02-loki.md %})).
- `tenant_id` becomes the `X-Scope-OrgID` header, Loki's tenant.

## Metrics without a Prometheus server

```alloy
prometheus.scrape "checkout" {
  targets    = [{"__address__" = "checkout.shop.svc:8080"}]
  forward_to = [prometheus.remote_write.mimir.receiver]
}

prometheus.remote_write "mimir" {
  endpoint {
    url     = "http://mimir-nginx.monitoring.svc/api/v1/push"
    headers = {"X-Scope-OrgID" = "team-a"}
  }
}
```

`prometheus.scrape` does what a Prometheus scrape job does, and `prometheus.remote_write` sends to any remote-write receiver. This is the agent mode from [remote write]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %}), inside Alloy.

## OTLP in, three backends out

<figure class="flow" style="--w: 755px">
  <svg viewBox="-2 -2 755 177" role="img" aria-label="The OTLP receiver component in Alloy fans out to three exporter components. Metrics go through the Prometheus exporter to Mimir, logs go through the Loki exporter to Loki, and traces go through the OTLP exporter to Tempo.">
    <defs><marker id="o1101-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 86H340" marker-end="url(#o1101-arrow)" />
    <path class="edge" d="M222 86H280V22H340" marker-end="url(#o1101-arrow)" />
    <path class="edge" d="M222 86H280V150H340" marker-end="url(#o1101-arrow)" />
    <path class="edge" d="M607 22H670" marker-end="url(#o1101-arrow)" />
    <path class="edge" d="M562 86H670" marker-end="url(#o1101-arrow)" />
    <path class="edge" d="M562 150H670" marker-end="url(#o1101-arrow)" />
    <text class="edge-label" x="305" y="12">metrics</text>
    <text class="edge-label" x="312" y="78">logs</text>
    <text class="edge-label" x="305" y="168">traces</text>
    <g class="node node--proc"><rect x="0" y="64" width="222" height="44" rx="8" />
      <text x="111" y="86">otelcol.receiver.otlp</text>
    </g>
    <g class="node node--proc"><rect x="340" y="0" width="267" height="44" rx="8" />
      <text x="473" y="22">otelcol.exporter.prometheus</text>
    </g>
    <g class="node node--proc"><rect x="340" y="64" width="222" height="44" rx="8" />
      <text x="451" y="86">otelcol.exporter.loki</text>
    </g>
    <g class="node node--proc"><rect x="340" y="128" width="222" height="44" rx="8" />
      <text x="451" y="150">otelcol.exporter.otlp</text>
    </g>
    <g class="node node--ok"><rect x="670" y="0" width="80" height="44" rx="8" />
      <text x="710" y="22">Mimir</text>
    </g>
    <g class="node node--ok"><rect x="670" y="64" width="80" height="44" rx="8" />
      <text x="710" y="86">Loki</text>
    </g>
    <g class="node node--ok"><rect x="670" y="128" width="80" height="44" rx="8" />
      <text x="710" y="150">Tempo</text>
    </g>
  </svg>
  <figcaption>One OTLP receiver, three signals, three backends</figcaption>
</figure>

```alloy
otelcol.receiver.otlp "default" {
  grpc { }

  http { }

  output {
    metrics = [otelcol.exporter.prometheus.mimir.input]
    logs    = [otelcol.exporter.loki.default.input]
    traces  = [otelcol.exporter.otlp.tempo.input]
  }
}

otelcol.exporter.prometheus "mimir" {
  forward_to = [prometheus.remote_write.mimir.receiver]
}

prometheus.remote_write "mimir" {
  endpoint {
    url     = "http://mimir-nginx.monitoring.svc/api/v1/push"
    headers = {"X-Scope-OrgID" = "team-a"}
  }
}

otelcol.exporter.loki "default" {
  forward_to = [loki.write.default.receiver]
}

loki.write "default" {
  endpoint {
    url = "http://loki-gateway.monitoring.svc/loki/api/v1/push"
  }
}

otelcol.exporter.otlp "tempo" {
  client {
    endpoint = "tempo-distributor.monitoring.svc:4317"

    tls {
      insecure = true
    }
  }
}
```

The converters (`otelcol.exporter.prometheus`, `otelcol.exporter.loki`) translate OTLP into each backend's native model. Loki can also take OTLP directly: send logs with `otelcol.exporter.otlphttp` to `http://<loki>/otlp` and skip the converter.

> **Note:** The Collector's `batch` processor is deprecated upstream. Alloy's `otelcol.*` components follow the Collector, so check the current Alloy reference for the recommended replacement before you copy older examples that use `otelcol.processor.batch`.

## Run, check, migrate

| Task | Command |
|---|---|
| Format a file | `alloy fmt config.alloy` |
| Load without running | `alloy validate config.alloy` |
| Run | `alloy run config.alloy` |
| Debug UI | `http://127.0.0.1:12345` (default `--server.http.listen-addr`) |
| Convert a Promtail file | `alloy convert --source-format=promtail --output=new.alloy promtail.yaml` |

`convert` also accepts `static` (Grafana Agent static mode), `prometheus` and `otelcol` sources. Add `--report=FILE` for a list of things it could not translate, and read it. Alloy's own metrics and log lines differ from Promtail's, so alerts and dashboards on the old names must change, and the positions file moves.

Some components are marked public preview or experimental. Alloy hides them unless you raise `--stability.level`, a useful guard in production.

> **Key idea:** Alloy replaces Grafana Agent and Promtail with one component graph for all four signals, and you build it by wiring `forward_to` receivers to exports.
