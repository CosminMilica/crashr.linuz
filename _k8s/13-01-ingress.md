---
title: "Ingress"
order: 1
level: ingress-gateway
summary: "What an Ingress is, why it needs a controller, a minimal manifest, and the fact that the API is frozen while Gateway API is the recommended successor."
topics: ["Ingress", "ingress controller", "HTTP routing", "frozen API"]
takeaways:
  - "One Ingress shares a single address across many HTTP(S) apps, routing by host name and path to Services."
  - "An Ingress only describes rules; with no Ingress controller installed, the object is stored and nothing happens."
  - "It handles HTTP and HTTPS only; other protocols still need a `NodePort` or `LoadBalancer` Service."
  - "The Ingress API is frozen: not removed, but no new fields, so extras live in non-portable controller annotations."
  - "The project recommends Gateway API for new clusters."
---

## One front door for many Services

A Service of type `LoadBalancer` gives one Service one external address. With ten web apps that means ten load balancers, ten bills and ten sets of TLS settings. Most of those apps speak HTTP, and HTTP carries what you need to share one address: a host name and a path.

An **Ingress** (`networking.k8s.io/v1`) is a set of HTTP and HTTPS routing rules: "requests for this host and path go to that Service". It only describes the rules. Another program, the **Ingress controller**, reads them and configures a real proxy or load balancer.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="A client sends an HTTP request to the load balancer address. The ingress controller's proxy matches host and path from the Ingress rules and forwards to the web Service or the api Service, which reach their Pods. The controller watches the Ingress object in the API server and keeps the proxy configuration in sync.">
    <defs><marker id="ing1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 70H201" marker-end="url(#ing1-head)" />
    <path class="edge" d="M381 55L471 35" marker-end="url(#ing1-head)" />
    <path class="edge" d="M381 85L471 105" marker-end="url(#ing1-head)" />
    <path class="edge" d="M611 35H651" marker-end="url(#ing1-head)" />
    <path class="edge" d="M611 105H651" marker-end="url(#ing1-head)" />
    <path class="edge" d="M291 120V150" marker-end="url(#ing1-head)" />
    <text class="edge-label" x="156" y="58">GET /api</text>
    <text class="edge-label" x="425" y="30">/</text>
    <text class="edge-label" x="425" y="116">/api</text>
    <text class="edge-label" x="460" y="172">watches rules</text>
    <g class="node node--muted"><rect x="1" y="45" width="110" height="50" rx="8" /><text x="56" y="70">client</text></g>
    <g class="node node--proc"><rect x="201" y="40" width="180" height="80" rx="8" /><text x="291" y="68">controller</text><text x="291" y="92">proxy</text></g>
    <g class="node node--proc"><rect x="471" y="10" width="140" height="50" rx="8" /><text x="541" y="35">web</text></g>
    <g class="node node--proc"><rect x="471" y="80" width="140" height="50" rx="8" /><text x="541" y="105">api</text></g>
    <g class="node node--muted"><rect x="651" y="10" width="106" height="50" rx="8" /><text x="704" y="35">Pods</text></g>
    <g class="node node--muted"><rect x="651" y="80" width="106" height="50" rx="8" /><text x="704" y="105">Pods</text></g>
    <g class="node node--call"><rect x="201" y="150" width="180" height="36" rx="8" /><text x="291" y="168">Ingress object</text></g>
  </svg>
  <figcaption>The Ingress holds the rules; the controller turns them into proxy configuration and the proxy does the routing</figcaption>
</figure>

## Nothing happens without a controller

Kubernetes ships the Ingress API but no program that acts on it. If you create an Ingress and no controller is installed, the object is stored and nothing else happens. Install at least one controller first (the next-but-one module compares the options), and read its documentation: controllers differ in the annotations they accept, the TLS features they support and what they do with unmatched requests.

An Ingress handles HTTP and HTTPS only. For other protocols or ports you still use a `NodePort` or `LoadBalancer` Service (see Service types in the Services section).

## A minimal Ingress

The story for this section: a shop with a `web` Service for pages and an `api` Service for JSON. Both exist already.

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
      - path: /
        pathType: Prefix
        backend:
          service:
            name: web
            port:
              number: 80
```

| Field | Meaning |
|---|---|
| `ingressClassName` | which IngressClass, and so which controller, implements this Ingress |
| `rules[].host` | optional; match the HTTP `Host` header. Without it the rule matches any request that reaches the address |
| `paths[].path` and `pathType` | which URL paths the rule covers; `pathType` is required |
| `backend.service` | the Service name and its port, by `number` or by `name` |

The name of an Ingress must be a valid DNS subdomain name. After the controller has done its work, `kubectl get ingress shop` shows the address it allocated. It can read `<pending>` for a minute or two while a cloud load balancer is created.

## Frozen, with a successor

The Kubernetes project recommends Gateway API instead of Ingress, and it says so on the Ingress pages. The Ingress API is **frozen**:

| What it means | What it does not mean |
|---|---|
| `networking.k8s.io/v1` Ingress is generally available and keeps the stability guarantees of GA APIs | it is not being removed: there are no plans to remove it |
| no further development: no new fields or features | it does not stop working, so existing Ingresses stay valid |

Anything beyond plain host and path routing (header matching, traffic weights, redirects) therefore lives in controller-specific **annotations**, which are not portable between controllers. Gateway API, covered later in this section, turns those into real fields. For a new cluster, prefer it. For an existing one, Ingress is still fine.

> **Key idea:** an Ingress is only a list of host and path rules for HTTP(S); an Ingress controller that you install does the actual routing, and the API itself is frozen in favour of Gateway API.
