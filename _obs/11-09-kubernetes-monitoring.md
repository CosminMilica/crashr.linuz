---
title: "Kubernetes"
order: 9
level: lgtm
summary: "Monitor a cluster: what to watch, and two Helm charts to install it (kube-prometheus-stack and Grafana k8s-monitoring)."
topics: ["Kubernetes", "kube-prometheus-stack", "k8s-monitoring", "kube-state-metrics"]
takeaways:
  - "Watch four levels: control plane, nodes, objects (kube-state-metrics) and workloads."
  - "`kube-prometheus-stack` gives metrics, alerts and many built-in dashboards, but no logs or traces."
  - "On EKS, GKE and AKS, disable the etcd, scheduler and controller manager monitors or you get false down alerts."
  - "`grafana/k8s-monitoring` covers all four signals through Alloy collectors sent to any backend, with fewer dashboards."
  - "Start alerting with crash loops, node not ready, CPU throttling and API server latency; send node and pod noise to tickets."
---

A cluster needs monitoring at four levels. Each has its own source of data:

| Level | What | Source |
|---|---|---|
| Control plane | API server, etcd, scheduler, controller manager | their `/metrics` endpoints |
| Nodes | CPU, memory, disk, network | node_exporter, kubelet, cAdvisor |
| Objects | desired vs actual: pods, deployments, nodes | kube-state-metrics |
| Workloads | your apps: metrics, logs, traces, profiles | ServiceMonitor or PodMonitor, OTLP, pod logs |

Do not install each part by hand. Two Helm charts bundle the work.

<figure class="flow" style="--w: 753px">
  <svg viewBox="-2 -2 753 205" role="img" aria-label="Two ways to monitor Kubernetes. Top: the kube-prometheus-stack chart installs the Prometheus Operator, which runs Prometheus, Alertmanager and Grafana. Bottom: the k8s-monitoring chart installs the Alloy Operator, which runs Alloy collectors that send metrics, logs, traces and profiles to destinations.">
    <defs><marker id="o1109-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M215 34H245" marker-end="url(#o1109-arrow)" />
    <path class="edge" d="M442 34H472" marker-end="url(#o1109-arrow)" />
    <path class="edge" d="M166 154H196" marker-end="url(#o1109-arrow)" />
    <path class="edge" d="M348 154H378" marker-end="url(#o1109-arrow)" />
    <path class="edge" d="M548 154H578" marker-end="url(#o1109-arrow)" />
    <g class="node node--proc"><rect x="0" y="0" width="215" height="68" rx="8" />
      <text x="107" y="23">kube-prometheus-stack</text>
      <text x="107" y="45">Helm chart</text>
    </g>
    <g class="node node--proc"><rect x="245" y="0" width="197" height="68" rx="8" />
      <text x="343" y="23">Prometheus Operator</text>
      <text x="343" y="45">CRDs: ServiceMonitor</text>
    </g>
    <g class="node node--ok"><rect x="472" y="0" width="150" height="80" rx="8" />
      <text x="547" y="18">Prometheus</text>
      <text x="547" y="40">Alertmanager</text>
      <text x="547" y="62">Grafana</text>
    </g>
    <g class="node node--proc"><rect x="0" y="120" width="166" height="68" rx="8" />
      <text x="83" y="143">k8s-monitoring</text>
      <text x="83" y="165">Helm chart</text>
    </g>
    <g class="node node--proc"><rect x="196" y="120" width="152" height="68" rx="8" />
      <text x="272" y="143">Alloy Operator</text>
      <text x="272" y="165">Alloy CRD</text>
    </g>
    <g class="node node--proc"><rect x="378" y="120" width="170" height="68" rx="8" />
      <text x="463" y="143">Alloy collectors</text>
      <text x="463" y="165">by feature</text>
    </g>
    <g class="node node--ok"><rect x="578" y="110" width="170" height="90" rx="8" />
      <text x="663" y="133">Mimir or</text>
      <text x="663" y="155">Prometheus, Loki,</text>
      <text x="663" y="177">Tempo, Pyroscope</text>
    </g>
  </svg>
  <figcaption>Prometheus-first stack above, Alloy-first chart below</figcaption>
</figure>

## kube-prometheus-stack

The community chart (`prometheus-community`). It installs the **Prometheus Operator** and CRDs, then runs Prometheus, Alertmanager and Grafana with ready-made dashboards and alert rules, plus kube-state-metrics and node-exporter as dependencies.

```
helm install monitoring oci://ghcr.io/prometheus-community/charts/kube-prometheus-stack
```

