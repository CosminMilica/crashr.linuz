---
title: "Mimir"
order: 6
level: lgtm
summary: "Mimir: Prometheus-compatible long-term storage that scales out, with tenants, remote write and per-tenant limits."
topics: ["Mimir", "tenants", "remote write", "retention"]
takeaways:
  - "Mimir takes Prometheus remote write in and serves PromQL out, spreading data over many replicas with object storage behind."
  - "New installs should use ingest storage (distributor to Kafka), which isolates reads from writes."
  - "Every request carries a tenant in `X-Scope-OrgID`, and Mimir does not authenticate, so a proxy must inject and verify it."
  - "Limits like active series and ingestion rate are per tenant, set in `limits` and raised in the runtime overrides."
  - "Retention is the compactor's job and off by default; there is no per-series deletion."
---

One Prometheus is limited by one machine and one disk. **Mimir** takes the same data (remote write in, PromQL out) and spreads it over many replicas with object storage behind. It is the "M" of LGTM, and it is the long-term store option next to Thanos from [remote write and long-term stores]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %}).

## What you send, what you get

- **In**: Prometheus remote write (also from Alloy, the Collector, Tempo's metrics-generator) and OTLP.
- **Out**: the Prometheus HTTP API, under the `/prometheus` prefix. Grafana uses a plain Prometheus data source.
- **Storage**: Prometheus TSDB blocks (two hours each) in S3, GCS, Azure or Swift, one TSDB per tenant. Blocks are compacted and kept in object storage.

Mimir is a set of components in one binary: distributor, ingester, query frontend, querier, store-gateway, compactor, ruler, alertmanager. `-target` picks which run. Start monolithic, split later.

## Two architectures

Since Mimir 3.0 you pick one:

| | Ingest storage (preferred) | Classic |
|---|---|---|
| Write path | distributor writes to a **Kafka** topic | distributor writes to **ingesters** (RF3) |
| Ingesters | read the topic, serve recent data | hold the data, local WAL |
| Reads and writes | isolated from each other | share the ingesters |

New installs should start on ingest storage. It is the same idea as Tempo 3's change, and for the same reason: a queue absorbs bursts and decouples reads from writes.

<figure class="flow" style="--w: 755px">
  <svg viewBox="-2 -2 755 199" role="img" aria-label="Two senders, Prometheus for team-a and Alloy for team-b, remote-write through a reverse proxy that authenticates them and sets the tenant ID header. Mimir keeps a separate TSDB per tenant in object storage, and Grafana queries it with PromQL.">
    <defs><marker id="o1106-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 34H160V84H190" marker-end="url(#o1106-arrow)" />
    <path class="edge" d="M130 134H160V84H190" marker-end="url(#o1106-arrow)" />
    <path class="edge" d="M360 84H420" marker-end="url(#o1106-arrow)" />
    <path class="edge" d="M610 84H650" marker-end="url(#o1106-arrow)" />
    <path class="edge" d="M515 150V118" marker-end="url(#o1106-arrow)" />
    <text class="edge-label" x="275" y="38">remote write</text>
    <text class="edge-label" x="540" y="142">PromQL</text>
    <g class="node node--muted"><rect x="0" y="0" width="130" height="68" rx="8" />
      <text x="65" y="23">Prometheus</text>
      <text x="65" y="45">tenant team-a</text>
    </g>
    <g class="node node--muted"><rect x="0" y="100" width="130" height="68" rx="8" />
      <text x="65" y="123">Alloy</text>
      <text x="65" y="145">tenant team-b</text>
    </g>
    <g class="node node--call"><rect x="190" y="50" width="170" height="68" rx="8" />
      <text x="275" y="73">reverse proxy</text>
      <text x="275" y="95">X-Scope-OrgID</text>
    </g>
    <g class="node node--proc"><rect x="420" y="50" width="190" height="68" rx="8" />
      <text x="515" y="73">Mimir</text>
      <text x="515" y="95">per-tenant TSDB</text>
    </g>
    <g class="node node--ok"><rect x="650" y="50" width="100" height="68" rx="8" />
      <text x="700" y="73">object</text>
      <text x="700" y="95">storage</text>
    </g>
    <g class="node node--muted"><rect x="420" y="150" width="190" height="44" rx="8" />
      <text x="515" y="172">Grafana</text>
    </g>
  </svg>
  <figcaption>Mimir is multi-tenant: the proxy decides the tenant, Mimir only enforces it</figcaption>
</figure>

## Tenants

Every request carries a tenant ID in the `X-Scope-OrgID` header. Data, limits, retention and rules are all **per tenant**. Mimir does **not** authenticate: a reverse proxy (or the gateway in the Helm chart) must verify the caller and inject the header. A client that can set the header can read any tenant.

Prometheus can set it directly in a trusted network:

```yaml
remote_write:
  - url: http://mimir-nginx.monitoring.svc/api/v1/push
    headers:
      X-Scope-OrgID: team-a
    send_exemplars: true
```

The same in Alloy is the `headers` argument of `prometheus.remote_write` (see [Alloy]({{ site.baseurl }}{% link _obs/11-01-alloy.md %})). With `-auth.multitenancy-enabled=false` Mimir uses one tenant named `anonymous` (change it with `-auth.no-auth-tenant`).

| Tenant design | Good for | Cost |
|---|---|---|
| One tenant per team or environment | isolation, separate limits and retention | cross-team queries need federation |
| One tenant for everything | simple | one noisy team can hit the limit for all |

You can query several tenants at once if you enable tenant federation, and send `X-Scope-OrgID: a|b`.

## Limits and retention

Limits protect a tenant's neighbours: active series, ingestion rate, query range and others. Set defaults in `limits` and raise them per tenant in the runtime overrides file. [Cardinality]({{ site.baseurl }}{% link _obs/03-09-cardinality-and-events.md %}) is what hits them first.

Retention is the **compactor's** job and is off by default (data is kept forever):

```yaml
limits:
  compactor_blocks_retention_period: 1y
```

Per-tenant values go in the overrides. Mimir has no per-series deletion or retention.

> **Note:** Exemplars have their own per-tenant limit and storage. If trace links from [correlation]({{ site.baseurl }}{% link _obs/11-08-correlation.md %}) never show up, check the exemplar limit in the current Mimir docs first.

> **Key idea:** Mimir is Prometheus storage that scales out and isolates teams by tenant; the tenant ID is a header you must protect with a proxy.
