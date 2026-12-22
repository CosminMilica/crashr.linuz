---
title: "EndpointSlices"
order: 3
level: services
summary: "The objects that list the Pods behind a Service: conditions, topology, who manages them, Services without a selector and the deprecated Endpoints API."
topics: ["EndpointSlice", "conditions", "selectorless Service", "Endpoints"]
takeaways:
  - "Proxies route from EndpointSlices, not from selectors; the control plane keeps one slice list per selector Service."
  - "Each endpoint has `serving`, `terminating` and `ready` conditions; if all terminate, proxies may still use the serving ones."
  - "A slice holds at most 100 endpoints by default and is not rebalanced, so clients must read all slices and remove duplicates."
  - "A Service without a selector gets no slices: you write them, linked by the label `kubernetes.io/service-name`."
  - "The Endpoints API is deprecated since v1.33; write EndpointSlices directly."
---

## The list behind the name

A Service holds a selector, but the proxies on the nodes do not evaluate selectors. They read a separate object: the **EndpointSlice**. For every Service that has a selector, the control plane (the EndpointSlice controller) keeps EndpointSlices that list the address of each matching Pod, with its state. The service proxy watches them, and that is its source of truth for routing.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="The Service and its Pods feed the EndpointSlice controller in the control plane. The controller writes EndpointSlices, owned by the Service and linked by the kubernetes.io/service-name label. The kube-proxy on every node watches the EndpointSlices and programs the node's routing rules.">
    <defs><marker id="svc3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="20" width="130" height="44" rx="8" /><text x="70" y="42">Service</text></g>
    <g class="node node--proc"><rect x="5" y="120" width="130" height="44" rx="8" /><text x="70" y="142">ready Pods</text></g>
    <g class="node node--call"><rect x="185" y="70" width="150" height="50" rx="8" /><text x="260" y="88">EndpointSlice</text><text x="260" y="106">controller</text></g>
    <g class="node node--ok"><rect x="415" y="70" width="140" height="50" rx="8" /><text x="485" y="95">EndpointSlice</text></g>
    <g class="node node--muted"><rect x="625" y="70" width="125" height="50" rx="8" /><text x="687" y="88">kube-proxy</text><text x="687" y="106">per node</text></g>
    <path class="edge" d="M135 45L183 85" marker-end="url(#svc3-head)" />
    <path class="edge" d="M135 140L183 105" marker-end="url(#svc3-head)" />
    <path class="edge" d="M335 95H413" marker-end="url(#svc3-head)" />
    <path class="edge" d="M555 95H623" marker-end="url(#svc3-head)" />
    <text class="edge-label" x="374" y="84">writes</text>
    <text class="edge-label" x="589" y="84">watches</text>
  </svg>
  <figcaption>The controller turns selector plus Pods into EndpointSlices; every node's proxy turns EndpointSlices into routing rules</figcaption>
</figure>

An EndpointSlice looks like this:

```yaml
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: api-abc12
  namespace: shop
  labels:
    kubernetes.io/service-name: api
addressType: IPv4
ports:
  - name: http
    protocol: TCP
    port: 8080
endpoints:
  - addresses:
      - "10.1.2.3"
    conditions:
      ready: true
    nodeName: node-1
    zone: us-west2-a
```

You can list the slices of a Service with its label:

```
$ kubectl get endpointslices -n shop -l kubernetes.io/service-name=api
```

| Field | Meaning |
|---|---|
| `addressType` | `IPv4` or `IPv6`; one slice holds only one family |
| `ports` | the target ports; they apply to **every** endpoint in this slice |
| `endpoints[].addresses` | the Pod IP (one entry) |
| `endpoints[].conditions` | the state of the endpoint (below) |
| `endpoints[].nodeName`, `zone` | where it runs; used for topology-aware routing |
| `endpoints[].hostname` | optional DNS host name, used by headless Services |

The control plane groups endpoints into a slice by unique combination of IP family, protocol, port number and Service. When Pods use a **named** target port that maps to different numbers on different Pods, the Service needs several slices, one per distinct port number.

## Conditions

Each endpoint carries three conditions:

| Condition | True when | Notes |
|---|---|---|
| `serving` | the endpoint can answer requests | for a Pod, the same as its `Ready` condition |
| `terminating` | the Pod has been deleted (it has a deletion time) | usually set before its containers have exited |
| `ready` | `serving` and not `terminating` | always true if the Service sets `publishNotReadyAddresses: true` |

Proxies normally ignore terminating endpoints, with one exception: if **all** endpoints of a Service are terminating, they may still send traffic to those that are `serving`. That keeps a rolling update from dropping traffic while the last old Pods drain. (The shutdown sequence itself is in the Pod lifecycle section.)

## Size and ownership

- A slice holds at most **100 endpoints** by default. The `--max-endpoints-per-slice` flag of kube-controller-manager changes it, up to 1000. A Service with 250 Pods needs three slices.
- The control plane fills slices as full as it can but does **not** rebalance them. It prefers to create one new slice rather than touch several existing ones, because every change to a slice goes to every node. So slices may be half empty, and an endpoint can briefly appear in two slices.
- Therefore a client that reads EndpointSlices must read **all** slices of the Service and remove duplicates; it must not take the first slice only.
- A slice is **owned** by its Service (an owner reference; deleting the Service deletes the slices) and linked to it by the label `kubernetes.io/service-name`.
- The label `endpointslice.kubernetes.io/managed-by` says who manages the slice. The built-in controller uses `endpointslice-controller.k8s.io`. Anyone else who writes slices, such as a service mesh or your own tool, sets a different value so the two do not fight. Do not use the reserved value `controller`.

## Services without a selector

When a Service has no selector, nothing creates EndpointSlices for it. You write them yourself, which lets a Service point at things that are not Pods: a database outside the cluster, a Service in another namespace or cluster, or a backend you are migrating in.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: legacy-db
  namespace: shop
spec:
  ports:
    - name: mysql
      protocol: TCP
      port: 3306
      targetPort: 3306
---
apiVersion: discovery.k8s.io/v1
kind: EndpointSlice
metadata:
  name: legacy-db-1
  namespace: shop
  labels:
    kubernetes.io/service-name: legacy-db
    endpointslice.kubernetes.io/managed-by: platform-team
addressType: IPv4
ports:
  - name: mysql
    protocol: TCP
    port: 3306
endpoints:
  - addresses:
      - "10.1.2.3"
  - addresses:
      - "10.4.5.6"
```

The slice may have any name (by habit, the Service name as a prefix), but the `kubernetes.io/service-name` label is what ties it to the Service, and the port `name` must match the Service's port name. Clients use `legacy-db` like any other Service and connections go to the two addresses.

Limits for such addresses: they must not be loopback (`127.0.0.0/8`, `::1`) or link-local (`169.254.0.0/16`, `224.0.0.0/24`, `fe80::/64`), and they cannot be the cluster IP of another Service, because kube-proxy cannot use a virtual IP as a destination.

> **Note:** the API server refuses to proxy to endpoints that are not Pods. So `kubectl port-forward service/legacy-db ...` fails for a selectorless Service. This stops the API server from being used to reach addresses the caller may not be allowed to reach.

## The old Endpoints API

Before EndpointSlices there was the **Endpoints** object, one per Service. It is **deprecated since v1.33**. It cannot describe dual-stack Services, it lacks the fields newer features need (such as `trafficDistribution`), and when a Service has more than 1000 backends it is cut to 1000 and gets the annotation `endpoints.kubernetes.io/over-capacity: truncated`. EndpointSlices have no such limit, because there can be many of them.

For compatibility the control plane still **mirrors** Endpoints objects that you write into EndpointSlices (also deprecated since v1.33). It skips Endpoints with the label `endpointslice.kubernetes.io/skip-mirror: "true"`, Endpoints with a `control-plane.alpha.kubernetes.io/leader` annotation, Endpoints whose Service does not exist and Endpoints of a Service that has a selector. For new work, write EndpointSlices directly.

> **Key idea:** a Service names a set of Pods, but the EndpointSlices hold the actual addresses and their conditions; the control plane maintains them for selector Services, and for a Service without a selector you write them yourself.
