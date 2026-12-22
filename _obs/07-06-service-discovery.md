---
title: "Service discovery"
order: 6
level: prometheus
summary: "Find targets automatically with Kubernetes, file and HTTP discovery, and with ServiceMonitor and PodMonitor."
topics: ["kubernetes_sd", "file_sd", "http_sd", "ServiceMonitor"]
takeaways:
  - "Service discovery keeps the target list current; Kubernetes roles decide what becomes a target (`pod`, `endpoints`, `node`)."
  - "Discovery supplies `__meta_*` labels that only relabeling can see and turn into `job`, `namespace` and `pod`."
  - "`file_sd_configs` and `http_sd_configs` suit generated inventories or a registry you own."
  - "The Operator lets teams declare `ServiceMonitor` and `PodMonitor` objects instead of editing scrape configs."
  - "A monitor whose labels do not match `serviceMonitorSelector` is silently ignored: check that first for a missing target."
---

Static target lists break the first time an autoscaler adds a pod. **Service discovery (SD)** lets Prometheus ask a source of truth for targets and keep the list current.

## 1. Kubernetes discovery

`kubernetes_sd_configs` takes a `role`, which decides what becomes a target:

| Role | One target per | Typical use |
|---|---|---|
| `node` | node | kubelet and node metrics |
| `pod` | pod container port | scrape any pod that opts in |
| `service` | service port | probes through the service |
| `endpoints` / `endpointslice` | backing pod of a service | the common choice for service metrics |
| `ingress` | ingress path | black-box checks |

Discovery gives every target many `__meta_kubernetes_*` labels. They are only visible to `relabel_configs`, which picks, renames and filters ([relabeling]({{ site.baseurl }}{% link _obs/07-07-relabeling.md %})).

## 2. File and HTTP discovery

```yaml
scrape_configs:
  - job_name: kubernetes-pods
    kubernetes_sd_configs:
      - role: pod
        namespaces:
          names: [shop]
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: "true"
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_path]
        action: replace
        target_label: __metrics_path__
        regex: (.+)
      - source_labels: [__address__, __meta_kubernetes_pod_annotation_prometheus_io_port]
        action: replace
        regex: ([^:]+)(?::\d+)?;(\d+)
        replacement: ${1}:${2}
        target_label: __address__
      - source_labels: [__meta_kubernetes_namespace]
        target_label: namespace
      - source_labels: [__meta_kubernetes_pod_name]
        target_label: pod
  - job_name: file-targets
    file_sd_configs:
      - files: ["/etc/prometheus/targets/*.yml"]
        refresh_interval: 5m
  - job_name: http-targets
    http_sd_configs:
      - url: http://inventory.internal:8080/prometheus-targets
        refresh_interval: 1m
```

- `file_sd_configs` reads YAML or JSON files and re-reads them when they change; good for a generated inventory or for Ansible and Terraform output.
- `http_sd_configs` fetches the same JSON from a URL every `refresh_interval`; good for a service registry you own.

A target file looks like this:

```yaml
- targets: ["10.0.1.12:9100", "10.0.1.13:9100"]
  labels:
    env: prod
    role: db
```

Other sources exist (Consul, EC2, DNS and more); the configuration reference lists them all.

## 3. Prometheus Operator

Writing the pod-relabeling above by hand for every team does not scale. The **Prometheus Operator** (used by kube-prometheus-stack) adds custom resources, and you describe *what* to scrape:

<figure class="flow" style="--w: 725px">
  <svg viewBox="-2 -2 725 135" role="img" aria-label="You create ServiceMonitor and PodMonitor objects. The Prometheus Operator reads them, generates the scrape configuration and tells Prometheus to reload it.">
    <defs><marker id="o0706-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="11" width="170" height="40" rx="8" /><text x="86" y="31">ServiceMonitor</text></g>
    <g class="node node--proc"><rect x="1" y="91" width="170" height="40" rx="8" /><text x="86" y="111">PodMonitor</text></g>
    <g class="node node--ok"><rect x="251" y="11" width="210" height="40" rx="8" /><text x="356" y="31">Prometheus Operator</text></g>
    <g class="node node--muted"><rect x="571" y="11" width="150" height="40" rx="8" /><text x="646" y="31">scrape config</text></g>
    <g class="node node--proc"><rect x="571" y="91" width="150" height="40" rx="8" /><text x="646" y="111">Prometheus</text></g>
    <path class="edge" d="M171 31H251" marker-end="url(#o0706-arrow)" />
    <text class="edge-label" x="211" y="23">selects</text>
    <path class="edge" d="M461 31H571" marker-end="url(#o0706-arrow)" />
    <text class="edge-label" x="516" y="23">generates</text>
    <path class="edge" d="M646 51V91" marker-end="url(#o0706-arrow)" />
    <text class="edge-label" x="654" y="75" style="text-anchor:start">reload</text>
    <path class="edge" d="M171 91L290 52" marker-end="url(#o0706-arrow)" />
  </svg>
  <figcaption>The Operator turns Kubernetes objects into scrape_configs</figcaption>
</figure>

| Resource | Scrapes |
|---|---|
| `ServiceMonitor` | the pods behind Services that match a label selector |
| `PodMonitor` | pods directly, no Service needed |
| `Probe`, `ScrapeConfig` | black-box targets, and raw scrape settings |
| `PrometheusRule` | rule files, see [alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) |

```yaml
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: checkout
  namespace: shop
  labels:
    team: payments
spec:
  selector:
    matchLabels:
      app: checkout
  namespaceSelector:
    matchNames: [shop]
  endpoints:
    - port: metrics
      path: /metrics
      interval: 15s
---
apiVersion: monitoring.coreos.com/v1
kind: PodMonitor
metadata:
  name: worker
  namespace: shop
  labels:
    team: payments
spec:
  selector:
    matchLabels:
      app: worker
  podMetricsEndpoints:
    - port: metrics
      interval: 30s
---
apiVersion: monitoring.coreos.com/v1
kind: Prometheus
metadata:
  name: main
  namespace: monitoring
spec:
  serviceMonitorSelector:
    matchLabels:
      team: payments
  podMonitorSelector:
    matchLabels:
      team: payments
```

The `port` is the **name** of a port in the Service (or pod) spec, not a number. The `Prometheus` object chooses which monitors it loads with `serviceMonitorSelector`; a monitor whose labels do not match is silently ignored, the first thing to check when a new target is missing.

> **Note:** Always set a namespace and a label selector, whether in a `kubernetes_sd_configs` job or in a monitor. A scrape job with no filter will happily scrape everything it can reach, including things that were never meant to be scraped.

> **Key idea:** Discovery supplies targets and `__meta_*` labels; relabeling turns them into your `job` and `instance` labels. On Kubernetes, the Operator lets teams declare targets with ServiceMonitor and PodMonitor instead of editing configs.
