---
title: "Gateway API"
order: 4
level: ingress-gateway
summary: "Gateway API as the successor to Ingress: the design goals, the add-on model with CRDs, and the GatewayClass, Gateway and Route kinds with their roles."
topics: ["Gateway API", "GatewayClass", "Gateway", "listeners"]
takeaways:
  - "Gateway API splits what Ingress crams into one object, so infra provider, cluster operator and app developer each own a part."
  - "It is a set of CRDs in `gateway.networking.k8s.io`: install them and an implementation, as nothing works without a controller."
  - "`GatewayClass` names the controller, `Gateway` is the listening infrastructure, and routes hold the rules."
  - "Each Gateway listener opens one port and protocol, and `allowedRoutes` decides which routes may attach."
  - "By default a Gateway accepts routes only from its own namespace."
---

## Why a second API

Ingress squeezes everything into one object: the load balancer, its TLS, the routes and the class. Anything it cannot say goes into annotations. That is awkward when the cluster operator owns the load balancer and each application team owns its own routes.

**Gateway API** is the project's answer. It is a family of API kinds that describe both the traffic-handling infrastructure and the routing rules, split into several objects so that different people can own different parts. Four principles shaped it:

| Principle | What it means |
|---|---|
| Role-oriented | kinds follow organisational roles: an infrastructure provider, a cluster operator and an application developer each own different objects |
| Portable | the API is the same across the many implementations |
| Expressive | header matching, traffic weights and other things Ingress did only through annotations are real fields |
| Extensible | custom resources can be linked in at several layers |

## An add-on, not a built-in

Unlike Ingress, Gateway API is not part of the Kubernetes API server. Its kinds are **custom resources** in the API group `gateway.networking.k8s.io`. To use it you:

1. install the Gateway API CRDs (or let your chosen implementation install them);
2. install an implementation: a controller that supports Gateway API, from the project's list of implementations;
3. create the objects.

Like Ingress, creating the objects does nothing without an implementation. Gateway API is **not** a replacement you get by upgrading: it has no `Ingress` kind, so moving from Ingress is a one-time conversion of each Ingress into Gateway and route objects. The Gateway API project has a migration guide for that.

## Four stable kinds

| Kind | Describes | Usually owned by |
|---|---|---|
| `GatewayClass` | a set of gateways with common configuration, managed by one controller | infrastructure provider |
| `Gateway` | one instance of traffic-handling infrastructure: a load balancer or proxy and the ports it listens on | cluster operator |
| `HTTPRoute` | HTTP rules that map a Gateway listener to backends, usually Services | application developer |
| `GRPCRoute` | the same for gRPC | application developer |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="Three layers. A GatewayClass, owned by the infrastructure provider, names a controller. A Gateway, owned by the cluster operator, refers to exactly one GatewayClass by name. An HTTPRoute, owned by the application developer, attaches to a Gateway with parentRefs and sends traffic to a Service with backendRefs.">
    <defs><marker id="gw4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M281 55H181" marker-end="url(#gw4-head)" />
    <path class="edge" d="M531 55H411" marker-end="url(#gw4-head)" />
    <path class="edge" d="M631 95V135" marker-end="url(#gw4-head)" />
    <text class="edge-label" x="231" y="43">class</text>
    <text class="edge-label" x="471" y="43">parentRefs</text>
    <text class="edge-label" x="700" y="120">backendRefs</text>
    <g class="node node--call"><rect x="1" y="25" width="180" height="70" rx="8" /><text x="91" y="52">GatewayClass</text><text x="91" y="76">provider</text></g>
    <g class="node node--proc"><rect x="281" y="25" width="130" height="70" rx="8" /><text x="346" y="52">Gateway</text><text x="346" y="76">operator</text></g>
    <g class="node node--proc"><rect x="531" y="25" width="200" height="70" rx="8" /><text x="631" y="52">HTTPRoute</text><text x="631" y="76">developer</text></g>
    <g class="node node--muted"><rect x="531" y="135" width="200" height="50" rx="8" /><text x="631" y="160">Service</text></g>
  </svg>
  <figcaption>A Gateway belongs to one class; routes attach to a Gateway and point at Services</figcaption>
</figure>

A Gateway can also say which routes may attach to its listeners, so trust runs in both directions: a route names the Gateway it wants, and the Gateway decides whether to accept it.

## GatewayClass

Like an IngressClass, a GatewayClass names the controller that manages its gateways:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: public
spec:
  controllerName: example.com/gateway-controller
```

A Gateway must refer to exactly one GatewayClass, and so is managed by that class's controller.

## Gateway

A Gateway is a network endpoint that can filter, balance and split traffic for backends such as Services. It may stand for a cloud load balancer or for a proxy running in the cluster. Each **listener** opens one port and protocol:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: shop-gateway
  namespace: edge
spec:
  gatewayClassName: public
  listeners:
  - name: http
    protocol: HTTP
    port: 80
    hostname: "shop.example.com"
    allowedRoutes:
      namespaces:
        from: Same
```

| Field | Purpose |
|---|---|
| `gatewayClassName` | the class, and so the controller, that implements this Gateway |
| `listeners[].name`, `port`, `protocol` | what the gateway accepts: for example `HTTP` on port 80 |
| `listeners[].hostname` | optional: only handle this host name |
| `listeners[].allowedRoutes` | which routes may attach: by default only from the Gateway's own namespace |
| `addresses` | optional; if you leave it out, the controller assigns an address or host name |

> **Note:** by default a Gateway accepts routes from its own namespace only. To let application teams attach routes from their own namespaces, set `allowedRoutes.namespaces.from` to a wider choice. HTTPS and TLS listeners follow the same shape with a certificate reference; see the Gateway API project's TLS guide.

> **Key idea:** Gateway API splits what Ingress puts in one object: a GatewayClass names the controller, a Gateway is the listening infrastructure, and routes (next module) hold the rules; it is a set of CRDs you install together with an implementation.
