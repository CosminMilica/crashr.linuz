---
title: "Service types"
order: 2
level: services
summary: "ClusterIP, NodePort, LoadBalancer and ExternalName: what each adds, the node port range, the load balancer fields, and when to choose which."
topics: ["ClusterIP", "NodePort", "LoadBalancer", "ExternalName"]
takeaways:
  - "`ClusterIP` (default) stays inside; `NodePort` adds a port on every node; `LoadBalancer` adds an external balancer on top."
  - "The default NodePort range is 30000-32767; leave `nodePort` out and the control plane picks a free one."
  - "A NodePort opens a port on every node, so use it for tests and prefer a LoadBalancer, Ingress or Gateway for real traffic."
  - "`ExternalName` is only a DNS CNAME with no proxying, and it does not mix well with Host headers or TLS names."
  - "`externalIPs` is deprecated since v1.36; use a load balancer controller or the Gateway API."
---

## Four types, three of them nested

The `spec.type` field decides who can reach the Service. Three of the types build on each other: each adds one more way in on top of the previous one.

| Type | Reachable from | What it adds |
|---|---|---|
| **`ClusterIP`** (default) | inside the cluster | a virtual IP from the Service range |
| **`NodePort`** | outside, through any node | the same port number opened on every node, plus a cluster IP |
| **`LoadBalancer`** | outside, through a load balancer | an external load balancer that forwards to the node ports, plus both of the above |
| **`ExternalName`** | inside the cluster | nothing but a DNS alias; no proxying at all |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="The path of a request through a LoadBalancer Service. A client on the internet reaches the external load balancer, which forwards to the node port on a node, which forwards to the cluster IP of the Service, which reaches a Pod on its target port. Brackets underneath show that ClusterIP covers the last two steps, NodePort adds the node port step, and LoadBalancer adds the load balancer step.">
    <defs><marker id="svc2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="5" y="20" width="120" height="44" rx="8" /><text x="65" y="42">client</text></g>
    <g class="node node--call"><rect x="165" y="20" width="140" height="44" rx="8" /><text x="235" y="42">load balancer</text></g>
    <g class="node node--call"><rect x="345" y="20" width="140" height="44" rx="8" /><text x="415" y="42">node :30007</text></g>
    <g class="node node--proc"><rect x="525" y="20" width="110" height="44" rx="8" /><text x="580" y="42">cluster IP</text></g>
    <g class="node node--ok"><rect x="675" y="20" width="80" height="44" rx="8" /><text x="715" y="42">Pod</text></g>
    <path class="edge" d="M125 42H163" marker-end="url(#svc2-head)" />
    <path class="edge" d="M305 42H343" marker-end="url(#svc2-head)" />
    <path class="edge" d="M485 42H523" marker-end="url(#svc2-head)" />
    <path class="edge" d="M635 42H673" marker-end="url(#svc2-head)" />
    <rect class="band" x="525" y="92" width="230" height="30" rx="6" />
    <text class="edge-label" x="640" y="107">ClusterIP</text>
    <rect class="band" x="345" y="127" width="410" height="30" rx="6" />
    <text class="edge-label" x="550" y="142">NodePort</text>
    <rect class="band" x="165" y="162" width="590" height="26" rx="6" />
    <text class="edge-label" x="460" y="175">LoadBalancer</text>
  </svg>
  <figcaption>Each type contains the one before it: a LoadBalancer Service also has a node port and a cluster IP</figcaption>
</figure>

## ClusterIP

The default. Use it for everything that is only called from inside the cluster: the database, the cache, the internal API. The cluster IP is picked from the range the API server is configured with. You may choose your own address with `spec.clusterIP`, if it lies inside that range (an address outside it is rejected with HTTP status 422). The allocation rules are in the lesson on addresses.

A Service whose `spec.clusterIP` is the string `None` gets no virtual IP at all. That is a headless Service, covered in its own lesson.

## NodePort

With `type: NodePort`, the control plane reserves one port from a range and every node starts listening on it. The default range is **30000-32767** (set by the `--service-node-port-range` flag of the API server). Traffic that reaches that port on any node goes to the Service's ready Pods, even if no Pod runs on that node (with the default traffic policy).

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  type: NodePort
  selector:
    app: web
  ports:
    - port: 80
      targetPort: 80
      nodePort: 30007
