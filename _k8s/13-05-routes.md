---
title: "Routes"
order: 5
level: ingress-gateway
summary: "HTTPRoute and GRPCRoute: parentRefs, hostnames, matches, backendRefs, the request flow through a Gateway, and when to choose Gateway API over Ingress."
topics: ["HTTPRoute", "GRPCRoute", "parentRefs", "backendRefs"]
takeaways:
  - "An `HTTPRoute` attaches to a Gateway with `parentRefs`, matches host, path, headers or method, and sends traffic to `backendRefs`."
  - "A rule with no `matches` matches everything, so it works as the catch-all."
  - "Header matches, weights and filters are real fields: a canary is just `weight: 90` and `weight: 10` on two backends."
  - "`GRPCRoute` matches a gRPC service and method instead of a URL path."
  - "Moving from Ingress is a conversion, not an upgrade: migrate one at a time and keep the old controller until the new one serves."
---

## HTTPRoute

A route holds the rules. It attaches to one or more Gateways with `parentRefs` and sends matching requests to backends. The shop's rules from the Ingress modules look like this:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop
  namespace: edge
spec:
  parentRefs:
  - name: shop-gateway
  hostnames:
  - "shop.example.com"
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
    backendRefs:
    - name: api
      port: 8080
  - backendRefs:
    - name: web
      port: 80
```

| Field | Purpose |
|---|---|
| `parentRefs` | the Gateway (and optionally a listener) this route wants to attach to |
| `hostnames` | host names the route applies to, matched against the `Host` header |
| `rules[].matches` | conditions: path, headers, query parameters, method |
| `rules[].backendRefs` | where matching requests go: a Service name and port |
| `rules[].filters` | optional changes to the request or response along the way, such as adding or removing a header |

A rule with no `matches` matches everything, so the second rule above is the catch-all. This route sits in the Gateway's namespace because the Gateway from the previous module accepts routes from its own namespace only.

Compare with Ingress: the path type is part of the `path` match (`PathPrefix`, `Exact`, or a regular expression where the implementation supports it), and several things that were annotations are ordinary fields. For example, a canary release is just weights on two backends, and a header match is part of `matches`:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: shop-canary
  namespace: edge
spec:
  parentRefs:
  - name: shop-gateway
  rules:
  - matches:
    - headers:
      - name: x-beta
        value: "1"
    backendRefs:
    - name: web-v2
      port: 80
  - backendRefs:
    - name: web
      port: 80
      weight: 90
    - name: web-v2
      port: 80
      weight: 10
```

## GRPCRoute

`GRPCRoute` is the same idea for gRPC. A Gateway that supports it must serve HTTP/2 without an upgrade from HTTP/1, so gRPC traffic flows. Rules can match a gRPC service and method instead of a URL path:

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: GRPCRoute
metadata:
  name: users
  namespace: edge
spec:
  parentRefs:
  - name: shop-gateway
  hostnames:
  - "svc.example.com"
  rules:
  - matches:
    - method:
        service: com.example.User
        method: Login
    backendRefs:
    - name: users
      port: 50051
```

Only calls to the `Login` method of `com.example.User` on `svc.example.com` match this route; other methods are not matched by it.

## Request flow

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 134" role="img" aria-label="A client resolves the host name to the Gateway address and sends the request. The proxy behind the Gateway uses the Host header to find the configuration built from the Gateway and its attached HTTPRoute, matches path and headers, optionally modifies the request with filters, and forwards it to a backend Service.">
    <defs><marker id="rt5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 50H141" marker-end="url(#rt5-head)" />
    <path class="edge" d="M271 50H311" marker-end="url(#rt5-head)" />
    <path class="edge" d="M441 50H481" marker-end="url(#rt5-head)" />
    <path class="edge" d="M611 50H651" marker-end="url(#rt5-head)" />
    <g class="node node--muted"><rect x="1" y="25" width="100" height="50" rx="8" /><text x="51" y="50">client</text></g>
    <g class="node node--proc"><rect x="141" y="25" width="130" height="50" rx="8" /><text x="206" y="50">Gateway</text></g>
    <g class="node node--call"><rect x="311" y="25" width="130" height="50" rx="8" /><text x="376" y="50">match</text></g>
    <g class="node node--call"><rect x="481" y="25" width="130" height="50" rx="8" /><text x="546" y="50">filters</text></g>
    <g class="node node--ok"><rect x="651" y="25" width="100" height="50" rx="8" /><text x="701" y="50">backend</text></g>
    <text class="edge-label" x="206" y="102">Host header</text>
    <text class="edge-label" x="376" y="102">path, headers</text>
    <text class="edge-label" x="546" y="102">optional</text>
  </svg>
  <figcaption>DNS leads the client to the Gateway address; the proxy picks the route by Host, matches, optionally rewrites, and forwards</figcaption>
</figure>

1. The client resolves the host name and learns the Gateway's address.
2. The proxy behind the Gateway uses the `Host` header to find the configuration built from the Gateway and its attached routes.
3. It matches the rule on path, headers and so on.
4. Optionally it modifies the request (add or remove headers) with the rule's filters.
5. It forwards the request to one or more backends.

## Ingress or Gateway API?

| | Ingress | Gateway API |
|---|---|---|
| Status | GA, frozen: no new features | actively developed; four stable kinds |
| Where it lives | built into the API server | CRDs plus an implementation you install |
| Who owns what | one object for everything | split by role: class, Gateway, routes |
| Advanced routing | controller annotations | fields: weights, header matches, filters |
| Protocols | HTTP and HTTPS | HTTP and gRPC (an HTTPRoute and a GRPCRoute kind) |
| Portability | annotations differ per controller | the same fields everywhere, tested by conformance suites |

Conformance defines what an implementation must support, in release channels and support levels, and the project runs tests to check it. Check your implementation's conformance report for the features you need.

> **Note:** moving from Ingress is a conversion, not an upgrade. Migrate Ingresses one at a time, test each route set, and keep the old controller until the new one serves the traffic.

> **Key idea:** a route says "for these hosts and matches, send traffic to these Services" and attaches to a Gateway through `parentRefs`; headers, weights and filters are fields, so new clusters should reach for Gateway API first.
