---
title: "Pod bubbles"
order: 4
level: node-resources
summary: "Pod-level resource managers: pod and container scope, exclusive slices and the pod shared pool, CFS quota, restarts, metrics and the limits of this beta feature."
topics: ["PodLevelResourceManagers", "spec.resources", "exclusive slice", "shared pool"]
takeaways:
  - "Without pod-level managers, every container in a Pod must be `Guaranteed` to get pinned CPUs."
  - "`PodLevelResourceManagers` (beta since v1.37, off by default) carves exclusive slices from the Pod `spec.resources` budget."
  - "Containers without a slice share a pod shared pool, walled off from the node, with CFS quota on; exclusive slices have none."
  - "In pod scope, if exclusive slices use the whole budget and another container needs the pool, the Pod is rejected at admission."
  - "Only the `static` CPU and `Static` Memory policies work, on Linux nodes only."
---

## The all-or-nothing problem

Without pod-level support, pinning is all or nothing. To get exclusive, NUMA-aligned CPUs for your main container, **every** container in the Pod must be `Guaranteed`: requests equal to limits for CPU and memory. A tiny log shipper next to your engine then has to carry its own exact CPU and memory numbers, and if it asks for a whole CPU it wastes one.

Pod-level resource managers remove that rule. They read the Pod's own budget, `spec.resources`, and use it as the base for allocation. This is a Pod that has a 4-CPU budget; one container gets 2 CPUs for itself and two helpers share the rest:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-engine
spec:
  resources:
    requests:
      cpu: "4"
      memory: 4Gi
    limits:
      cpu: "4"
      memory: 4Gi
  containers:
    - name: main-app
      image: nginx:1.29
      resources:
        requests:
          cpu: "2"
          memory: 2Gi
        limits:
          cpu: "2"
          memory: 2Gi
    - name: log-shipper
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          cpu: 500m
          memory: 128Mi
    - name: metrics-agent
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          cpu: 500m
          memory: 128Mi
```

The Pod-level resource fields themselves (`spec.resources`) are stable in v1.38. What is new here is that the kubelet's managers understand them: that part, `PodLevelResourceManagers`, has been **beta since v1.37 and is off by default**. It was alpha in v1.36. Turn it on in the kubelet configuration, on the nodes that need it, with `featureGates: {PodLevelResourceManagers: true}`.

## Four words

| Term | Meaning |
|---|---|
| **Pod-level budget** | requests and limits in `spec.resources`, for the whole Pod |
| **Guaranteed container** | requests equal to limits for CPU and memory; for exclusive CPUs the CPU is a positive whole number |
| **Exclusive slice** | CPUs or memory given to one container only |
| **Pod shared pool** | what is left of the Pod's allocation after all exclusive slices; shared by the containers without one, and walled off from the rest of the node |

## Two scopes

The Topology Manager scope (`pod` or `container`, from the previous lesson) decides how the budget is used.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 270" role="img" aria-label="Two layouts of a Pod with a four CPU budget. With the pod scope, the whole budget of four CPUs is aligned as one block; the container main-app gets an exclusive slice of two CPUs and the containers log-shipper and metrics-agent share a pod pool of the other two CPUs. With the container scope, the container infra-sidecar gets two exclusive aligned CPUs from the node, while worker-1 and worker-2 run in the node shared pool, and the pod budget of four CPUs caps the total.">
    <text class="edge-label" x="350" y="18">pod scope</text>
    <g class="node node--call"><rect x="10" y="30" width="680" height="34" rx="6"/><text x="350" y="47">one aligned block: budget of 4 CPUs</text></g>
    <g class="node node--ok"><rect x="10" y="76" width="330" height="40" rx="6"/><text x="175" y="96">main-app: exclusive 2 CPUs</text></g>
    <g class="node node--proc"><rect x="350" y="76" width="340" height="40" rx="6"/><text x="520" y="96">pod pool: 2 CPUs, helpers share</text></g>
    <text class="edge-label" x="350" y="150">container scope</text>
    <g class="node node--call"><rect x="10" y="162" width="680" height="34" rx="6"/><text x="350" y="179">pod budget of 4 CPUs caps the total</text></g>
    <g class="node node--ok"><rect x="10" y="208" width="330" height="40" rx="6"/><text x="175" y="228">infra-sidecar: exclusive 2</text></g>
    <g class="node node--muted"><rect x="350" y="208" width="340" height="40" rx="6"/><text x="520" y="228">worker-1, worker-2: node pool</text></g>
  </svg>
  <figcaption>The pod scope reserves one block up front; the container scope pins single containers and lets the rest float</figcaption>
</figure>

**Pod scope.** The kubelet aligns the whole budget on one NUMA node at once. Containers that are `Guaranteed` cut exclusive slices out of it; every other container shares the remainder, the pod shared pool. A standard init container that finishes puts its resources into a per-Pod set that later containers can reuse, instead of returning them to the node. Restartable init containers (sidecars) also work, either with a slice or in the pool, and they keep their reservation for as long as they live.

**Container scope.** The kubelet pins single containers, with NUMA-aligned slices taken from the node's allocatable resources, while the others run in the node's ordinary shared pool. The Pod's `spec.resources` limits still cap the sum. Use this when one infrastructure sidecar needs the NUMA node of a device and the main workload does not. For this scope the Pod must be `Guaranteed` as a whole, which you reach with the pod-level values.

## Pod scope rules

- **No empty pool.** If exclusive containers use the whole budget and some other container needs the pool, the kubelet rejects the Pod at admission. A budget of 4 CPUs with `main-app` on 3 and a sidecar on 1 leaves nothing for a third container. The same check applies to memory.
- **Unused budget is wasted.** If the requests add up to less than the budget and nobody uses the rest, it stays reserved for the Pod for its whole life.
- **The pool outlives restarts.** When a container in the shared pool crashes and restarts, the Pod's reservation stays. The node gets it back only when the whole Pod ends.

## CFS quota

| Container | CPU quota |
|---|---|
| exclusive slice | off: it cannot be throttled |
| pod shared pool | on: the containers together stay inside the leftover budget and cannot disturb the pinned ones |

## Metrics and limits

The kubelet exports three counters for the feature:

| Metric | Tells you |
|---|---|
| `resource_manager_allocations_total` | exclusive allocations made; label `source` is `pod` or `node` |
| `resource_manager_allocation_errors_total` | allocation errors, by the same `source` label |
| `resource_manager_container_assignments` | how many containers got each kind of assignment: `node_exclusive`, `pod_exclusive` or `pod_shared` |

From v1.37 the node-local `PodResources` gRPC API also reports the Pod-level allocations (CPU IDs and memory) when the gate is on, so monitoring agents do not count the same CPUs twice.

Limits to remember:

- Only the `static` CPU Manager policy and the `Static` Memory Manager policy are supported.
- Linux nodes only. On Windows the managers do nothing for pod-level allocations.
- The kubelet keeps its state in checkpoint files (`cpu_manager_state` and `memory_manager_state`). In v1.36 the new format could not be read by an older kubelet; after a downgrade you had to drain the node, delete the files and restart. From v1.37 on the format is forward compatible, but a v1.36 kubelet still does not restore the active pod-level assignments.

> **Key idea:** With `PodLevelResourceManagers` (beta since v1.37, off by default) the kubelet carves exclusive slices out of the Pod's own budget, so only the container that needs pinning has to be `Guaranteed`, and the others share a pool inside the Pod.