```

The `nodePort` line is optional. Leave it out and the control plane picks a free port and writes it back into the object. If you set it yourself, the request fails when the port is taken or outside the range, so you must handle collisions.

To make collisions less likely, the range is split in two bands. With the default range, **30000-30085** is the static band, kept for ports you choose, and **30086-32767** is the dynamic band, used first when the control plane picks. Only once the dynamic band is full does it fall back to the static one.

Which node addresses listen is up to kube-proxy:

| kube-proxy mode | Default for NodePort Services |
|---|---|
| `iptables` (and `ipvs`) | all node addresses |
| `nftables` | only the node's primary address (or both primaries on a dual-stack node) |

Change it with the `--nodeport-addresses` flag or the `nodePortAddresses` field of the kube-proxy configuration. It takes a list of CIDR blocks or the keywords `primary`, `localhost` and `all`. Reaching a node port through `127.0.0.1` depends on the mode and on extra settings; in `nftables` mode it needs the `KubeProxyNFTablesLocalhostNodePorts` feature gate (beta since v1.38, on by default) and `localhost` in `--nodeport-addresses`.

> **Note:** a NodePort opens a port on every node of the cluster, to whoever can reach the nodes. Use it for tests, or as the plumbing behind your own load balancer. For real traffic prefer a LoadBalancer, an Ingress or a Gateway.

## LoadBalancer

On a cluster with a cloud provider (or another load balancer controller), `type: LoadBalancer` asks for an external load balancer. Creation is asynchronous: the Service first looks like a NodePort, and once the load balancer exists its address appears in `status.loadBalancer.ingress`. The cloud controller manager (from the Cluster architecture section) points the load balancer at the node ports.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  type: LoadBalancer
  selector:
    app: web
  ports:
    - port: 443
      targetPort: 8443
```

A few fields refine it:

| Field | Purpose |
|---|---|
| `allocateLoadBalancerNodePorts: false` | do not allocate node ports; only for load balancers that send traffic straight to Pods. Existing node ports are **not** released automatically: remove the `nodePort` entries yourself |
| `loadBalancerClass` | choose another load balancer implementation than the provider default; the default one ignores the Service. Set at creation, it cannot be changed afterwards. Unprefixed names are reserved for users, so `internal-vip` or `example.com/internal-vip` are both fine |
| `externalTrafficPolicy` | `Cluster` or `Local`; see the lesson on traffic routing |
| provider annotations | things Kubernetes does not model, such as an internal-only load balancer; every provider uses its own annotation keys |
| `loadBalancerIP` | deprecated since v1.24; its meaning differed between providers. Use the provider's annotation or a Gateway |

If a Service has several ports of different protocols, a LoadBalancer may carry them (mixed protocols have been stable for a long time), but which protocols can be balanced is decided by your provider.

Some providers also set `status.loadBalancer.ingress.ipMode`. `VIP` (default) means traffic arrives at the node with the load balancer's IP as destination; `Proxy` means the load balancer already changed the destination to the node or Pod address. Service proxies use it to route correctly.

## ExternalName

An `ExternalName` Service has no selector, no cluster IP and no endpoints. It only makes the cluster DNS answer with a **CNAME** record:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: db
  namespace: prod
spec:
  type: ExternalName
  externalName: my.database.example.com
```

A lookup of `db.prod.svc.cluster.local` now returns `my.database.example.com`. The redirect happens in DNS, not in a proxy, so you can move the database into the cluster later by changing this Service into a normal one without touching the clients.

> **Note:** ExternalName and protocols that carry a host name do not mix well. The client still sends the in-cluster name, so an HTTP server sees an unknown `Host:` header and a TLS server cannot present a certificate for the name the client used. Also, an `externalName` that looks like an IPv4 address is treated as a DNS name made of digits, and nothing resolves it. To point at a fixed IP, use a headless Service with your own EndpointSlice.

## External IPs (deprecated)

Any Service type may list `spec.externalIPs`: addresses that route to your nodes by other means. Traffic that arrives for such an address and the Service's port is sent to the Service's endpoints. Kubernetes does not allocate or check these addresses; that is the administrator's job. The field has been **deprecated since v1.36**, so use a load balancer controller or the Gateway API instead.

## Which type?

| You want | Use |
|---|---|
| Pods to call a backend by a stable name | `ClusterIP` |
| a quick test from your laptop to a node | `NodePort` |
| a TCP/UDP service reachable from the internet, with one load balancer each | `LoadBalancer` |
| many HTTP sites behind one entry point | a ClusterIP Service per app, plus an Ingress or Gateway (Ingress section) |
| a stable in-cluster name for something outside the cluster | `ExternalName`, or a selectorless Service |

> **Key idea:** the type decides how far a Service reaches: `ClusterIP` stays inside, `NodePort` adds a port on every node, `LoadBalancer` adds an external load balancer on top, and `ExternalName` is only a DNS alias.
