---
title: "Components"
order: 1
level: architecture
summary: "The parts of a cluster: control plane components, node components and addons, what each one does, and the ways a cluster can be laid out."
topics: ["control plane", "kubelet", "etcd", "addons"]
takeaways:
  - "The control plane decides (API server, etcd, scheduler, controller manager); nodes act (kubelet, container runtime, kube-proxy)."
  - "Only the API server talks to etcd, and every component works by watching the API server and writing results back."
  - "Applying a Deployment goes: API server and etcd, controllers create Pods, scheduler picks nodes, kubelet starts containers."
  - "Because nobody calls anybody directly, stopping the scheduler only stops placement of new Pods instead of breaking the cluster."
  - "Addons such as CoreDNS and the network plugin are ordinary objects living in `kube-system`."
---

## Two halves of a cluster

A cluster is a set of machines split into two roles. The **control plane** decides: it stores what you want, picks places to run things and reacts to change. The **nodes** do: each one runs the containers that make up your applications. A cluster needs at least one node to run any Pod, and a production cluster usually has several nodes plus a control plane spread over several machines, so that losing one machine is not an outage.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 440" role="img" aria-label="Components of a cluster. At the top, kubectl and other clients call the kube-apiserver. The control plane box contains the kube-apiserver in the centre, etcd on its left, and the kube-scheduler, the kube-controller-manager and the optional cloud-controller-manager on its right. Each of these talks only to the API server. The worker node box below contains the kubelet, the container runtime, the Pods and kube-proxy. The kubelet connects up to the API server to watch for Pods and report status, and down to the container runtime that starts the containers of the Pods.">
    <defs><marker id="comp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>

    <rect x="10" y="90" width="740" height="190" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="108">control plane</text>
    <rect x="10" y="310" width="740" height="120" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="328">worker node</text>

    <path class="edge" d="M355 54V125" marker-end="url(#comp-head)" />
    <path class="edge" d="M270 160H150" marker-end="url(#comp-head)" />
    <path class="edge" d="M150 184H270" marker-end="url(#comp-head)" />
    <path class="edge" d="M490 130H440" marker-end="url(#comp-head)" />
    <path class="edge" d="M490 180H440" marker-end="url(#comp-head)" />
    <path class="edge" d="M490 230H440" marker-end="url(#comp-head)" />
    <path class="edge" d="M130 350V298H355V217" marker-end="url(#comp-head)" />
    <text class="edge-label" x="245" y="290">watch Pods, report status</text>
    <path class="edge" d="M150 372H190" marker-end="url(#comp-head)" />
    <path class="edge" d="M360 372H400" marker-end="url(#comp-head)" />

    <g class="node node--proc"><rect x="270" y="14" width="170" height="40" rx="8" /><text x="355" y="34">kubectl, CI</text></g>
    <g class="node node--call"><rect x="270" y="125" width="170" height="90" rx="8" /><text x="355" y="158">kube-apiserver</text><text x="355" y="184">the front door</text></g>
    <g class="node node--muted"><rect x="30" y="145" width="120" height="60" rx="8" /><text x="90" y="175">etcd</text></g>
    <g class="node node--muted"><rect x="490" y="110" width="250" height="40" rx="8" /><text x="615" y="130">kube-scheduler</text></g>
    <g class="node node--muted"><rect x="490" y="160" width="250" height="40" rx="8" /><text x="615" y="180">kube-controller-manager</text></g>
    <g class="node node--muted"><rect x="490" y="210" width="250" height="40" rx="8" /><text x="615" y="230">cloud-controller-manager</text></g>
    <g class="node node--proc"><rect x="30" y="350" width="120" height="44" rx="8" /><text x="90" y="372">kubelet</text></g>
    <g class="node node--proc"><rect x="190" y="350" width="170" height="44" rx="8" /><text x="275" y="372">container runtime</text></g>
    <g class="node node--ok"><rect x="400" y="342" width="130" height="60" rx="8" /><text x="465" y="372">Pods</text></g>
    <g class="node node--muted"><rect x="570" y="350" width="170" height="44" rx="8" /><text x="655" y="372">kube-proxy</text></g>
  </svg>
  <figcaption>Every component of the control plane talks to the API server, and nothing else talks to etcd</figcaption>
</figure>

The security view of the same picture, with trust boundaries, is in [Kubernetes in one page]({{ site.baseurl }}{% link _ctr/07-01-kubernetes-in-one-page.md %}). Here we look at what each part does.

## Control plane components

