---
title: "Operator injection"
order: 7
level: instrumentation
summary: "Let the OpenTelemetry Operator inject agents into pods: the Instrumentation resource, the opt-in annotations, per-language defaults, and the Collector resource in one view."
topics: ["operator", "Instrumentation CR", "annotations", "auto-injection"]
takeaways:
  - "The Operator manages Collectors (`OpenTelemetryCollector`) and injects agents into pods (`Instrumentation`); needs cert-manager."
  - "Opt in with `instrumentation.opentelemetry.io/inject-python: \"true\"` on the pod template, not on the Deployment."
  - "Existing pods are not mutated, so run `kubectl rollout restart` and look for the extra init container."
  - "Python defaults to HTTP on 4318 and Node.js to gRPC on 4317, so pick an endpoint the Collector receives on."
  - "Only the first container is instrumented unless you set `container-names`; treat the webhook as critical."
---

## What the Operator does

The **OpenTelemetry Operator** runs two controllers. One manages Collectors (the `OpenTelemetryCollector` resource). The other injects zero-code agents into your pods (the `Instrumentation` resource). You install it with the release manifest, its Helm chart or OperatorHub; it needs cert-manager (or a chart option for self-signed certificates) because it runs an admission webhook.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="A Deployment pod template carries an inject annotation. When a pod is created, the Operator admission webhook reads the annotation and the Instrumentation resource, adds an init container that copies the agent and sets OTEL environment variables. The application container then starts with the agent and sends OTLP to the Collector service.">
    <defs><marker id="o0507-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 50H251" marker-end="url(#o0507-arrow)" />
    <path class="edge" d="M441 50H521" marker-end="url(#o0507-arrow)" />
    <path class="edge" d="M611 80V122" marker-end="url(#o0507-arrow)" />
    <path class="edge" d="M341 122V82" marker-end="url(#o0507-arrow)" />
    <text class="edge-label" x="216" y="38">create</text>
    <text class="edge-label" x="481" y="38">mutated</text>
    <text class="edge-label" x="650" y="106">OTLP</text>
    <text class="edge-label" x="376" y="106">reads</text>
    <g class="node node--proc"><rect x="1" y="20" width="180" height="60" rx="8" /><text x="91" y="40">Pod template</text><text x="91" y="62">inject annotation</text></g>
    <g class="node node--call"><rect x="251" y="20" width="190" height="60" rx="8" /><text x="346" y="40">Operator webhook</text><text x="346" y="62">(admission)</text></g>
    <g class="node node--proc"><rect x="521" y="20" width="240" height="60" rx="8" /><text x="641" y="40">Pod + init container</text><text x="641" y="62">agent, OTEL_* env</text></g>
    <g class="node node--muted"><rect x="251" y="124" width="190" height="40" rx="8" /><text x="346" y="144">Instrumentation CR</text></g>
    <g class="node node--ok"><rect x="521" y="124" width="240" height="40" rx="8" /><text x="641" y="144">Collector service</text></g>
  </svg>
  <figcaption>Injection happens when the pod is created: existing pods need a restart</figcaption>
</figure>

## 1. Describe how to instrument

An `Instrumentation` resource holds the shared settings: where to send data, propagators, sampler, and per-language overrides.

```yaml
apiVersion: opentelemetry.io/v1alpha1
kind: Instrumentation
metadata:
  name: default
  namespace: shop
spec:
  exporter:
    endpoint: http://otel-collector.observability:4318
  propagators:
    - tracecontext
    - baggage
  sampler:
    type: parentbased_traceidratio
    argument: "0.1"
  python:
    env:
      - name: OTEL_PYTHON_DISABLED_INSTRUMENTATIONS
        value: "redis"
```

Mind the protocol per language: Python (and .NET, Java, Go) default to OTLP over **HTTP on 4318**; Node.js defaults to **gRPC on 4317**. Python cannot use gRPC here. Pick an endpoint the Collector receives on, or set the protocol in the language env block.

## 2. Opt in with an annotation

Instrumentation is opt-in per pod template (or per namespace):

```yaml
spec:
  template:
    metadata:
      annotations:
        instrumentation.opentelemetry.io/inject-python: "true"
```

| Annotation | Language |
|---|---|
| `inject-java`, `inject-nodejs`, `inject-python`, `inject-dotnet` | the agent for that runtime |
| `inject-go` | Go via an eBPF sidecar; needs the Go feature gate, the target executable path, and a privileged sidecar |
| `inject-sdk` | only the `OTEL_*` variables, no agent: for apps you instrument by hand |

Values: `"true"` (the `Instrumentation` named in the same namespace), `"name"`, `"namespace/name"`, or `"false"`. Put the annotation on the **pod template** (`spec.template.metadata.annotations`), not on the Deployment itself, or nothing is injected.

Multi-container pods instrument only the first container unless you list names in `instrumentation.opentelemetry.io/container-names`. For musl images (Alpine) add the `otel-python-platform: "musl"` or `otel-dotnet-auto-runtime: "linux-musl-x64"` annotation.

## 3. Check it worked

```
kubectl -n shop rollout restart deployment/checkout     # existing pods are not mutated
kubectl -n shop get pod -l app=checkout -o jsonpath='{.items[0].spec.initContainers[*].name}'
```

You should see an extra init container added by the Operator and `OTEL_*` variables on the app container. If nothing changed, check the annotation location, the namespace of the `Instrumentation`, and the webhook logs.

> **Note:** The Operator rewrites pods at admission, so a failing webhook (cert expired, Operator down) can block or silently skip pod creation depending on its failure policy. Treat it as critical infrastructure and watch it.

## The Collector resource

```yaml
apiVersion: opentelemetry.io/v1beta1
kind: OpenTelemetryCollector
metadata:
  name: otel
spec:
  mode: deployment        # deployment, daemonset, statefulset or sidecar
  config:
    receivers:
      otlp:
        protocols:
          http: {}
    exporters:
      debug: {}
    service:
      pipelines:
        traces:
          receivers: [otlp]
          exporters: [debug]
```

The `config` block is a normal Collector configuration; the Operator adds a Service named `<name>-collector`. Modes, the Target Allocator and Helm alternatives are in [Collector on Kubernetes]({{ site.baseurl }}{% link _obs/06-08-collector-on-kubernetes.md %}).

> **Key idea:** Install the Operator, define one `Instrumentation` per namespace, then annotate pod templates to opt in: you get agents and `OTEL_*` configuration without touching images, as long as you check protocol, container name and a restart.
