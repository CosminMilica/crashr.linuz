---
title: "The Pod"
order: 1
level: pods
summary: "The Pod as the smallest unit Kubernetes runs: what its containers share, how you write one, why you rarely create it by hand and which fields can change after creation."
topics: ["Pod", "pod template", "subresources", "metadata.generation"]
takeaways:
  - "A Pod is a small group of containers placed on one node together, sharing a network namespace and volumes; it is not a container."
  - "One container per Pod is the norm; run more Pods, not more containers, to get more copies."
  - "Pods are disposable: nothing moves a lost Pod, so a workload resource creates and replaces them from a pod template."
  - "Changing a template does not patch running Pods; new ones are created and old ones removed."
  - "Only a few fields change on a live Pod (images, added tolerations, deadlines); for the rest, replace the Pod."
---

## One logical host

A **Pod** is the smallest thing you can ask Kubernetes to run. It is not a container: it is a small group of one or more containers that are always placed on the same node together, started together and given the same environment. Think of a Pod as a tiny logical host. The processes on it are tightly coupled, the way two programs on the same server would be.

The shared environment is built from the Linux features you already know: namespaces, cgroups and a few other isolation settings. The containers in a Pod share the same network namespace and can share volumes, and each container still has its own filesystem and process tree. ([Namespaces]({{ site.baseurl }}{% link _ctr/02-01-namespaces.md %}) explains the kernel side.)

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 232" role="img" aria-label="A Pod drawn as a dashed box. Inside it are two containers, nginx and poller, a shared emptyDir volume that both containers mount, a network box saying one IP address for all containers, and a box saying the Pod always runs on one node. Arrows go from each container down to the shared volume.">
    <defs><marker id="pod1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="10" y="10" width="680" height="212" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="26" y="30">Pod</text>
    <g class="node node--proc"><rect x="40" y="56" width="190" height="44" rx="8" /><text x="135" y="78">container: nginx</text></g>
    <g class="node node--proc"><rect x="260" y="56" width="190" height="44" rx="8" /><text x="355" y="78">container: poller</text></g>
    <g class="node node--ok"><rect x="40" y="150" width="410" height="44" rx="8" /><text x="245" y="172">shared volume (emptyDir)</text></g>
    <g class="node node--call"><rect x="480" y="56" width="190" height="44" rx="8" /><text x="575" y="78">one Pod IP</text></g>
    <g class="node node--muted"><rect x="480" y="150" width="190" height="44" rx="8" /><text x="575" y="172">one node</text></g>
    <path class="edge" d="M135 100V150" marker-end="url(#pod1-head)" />
    <path class="edge" d="M355 100V150" marker-end="url(#pod1-head)" />
  </svg>
  <figcaption>Both containers mount the volume, both use the same IP address, and the whole Pod lands on one node</figcaption>
</figure>

Pods are used in two ways:

| Pattern | Use it when |
|---|---|
| **One container per Pod** | almost always: the Pod is a thin wrapper around your app |
| **Several containers per Pod** | the containers must run side by side and share things: a helper that feeds files to the app, a proxy, a log shipper |

Do not put several containers in a Pod to get more copies. A Pod runs one instance of an application. For more capacity you run more Pods, and that is the job of a workload resource (next section).

## A minimal Pod

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  os:
    name: linux
  containers:
    - name: nginx
      image: nginx:1.29
      ports:
        - containerPort: 80
```

You create it with `kubectl apply -f web.yaml`, and kubectl reads it back with `kubectl get pod web`. Some notes on this file:

- `metadata.name` must be a valid DNS subdomain, but use the stricter DNS label rules (lowercase letters, digits and `-`, at most 63 characters). A name that only follows the subdomain rules can produce a surprising hostname, as the module on hostnames shows.
- `spec.os.name` says which OS the containers need, `linux` or `windows`. The kubelet refuses to run a Pod on a node with another OS. The scheduler does not use this field to choose a node, so on a mixed cluster also add a `nodeSelector` on the `kubernetes.io/os` label.
- Container names must be unique inside the Pod, across app containers and init containers together.

## You rarely create Pods by hand

A Pod is **disposable**. It lives on its node until it finishes, is deleted, is evicted for lack of resources, or its node fails. Nothing moves it to another node or brings it back. A Pod that you created yourself is gone for good in the last cases.

That is why Pods are normally created by a **workload resource** whose controller keeps the right number of them running:

| Resource | Creates Pods for |
|---|---|
| Deployment | stateless apps with interchangeable replicas |
| StatefulSet | apps whose Pods need a stable identity and their own storage |
| DaemonSet | one Pod per node |
| Job | work that runs to completion |

Each of these has a **pod template** inside its spec: the Pod you would have written, without its own name. The controller stamps out real Pods from it and also replaces dead ones.

> **Note:** changing the template does not touch Pods that already exist. The controller creates new Pods from the new template and removes the old ones, in the way that resource defines. Kubernetes does not patch running Pods to match.

A container restart is also not a Pod restart. The kubelet restarts a container inside the same Pod, with the same IP and volumes. The Pod stays until it is deleted.

## What you can change on a running Pod

Because Pods are replaced rather than edited, the API only lets you change a few fields.

| What | Rule |
|---|---|
| `name`, `namespace`, `uid`, `creationTimestamp` | never change |
| `spec.containers[*].image`, `spec.initContainers[*].image` | can change |
| `spec.activeDeadlineSeconds` | can be set, or lowered to a smaller non-negative number |
| `spec.terminationGracePeriodSeconds` | can change |
| `spec.tolerations` | new entries can be added, none removed |
| `spec.schedulingGates` | can change |
| `metadata.finalizers` | no new entry once `deletionTimestamp` is set |
| anything else | rejected: replace the Pod |

A few more fields change through **subresources**, separate API endpoints with their own permissions:

| Subresource | What it changes | Who uses it |
|---|---|---|
| `resize` | CPU and memory of containers, in place | you, or an autoscaler |
| `ephemeralcontainers` | adds a debug container | you, with `kubectl debug` |
| `dynamic` | adds or removes app containers (alpha) | you or a framework |
| `status` | the Pod's status | the kubelet and system controllers |
| `binding` | sets `spec.nodeName` | the scheduler |

The module "Debugging in place" covers the middle two.

Two numbers track changes. `metadata.generation` starts at 1 and goes up by one with every change to the spec's mutable fields. The kubelet can copy it into `status.observedGeneration` so a reader can tell which version of the spec a status describes (stable since v1.35).

## Where the other fields live

The Pod spec is big. The rest of this course introduces the parts in their own sections:

| Field | Section |
|---|---|
| probes, restart behaviour, termination, QoS | Pod lifecycle & health |
| `resources` requests and limits | Requests, limits & quotas |
| `nodeSelector`, `affinity`, `tolerations` | Scheduling |
| `priorityClassName` | Priority & eviction |
| `runtimeClassName` | Containers |
| `volumes`, `volumeMounts` | Volumes |
| `securityContext` | Pod security & tenancy |
| `schedulingGroup` | Workloads & gang scheduling |

The container-security course explains [what a Pod exposes to an attacker]({{ site.baseurl }}{% link _ctr/11-01-pod-anatomy.md %}) and how to set its [security context]({{ site.baseurl }}{% link _ctr/11-03-security-context.md %}).

> **Key idea:** a Pod is one or more containers sharing a network identity and volumes on one node. It is disposable and mostly immutable, so you describe it in a pod template and let a workload controller create and replace it.
