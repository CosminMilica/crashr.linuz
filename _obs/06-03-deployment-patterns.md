---
title: "Deployment"
order: 3
level: collector
summary: "Where to run Collectors: no Collector, agent (DaemonSet or sidecar), gateway, and the two-tier layout with the load balancing exporter."
topics: ["agent", "gateway", "load balancing"]
takeaways:
  - "Start production with agents (per node or sidecar) that add Kubernetes metadata, forwarding to a gateway that applies policy."
  - "gRPC keeps one long connection, so put an L7 balancer in front of the gateway or use HTTP on 4318."
  - "Tail sampling and span metrics need all spans of a trace on one instance, so add a second tier."
  - "Tier 1 uses the `load_balancing` exporter with `routing_key: traceID` and a `dns` resolver on a headless Service."
  - "When the pod list changes some keys move, so traces in flight may be split once; run at least two tier 1 replicas."
---

## Four ways to place it

| Pattern | Shape | Good for | Watch out |
|---|---|---|---|
| **No Collector** | SDK exports straight to the backend | demos, a few services | every app owns retries, auth, redaction and backend credentials |
| **Agent** | one Collector next to the app: a DaemonSet (per node) or a sidecar (per pod) | host and pod metadata, local buffering, quick hand-off from the app | many small instances to configure and upgrade |
| **Gateway** | a shared Deployment behind one OTLP endpoint per cluster or region | central policy: redaction, routing, sampling, one place for backend credentials | needs its own scaling and an L7 load balancer |
| **Agent + gateway** | agents forward to the gateway | most production clusters | two configs to keep in step |

Start with the agent and gateway pair in production. Skipping the Collector is fine while you learn.

## Agent: enrich close to the source

The agent sees the pod IP of whoever connects, so it is the right place to add Kubernetes metadata. It then forwards to the gateway:

```yaml
processors:
  k8s_attributes:
    filter:
      node_from_env_var: KUBE_NODE_NAME

exporters:
  otlp_grpc:
    endpoint: otelcol-gateway.observability:4317
    sending_queue:
      batch: {}
```

DaemonSet or sidecar? A DaemonSet is cheap with many pods per node. A sidecar isolates one workload and balances gRPC well when there are few nodes, at the cost of one extra container per pod.

## Gateway: balance the load

gRPC keeps one long connection, so a plain L4 balancer sends every client to one replica. Put an L7 (gRPC-aware) balancer in front, such as a service mesh or a cloud load balancer, or use HTTP (port 4318). Scale stateless gateways by adding replicas.

## Two tiers when data must stay together

Some work needs **all spans of a trace**, or all samples of a service, on one instance: tail sampling and span metrics. Tier 1 runs the `load_balancing` exporter and picks a backend by hashing a key. Tier 2 runs the stateful processor.

<figure class="flow" style="--w: 745px">
  <svg viewBox="-2 -2 745 119" role="img" aria-label="Applications send OTLP to an agent Collector on their node. Agents forward to a first-tier gateway that runs the load balancing exporter. The gateway spreads traces by trace ID over several second-tier Collectors that run tail sampling, and those send to the backend.">
    <defs><marker id="o0603-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M90 64L140 64" marker-end="url(#o0603-arrow)" />
    <path class="edge" d="M240 64L290 64" marker-end="url(#o0603-arrow)" />
    <path class="edge" d="M450 64H480V22H510" marker-end="url(#o0603-arrow)" />
    <path class="edge" d="M450 64H480V92H510" marker-end="url(#o0603-arrow)" />
    <path class="edge" d="M610 22H630V57H650" marker-end="url(#o0603-arrow)" />
    <path class="edge" d="M610 92H630V57H650" marker-end="url(#o0603-arrow)" />
    <text class="edge-label" x="115" y="42">OTLP</text>
    <text class="edge-label" x="265" y="42">OTLP</text>
    <text class="edge-label" x="472" y="12">traceID</text>
    <g class="node node--muted"><rect x="0" y="30" width="90" height="68" rx="8" />
      <text x="45" y="53">apps</text>
      <text x="45" y="75">(SDK)</text>
    </g>
    <g class="node node--proc"><rect x="140" y="30" width="100" height="68" rx="8" />
      <text x="190" y="53">agent</text>
      <text x="190" y="75">per node</text>
    </g>
    <g class="node node--call"><rect x="290" y="30" width="160" height="68" rx="8" />
      <text x="370" y="53">tier 1</text>
      <text x="370" y="75">load_balancing</text>
    </g>
    <g class="node node--proc"><rect x="510" y="0" width="100" height="44" rx="8" />
      <text x="560" y="22">tier 2</text>
    </g>
    <g class="node node--proc"><rect x="510" y="70" width="100" height="44" rx="8" />
      <text x="560" y="92">tier 2</text>
    </g>
    <g class="node node--ok"><rect x="650" y="35" width="90" height="44" rx="8" />
      <text x="695" y="57">backend</text>
    </g>
  </svg>
  <figcaption>The two-tier layout: tier 1 routes by trace ID, tier 2 holds whole traces</figcaption>
</figure>

Tier 1 config. Point `dns` at a **headless** Service so it resolves to every tier 2 pod:

```yaml
exporters:
  load_balancing:
    routing_key: traceID
    protocol:
      otlp:
        tls:
          insecure: true
    resolver:
      dns:
        hostname: otelcol-sampler-headless.observability.svc.cluster.local
        port: "4317"
    sending_queue:
      enabled: true
      queue_size: 5000
```

| `routing_key` | Keeps together | Use for |
|---|---|---|
| `traceID` (default for traces) | one trace | tail sampling |
| `service` | one service | span metrics per service |
| `resource`, `metric`, `streamID` | metrics streams | stateful metric processing |

> **Note:** When the pod list changes, a share of the keys moves to another backend, so traces in flight may be split once. The exporter does not re-route on failure unless you enable its own queue and retry settings (shown above with `sending_queue`). Run at least two tier 1 replicas; they hash the same way, so they agree.

> **Key idea:** Use an agent per node to enrich and a gateway to apply policy; add a load-balanced second tier only when a processor needs a whole trace on one instance.