These make cluster-wide decisions and answer to events. They can run on any machine. Installers normally put them all on a few dedicated machines and keep user containers off them.

| Component | Job | Notes |
|---|---|---|
| **kube-apiserver** | exposes the Kubernetes API: the one front end of the control plane | scales out: run several copies behind a load balancer |
| **etcd** | consistent, highly available key-value store holding all cluster data | back it up; only the API server talks to it |
| **kube-scheduler** | watches for new Pods with no node and chooses a node for each | looks at resource needs, constraints, affinity, data locality and deadlines |
| **kube-controller-manager** | runs the built-in controllers | logically many processes, compiled into one binary and run as one |
| **cloud-controller-manager** | runs controllers that need the cloud provider's API | only exists on clusters that run in a cloud; see the Cloud controllers module |

The controller manager holds many loops. A few examples:

| Controller | What it reacts to |
|---|---|
| Node controller | nodes that stop responding |
| Job controller | Job objects: creates Pods that run the task to completion |
| EndpointSlice controller | fills EndpointSlice objects, the link between Services and Pods |
| ServiceAccount controller | creates the default ServiceAccount in each new namespace |

The list is much longer. How a controller works is in the Control loops module.

## Node components

Node components run on every node. They keep Pods running and give them a runtime environment.

| Component | Job |
|---|---|
| **kubelet** | agent on the node: takes Pod specifications and makes sure their containers are running and healthy. It ignores containers that Kubernetes did not create |
| **container runtime** | does the actual start, stop and cleanup of containers. containerd and CRI-O are two common choices; any runtime that speaks the Container Runtime Interface works |
| **kube-proxy** (optional) | keeps network rules on the node so that traffic to a Service reaches its Pods |

Some network plugins implement Services themselves. With such a plugin the nodes do not need kube-proxy, which is why the picture marks it optional.

## From `kubectl apply` to a running container

Knowing the parts, you can follow one request through them. You apply a Deployment:

1. `kubectl` sends it to the **API server**, which checks who you are and what you may do, validates the object and stores it in **etcd**.
2. The **controller manager** notices a Deployment with no ReplicaSet and creates one; the ReplicaSet's controller then creates the Pods. These are only objects at this point.
3. The **scheduler** sees Pods with no node, chooses a node for each and writes the choice back to the API server.
4. The **kubelet** on a chosen node sees a Pod assigned to it, asks the **container runtime** to pull images and start the containers, and reports the Pod's status back.

Nobody called anybody directly. Each component watches the API server and writes its result there; the next component reacts to that. This is why you can stop the scheduler for a minute and the cluster merely stops placing new Pods instead of breaking.

## Addons

Addons add cluster features by using ordinary Kubernetes objects such as DaemonSets and Deployments. Because they are cluster-level, their namespaced objects live in the `kube-system` namespace.

| Addon | What it gives you | Required? |
|---|---|---|
| Cluster DNS | a DNS server for Service names; containers get it in their search path automatically | not strictly, but every cluster should have it, and most examples assume it |
| Network plugin | allocates Pod IP addresses and lets Pods talk to each other (see the Pod network module) | yes, in practice |
| Dashboard | a general web UI to manage and debug workloads and the cluster | no |
| Resource monitoring | records time series of container metrics in a central store, with a UI | no |
| Cluster-level logging | saves container logs to a central store with search | no |

CoreDNS is the usual in-cluster DNS server. Other typical addons are the node problem detector, which reports system problems on a node as Events or node conditions, and kube-state-metrics for metrics about objects.

## Ways to lay out a cluster

The components stay the same; where they run does not.

| Layout | How the control plane runs | Typical use |
|---|---|---|
| Traditional | directly on dedicated machines or VMs, often as systemd services | hand-built clusters |
| Static Pods | as static Pods that the kubelet starts from files on the control plane nodes | kubeadm clusters |
| Self-hosted | as Pods inside the cluster, managed by Deployments and StatefulSets | a cluster that runs its own control plane |
| Managed service | a cloud provider runs it and hides it from you | most cloud clusters |

Small and development clusters often mix the control plane and workloads on the same nodes. Bigger production clusters keep them apart. Tools such as kubeadm, kops and Kubespray each make their own choices about this. You can also run a second scheduler beside the default one or replace it, and extend the API server with custom resources.

> **Key idea:** a cluster is a control plane (API server, etcd, scheduler, controller manager) that decides and nodes (kubelet, container runtime, kube-proxy) that act, and every part communicates only through the API server by watching and writing objects.
