---
title: "Headless Services"
order: 5
level: services
summary: "Services with clusterIP None: DNS that returns the Pod addresses themselves, stable per-Pod names through hostname and subdomain, and publishNotReadyAddresses for peer discovery."
topics: ["clusterIP: None", "headless", "subdomain", "publishNotReadyAddresses"]
takeaways:
  - "`clusterIP: None` makes a Service pure DNS: no virtual IP, no proxying, and DNS returns the individual Pod IPs."
  - "Use it when the client must pick the Pod: a database primary, cluster peers or a client doing its own load balancing."
  - "`hostname` plus `subdomain` and a headless Service of the same name give a Pod a stable name like `primary.db.shop.svc...`."
  - "A StatefulSet sets `hostname` and `subdomain` for you from `serviceName`, which gives `db-0.db`."
  - "`publishNotReadyAddresses: true` lists Pods before they are ready for peer discovery; keep a normal Service for clients."
---

## When one address is the wrong answer

A normal Service hides its Pods behind one virtual IP and picks a backend for you. That is wrong when the client must choose the Pod itself, or must reach one particular Pod:

- a database client that must talk to the primary, not any replica;
- cluster members (a message broker, a search cluster) that find each other and talk to each peer by name;
- a client with its own load balancing, for example a gRPC client that keeps a connection to each backend.

For these you create a **headless Service**: a Service with `clusterIP: None`. The string `None` is special: it is not the same as leaving the field out.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: db
  namespace: shop
spec:
  clusterIP: None
  selector:
    app: db
  ports:
    - name: sql
      port: 5432
      targetPort: 5432
```

No cluster IP is allocated, and kube-proxy ignores the Service: there is no virtual IP, no load balancing and no proxying. The Service only publishes names.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 230" role="img" aria-label="Two DNS lookups compared. For a normal Service named api, DNS answers with one record, the cluster IP, and the proxy picks a Pod. For a headless Service named db, DNS answers with three records, one per Pod address, and the client picks one itself.">
    <defs><marker id="svc5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="190" y="16">normal Service</text>
    <text class="edge-label" x="570" y="16">headless Service</text>
    <g class="node node--proc"><rect x="5" y="50" width="120" height="44" rx="8" /><text x="65" y="72">client</text></g>
    <g class="node node--call"><rect x="190" y="50" width="170" height="44" rx="8" /><text x="275" y="72">api : 1 record</text></g>
    <g class="node node--ok"><rect x="190" y="130" width="170" height="44" rx="8" /><text x="275" y="152">cluster IP</text></g>
    <path class="edge" d="M125 72H188" marker-end="url(#svc5-head)" />
    <path class="edge" d="M275 96V128" marker-end="url(#svc5-head)" />
    <text class="edge-label" x="330" y="116">one IP</text>
    <text class="edge-label" x="275" y="205">the proxy picks a Pod</text>
    <g class="node node--proc"><rect x="400" y="50" width="120" height="44" rx="8" /><text x="460" y="72">client</text></g>
    <g class="node node--call"><rect x="570" y="50" width="185" height="44" rx="8" /><text x="662" y="72">db : 3 records</text></g>
    <g class="node node--ok"><rect x="570" y="115" width="185" height="30" rx="8" /><text x="662" y="130">10.1.2.3 (Pod)</text></g>
    <g class="node node--ok"><rect x="570" y="150" width="185" height="30" rx="8" /><text x="662" y="165">10.1.2.4 (Pod)</text></g>
    <g class="node node--ok"><rect x="570" y="185" width="185" height="30" rx="8" /><text x="662" y="200">10.1.3.9 (Pod)</text></g>
    <path class="edge" d="M520 72H568" marker-end="url(#svc5-head)" />
    <path class="edge" d="M662 96V113" marker-end="url(#svc5-head)" />
    <text class="edge-label" x="455" y="140">the client picks</text>
  </svg>
  <figcaption>A normal Service answers with one virtual IP; a headless Service answers with the Pod addresses</figcaption>
</figure>

## What DNS returns

| Headless Service | The control plane | DNS answers with |
|---|---|---|
| **with a selector** | creates EndpointSlices for the matching Pods | A / AAAA records for every ready Pod IP (a client should use them all, or round-robin) |
| **without a selector** | creates nothing; you may add your own EndpointSlices | A / AAAA records for every ready endpoint, or a CNAME if it is of type `ExternalName` |

SRV records for named ports work too. For a headless Service one SRV query returns **one answer per Pod**, each with the Pod's own host name.

When a headless Service has no selector, its `port` must equal its `targetPort`.

> **Note:** the DNS answer is a snapshot. A client that resolves once and keeps the list will not see Pods that come and go. Re-resolve regularly (mind the DNS record's TTL and your client library's caching), or watch the EndpointSlices through the API.

## A stable name for each Pod

Pod names from a Deployment change on every replacement, so they are no use as addresses. A Pod can get a stable name through two fields, `spec.hostname` and `spec.subdomain`, together with a headless Service **in the same namespace whose name equals the subdomain**:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: db
  namespace: shop
spec:
  clusterIP: None
  selector:
    app: db
  ports:
    - name: sql
      port: 5432
---
apiVersion: v1
kind: Pod
metadata:
  name: db-primary
  namespace: shop
  labels:
    app: db
spec:
  hostname: primary
  subdomain: db
  containers:
    - name: db
      image: postgres:17
      env:
        - name: POSTGRES_PASSWORD
          value: example-only
      ports:
        - containerPort: 5432
```

The cluster DNS now serves an address record for `primary.db.shop.svc.cluster.local`, pointing at that Pod's IP, and the Service name `db.shop.svc.cluster.local` returns all Pod IPs. The hostname field alone, or the subdomain alone, is not enough to get a per-Pod record: with only a subdomain you get just the Service record.

| You set | Records you get |
|---|---|
| `hostname` and `subdomain` plus a matching headless Service | Service name (all Pod IPs) and `hostname.subdomain.ns.svc.domain` |
| only `subdomain` | the Service name only |
| neither | the Service name only |

In practice you rarely write this by hand: a StatefulSet sets `hostname` and `subdomain` for each of its Pods from its `serviceName` field, which is how `db-0.db` and `db-1.db` appear (the StatefulSets section). The Pod records and the hostname fields themselves are described in the Pods section.

## Ready or not

DNS only lists **ready** endpoints, and a Pod needs to be ready to get its record. That is a problem for clusters whose members must find each other **before** they are ready: a database node that is not ready until it has contacted its peers will never be in DNS, so its peers cannot contact it.

The Service field `publishNotReadyAddresses: true` solves this. Controllers then treat every endpoint as ready, whatever the Pod's own state, so the records exist from the moment the Pod has an IP. It is meant for exactly this case, peer discovery by a StatefulSet's headless Service. Use it on a separate headless Service for discovery, and keep a normal Service for clients, so clients are never sent to a Pod that is not ready.

> **Key idea:** `clusterIP: None` turns a Service into pure DNS: instead of one virtual IP you get the addresses of the individual Pods (and, with `hostname` plus `subdomain`, a stable name for each), and `publishNotReadyAddresses` makes them visible even before the Pods are ready.
