---
title: "Scraping"
order: 5
level: prometheus
summary: "Write scrape_configs, understand jobs and instances, and read the up and scrape_* series."
topics: ["scrape_configs", "job", "instance", "up"]
takeaways:
  - "A job is a group of identical instances; an instance is one `host:port` endpoint."
  - "`scrape_timeout` must never exceed `scrape_interval`, and `sample_limit` fails the whole scrape when exceeded."
  - "Every scrape writes `up` and `scrape_*` series; a spike in `scrape_series_added` means a cardinality leak."
  - "Alert on a vanished job with `absent(up{job=\"checkout\"})`, because no targets means no `up` at all."
  - "Keep `honor_labels: true` for the Pushgateway and federation only; ordinary apps could impersonate another job."
---

A **scrape config** tells Prometheus what to fetch, how often and with which labels.

<figure class="flow" style="--w: 715px">
  <svg viewBox="-2 -2 715 135" role="img" aria-label="A scrape job named checkout lists two targets. Each target is an instance. Prometheus records up equal to 1 for the instance whose scrape worked and up equal to 0 for the one that timed out.">
    <defs><marker id="o0705-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="51" width="147" height="40" rx="8" /><text x="74.5" y="71">job: checkout</text></g>
    <g class="node node--muted"><rect x="241" y="11" width="255" height="40" rx="8" /><text x="368.5" y="31">instance checkout-1:8443</text></g>
    <g class="node node--muted"><rect x="241" y="91" width="255" height="40" rx="8" /><text x="368.5" y="111">instance checkout-2:8443</text></g>
    <g class="node node--ok"><rect x="611" y="11" width="100" height="40" rx="8" /><text x="661" y="31">up = 1</text></g>
    <g class="node node--call"><rect x="611" y="91" width="100" height="40" rx="8" /><text x="661" y="111">up = 0</text></g>
    <path class="edge" d="M496 31H611" marker-end="url(#o0705-arrow)" />
    <text class="edge-label" x="553.5" y="23">ok</text>
    <path class="edge" d="M496 111H611" marker-end="url(#o0705-arrow)" />
    <text class="edge-label" x="553.5" y="103">timeout</text>
    <path class="edge" d="M148 61L240 31" marker-end="url(#o0705-arrow)" />
    <path class="edge" d="M148 81L240 111" marker-end="url(#o0705-arrow)" />
  </svg>
  <figcaption>A job is a group of instances; every instance gets its own up series</figcaption>
</figure>

## 1. Jobs and instances

- An **instance** is one endpoint you scrape, labeled `instance="host:port"`.
- A **job** is a group of instances that do the same thing, labeled `job="name"`. All replicas of `checkout` are one job.

## 2. A scrape config

```yaml
global:
  scrape_interval: 30s
  scrape_timeout: 10s
  external_labels:
    cluster: prod-eu

scrape_configs:
  - job_name: checkout
    scrape_interval: 15s
    scrape_timeout: 5s
    metrics_path: /metrics
    scheme: https
    sample_limit: 20000
    static_configs:
      - targets: ["checkout-1:8443", "checkout-2:8443"]
        labels:
          team: payments
  - job_name: pushgateway
    honor_labels: true
    static_configs:
      - targets: ["pushgateway:9091"]
```

| Field | Meaning |
|---|---|
| `scrape_interval` | how often to fetch; default `1m`; 15s to 60s is typical |
| `scrape_timeout` | give up after this long; default `10s`, never above the interval |
| `metrics_path`, `scheme` | `/metrics` and `http` unless you change them |
| `static_configs` | a fixed target list; labels listed here are copied to every series |
| `sample_limit` | the scrape **fails** if the target returns more samples than this |
| `honor_labels` | what to do when the target sends labels that clash with the server's |

Per-job values override `global:`. `external_labels` are attached only when data leaves the server (alerts, remote write, federation).

## 3. Free series: up and scrape_*

After each scrape Prometheus writes its own series about it. Real output from the server in the architecture module:

```
up{instance="localhost:9090", job="prometheus"}                     1
scrape_duration_seconds{instance="localhost:9090", job="prometheus"}   0.0053
scrape_samples_scraped{instance="localhost:9090", job="prometheus"}   684
scrape_samples_post_metric_relabeling{...}                           684
scrape_series_added{...}                                             0
```

| Series | Use |
|---|---|
| `up` | 1 if the scrape worked; the basis of "is it alive" alerts |
| `scrape_duration_seconds` | slow targets show up here first |
| `scrape_samples_scraped` | sample count before relabeling; watch growth |
| `scrape_samples_post_metric_relabeling` | count that is actually kept |
| `scrape_series_added` | new series in this scrape; a spike means a cardinality leak |

Set `extra_scrape_metrics: true` under `global:` to also get `scrape_timeout_seconds`, `scrape_sample_limit` and `scrape_body_size_bytes`.

An alert for a vanished job needs `absent(up{job="checkout"})`, because a job with no targets produces no `up` at all.

## 4. Choosing the numbers

- Query ranges need several samples: use a `rate()` window of at least 4 times the interval ([rate and increase]({{ site.baseurl }}{% link _obs/08-02-rate-and-increase.md %})).
- A shorter interval costs storage and CPU linearly. See [resolution]({{ site.baseurl }}{% link _obs/03-08-resolution.md %}) before going below 15s.
- Prometheus spreads the scrapes of a job over the interval, so targets are not all hit in the same second.

## 5. When labels clash

A pushed or federated series often already has `job` and `instance`. By default Prometheus keeps its own and renames yours to `exported_job` and `exported_instance`. Set `honor_labels: true` to keep the target's labels, which is right for the Pushgateway and for federation, wrong for ordinary apps (they could impersonate another job).

> **Note:** Check any target in the web UI under Status, Targets, or with `GET /api/v1/targets`. The last error is shown there, for example `context deadline exceeded`.

> **Key idea:** A scrape config turns targets into series with `job` and `instance` labels, and every scrape leaves behind `up` and `scrape_*` series that tell you whether the data can be trusted.
