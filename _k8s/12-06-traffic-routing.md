---
title: "Traffic routing"
order: 6
level: services
summary: "Choosing which endpoints get traffic: internal and external traffic policy, trafficDistribution, the legacy topology-mode annotation and session affinity, and how strict rules differ from preferences."
topics: ["internalTrafficPolicy", "externalTrafficPolicy", "trafficDistribution", "sessionAffinity"]
takeaways:
  - "A traffic policy is a strict rule that drops traffic if no endpoint fits; `trafficDistribution` is a preference that falls back."
  - "`internalTrafficPolicy: Local` keeps traffic on the client node, so it fits a node-level agent behind a DaemonSet."
  - "`externalTrafficPolicy: Local` keeps the client source IP and skips the extra hop, but nodes without local endpoints drop traffic."
  - "`trafficDistribution` takes `PreferSameZone` or `PreferSameNode`; a zone preference can overload a zone."
  - "`sessionAffinity: ClientIP` sticks by source IP only, so many users behind one NAT share a Pod."
---

## Strict rules and soft preferences

By default a Service sends each new connection to any ready endpoint, anywhere in the cluster. That is simple but not always what you want. A request that crosses an availability zone adds latency and, on most clouds, costs money. A request that crosses to another node is slower than one that stays on the node.

Kubernetes has two kinds of control, and the difference matters:

| Kind | Fields | If no endpoint matches |
|---|---|---|
| **Traffic policy**: a strict rule | `internalTrafficPolicy`, `externalTrafficPolicy` | the traffic is **dropped** |
| **Traffic distribution**: a preference | `trafficDistribution`, the topology-mode annotation | the traffic goes to **other** endpoints |

Use a policy when the rule is a requirement (keep client addresses, never leave the node). Use a distribution when it is an optimisation, and you still want the Service to work if the near endpoints are gone.

## internalTrafficPolicy

This field acts on traffic that starts **inside** the cluster and goes to the cluster IP. `Cluster` (the default) means all endpoints. `Local` means only endpoints on **the same node as the client Pod**.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: log-agent
  namespace: shop
spec:
  selector:
    app: log-agent
  ports:
    - protocol: TCP
      port: 5140
      targetPort: 5140
  internalTrafficPolicy: Local
```

This fits a node-level agent that runs on every node (a log collector, a metrics agent): each Pod talks to the agent on its own node and the traffic never crosses the network. The kube-proxy simply filters the endpoint list down to the node-local ones.

> **Note:** on a node that has no endpoint of the Service, the Service behaves as if it had none for Pods on that node, even when other nodes have endpoints. The connection fails. Only use `Local` when an endpoint exists on every node where clients run, for example because a DaemonSet backs the Service.

## externalTrafficPolicy

This one acts on traffic that arrives from **outside**, on a node port, an external IP or a load balancer address.

| Value | Behaviour | Trade-off |
|---|---|---|
| `Cluster` (default) | any node accepts the traffic and may forward it to an endpoint on any other node | spreads load evenly, but the extra hop hides the client's source IP (the node rewrites it) |
| `Local` | a node only delivers to endpoints **on that node**, and keeps the client's source IP | no extra hop and the real client address; a node without local endpoints drops the traffic, and the spread across Pods follows the spread across nodes |

With `Local` the external load balancer must know which nodes have endpoints. For `type: LoadBalancer` Kubernetes allocates `spec.healthCheckNodePort` for that: the load balancer checks that port and sends traffic only to nodes that answer as having a local endpoint. You can set the port yourself, but only on a Service that needs it, and it cannot be changed afterwards.

Traffic sent from **inside** the cluster to an external IP or load balancer IP always gets `Cluster` behaviour.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 234" role="img" aria-label="Two nodes receive external traffic. Node A runs one api Pod and node B runs none. With externalTrafficPolicy Cluster, a request that arrives at node B is forwarded to the Pod on node A, with the client address rewritten. With externalTrafficPolicy Local, a request that arrives at node B is dropped, and a request at node A goes to its own Pod with the client address kept.">
    <defs><marker id="svc6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="200" y="14">Cluster</text>
    <text class="edge-label" x="545" y="14">Local</text>
    <rect class="band" x="1" y="26" width="360" height="196" rx="10" />
    <rect class="band" x="376" y="26" width="360" height="196" rx="10" />
    <g class="node node--call"><rect x="20" y="130" width="130" height="44" rx="8" /><text x="85" y="152">node B</text></g>
    <g class="node node--call"><rect x="210" y="46" width="130" height="44" rx="8" /><text x="275" y="68">node A</text></g>
    <g class="node node--ok"><rect x="210" y="150" width="130" height="44" rx="8" /><text x="275" y="172">api Pod</text></g>
    <path class="edge" d="M150 142L208 74" marker-end="url(#svc6-head)" />
    <path class="edge" d="M275 92V148" marker-end="url(#svc6-head)" />
    <text class="edge-label" x="95" y="112">hop, IP changed</text>
    <g class="node node--call"><rect x="395" y="130" width="130" height="44" rx="8" /><text x="460" y="152">node B</text></g>
    <text class="edge-label" x="460" y="198">dropped</text>
    <g class="node node--call"><rect x="585" y="46" width="130" height="44" rx="8" /><text x="650" y="68">node A</text></g>
    <g class="node node--ok"><rect x="585" y="150" width="130" height="44" rx="8" /><text x="650" y="172">api Pod</text></g>
    <path class="edge" d="M650 92V148" marker-end="url(#svc6-head)" />
    <text class="edge-label" x="585" y="120">source IP kept</text>
  </svg>
  <figcaption>With Local, a node without endpoints drops external traffic, so the load balancer must avoid it</figcaption>
</figure>

## trafficDistribution

`spec.trafficDistribution` is the soft preference. It was introduced in v1.30 and is stable (the `ServiceTrafficDistribution` gate has been locked on since v1.33). The values are:

| Value | Prefers endpoints |
|---|---|
| `PreferSameZone` | in the **same zone** as the client |
| `PreferSameNode` | on the **same node** as the client (stable, gate `PreferSameTrafficDistribution`, since v1.35) |
| `PreferClose` | deprecated alias for `PreferSameZone`, less clear about its meaning |

If the field is unset, the implementation uses its default routing. Even with a preference set, a client with no matching endpoint nearby is sent elsewhere, so the Service stays usable.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: shop
spec:
  selector:
    app: api
  ports:
    - port: 80
      targetPort: 8080
  trafficDistribution: PreferSameZone
```

