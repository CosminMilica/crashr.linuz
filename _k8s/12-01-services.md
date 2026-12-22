---
title: "Services"
order: 1
level: services
summary: "Why Pod IPs are not enough and how a Service gives a changing set of Pods one stable name and virtual IP: selector, port and targetPort, named ports and multi-port Services."
topics: ["Service", "selector", "targetPort", "ClusterIP"]
takeaways:
  - "A Service gives a stable virtual IP and DNS name, and load-balances over the ready Pods its selector matches."
  - "`port` is what clients use and `targetPort` is where the Pod listens; a named `targetPort` lets Pods map it to different numbers."
  - "A selector that matches no Pod is valid but has no backends, so a label typo is the usual cause of a dead Service."
  - "Only ready Pods receive traffic, so the readiness probe decides who is in the Service."
  - "The cluster IP is virtual, works only inside the cluster and may change if you recreate the Service, so use the DNS name."
---

## The problem: Pods come and go

Every Pod has its own IP address, but a Pod is disposable. A Deployment replaces Pods during a rollout, a node dies, an autoscaler adds three more. The set of Pods that run your `api` is different from one minute to the next, and so are their addresses.

A client Pod (the `web` front end) cannot keep a list of those addresses. It needs one address and one name that never change, and something behind that name that spreads the requests over whichever `api` Pods are alive now. That is what a **Service** is.

A Service is an ordinary API object. It does three things:

| It gives you | How |
|---|---|
| a **stable virtual IP** (the cluster IP) | the control plane picks one from the Service range and keeps it for the life of the Service |
| a **stable DNS name** | the cluster DNS publishes `api.shop.svc.cluster.local` for it (next lessons) |
| **load balancing** over matching Pods | a selector chooses the Pods; a service proxy on each node spreads connections over them |

The application does not change: a client opens a connection to the name `api`, and Kubernetes does the rest.

## A first Service

Here is a backend Deployment and a Service in front of it. The Service finds its Pods by label, exactly like a Deployment finds its own.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: shop
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: hashicorp/http-echo:1.0
          args: ["-text=hello from api", "-listen=:8080"]
          ports:
            - name: http-api
              containerPort: 8080
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: shop
spec:
  selector:
    app: api
  ports:
    - name: http
      protocol: TCP
      port: 80
      targetPort: http-api
```

Now any Pod in the cluster can call `http://api.shop` (or just `http://api` from inside the `shop` namespace) on port 80, and the request ends up at port 8080 of one of the three Pods.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 250" role="img" aria-label="A client Pod called web sends a request to the Service api on port 80. The Service forwards it to one of three api Pods, each listening on port 8080. A label on the arrows from the Service says targetPort 8080. An EndpointSlice below the Service lists the three Pod addresses and is read by the service proxy.">
    <defs><marker id="svc1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="95" width="120" height="50" rx="8" /><text x="65" y="120">web Pod</text></g>
    <g class="node node--call"><rect x="230" y="85" width="190" height="70" rx="8" /><text x="325" y="109">Service api</text><text x="325" y="133">cluster IP :80</text></g>
    <g class="node node--ok"><rect x="560" y="15" width="170" height="44" rx="8" /><text x="645" y="37">api Pod :8080</text></g>
    <g class="node node--ok"><rect x="560" y="98" width="170" height="44" rx="8" /><text x="645" y="120">api Pod :8080</text></g>
    <g class="node node--ok"><rect x="560" y="181" width="170" height="44" rx="8" /><text x="645" y="203">api Pod :8080</text></g>
    <path class="edge" d="M125 120H228" marker-end="url(#svc1-head)" />
    <path class="edge" d="M420 105L558 40" marker-end="url(#svc1-head)" />
    <path class="edge" d="M420 120H558" marker-end="url(#svc1-head)" />
    <path class="edge" d="M420 135L558 203" marker-end="url(#svc1-head)" />
    <text class="edge-label" x="176" y="108">api</text>
    <text class="edge-label" x="489" y="112">targetPort</text>
    <g class="node node--muted"><rect x="230" y="190" width="190" height="44" rx="8" /><text x="325" y="212">EndpointSlice</text></g>
    <path class="edge" d="M325 188V157" marker-end="url(#svc1-head)" />
  </svg>
  <figcaption>The client talks to the Service; the EndpointSlice tells the proxy which Pods are behind it right now</figcaption>
</figure>

## The fields that matter

| Field | Meaning | Example |
|---|---|---|
| `spec.selector` | labels of the Pods that back the Service | `app: api` |
| `spec.ports[].port` | the port clients use on the Service | `80` |
| `spec.ports[].targetPort` | the port on the Pod; a number or the **name** of a container port; defaults to `port` | `http-api` |
| `spec.ports[].protocol` | `TCP` (default), `UDP` or `SCTP` | `TCP` |
| `spec.ports[].name` | label for the port; required when there is more than one | `http` |
| `spec.type` | how the Service is reachable; default `ClusterIP` (next lesson) | `ClusterIP` |

The name of a Service must be a valid DNS label (lowercase letters, digits and `-`, as the Objects section explains), because it becomes part of a DNS name. Port names follow the same rule: `web` is valid, `123_abc` and `-web` are not.

Two details are easy to miss:

- **`port` and `targetPort` are different on purpose.** Clients see a stable port; the Pod may listen on anything. Using a **named** `targetPort` goes one step further: each Pod can map the name to its own number. Version 2 of your backend can move from 8080 to 9090 while version 1 Pods still run, and clients notice nothing.
- **The selector is not checked.** A Service whose selector matches no Pod is valid; it just has no backends, and connections to it fail. A typo in a label is the most common reason a Service "does not work".

> **Note:** only Pods that are **ready** receive traffic. A Pod whose readiness probe fails stays in the Pod list but is taken out of the Service. This is why the readiness probe from the Pod lifecycle section matters so much for rollouts.

## More than one port

A Service can expose several ports. Then every port needs a `name`, so that the entries can be told apart:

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
    - name: http
      protocol: TCP
      port: 80
      targetPort: 8080
    - name: metrics
      protocol: TCP
      port: 9100
      targetPort: 9100
```

The optional `appProtocol` field on a port tells the proxy or a gateway what language the port speaks. The value is a standard service name such as `http` or `https`, a prefixed name of your own (`example.com/custom`), or one of three Kubernetes-defined values:

| `appProtocol` | Means |
|---|---|
| `kubernetes.io/h2c` | HTTP/2 over cleartext |
| `kubernetes.io/ws` | WebSocket over cleartext |
| `kubernetes.io/wss` | WebSocket over TLS |

It is only a hint: an implementation that does not know the value ignores it.

## What the cluster IP really is

The cluster IP does not belong to any network interface. No process listens on it. It is a **virtual IP**: a service proxy on every node (kube-proxy by default, or the network plugin's own proxy) watches Services and EndpointSlices and programs the node's data plane so that packets sent to the cluster IP and port are rewritten to the address of one backend Pod.

Two consequences follow:

1. A cluster IP only works **inside** the cluster, where the proxy rules exist. Reaching a Service from outside takes another type, an Ingress or a Gateway (the next lesson and the Ingress section).
2. The virtual IP is stable only for the life of the Service. Delete and re-create the Service and it may get another one, so use the DNS name, not the IP.

> **Key idea:** a Service turns a label selector into one stable name and virtual IP in front of whichever ready Pods match now; `port` is what clients use, `targetPort` is where the Pod listens, and a selector that matches nothing is valid but useless.
