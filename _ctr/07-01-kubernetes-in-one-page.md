---
title: "Kubernetes in one page"
order: 1
level: k8s-threats
summary: "The parts of a cluster (API server, etcd, scheduler, controllers, kubelet, runtime, kube-proxy or CNI) on one diagram with four trust boundaries marked, and why the API server is the centre of every attack."
topics: ["control plane", "kubelet", "trust boundary", "API server"]
takeaways:
  - "A cluster stores desired state in a database; whoever can write to it can run code on the machines."
  - "Four boundaries: outside to API server, API server to etcd, control plane to node, and container to node."
  - "Only the API server talks to etcd; scheduler and controllers are ordinary API clients with their own identities."
  - "The kubelet's credentials read every Secret on its node, and its API can run commands in containers."
  - "Most compromises are \"get a credential the API server accepts\", so every policy lives at the API server."
---

## A cluster is an API plus machines

Kubernetes keeps a **desired state** ("run 3 copies of this container") in a database and runs loops that make the real world match it. Everything else follows from that. If you can write to the database, you can run code on the machines. So the question for security is always: **who can talk to the API, and what can each component do once it has been tricked?**

This page names the parts once. Later sections refer back to the diagram below as **the architecture diagram**.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 500" role="img" aria-label="Architecture of a Kubernetes cluster with four numbered trust boundaries. At the top, administrators with kubectl, CI and GitOps call the kube-apiserver over TLS across boundary 1. Inside the control plane box, the kube-apiserver is the centre: etcd stores its data across boundary 2, and the kube-scheduler and the controller manager both talk only to the API server. Below, the worker node box holds the kubelet, the container runtime (containerd or CRI-O), the pods and kube-proxy or a CNI plugin. The kubelet connects up to the API server across boundary 3. Pods sit behind boundary 4, the container boundary on the node. End users reach the pods from below through a load balancer or ingress.">
    <defs><marker id="arch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>

    <rect x="10" y="100" width="740" height="150" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="118">control plane</text>
    <rect x="10" y="300" width="740" height="130" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="600" y="316">worker node</text>

    <path class="edge" d="M115 64V85H330V125" marker-end="url(#arch-head)" />
    <text class="edge-label" x="222" y="76">kubectl, REST, TLS</text>
    <path class="edge" d="M170 170H290" marker-end="url(#arch-head)" />
    <path class="edge" d="M290 170H170" marker-end="url(#arch-head)" />
    <path class="edge" d="M540 150H470" marker-end="url(#arch-head)" />
    <path class="edge" d="M540 200H470" marker-end="url(#arch-head)" />
    <path class="edge" d="M90 330V278H380V215" marker-end="url(#arch-head)" />
    <text class="edge-label" x="236" y="266">watch pods, report status</text>
    <path class="edge" d="M150 352H190" marker-end="url(#arch-head)" />
    <path class="edge" d="M370 352H410" marker-end="url(#arch-head)" />
    <path class="edge" d="M480 456V390" marker-end="url(#arch-head)" />
    <text class="edge-label" x="320" y="444">load balancer or ingress</text>

    <g class="node node--proc"><rect x="20" y="20" width="190" height="44" rx="8" /><text x="115" y="42">Admins, CI, GitOps</text></g>
    <g class="node node--muted"><rect x="30" y="145" width="140" height="50" rx="8" /><text x="100" y="170">etcd</text></g>
    <g class="node node--call"><rect x="290" y="125" width="180" height="90" rx="8" /><text x="380" y="158">kube-apiserver</text><text x="380" y="184">authn, authz, admit</text></g>
    <g class="node node--muted"><rect x="540" y="130" width="200" height="40" rx="8" /><text x="640" y="150">kube-scheduler</text></g>
    <g class="node node--muted"><rect x="540" y="180" width="200" height="40" rx="8" /><text x="640" y="200">controller-manager</text></g>
    <g class="node node--proc"><rect x="30" y="330" width="120" height="44" rx="8" /><text x="90" y="352">kubelet</text></g>
    <g class="node node--proc"><rect x="190" y="326" width="180" height="52" rx="8" /><text x="280" y="341">containerd</text><text x="280" y="363">or CRI-O</text></g>
    <g class="node node--ok"><rect x="410" y="322" width="140" height="68" rx="8" /><text x="480" y="345">Pods</text><text x="480" y="367">containers</text></g>
    <g class="node node--muted"><rect x="590" y="326" width="150" height="52" rx="8" /><text x="665" y="341">kube-proxy</text><text x="665" y="363">or CNI</text></g>
    <g class="node node--proc"><rect x="405" y="456" width="150" height="36" rx="8" /><text x="480" y="474">End users</text></g>

    <g class="node node--call"><circle cx="330" cy="100" r="12" style="fill: var(--amber-950); stroke: var(--amber-500); stroke-width: 2" /><text x="330" y="100">1</text></g>
    <g class="node node--call"><circle cx="230" cy="170" r="12" style="fill: var(--amber-950); stroke: var(--amber-500); stroke-width: 2" /><text x="230" y="170">2</text></g>
    <g class="node node--call"><circle cx="380" cy="250" r="12" style="fill: var(--amber-950); stroke: var(--amber-500); stroke-width: 2" /><text x="380" y="250">3</text></g>
    <g class="node node--call"><circle cx="410" cy="322" r="12" style="fill: var(--amber-950); stroke: var(--amber-500); stroke-width: 2" /><text x="410" y="322">4</text></g>
  </svg>
  <figcaption>The architecture diagram: every control-plane arrow ends at the API server; the numbered circles are trust boundaries</figcaption>
