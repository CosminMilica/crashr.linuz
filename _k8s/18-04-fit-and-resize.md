---
title: "Fit & resize"
order: 4
level: resources
summary: "Why a Pod stays Pending for lack of CPU or memory, how node allocatable is counted, extended resources such as GPUs, and changing a Pod's resources later."
topics: ["allocatable", "FailedScheduling", "extended resources", "resize"]
takeaways:
  - "Requests on a node must add up to at most its allocatable amount; live usage is not checked, so an idle node can still be full."
  - "Limits may add up to more than the node has; overcommitting limits is normal."
  - "`FailedScheduling: insufficient cpu` in `kubectl describe pod` means requests ran out, not usage."
  - "Extended resources like `example.com/gpu` are whole numbers and cannot be overcommitted, so request and limit are equal."
  - "Resize CPU and memory in place through the `resize` subresource, and change the template too or the next rollout undoes it."
---

## How the scheduler counts

Each node reports two sets of numbers in its status. **Capacity** is what the machine has. **Allocatable** is what is left for Pods after the operating system and the Kubernetes daemons took their share. The scheduler only plans with allocatable.

The rule is simple: for every resource, the **requests of the Pods on the node must add up to no more than its allocatable amount**. Live usage is not part of the check.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 244" role="img" aria-label="Not to scale. A node has 4000m of CPU capacity. 200m is reserved for system daemons and 3800m is allocatable. Pods already placed request 2600m, which leaves 1200m free. A new Pod that requests 1500m does not fit, so it stays Pending, while a Pod that requests 1000m fits.">
    <text class="edge-label" x="68" y="44">capacity</text>
    <g class="node node--muted"><rect x="150" y="20" width="90" height="44" rx="8" /><text x="195" y="34">reserved</text><text x="195" y="52">200m</text></g>
    <g class="node node--proc"><rect x="250" y="20" width="500" height="44" rx="8" /><text x="500" y="42">allocatable: 3800m</text></g>
    <text class="edge-label" x="68" y="114">allocatable</text>
    <g class="node node--proc"><rect x="250" y="90" width="330" height="44" rx="8" /><text x="415" y="112">requests of placed Pods: 2600m</text></g>
    <g class="node node--ok"><rect x="590" y="90" width="160" height="44" rx="8" /><text x="670" y="112">free: 1200m</text></g>
    <g class="node node--call"><rect x="150" y="164" width="290" height="60" rx="8" /><text x="295" y="184">new Pod requests 1500m</text><text x="295" y="204">too big: Pending</text></g>
    <g class="node node--ok"><rect x="460" y="164" width="290" height="60" rx="8" /><text x="605" y="184">new Pod requests 1000m</text><text x="605" y="204">fits: can be placed</text></g>
  </svg>
  <figcaption>Not to scale: a Pod fits only if its effective request is no more than what is left of the allocatable amount</figcaption>
</figure>

Because the check uses requests, a node can look nearly idle and still be "full". The other direction is allowed too: **limits may add up to more than the node has**. Overcommitting limits is normal, and it is what lets Pods use idle capacity; it works as long as the Pods do not all use their limits at once.

To see the numbers of a node, describe it. The part that matters is the end of the output:

```
$ kubectl describe node node-a
Allocated resources:
  (Total limits may be over 100 percent, i.e., overcommitted.)
  CPU Requests    CPU Limits    Memory Requests    Memory Limits
  ------------    ----------    ---------------    -------------
  2600m (68%)     4000m (105%)  3200Mi (42%)       5120Mi (68%)
```

Requests can never pass 100 percent of allocatable, but limits can.

## Why a Pod stays Pending

When no node has room, the Pod stays in `Pending` and the scheduler records an event each time it tries. The Events part of `kubectl describe pod` shows it:

```
$ kubectl describe pod shop-web
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  23s   default-scheduler  0/3 nodes available: insufficient cpu
```

The message names the resource that ran short (memory shows up as insufficient memory). Work through the usual causes:

| Check | Fix |
|---|---|
| The cluster is simply full | add nodes (the Autoscaling section covers node autoscalers), or remove Pods that are no longer needed |
| The Pod is larger than **every** node | a request of `1100m` can never fit on nodes with 1 allocatable core: lower the request or use bigger nodes |
| The request is bigger than it needs to be | compare the request with real usage and reduce it |
| Most nodes are tainted | the scheduler only considers nodes the Pod tolerates (the Scheduling section covers taints) |
| An init container or a sidecar inflates the total | recompute the effective request as in the previous module |

A Deployment whose Pods are Pending is not an error in the Deployment: the Deployment object is created and healthy, and its ReplicaSet simply cannot get all its Pods running. Look at the Pods, not only at the Deployment.

## Extended resources

Besides CPU, memory and storage, a cluster can offer resources with a name of its own, in the form `domain/name`, for example `example.com/gpu` (the `kubernetes.io` domain is reserved). Usually a device plugin on each node advertises them (the Dynamic resource allocation section covers that and its newer replacement). They are used like CPU and memory, with some special rules.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-trainer
spec:
  containers:
    - name: trainer
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        requests:
          cpu: "2"
          example.com/gpu: 1
        limits:
          example.com/gpu: 1
```

- Quantities are **whole numbers**: `1` and `3000m` (which is 3) are valid, `0.5` and `1500m` are not.
- They cannot be overcommitted, so when both are given, request and limit must be equal. Writing it under `limits` alone is enough, as in the example.
- The Pod stays Pending until a node has enough free units of every resource it asks for.

## Changing resources later

You will get the numbers wrong at first. Kubernetes has two ways to change them.

**Replace the Pods.** Edit `resources` in the Pod template of the Deployment (or StatefulSet). The controller starts new Pods with the new numbers and removes the old ones by its update strategy. This works everywhere and can change anything else in the template at the same time, but it restarts the Pods, so plan for disruption (the Pod lifecycle section has disruption budgets).

**Resize in place.** The CPU and memory of a running Pod can be changed without recreating it. This feature is stable and on by default. You write the new numbers through the Pod's `resize` subresource, and the kubelet applies them:

```
kubectl patch pod shop-web --subresource resize --patch '{"spec":{"containers":[{"name":"web","resources":{"requests":{"cpu":"500m"},"limits":{"memory":"512Mi"}}}]}}'
```

Each container says in `resizePolicy` whether a resize of a resource needs a restart. A common choice is to resize CPU live and restart for memory, for applications that read their memory size at start:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-web
spec:
  containers:
    - name: web
      image: nginx:1.29
      resizePolicy:
        - resourceName: cpu
          restartPolicy: NotRequired
        - resourceName: memory
          restartPolicy: RestartContainer
      resources:
        requests:
          cpu: 250m
          memory: 128Mi
        limits:
          memory: 256Mi
```

Limits of in-place resize:

- only `cpu` and `memory` can be resized;
- the QoS class is fixed at creation, so a resize that would change it is refused;
- if the node has no room for the new request, the Pod condition `PodResizePending` says so and the kubelet retries later;
- the Pod's own spec changes, but the template in the Deployment does not: the next rollout brings back the old numbers unless you change the template too.

The Autoscaling section shows how the Vertical Pod Autoscaler automates both ways.

> **Key idea:** the scheduler fits Pods by comparing the sum of requests with each node's allocatable amount, so `FailedScheduling: insufficient cpu` means requests, not usage, are what ran out; extended resources are whole numbers that cannot be overcommitted, and CPU and memory can be changed later by replacing the Pods or by an in-place resize.
