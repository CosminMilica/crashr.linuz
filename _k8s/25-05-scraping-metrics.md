---
title: "Scraping metrics"
order: 5
level: observability
summary: "Every control plane component serves Prometheus-format metrics on /metrics. Which endpoints exist, how to authorize a scraper, and the separate Metrics API behind kubectl top."
topics: ["/metrics", "Prometheus format", "Metrics API", "kubectl top"]
takeaways:
  - "Components publish Prometheus-format text on `/metrics` and a scraper pulls it; nothing is pushed."
  - "The kubelet adds `/metrics/cadvisor` for per-container usage, `/metrics/resource` and `/metrics/probes`."
  - "Reading `/metrics` is an API request, so RBAC needs a `nonResourceURLs` rule with `get` for the scraper."
  - "Counters only go up, so ask for their rate; gauges go up and down; histograms hold counts per bucket for latencies."
  - "`kubectl top` reads the Metrics API from Metrics Server, which keeps no history; use Prometheus for history and alerts."
---

## Components publish, scrapers pull

Kubernetes components expose their metrics over HTTP in the **Prometheus text format**: plain text, one sample per line, readable by people and parsers alike. Nothing is pushed. A scraper such as Prometheus calls each endpoint on a timer and stores what it reads in a time series database.

<figure class="flow" style="--w: 564px">
  <svg viewBox="-2 -2 564 208" role="img" aria-label="A Prometheus scraper pulls the /metrics endpoint of five components: kube-apiserver, kube-scheduler, kube-controller-manager, kube-proxy and the kubelet, which also serves cAdvisor, resource and probe metrics on extra paths.">
    <defs><marker id="scr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 102L300 22" marker-end="url(#scr-head)" />
    <path class="edge" d="M171 102L300 62" marker-end="url(#scr-head)" />
    <path class="edge" d="M171 102H300" marker-end="url(#scr-head)" />
    <path class="edge" d="M171 102L300 142" marker-end="url(#scr-head)" />
    <path class="edge" d="M171 102L300 182" marker-end="url(#scr-head)" />
    <text class="edge-label" x="86" y="140">pulls /metrics</text>
    <g class="node node--call"><rect x="1" y="80" width="170" height="44" rx="8" /><text x="86" y="102">Prometheus</text></g>
    <g class="node node--proc"><rect x="300" y="4" width="240" height="36" rx="8" /><text x="420" y="22">kube-apiserver</text></g>
    <g class="node node--proc"><rect x="300" y="44" width="240" height="36" rx="8" /><text x="420" y="62">kube-scheduler</text></g>
    <g class="node node--proc"><rect x="300" y="84" width="240" height="36" rx="8" /><text x="420" y="102">kube-controller-manager</text></g>
    <g class="node node--proc"><rect x="300" y="124" width="240" height="36" rx="8" /><text x="420" y="142">kube-proxy</text></g>
    <g class="node node--proc"><rect x="300" y="164" width="240" height="36" rx="8" /><text x="420" y="182">kubelet (+ 3 paths)</text></g>
  </svg>
  <figcaption>The scraper keeps the list of targets and the schedule. The kubelet has extra endpoints of its own</figcaption>
</figure>

| Endpoint | Served by | What is in it |
|---|---|---|
| `/metrics` | apiserver, scheduler, controller manager, kube-proxy, kubelet | the component's own health: request counts, latencies, queue depths, Go runtime |
| `/metrics/cadvisor` | kubelet | per-container CPU, memory, network and disk use |
| `/metrics/resource` | kubelet | the compact CPU and memory figures that feed the Metrics API |
| `/metrics/probes` | kubelet | results of liveness, readiness and startup probes |
| `/metrics/resources` | kube-scheduler | the requests and limits of every Pod, see below |

The kubelet's extra endpoints do not follow the same lifecycle as `/metrics`. If a component does not serve `/metrics` by default, its `--bind-address` flag turns the endpoint on.

Reading a sample:

```
# HELP some_counter this counts things
# TYPE some_counter counter
some_counter 0
```

`HELP` is the description and `TYPE` is one of `counter` (only goes up; ask for its rate), `gauge` (goes up and down: a queue length), or `histogram` (counts per bucket, for latencies). Labels, written in braces after the name, split one metric into many series.

