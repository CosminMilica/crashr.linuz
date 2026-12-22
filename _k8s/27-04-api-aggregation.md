---
title: "API aggregation"
order: 4
level: extending
summary: "The second way to add an API: register an APIService and let your own extension API server answer for it. How the aggregation layer works and how to choose between a CRD and an aggregated API."
topics: ["APIService", "aggregation layer", "extension API server", "metrics API"]
takeaways:
  - "The aggregation layer proxies a claimed `/apis/` path to your own extension server, registered with an `APIService`."
  - "Clients still talk only to the main API server, which authenticates and passes the caller's identity along."
  - "The metrics server behind `kubectl top` is the aggregated API you meet most often."
  - "A broken extension server shows as unavailable in `kubectl get apiservices`, and discovery must answer within five seconds."
  - "Choose a CRD unless you need custom storage, non-CRUD operations, or full control over versions."
---

## When a CRD is not enough

A CRD gives you a new kind, but every CRD is handled by the same generic code inside the API server: the storage is the cluster's datastore, the only extra operations are the ones the API server knows (status, scale), and the logic you add comes through webhooks. For most needs that is perfect.

When you need more control, you can write your **own API server** and make the main API server hand requests to it. This is the **aggregation layer**.

- It runs **inside** the kube-apiserver process and does nothing until you register something.
- You register an API with an **APIService** object. It claims a group and version, which means a URL path under `/apis/`.
- The aggregation layer then **proxies** every request below that path to the service named in the APIService.
- Clients still talk only to the main API server. Authentication happens there, and the request reaches your server with the caller's identity attached, so users and tools see one API.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="A client sends requests to the kube-apiserver. Requests for built-in resources and for CRDs are handled inside the API server and stored in etcd. Requests for a path claimed by an APIService are proxied by the aggregation layer to an extension API server running as a Pod behind a Service, which has its own storage.">
    <defs><marker id="agg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="95" width="140" height="60" rx="8" /><text x="80" y="120">client</text><text x="80" y="142">kubectl</text></g>
    <g class="node node--call"><rect x="220" y="75" width="220" height="100" rx="8" /><text x="330" y="105">kube-apiserver</text><text x="330" y="130">aggregation layer</text><text x="330" y="152">reads APIServices</text></g>
    <g class="node node--muted"><rect x="520" y="15" width="190" height="60" rx="8" /><text x="615" y="40">built-in + CRDs</text><text x="615" y="62">stored in etcd</text></g>
    <g class="node node--ok"><rect x="520" y="175" width="190" height="60" rx="8" /><text x="615" y="200">extension server</text><text x="615" y="222">own storage</text></g>
    <path class="edge" d="M150 125H218" marker-end="url(#agg-head)" />
    <path class="edge" d="M440 100L518 55" marker-end="url(#agg-head)" />
    <path class="edge" d="M440 150L518 195" marker-end="url(#agg-head)" />
    <text class="edge-label" x="186" y="115">request</text>
    <text class="edge-label" x="445" y="68">handled here</text>
    <text class="edge-label" x="445" y="185">proxied</text>
  </svg>
  <figcaption>The main API server answers for its own resources and forwards the paths that an APIService claims</figcaption>
</figure>

## Registering an API

The extension server usually runs as Pods in the cluster, behind an ordinary Service. The APIService points at that Service:

```yaml
apiVersion: apiregistration.k8s.io/v1
kind: APIService
metadata:
  name: v1alpha1.reports.example.com
spec:
  group: reports.example.com
  version: v1alpha1
  groupPriorityMinimum: 1000
  versionPriority: 15
  insecureSkipTLSVerify: true
  service:
    name: reports-api
    namespace: shop-system
    port: 443
```

| Field | Meaning |
|---|---|
| `metadata.name` | must be `<version>.<group>` |
| `group`, `version` | the API path being claimed: `/apis/reports.example.com/v1alpha1/...` |
| `service` | where to send the requests: a Service name, namespace and port |
| `caBundle` | the CA certificate used to check the extension server's TLS certificate |
| `insecureSkipTLSVerify` | skip that check; for experiments only, a real registration sets `caBundle` |
| `groupPriorityMinimum`, `versionPriority` | ordering hints for discovery when groups and versions compete |

`kubectl get apiservices` lists every registered API, built-in ones included, with a column that shows whether each is available. A broken extension server shows up there as unavailable, and clients that list all API groups wait on it.

> **Note:** the main API server expects the extension server to answer **discovery requests within five seconds**, so it needs a low-latency network path to the kube-apiserver.

You will meet this mechanism more often as a user than as an author. The **Metrics API**, which powers `kubectl top` and CPU-based autoscaling, is usually served by the metrics server through an APIService. Writing your own extension server means writing and building a Go (or other) program, publishing an image and running it, usually together with controllers. Libraries such as the apiserver-builder help with the skeleton.

## CRD or aggregated API?

| | **CRD** | **Aggregated API** |
|---|---|---|
| Programming | none for the type itself; your controller can use any language | you write, build and ship a server |
| Extra service to run | no, the API server does the work | yes, one more thing that can fail and needs upgrades |
| Fixes | arrive with normal Kubernetes upgrades | you track upstream and rebuild |
| Storage | the cluster datastore | the cluster datastore, or your own |
| Validation | OpenAPI schema, CEL, webhooks | any code |
| Operations other than CRUD (`logs`, `exec`-like subresources) | no (only `status` and `scale`) | yes |
| Strategic merge patch, protocol buffers | no | yes |
| Instance names | must be DNS subdomain names | no such constraint |
| Several API versions | supported; you may need conversion | you handle it |

Both give you the standard API features: HTTP CRUD, watch, discovery, JSON patch and merge patch, HTTPS, RBAC, finalizers, admission webhooks, display in `kubectl` and dashboards, client libraries and labels. Neither is a different kind of thing for the user: the new resources look the same.

Pick a CRD when:

- you have a handful of fields
- the resource is for use inside your company, or in a small open-source project

Think about an aggregated API when you need a different storage (a time-series database, say, or encryption for sensitive data), operations that are not create/read/update/delete, or full control over how versions are served. Most teams never need it.

> **Key idea:** the aggregation layer lets the main API server proxy a claimed API path (registered with an APIService) to your own extension server; it is more flexible than a CRD and costs a server to build and run, so use a CRD unless you need custom storage or non-CRUD operations.