You then describe scrape targets with `ServiceMonitor`, `PodMonitor` and rules with `PrometheusRule` (the CRDs from [Prometheus on Kubernetes]({{ site.baseurl }}{% link _obs/07-06-service-discovery.md %})). It covers **metrics and alerts**. It does not collect logs or traces.

Care points:

- CRDs are not removed on `helm uninstall` and are not updated on `helm upgrade`. Update them yourself; a CRD change means a major chart version.
- Read `UPGRADE.md` before a major bump.
- The control-plane monitors are tuned for self-managed clusters. On EKS, GKE and AKS several of them (etcd, scheduler, controller manager) are not reachable, so disable them or you get false "down" alerts.

## Grafana k8s-monitoring

The Grafana chart (`grafana/k8s-monitoring`). You describe **destinations**, **features** and **collectors**, and it installs the Alloy Operator, which runs Alloy instances:

```yaml
cluster:
  name: prod-eu

destinations:
  metrics:
    type: prometheus
    url: http://mimir-nginx.monitoring.svc/api/v1/push
  logs:
    type: loki
    url: http://loki-gateway.monitoring.svc/loki/api/v1/push

clusterMetrics:
  enabled: true
clusterEvents:
  enabled: true
podLogsViaLoki:
  enabled: true

collectors:
  alloy-metrics:
    presets: [clustered, statefulset]
  alloy-singleton: {}
  alloy-logs:
    presets: [filesystem-log-reader, daemonset]
```

| Feature | Collects |
|---|---|
| `clusterMetrics` | kubelet, cAdvisor, kube-state-metrics, node-exporter |
| `clusterEvents`, `podLogsViaLoki` | events, pod logs (to Loki) |
| `applicationObservability` | OTLP receivers for your apps |
| `autoInstrumentation` | zero-code eBPF with Beyla |
| `profiling` | profiles (to Pyroscope) |
| `prometheusOperatorObjects` | existing ServiceMonitors and PodMonitors |

Destination types: `prometheus` (remote write), `loki`, `otlp` and `pyroscope`. Each collector gets the access it needs: the log reader runs as a DaemonSet with host log access, metrics run as a scalable StatefulSet, cluster events as one singleton so data is not duplicated. This chart covers **all four signals**, but ships fewer dashboards and alerts than the stack.

## Which one

| | kube-prometheus-stack | k8s-monitoring |
|---|---|---|
| Signals | metrics, alerts | metrics, logs, events, traces, profiles |
| Backend | its own Prometheus | any (Mimir, Loki, Tempo, Pyroscope or Grafana Cloud) |
| Dashboards and rules | many, built in | few, bring your own |
| Config model | CRDs | one values file |
| Fits | Prometheus-first, in-cluster, alerting out of the box | LGTM stack, central backends, multi-cluster |

They mix well: use `kube-prometheus-stack` for rules and CRDs, or keep your existing Prometheus Operator objects and let `prometheusOperatorObjects` read them.

## What to alert on first

Four starter rules (checked with `promtool check rules`). Tune thresholds with the [simple paging rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %}):

```yaml
groups:
  - name: cluster-basics
    rules:
      - alert: PodCrashLooping
        expr: increase(kube_pod_container_status_restarts_total[15m]) > 3
        for: 10m
        labels:
          severity: ticket
      - alert: NodeNotReady
        expr: kube_node_status_condition{condition="Ready",status="true"} == 0
        for: 5m
        labels:
          severity: page
      - alert: CPUThrottlingHigh
        expr: |
          sum by (namespace, pod, container) (increase(container_cpu_cfs_throttled_periods_total[5m]))
            / sum by (namespace, pod, container) (increase(container_cpu_cfs_periods_total[5m])) > 0.25
        for: 15m
        labels:
          severity: ticket
      - alert: APIServerSlow
        expr: |
          histogram_quantile(0.99, sum by (le, verb)
            (rate(apiserver_request_duration_seconds_bucket{verb!~"WATCH|CONNECT"}[5m]))) > 1
        for: 10m
        labels:
          severity: ticket
```

> **Note:** The built-in alerts are a starting point. Page on symptoms users feel ([symptoms vs causes]({{ site.baseurl }}{% link _obs/03-03-symptoms-vs-causes.md %})), and send node and pod noise to tickets.

> **Key idea:** Watch control plane, nodes, objects and workloads; pick kube-prometheus-stack for metrics and alerts, or k8s-monitoring when you also want logs, traces and profiles from one Alloy-based chart.