</figure>

| Boundary | Between | What crosses it |
|---|---|---|
| **1** | people and tools outside, and the API server | every `kubectl` call, CI deploy, GitOps controller and operator |
| **2** | the API server and etcd | the whole cluster state, Secrets included |
| **3** | the control plane and a node | the kubelet's credentials, plus the API server's calls into the kubelet (logs, exec, port-forward) |
| **4** | a container and the node it runs on | the kernel, mounts, devices, the node's network (Part I: Linux isolation and Runtimes) |

## The control plane

| Component | Job | If it is compromised |
|---|---|---|
| `kube-apiserver` | the only front door: authenticates, authorises, runs admission, validates and stores objects, serves watches | the attacker is the cluster |
| `etcd` | key-value store holding every object, Secrets too, usually unencrypted at rest by default | read or rewrite all state without going through RBAC or admission |
| `kube-scheduler` | picks a node for each unscheduled Pod | influences placement, for example next to a victim |
| `kube-controller-manager` | runs the loops (Deployments, ReplicaSets, Jobs, service-account tokens, node lifecycle) | broad write access, because the loops create and delete objects |
| `cloud-controller-manager` | talks to the cloud API for load balancers, routes and nodes (when used) | cloud credentials with real money attached |

Only the API server talks to etcd. The scheduler and the controllers are ordinary API clients with their own identities: they never touch etcd either. That is why the diagram has no arrow between them.

> **Note:** on managed services (EKS, GKE, AKS and similar) the provider runs the control plane. You cannot reach etcd or the scheduler, and boundary 2 is theirs. You still own boundary 1 (who can call the API), the nodes (usually) and everything inside the pods. The Securing the cluster section covers the split in detail.

## The node

| Component | Job | Why an attacker cares |
|---|---|---|
| `kubelet` | the node agent: gets Pod specs from the API server, starts them through the runtime, mounts Secrets and volumes, reports status, serves its own HTTPS API | its credentials read every Secret mounted on that node; its API can run commands in containers |
| container runtime | `containerd` or `CRI-O`, called through the CRI; Docker's `dockershim` was removed in Kubernetes 1.24 | it builds the container boundary (Runtimes & sandboxes section) |
| `kube-proxy` or a CNI plugin | programs the node's Service and Pod networking; many clusters replace `kube-proxy` with a CNI that does it in eBPF, for example Cilium | whoever controls it controls the node's traffic |
| the Pods | your containers, each in its own namespaces and cgroups on the **shared node kernel** | the foothold: most real attacks start here |

Add-ons run as Pods too and are often highly privileged: cluster DNS (CoreDNS), the CNI agent, the metrics and logging agents, ingress controllers, cert-manager. A flaw in any of them is a flaw next to the API server's trust.

## Why the API server is the centre

Look at the diagram again: no component talks to another except through the API server (kubelet and API server meet on boundary 3, and the API server calls back into the kubelet). So:

- **Attack path.** Most cluster compromises are "get a credential that the API server accepts, then use what that credential may do". The credential may be a `kubeconfig`, a service-account token read inside a Pod, or a cloud identity.
- **Defence path.** Every policy lives at the same place: authentication, RBAC, admission, audit logs. Control the API server's input and you control the cluster. The next modules turn this into threat models.

Compare with the five risk areas in the [risk map]({{ site.baseurl }}{% link _ctr/01-04-risk-map.md %}): the orchestrator box there is what this diagram opens up.

> **Key idea:** a cluster is an API server with a database behind it and agents on nodes that obey it. Boundaries 1 to 4 (outside, etcd, node, container) are where you ask "who may cross, and what happens if the wrong one does?".
