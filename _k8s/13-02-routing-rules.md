---
title: "Routing rules"
order: 2
level: ingress-gateway
summary: "Path types and matching, fanout, name-based hosts, wildcards, the default backend, resource backends and TLS termination in an Ingress."
topics: ["pathType", "host", "defaultBackend", "TLS"]
takeaways:
  - "Every path needs a `pathType`: `Exact`, `Prefix` (whole path elements) or `ImplementationSpecific`."
  - "With several matches the longest path wins, and `Exact` beats `Prefix` on a tie."
  - "A `*.` wildcard host stands for exactly one DNS label, so `*.example.com` does not match `a.shop.example.com`."
  - "`defaultBackend` takes unmatched requests, and an Ingress with no rules must have one."
  - "TLS needs a `kubernetes.io/tls` Secret in the same namespace, and TLS hosts must equal rule hosts."
---

## Path types

Every path needs a `pathType`; a path without one fails validation. There are three:

| `pathType` | Matches | Example |
|---|---|---|
| `Exact` | the URL path exactly, case-sensitive | `/foo` matches `/foo` but not `/foo/` |
| `Prefix` | whole path elements, split on `/`, case-sensitive | `/foo` matches `/foo`, `/foo/` and `/foo/bar` |
| `ImplementationSpecific` | whatever the IngressClass decides | a controller may treat it like `Prefix`, like `Exact`, or as a regular expression |

`Prefix` works element by element, not character by character, and a trailing slash on the rule or the request is ignored:

| Rule | Request | Match? |
|---|---|---|
| `Prefix /aaa/bbb` | `/aaa/bbb/ccc` | yes, a sub-path |
| `Prefix /aaa/bbb` | `/aaa/bbb/` | yes |
| `Prefix /aaa/bb` | `/aaa/bbb` | no, `bb` is not the element `bbb` |
| `Prefix /` | any path | yes, everything |
| `Exact /foo` | `/foo/` | no |

When several paths match one request, the **longest** matching path wins. If two are equally long, `Exact` beats `Prefix`.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 224" role="img" aria-label="A request for /api/orders is matched against three rules: Prefix slash, Prefix slash api and Exact slash api slash health. The longest matching path, slash api, wins and the request goes to the api Service. The rule Prefix slash also matches but is shorter.">
    <defs><marker id="ing2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 110H251" marker-end="url(#ing2-head)" />
    <path class="edge" d="M451 40H501" marker-end="url(#ing2-head)" />
    <path class="edge" d="M451 110H501" marker-end="url(#ing2-head)" />
    <path class="edge" d="M451 180H501" marker-end="url(#ing2-head)" />
    <g class="node node--proc"><rect x="1" y="85" width="170" height="50" rx="8" /><text x="86" y="110">/api/orders</text></g>
    <g class="node node--muted"><rect x="251" y="15" width="200" height="50" rx="8" /><text x="351" y="40">Prefix /</text></g>
    <g class="node node--ok"><rect x="251" y="85" width="200" height="50" rx="8" /><text x="351" y="110">Prefix /api</text></g>
    <g class="node node--muted"><rect x="251" y="155" width="200" height="50" rx="8" /><text x="351" y="180">Exact /api/health</text></g>
    <g class="node node--muted"><rect x="501" y="15" width="190" height="50" rx="8" /><text x="596" y="40">web: shorter</text></g>
    <g class="node node--ok"><rect x="501" y="85" width="190" height="50" rx="8" /><text x="596" y="110">api: chosen</text></g>
    <g class="node node--muted"><rect x="501" y="155" width="190" height="50" rx="8" /><text x="596" y="180">no match</text></g>
  </svg>
  <figcaption>Two rules match <code>/api/orders</code>; the longer prefix wins, and the exact rule does not match at all</figcaption>
</figure>

## Fanout and name-based hosts

Two common shapes use the same fields. **Fanout** sends different paths of one host to different Services. **Name-based virtual hosting** sends different host names, on the same address, to different Services. You can mix both in one Ingress:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: public
  rules:
  - host: shop.example.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api
            port:
              number: 8080
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
  - host: admin.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: admin
            port:
              name: http
```

A rule without `host` matches every request that reaches the controller's address, whatever its `Host` header. A common layout is host-specific rules plus one host-less rule as the catch-all.

### Wildcard hosts

A host may start with `*.`. The wildcard stands for exactly one DNS label:

| Rule host | Request `Host` | Match? |
|---|---|---|
| `*.example.com` | `shop.example.com` | yes |
| `*.example.com` | `a.shop.example.com` | no, two labels |
| `*.example.com` | `example.com` | no, no label at all |

## Default backend and resource backends

When no rule matches, the request goes to the **default backend**. You can set it in `spec.defaultBackend`, but it is usually a setting of the controller itself, not of your Ingress. If you leave it unset, what happens to unmatched requests depends on the controller. An Ingress with no `rules` must have a `defaultBackend`, and then it sends all traffic to that one Service. That is the Ingress way to expose a single Service.

A backend can also be a `resource`: a reference to another object in the **same namespace**, usually a custom resource such as a bucket of static files. `resource` and `service` are mutually exclusive in one backend.

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: assets
spec:
  ingressClassName: public
  defaultBackend:
    resource:
      apiGroup: storage.example.com
      kind: Bucket
      name: static-files
```

Only controllers that understand that kind can use it; a plain `service` backend works everywhere.

## TLS termination

An Ingress can terminate TLS: the proxy decrypts HTTPS and sends plain HTTP to the Pods. You give it a Secret of type `kubernetes.io/tls` with the keys `tls.crt` and `tls.key`, in the same namespace:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop-tls
spec:
  ingressClassName: public
  tls:
  - hosts:
    - shop.example.com
    secretName: shop-example-tls
  rules:
  - host: shop.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
```

| Rule | Detail |
|---|---|
| port | the Ingress API only knows one TLS port, 443 |
| several hosts | with a different `hosts` list per entry, the proxy picks the certificate with SNI (if the controller supports it) |
| names must match | every host in `tls` must equal a `host` in `rules`; the certificate must be valid for that name |
| catch-all rule | TLS does not work on a rule without a host, because one certificate cannot cover every possible name |

> **Note:** TLS support differs between controllers. Check yours before relying on a feature. The Secret object itself is explained in the ConfigMaps & Secrets section.

## Changing an Ingress

An Ingress is an ordinary object: edit it with `kubectl edit ingress shop` or apply a changed file with `kubectl apply -f`. The API server stores the change, the controller sees it and reconfigures the proxy. Load balancing algorithm, sticky sessions and health checks are not part of the Ingress API: the controller has its own settings, and Pod readiness probes decide which Pods receive traffic.

> **Key idea:** match on host first, then on the longest path (Exact beats Prefix); point each rule at a Service port, use `defaultBackend` for the leftovers, and list TLS hosts that exactly match the rule hosts.