How it works: the EndpointSlice controller looks at the zone and node of each endpoint and writes **hints** into the slice (`hints.forZones`, `hints.forNodes`). The service proxy reads those hints and favours the matching endpoints. The zone comes from the Node label `topology.kubernetes.io/zone`; the Pods and nodes need to be spread over the zones for the preference to be useful.

> **Note:** a preference for the same zone can overload a zone. If most clients live in one zone, its endpoints take most of the traffic, and an autoscaler may not notice. Spread clients and endpoints evenly, or leave the field unset.

### The legacy annotation

Before the field there was the annotation `service.kubernetes.io/topology-mode: Auto` (the only supported value). It still works, and if it is set it **wins** over `trafficDistribution`. The controller shares endpoints out to zones in proportion to each zone's allocatable CPU. It has several limits: it needs roughly three or more endpoints per zone or it sets no hints, it assumes traffic follows CPU capacity, it can interact badly with autoscaling, no hints are set at all if any node lacks a zone label or an allocatable CPU value, and while zones change the proxy may route across all zones. For new Services use `trafficDistribution`.

## Session affinity

Sometimes the same client should keep reaching the same Pod, for example for an application that holds a session in memory. Set `sessionAffinity: ClientIP` and the proxy sends all connections from one client IP address to one Pod. The default is `None`.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 8080
  sessionAffinity: ClientIP
  sessionAffinityConfig:
    clientIP:
      timeoutSeconds: 3600
```

The stickiness lasts for `timeoutSeconds` of inactivity: the default is 10800 (three hours) and the maximum is 86400 (one day). It is based on the **source IP only**, so many users behind one NAT or proxy all land on the same Pod, and with `externalTrafficPolicy: Cluster` the source IP seen by the proxy may be a node's address. Fixing the state in the application (or an external session store) is better than relying on affinity.

## Which one?

| You want | Use |
|---|---|
| node-local agents to talk to the agent on their own node | `internalTrafficPolicy: Local` |
| the client's real IP at the Pod, no extra hop | `externalTrafficPolicy: Local` (with a load balancer that checks `healthCheckNodePort`) |
| less cross-zone traffic and cost | `trafficDistribution: PreferSameZone` |
| to stay on the node when possible | `trafficDistribution: PreferSameNode` |
| the same client on the same Pod | `sessionAffinity: ClientIP` |

> **Key idea:** a traffic policy is a strict rule that drops traffic when no endpoint fits, while `trafficDistribution` is only a preference that falls back to other endpoints; choose strictness only when you can guarantee an endpoint where the clients are.