## Authorizing the scraper

On a cluster with RBAC, reading `/metrics` is itself an API request and must be allowed. `/metrics` is not an object, so the rule uses `nonResourceURLs`:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: metrics-reader
rules:
  - nonResourceURLs:
      - /metrics
    verbs:
      - get
---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: prometheus-metrics-reader
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: metrics-reader
subjects:
  - kind: ServiceAccount
    name: prometheus
    namespace: monitoring
```

Roles, bindings and the other rule types are explained in [RBAC objects]({{ site.baseurl }}{% link _ctr/10-02-rbac-objects.md %}) in the container security course. The scheduler's `/metrics/resources` needs its own `get` rule, and a scraper that also reads the kubelet needs the access the kubelet's authorization demands (the Access control section).

## Metrics about what you asked for

The scheduler can publish two series for every Pod that still occupies capacity: `kube_pod_resource_request` and `kube_pod_resource_limit`. This is **beta since v1.21**. Each series is labelled with namespace, Pod, node (empty if unscheduled), priority, scheduler name, resource and unit, and it stops being reported when the Pod finishes. Use it to chart the sum of requests against node capacity, spot Pods that cannot be scheduled, and compare what a Pod asked for with what it uses.

The controller manager's metrics help you judge cluster health too: etcd request latencies, and for cloud-backed clusters the latency of calls to the cloud provider, including storage operations.

## The Metrics API and kubectl top

Prometheus is not the only consumer of resource figures. The **Metrics API** (`metrics.k8s.io`) gives the current CPU and memory use of nodes and Pods. It is **stable** and is what `kubectl top`, the HorizontalPodAutoscaler and the VerticalPodAutoscaler read (the Autoscaling section).

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 94" role="img" aria-label="The Metrics Server pulls resource figures from every kubelet. It registers the Metrics API with the API server's aggregation layer. kubectl top and the HorizontalPodAutoscaler then read node and Pod usage through the API server.">
    <defs><marker id="mapi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 45H121" marker-end="url(#mapi-head)" />
    <path class="edge" d="M371 45H441" marker-end="url(#mapi-head)" />
    <path class="edge" d="M641 45H571" marker-end="url(#mapi-head)" />
    <text class="edge-label" x="156" y="33">pulls</text>
    <text class="edge-label" x="406" y="33">serves</text>
    <text class="edge-label" x="606" y="33">asks</text>
    <g class="node node--proc"><rect x="1" y="23" width="120" height="44" rx="8" /><text x="61" y="45">kubelets</text></g>
    <g class="node node--call"><rect x="191" y="23" width="180" height="44" rx="8" /><text x="281" y="45">Metrics Server</text></g>
    <g class="node node--call"><rect x="441" y="23" width="130" height="44" rx="8" /><text x="506" y="45">API server</text></g>
    <g class="node node--ok"><rect x="641" y="23" width="118" height="44" rx="8" /><text x="700" y="45">top, HPA</text></g>
  </svg>
  <figcaption>The Metrics API is served through the API server's aggregation layer by an add-on you install</figcaption>
</figure>

The API only exists if the cluster runs **Metrics Server** or another implementation: Kubernetes does not ship one. It deliberately holds only what autoscaling and basic inspection need. It is not a monitoring system and keeps no history.

```
$ kubectl top node
$ kubectl top pod -n shop --containers
$ kubectl top pod -A --sort-by=memory
```

`kubectl top` prefers `metrics.k8s.io/v1` and falls back to `v1beta1` when `v1` is not served. If it fails with "Metrics API not available", Metrics Server is missing or unhealthy, not the workload.

| Need | Use |
|---|---|
| right now, how much does this Pod use? | `kubectl top pod` |
| history, rates, alerts, many series | Prometheus (or compatible) scraping `/metrics` and `/metrics/cadvisor` |
| an autoscaler reading CPU and memory | the Metrics API |

> **Key idea:** every control plane component and the kubelet serve Prometheus-format metrics for a scraper to pull, and RBAC decides who may read them. The separate Metrics API, backed by Metrics Server, only answers "how much CPU and memory now" for `kubectl top` and the autoscalers.
