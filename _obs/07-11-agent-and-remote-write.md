---
title: "Scale and storage"
order: 11
level: prometheus
summary: "Agent mode, remote write, federation, long-term stores and local retention."
topics: ["agent mode", "remote_write", "federation", "retention"]
takeaways:
  - "Local retention defaults to 15d; cap size at 80 to 85 percent of the disk because compaction needs room."
  - "Local storage is not replicated: run two identical servers or ship data away."
  - "`remote_write` streams samples to a central store; `write_relabel_configs` drops series on the way out to save cost."
  - "Agent mode scrapes and forwards only: no local queries, rules or alerting."
  - "Federate only aggregated series like `job:.*`, never raw data, and alert on remote write delay."
---

One server, local disk, 15 days: that is the default. This module covers how to grow beyond it.

<figure class="flow" style="--w: 698px">
  <svg viewBox="-2 -2 698 215" role="img" aria-label="Several Prometheus servers and an edge agent send samples with remote write to a long-term store such as Mimir or Thanos. Grafana queries that store for a global view.">
    <defs><marker id="o0711-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="11" width="147" height="40" rx="8" /><text x="74.5" y="31">Prometheus eu</text></g>
    <g class="node node--proc"><rect x="1" y="91" width="147" height="40" rx="8" /><text x="74.5" y="111">Prometheus us</text></g>
    <g class="node node--muted"><rect x="1" y="171" width="174" height="40" rx="8" /><text x="88" y="191">agent mode, edge</text></g>
    <g class="node node--ok"><rect x="361" y="91" width="165" height="40" rx="8" /><text x="443.5" y="111">Mimir or Thanos</text></g>
    <g class="node node--muted"><rect x="601" y="91" width="93" height="40" rx="8" /><text x="647.5" y="111">Grafana</text></g>
    <path class="edge" d="M148 111H361" marker-end="url(#o0711-arrow)" />
    <text class="edge-label" x="254.5" y="103">remote_write</text>
    <path class="edge" d="M526 111H601" marker-end="url(#o0711-arrow)" />
    <text class="edge-label" x="563.5" y="103">query</text>
    <path class="edge" d="M148 31L360 101" marker-end="url(#o0711-arrow)" />
    <path class="edge" d="M175 191L360 121" marker-end="url(#o0711-arrow)" />
  </svg>
  <figcaption>Local servers scrape and alert; a central store gives the global view</figcaption>
</figure>

## 1. Retention and local storage

| Flag | Meaning |
|---|---|
| `--storage.tsdb.retention.time` | how long to keep data; **15d** if nothing is set |
| `--storage.tsdb.retention.size` | maximum block size on disk; oldest data goes first |
| `--storage.tsdb.path` | where data lives (`data/` by default) |

Data is written in 2-hour blocks, compacted later, and protected by a write-ahead log. Set the size limit to at most 80 to 85 percent of the disk, because compaction needs extra room. Expired blocks can take up to two hours to disappear. Local storage is **not replicated**: for safety, run two identical servers or ship data away.

## 2. Remote write

`remote_write` streams every scraped sample (or a filtered subset) to another system while the local server keeps working:

```yaml
global:
  scrape_interval: 30s
  external_labels:
    cluster: prod-eu
    replica: a

scrape_configs:
  - job_name: node
    static_configs:
      - targets: ["node-1:9100"]

remote_write:
  - url: https://mimir.example.com/api/v1/push
    protobuf_message: io.prometheus.write.v2.Request
    send_native_histograms: true
    queue_config:
      max_samples_per_send: 2000
    write_relabel_configs:
      - source_labels: [__name__]
        regex: "go_.*"
        action: drop
```

- `external_labels` identify this server in the central store. Give HA replicas the same `cluster` and different `replica`.
- `protobuf_message: io.prometheus.write.v2.Request` selects **Remote Write 2.0**, with metadata and native histograms in one message. The receiver must support it; otherwise leave the default.
- `send_native_histograms: true` sends native histograms with the default message; the 2.0 message sends them by default ([native histograms]({{ site.baseurl }}{% link _obs/07-04-native-histograms.md %})).
- `write_relabel_configs` drops series on the way out, to save bandwidth and cost.

## 3. Agent mode

`prometheus --agent` runs the same scraping and discovery with **no local querying, no rules, no alerting and no long local storage**, only a short write-ahead buffer. It uses a fraction of the memory. It fits edge clusters where a central system does the querying and the alerting.

## 4. Federation

A Prometheus server can scrape selected series from another through `/federate`:

```yaml
scrape_configs:
  - job_name: federate
    honor_labels: true
    metrics_path: /federate
    params:
      "match[]":
        - '{__name__=~"job:.*"}'
    static_configs:
      - targets: ["prometheus-eu-1:9090", "prometheus-eu-2:9090"]
```

Federation works for **aggregated** series: a global server pulls recording-rule results such as `job:.*` from many cluster servers. Do not federate raw data: the global server would hold everything again. For native histograms, set `scrape_native_histograms: true` on the scraping side too.

## 5. The shape of a monitoring topology

Large systems split collection: a server per cluster or shard scrapes locally, evaluates alert rules close to the data, and the rest flows upward. The old Google design did this with a hierarchy of its own tools. Today you pick one of:

| Option | How | Notes |
|---|---|---|
| Federation | global server scrapes `/federate` | simple, only aggregates, limited scale |
| Thanos | sidecars upload blocks to object storage; global query layer | keeps local Prometheus as is |
| Mimir (or other remote-write store) | `remote_write` from every server or agent | central, multi-tenant, see [Mimir]({{ site.baseurl }}{% link _obs/11-06-mimir.md %}) |

> **Note:** A remote write queue that cannot keep up falls behind and, once the local buffer is gone, loses data. Watch the `prometheus_remote_storage_*` metrics and set alerts on the delay.

> **Key idea:** Keep scraping and alerting local, keep a short local retention sized to the disk, and ship data with remote write or federated aggregates to a central store for the global view.
