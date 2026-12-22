---
title: "Architecture"
order: 1
level: prometheus
summary: "How a Prometheus server pulls, stores, evaluates and serves metrics, and where Alertmanager and Grafana fit."
topics: ["pull model", "TSDB", "rules", "Alertmanager"]
takeaways:
  - "Prometheus pulls `/metrics` from each target on a timer, so a dead target shows up as `up` = 0."
  - "The server keeps data in a local TSDB (2-hour blocks plus a write-ahead log) and also evaluates your rules."
  - "Alertmanager is a separate service; Prometheus only fires alerts at it."
  - "One Prometheus is one node, not a cluster: run two identical servers for high availability."
---

Prometheus is a **metrics** system: numbers over time, kept in its own database. You met the idea of metrics in [monitoring vocabulary]({{ site.baseurl }}{% link _obs/03-01-monitoring-vocabulary.md %}). This section is the tool you will most likely run to collect them.

## 1. The pieces

<figure class="flow" style="--w: 675px">
  <svg viewBox="-2 -2 675 155" role="img" aria-label="Prometheus pulls metrics from targets with the scrape loop and writes them to the TSDB. Rules read the TSDB and send alerts to Alertmanager. Grafana asks the PromQL API, which reads the TSDB.">
    <defs><marker id="o0701-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="11" width="110" height="40" rx="8" /><text x="56" y="31">targets</text></g>
    <g class="node node--proc"><rect x="181" y="11" width="110" height="40" rx="8" /><text x="236" y="31">scrape</text></g>
    <g class="node node--ok"><rect x="341" y="11" width="130" height="40" rx="8" /><text x="406" y="31">TSDB</text></g>
    <g class="node node--proc"><rect x="541" y="11" width="130" height="40" rx="8" /><text x="606" y="31">rules</text></g>
    <g class="node node--muted"><rect x="181" y="111" width="110" height="40" rx="8" /><text x="236" y="131">Grafana</text></g>
    <g class="node node--proc"><rect x="341" y="111" width="130" height="40" rx="8" /><text x="406" y="131">PromQL API</text></g>
    <g class="node node--call"><rect x="541" y="111" width="130" height="40" rx="8" /><text x="606" y="131">Alertmanager</text></g>
    <path class="edge" d="M181 31H111" marker-end="url(#o0701-arrow)" />
    <text class="edge-label" x="146" y="23">pull</text>
    <path class="edge" d="M291 31H341" marker-end="url(#o0701-arrow)" />
    <text class="edge-label" x="316" y="23">write</text>
    <path class="edge" d="M471 31H541" marker-end="url(#o0701-arrow)" />
    <text class="edge-label" x="506" y="23">read</text>
    <path class="edge" d="M406 51V111" marker-end="url(#o0701-arrow)" />
    <text class="edge-label" x="414" y="85" style="text-anchor:start">read</text>
    <path class="edge" d="M341 131H291" marker-end="url(#o0701-arrow)" />
    <text class="edge-label" x="316" y="123">query</text>
    <path class="edge" d="M606 51V111" marker-end="url(#o0701-arrow)" />
    <text class="edge-label" x="614" y="85" style="text-anchor:start">alerts</text>
  </svg>
  <figcaption>One server: scrape, store, evaluate rules, answer queries</figcaption>
</figure>

| Piece | Job |
|---|---|
| Targets | your apps and exporters; each serves its current values over HTTP at `/metrics` |
| Scrape loop | fetches every target on a timer; finds targets through service discovery |
| TSDB | local time series database on disk (2-hour blocks plus a write-ahead log) |
| Rule manager | evaluates recording and alerting rules on a timer, writes results back |
| PromQL API | answers queries from Grafana, scripts and the built-in UI on port 9090 |
| Alertmanager | a separate service: groups, silences and routes the alerts Prometheus fires |

Around the server sit **client libraries** (put metrics in your code), **exporters** (translate other systems into metrics) and the optional **Pushgateway** (short batch jobs). Each has its own module later in this section.

## 2. Pull, not push

Prometheus *asks* each target for its numbers. The target never needs to know where the server is.

- A dead target is visible: the scrape fails and the series `up` becomes 0.
- You can open `/metrics` in a browser or with `curl` and see exactly what the server sees.
- You can run a second server against the same targets to experiment.

The price: Prometheus must be able to reach every target. Very short jobs that finish before a scrape are the exception, see [Exporters]({{ site.baseurl }}{% link _obs/07-08-exporters.md %}).

## 3. A minimal setup

The whole configuration of a server that watches itself and one rule file:

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - rules.yml

alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager:9093"]

scrape_configs:
  - job_name: prometheus
    static_configs:
      - targets: ["localhost:9090"]
```

```
$ docker run -p 9090:9090 -v "$PWD:/etc/prometheus:ro" prom/prometheus:v3.17.0
```

Open `http://localhost:9090`, type `up` in the query box. Real output from the server above, every `scrape_interval`:

```
up{instance="localhost:9090", job="prometheus"}  1
```

`promtool check config prometheus.yml` validates the file and the rule files it names. Reload without restart with `SIGHUP`, or `POST /-/reload` when the server runs with `--web.enable-lifecycle`.

## 4. Where it came from

Google ran an internal system called Borgmon, which pulled `/varz` pages from every task and evaluated rules on the result. Prometheus is its open-source heir: same pull idea, same rule-driven alerting, a richer data model. Borgmon is not available outside Google, and its rule syntax is not PromQL. Everything you type in this course is Prometheus.

> **Note:** One Prometheus server is a single node with local disk. It is not clustered. For high availability you run two identical servers; for long storage and a global view you ship data elsewhere, see [Agent mode and remote write]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %}).

> **Key idea:** Prometheus pulls text from targets on a timer, stores it as time series on local disk, and evaluates rules and queries against that one store.
