---
title: "The cluster"
order: 2
level: what-is-kubernetes
summary: "The parts of a cluster in one pass: the control plane, the node components and the add-ons, and what happens when you ask for a Deployment."
topics: ["control plane", "kubelet", "kube-apiserver", "etcd"]
takeaways:
  - "Control plane decides and stores (API server, etcd, scheduler, controllers); it runs no app containers."
  - "Every worker node runs a kubelet, a container runtime and usually kube-proxy."
  - "A Pod is the smallest unit placed on a node: its containers always share that node."
  - "Components never order each other around: each watches the API server and acts on what it sees."
---

## Two halves and some extras

A Kubernetes **cluster** is a set of machines that run your containers, plus the software that decides what runs where. That software splits in two:

- The **control plane** holds the cluster's state and makes decisions. It never runs your application containers.
- The **worker nodes** are the machines that do run them. Every node runs the same small set of agents.

Containers run inside **Pods**, the smallest unit Kubernetes places on a node. A Pod holds one or more containers that always land on the same node. The Pods section goes into them, and the Cluster architecture section goes deep into every component below.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 424" role="img" aria-label="Cluster layout. At the top, kubectl calls the kube-apiserver over HTTPS. The control plane box contains etcd on the left, the kube-apiserver in the centre, and on the right the kube-scheduler, the kube-controller-manager and the optional cloud controller; each of these talks only to the kube-apiserver. The kube-apiserver reads and writes etcd. A worker node box below contains the kubelet, the container runtime, the Pods and kube-proxy. The kubelet watches the kube-apiserver for Pods and reports their status, and tells the container runtime to start containers, which make up the Pods.">
    <defs><marker id="clu-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="10" y="60" width="720" height="185" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="80">control plane</text>
    <rect x="10" y="290" width="720" height="120" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="580" y="306">worker node</text>

    <path class="edge" d="M370 34V95" marker-end="url(#clu-head)" />
    <text class="edge-label" x="440" y="54">HTTPS</text>
    <path class="edge" d="M250 157H150" marker-end="url(#clu-head)" />
    <path class="edge" d="M530 103H450" marker-end="url(#clu-head)" />
    <path class="edge" d="M530 155H450" marker-end="url(#clu-head)" />
    <path class="edge" d="M530 207H450" marker-end="url(#clu-head)" />
    <path class="edge" d="M90 320V270H350V227" marker-end="url(#clu-head)" />
    <text class="edge-label" x="222" y="262">watch Pods, report status</text>
    <path class="edge" d="M150 342H190" marker-end="url(#clu-head)" />
    <path class="edge" d="M370 342H410" marker-end="url(#clu-head)" />

    <g class="node node--proc"><rect x="290" y="0" width="160" height="34" rx="8" /><text x="370" y="17">kubectl</text></g>
    <g class="node node--muted"><rect x="30" y="135" width="120" height="44" rx="8" /><text x="90" y="157">etcd</text></g>
    <g class="node node--call"><rect x="250" y="95" width="200" height="130" rx="8" /><text x="350" y="160">kube-apiserver</text></g>
    <g class="node node--muted"><rect x="530" y="86" width="190" height="34" rx="8" /><text x="625" y="103">kube-scheduler</text></g>
    <g class="node node--muted"><rect x="530" y="138" width="190" height="34" rx="8" /><text x="625" y="155">controller-manager</text></g>
    <g class="node node--muted"><rect x="530" y="190" width="190" height="34" rx="8" /><text x="625" y="207">cloud controller</text></g>

    <g class="node node--proc"><rect x="30" y="320" width="120" height="44" rx="8" /><text x="90" y="342">kubelet</text></g>
    <g class="node node--proc"><rect x="190" y="316" width="180" height="52" rx="8" /><text x="280" y="331">container</text><text x="280" y="353">runtime</text></g>
    <g class="node node--ok"><rect x="410" y="320" width="130" height="44" rx="8" /><text x="475" y="342">Pods</text></g>
    <g class="node node--muted"><rect x="580" y="320" width="140" height="44" rx="8" /><text x="650" y="342">kube-proxy</text></g>
  </svg>
  <figcaption>Everything talks to the kube-apiserver; only it reads and writes etcd</figcaption>
</figure>

## Control plane components

| Component | Job |
|---|---|
| `kube-apiserver` | the front door: serves the HTTP API that users, nodes and other components all use |
| `etcd` | the consistent, highly available key-value store behind the API: the cluster's memory |
| `kube-scheduler` | finds Pods that have no node yet and picks a suitable node for each |
| `kube-controller-manager` | runs the controllers: loops that make the real state match the declared one |
| `cloud-controller-manager` | optional: ties the cluster to a cloud provider (nodes, load balancers, routes) |

On managed offerings the provider runs these for you and you only see the API endpoint. On a cluster you build yourself, you run them.

## Node components

| Component | Job |
|---|---|
| `kubelet` | the agent on each node: makes sure the Pods assigned to it run, with healthy containers |
| container runtime | the software that actually pulls images and runs containers (for example containerd or CRI-O) |
| `kube-proxy` | optional: keeps the node's network rules up to date so that Services work |

Nodes may also run ordinary system software next to these, such as an init system that supervises the local components.

## Add-ons

Add-ons use Kubernetes objects to add cluster-wide features. A few matter nearly everywhere: **cluster DNS** (names for Services), a **web dashboard**, **resource monitoring** for container metrics, and **cluster-level logging** that sends container logs to a central store. The cluster does not need them to run Pods, but you will want most of them.

## Following one request

What happens when you ask for three copies of a web app:

1. `kubectl` sends the Deployment object to the **API server**, which checks it and stores it in **etcd**.
2. **Controllers** notice the new object and create the objects below it (a ReplicaSet, then three Pod objects). No container exists yet.
3. The **scheduler** sees three Pods with no node and writes a node name into each.
4. The **kubelet** on each chosen node sees a Pod assigned to it and tells the container runtime to start the containers.
5. The kubelet reports status back to the API server, and `kubectl get` reads it from there.

Notice the pattern: the components do not hand each other orders. Each one watches the API and acts on what it finds there. That is the subject of the next lessons.

> **Key idea:** a cluster is a control plane (API server, etcd, scheduler, controllers) that stores and decides, plus worker nodes (kubelet, runtime, kube-proxy) that run Pods, and every component talks through the API server.
