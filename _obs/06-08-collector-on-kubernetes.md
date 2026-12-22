---
title: "On Kubernetes"
order: 8
level: collector
summary: "Run the Collector on Kubernetes with the Helm chart or the Operator: DaemonSet agent, gateway Deployment, presets and the RBAC they need."
topics: ["kubernetes", "helm", "operator"]
takeaways:
  - "Helm gives plain workloads plus presets; the Operator adds sidecar injection, target allocator and autoscaling, but uses core."
  - "In Helm values `null` removes a default and lists replace, so list every component of a pipeline you change."
  - "`logsCollection` and `kubeletMetrics` need a `daemonset`; `clusterMetrics` and `kubernetesEvents` run on one replica or duplicate."
  - "The chart's default pipelines still include the deprecated `batch` processor; replace it in your values."
  - "`k8s_attributes` needs read-only RBAC on pods, namespaces, nodes and replicasets."
---

## Two ways to install

| | Helm chart | Operator |
|---|---|---|
| You write | `values.yaml` | an `OpenTelemetryCollector` resource |
| Runs as | plain DaemonSet, Deployment or StatefulSet | the same, created and managed by the operator |
| Extras | **presets** that add receivers, processors and RBAC | sidecar injection, target allocator (scrape sharding), autoscaling, auto-instrumentation |
| Needs | Helm | the operator and cert-manager |
| Image | you set it (use `otel/opentelemetry-collector-k8s` or contrib) | the operator's default is the **core** image: set `image` if you need contrib components |

Pick Helm for a simple, readable setup. Pick the Operator when you want sidecar injection, the target allocator or one custom resource per team.

<figure class="flow" style="--w: 565px">
  <svg viewBox="-2 -2 565 183" role="img" aria-label="A Helm values file or an OpenTelemetryCollector custom resource describes two Collectors on Kubernetes: an agent DaemonSet and a gateway Deployment. Agents send to the gateway and the gateway sends to the backend.">
    <defs><marker id="o0608-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M285 68V88H65V110" marker-end="url(#o0608-arrow)" />
    <path class="edge" d="M285 68V88H290V110" marker-end="url(#o0608-arrow)" />
    <path class="edge" d="M130 144L210 144" marker-end="url(#o0608-arrow)" />
    <path class="edge" d="M370 144L450 144" marker-end="url(#o0608-arrow)" />
    <text class="edge-label" x="172" y="127">OTLP</text>
    <text class="edge-label" x="410" y="127">OTLP</text>
    <g class="node node--muted"><rect x="150" y="0" width="270" height="68" rx="8" />
      <text x="285" y="23">values.yaml or</text>
      <text x="285" y="45">OpenTelemetryCollector CR</text>
    </g>
    <g class="node node--proc"><rect x="0" y="110" width="130" height="68" rx="8" />
      <text x="65" y="133">agent</text>
      <text x="65" y="155">DaemonSet</text>
    </g>
    <g class="node node--proc"><rect x="210" y="110" width="160" height="68" rx="8" />
      <text x="290" y="133">gateway</text>
      <text x="290" y="155">Deployment x3</text>
    </g>
    <g class="node node--ok"><rect x="450" y="122" width="110" height="44" rx="8" />
      <text x="505" y="144">backend</text>
    </g>
  </svg>
  <figcaption>You describe both Collectors in YAML; the chart or operator creates the workloads</figcaption>
</figure>

## Helm: the agent

The chart needs a `mode`: `daemonset`, `deployment` or `statefulset`. Chart 0.185.0 ships Collector 0.167.0.

```
$ helm repo add open-telemetry https://open-telemetry.github.io/opentelemetry-helm-charts
$ helm install otelcol-agent open-telemetry/opentelemetry-collector -f agent-values.yaml
```

```yaml
mode: daemonset
image:
  repository: otel/opentelemetry-collector-k8s
presets:
  kubernetesAttributes:
    enabled: true
config:
  exporters:
    otlp_grpc:
      endpoint: otelcol-gateway.observability:4317
      tls:
        insecure: true
      sending_queue:
        batch: {}
  service:
    pipelines:
      traces:
        receivers: [otlp]
        processors: [memory_limiter]
        exporters: [otlp_grpc]
      metrics: null
      logs: null
```

Things the chart does for you, and one trap:

- It merges `config` into its defaults. A key set to `null` removes the default (here the metrics and logs pipelines).
- When you change a pipeline you must **list every component** in it, defaults included. Lists replace; they are not appended.
- The `kubernetesAttributes` preset adds the processor to each pipeline and the RBAC rules. Render the chart with `helm template` and read the resulting order, since the preset puts the processor first.

| Preset | Adds | Mode |
|---|---|---|
| `kubernetesAttributes` | `k8s_attributes` + RBAC | any |
| `logsCollection` | `filelog` on container log files | `daemonset` |
| `kubeletMetrics` | `kubeletstats` receiver | `daemonset` |
| `hostMetrics` | `hostmetrics` receiver | `daemonset` |
| `clusterMetrics` | `k8s_cluster` receiver | one replica |
| `kubernetesEvents` | `k8sobjects` receiver for events | one replica |

Cluster-wide receivers run **once**. Two replicas would send every metric twice.

> **Note:** The chart's default pipelines still contain the deprecated `batch` processor. Replace them in your values, as in the example above.

## Operator: the gateway

```yaml
apiVersion: opentelemetry.io/v1beta1
kind: OpenTelemetryCollector
metadata:
  name: gateway
  namespace: observability
spec:
  mode: deployment
  replicas: 3
  resources:
    limits:
      memory: 2Gi
  config:
    receivers:
      otlp:
        protocols:
          grpc:
            endpoint: 0.0.0.0:4317
    processors:
      memory_limiter:
        check_interval: 1s
        limit_percentage: 75
        spike_limit_percentage: 20
    exporters:
      otlp_grpc:
        endpoint: tempo.observability:4317
        sending_queue:
          batch: {}
    service:
      pipelines:
        traces:
          receivers: [otlp]
          processors: [memory_limiter]
          exporters: [otlp_grpc]
```

The `spec.config` block is a normal Collector config, so you can `validate` it. Other modes are `statefulset` and `sidecar`; a pod asks for a sidecar with the annotation `sidecar.opentelemetry.io/inject: "true"`.

## RBAC

`k8s_attributes` reads the Kubernetes API, so its service account needs read access:

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: otel-k8sattributes
rules:
  - apiGroups: [""]
    resources: ["pods", "namespaces", "nodes"]
    verbs: ["get", "watch", "list"]
  - apiGroups: ["apps"]
    resources: ["replicasets"]
    verbs: ["get", "watch", "list"]
```

Add more resources only for the attributes you extract (for example `deployments` for deployment labels). With a `filter.namespace` you can use a namespaced `Role` instead. The `load_balancing` exporter with the `k8s` resolver also needs to read `EndpointSlice` objects.

> **Key idea:** Describe an agent DaemonSet and a gateway Deployment in Helm values or an operator resource, give `k8s_attributes` read-only RBAC, and run cluster-wide receivers on a single replica.
