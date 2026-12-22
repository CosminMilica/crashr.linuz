---
title: "Exporters"
order: 8
level: prometheus
summary: "node_exporter, blackbox_exporter, the Pushgateway and kube-state-metrics: what each gives you and when not to use one."
topics: ["node_exporter", "blackbox", "Pushgateway", "kube-state-metrics"]
takeaways:
  - "An exporter turns a system without `/metrics` into metrics: `node_exporter` for hosts, `kube-state-metrics` for Kubernetes."
  - "`blackbox_exporter` probes from outside: the URL becomes the `target` parameter and the scrape goes to the exporter."
  - "`kube-state-metrics` says what Kubernetes thinks; container resource usage comes from the kubelet and cAdvisor."
  - "The Pushgateway remembers the last pushed value forever, so use it only for service-level batch jobs."
  - "Do not push from every web server to the Pushgateway or rely on it for liveness."
---

Not everything speaks `/metrics`. An **exporter** is a small program that reads a system's own interface and serves it as Prometheus metrics. Hundreds exist; the official list is in the Prometheus docs under "Exporters and integrations".

<figure class="flow" style="--w: 645px">
  <svg viewBox="-2 -2 645 155" role="img" aria-label="Top row: Prometheus asks the blackbox exporter to probe a service from outside and reads the result. Bottom row: a short batch job pushes its result to the Pushgateway, and Prometheus later scrapes the gateway.">
    <defs><marker id="o0708-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="11" width="120" height="40" rx="8" /><text x="61" y="31">Prometheus</text></g>
    <g class="node node--proc"><rect x="241" y="11" width="183" height="40" rx="8" /><text x="332.5" y="31">blackbox_exporter</text></g>
    <g class="node node--muted"><rect x="521" y="11" width="120" height="40" rx="8" /><text x="581" y="31">your service</text></g>
    <g class="node node--muted"><rect x="1" y="111" width="120" height="40" rx="8" /><text x="61" y="131">batch job</text></g>
    <g class="node node--call"><rect x="241" y="111" width="129" height="40" rx="8" /><text x="305.5" y="131">Pushgateway</text></g>
    <path class="edge" d="M121 31H241" marker-end="url(#o0708-arrow)" />
    <text class="edge-label" x="181" y="23">/probe</text>
    <path class="edge" d="M424 31H521" marker-end="url(#o0708-arrow)" />
    <text class="edge-label" x="472.5" y="23">HTTP check</text>
    <path class="edge" d="M121 131H241" marker-end="url(#o0708-arrow)" />
    <text class="edge-label" x="181" y="123">push</text>
    <path class="edge" d="M250 109L100 51" marker-end="url(#o0708-arrow)" />
    <text class="edge-label" x="225" y="80">scrape</text>
  </svg>
  <figcaption>Two exporter patterns: probe from outside, and a push buffer for batch jobs</figcaption>
</figure>

## 1. The four you will meet first

| Exporter | Default port | Gives you | Style |
|---|---|---|---|
| `node_exporter` | 9100 | CPU, memory, disk, network, filesystems of a Linux host | white-box, one per host |
| `blackbox_exporter` | 9115 | probe results for HTTP, TCP, ICMP, DNS | black-box, one for many targets |
| `pushgateway` | 9091 | metrics pushed by short jobs | a buffer, not an exporter |
| `kube-state-metrics` | 8080 | state of Kubernetes objects: deployments, pods, jobs | one per cluster |

On Kubernetes, `node_exporter` runs as a DaemonSet. `kube-state-metrics` tells you what Kubernetes *thinks* ("3 of 4 replicas ready"); the resource usage of containers comes from the kubelet and cAdvisor.

## 2. Scrape configs

```yaml
scrape_configs:
  - job_name: node
    static_configs:
      - targets: ["node-1:9100", "node-2:9100"]
  - job_name: blackbox-http
    metrics_path: /probe
    params:
      module: [http_2xx]
    static_configs:
      - targets:
          - https://shop.example.com/health
    relabel_configs:
      - source_labels: [__address__]
        target_label: __param_target
      - source_labels: [__param_target]
        target_label: instance
      - target_label: __address__
        replacement: blackbox-exporter:9115
  - job_name: kube-state-metrics
    static_configs:
      - targets: ["kube-state-metrics.monitoring.svc:8080"]
  - job_name: batch-jobs
    honor_labels: true
    static_configs:
      - targets: ["pushgateway:9091"]
```

The `blackbox-http` job is the odd one. The target is the URL to check, so the relabeling moves it into the `target` parameter, keeps it as `instance`, and points the real scrape at the exporter. The module `http_2xx` is defined in the exporter's own config file. Metrics such as `probe_success` and `probe_duration_seconds` answer "does it work for a user?", the black-box signal from [black-box and white-box]({{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %}).

## 3. When not to use the Pushgateway

The Pushgateway keeps the last pushed value of each series forever, and does not know the job is gone. That is why Prometheus docs allow one narrow use: **service-level batch jobs**, such as a nightly backup that pushes its last success time.

| Do | Do not |
|---|---|
| push `last_success_timestamp_seconds` from a cron job | push from every web server to avoid opening a port |
| delete a group when the job is retired | rely on it for `up`-style liveness |
| scrape it with `honor_labels: true` | aggregate many instances into one gateway series |

For servers behind firewalls, use service discovery on the other side or an agent ([module 11]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %})), not pushing.

> **Note:** Check the exporter's README for its current port and flags before you open firewalls. The ports above are the registered defaults and are often changed.

> **Key idea:** Exporters adapt systems that do not expose metrics; blackbox probes see what users see; the Pushgateway is only for batch jobs that cannot be scraped.
