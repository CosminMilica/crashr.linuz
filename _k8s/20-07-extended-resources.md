---
title: "Extended resources"
order: 7
level: dra
summary: "Moving from device plugins without rewriting Pods, and letting DRA devices count towards a node's CPU, memory and storage."
topics: ["extendedResourceName", "DeviceClass", "nodeAllocatableResources", "overhead"]
takeaways:
  - "Set `extendedResourceName` on a DeviceClass and old `limits: example.com/gpu` Pods run on DRA devices unchanged."
  - "One resource name can be served by a device plugin on some nodes and DRA on others, so you can migrate node by node."
  - "Any class is also reachable as `deviceclass.resource.kubernetes.io/NAME`, but such Pods lose selectors, constraints and config."
  - "A device can declare host CPU or memory it costs with `nodeAllocatableResources`, as `mapping` or `overhead`."
  - "The scheduler writes these amounts to `status.extraNodeAllocatableResources`, and cgroups, quota and eviction count them."
---

## Old Pod specs, new devices

Thousands of manifests already say `limits: example.com/gpu: 2`. Rewriting every one of them to use claims would make migration painful. DRA therefore offers a bridge: a DeviceClass can claim an extended resource name, and then the scheduler answers a request for that name with DRA devices. The bridge is **stable since v1.37** (`DRAExtendedResource`, beta and on by default since v1.36).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 105" role="img" aria-label="Four steps. A Pod asks for example.com/gpu 2 in its limits. The scheduler finds the DeviceClass that carries that extended resource name. It creates a ResourceClaim with a request for two devices of that class. Normal DRA allocation then runs, and the claim name is recorded in the Pod status.">
    <defs><marker id="er7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 50H208" marker-end="url(#er7-head)" />
    <path class="edge" d="M363 50H406" marker-end="url(#er7-head)" />
    <path class="edge" d="M561 50H604" marker-end="url(#er7-head)" />
    <g class="node node--proc"><rect x="10" y="25" width="155" height="50" rx="8" /><text x="87" y="43">Pod asks</text><text x="87" y="61">gpu: 2</text></g>
    <g class="node node--call"><rect x="210" y="25" width="153" height="50" rx="8" /><text x="286" y="43">scheduler</text><text x="286" y="61">finds class</text></g>
    <g class="node node--call"><rect x="408" y="25" width="153" height="50" rx="8" /><text x="484" y="43">it creates</text><text x="484" y="61">a claim</text></g>
    <g class="node node--ok"><rect x="606" y="25" width="144" height="50" rx="8" /><text x="678" y="43">normal DRA</text><text x="678" y="61">allocation</text></g>
  </svg>
  <figcaption>The Pod stays unchanged; the claim is made for it behind the scenes</figcaption>
</figure>

The admin adds one field to the class:

```yaml
apiVersion: resource.k8s.io/v1
kind: DeviceClass
metadata:
  name: gpu.example.com
spec:
  selectors:
    - cel:
        expression: device.driver == "gpu.example.com"
  extendedResourceName: example.com/gpu
```

A Pod then requests the name as before:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: classifier
spec:
  containers:
    - name: model
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        limits:
          example.com/gpu: 2
```

It fits on any node that has two free devices of that class. The same resource name may be served by a device plugin on some nodes and by DRA on others, so you can migrate node by node. On one node a given name is served by one of the two, not both. If two classes use the same extended resource name, the one created later is used.

No class has to opt in to be reachable. Every DeviceClass can be requested through the special name `deviceclass.resource.kubernetes.io/` followed by the class name, which creates a request for that many devices of the class:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: classifier-by-class
spec:
  containers:
    - name: model
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        limits:
          deviceclass.resource.kubernetes.io/gpu.example.com: 1
```

The generated claim is recorded in the Pod's `status.extendedResourceClaimStatus`. These Pods cannot be preempted by DRA preemption, and they lose the selectors, constraints and config that a hand-written claim has. For those, write a claim.

### Capacity for shareable devices

If the device in the class can be shared (consumable capacity), the generated request asks for no capacity, so every allocation takes the driver's default or the whole device. Alpha in v1.38, the `DRAExtendedResourceCapacity` gate (off by default, needs `DRAConsumableCapacity`) adds `extendedResourceRequest.capacity` to the class. It is copied into each device request:

```yaml
apiVersion: resource.k8s.io/v1
kind: DeviceClass
metadata:
  name: gpu-share.example.com
spec:
  selectors:
    - cel:
        expression: device.driver == "gpu.example.com" && device.allowMultipleAllocations == true
  extendedResourceName: example.com/gpu-share
  extendedResourceRequest:
    capacity:
      requests:
        shares: "10"
```

The number in the Pod is the count of allocations. A Pod asking for `example.com/gpu-share: 2` gets two allocations of 10 shares each, not one of 20.

## Devices that cost CPU and memory

A GPU needs the host as well: pinned memory, a few CPU cores for the driver threads. Normally the Pod would add that to its CPU and memory requests by guessing. The **node allocatable resources** feature lets the device itself say what it costs, so the scheduler can add it to the node's accounting. It is beta in v1.38 through the `DRANodeAllocatableResources` gate. With the default minimum compatibility version (1.37) it is off. It is on when the cluster's `--min-compatibility-version` is 1.38 or later, or when you enable the gate on kube-apiserver, kube-scheduler, kubelet and kube-controller-manager yourself.

The driver sets `nodeAllocatableResources` on a device. There are two models:

| Model | Use | Example |
|---|---|---|
| `mapping` | the device **is** a share of a node resource | a CPU driver that publishes 128 CPUs of a socket as shareable capacity |
| `overhead` | the device **needs** host resources to work | an accelerator that needs 8Gi of host memory per Pod |

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceSlice
metadata:
  name: worker-1-xpus
spec:
  driver: xpu.example.com
  nodeName: worker-1
  pool:
    name: xpu-pool
    generation: 1
    resourceSliceCount: 1
  devices:
    - name: xpu-0
      nodeAllocatableResources:
        memory:
          overhead:
            perPod: 8Gi
```

`overhead` is either a flat `perPod` amount or a `perContainer` amount that grows with the number of containers using the device. `mapping` converts a capacity or a device count into the resource, with `capacityKey` and `capacityMultiplier`, or `deviceMultiplier`. Extended resources are not allowed here, only `cpu`, `memory`, `ephemeral-storage` and `hugepages-<size>`.

Before it binds the Pod, the scheduler adds up these amounts and writes them into `status.extraNodeAllocatableResources` of the Pod: one entry for the Pod, and one per container. That is the hand-over to everything after it:

| Consumer | Effect |
|---|---|
| kubelet cgroups | Pod and container cgroups include the DRA amounts, so the kernel does not throttle the workload for using what its device needs |
| OOM score | the DRA memory counts as part of the container's effective request |
| eviction and preemption | the kubelet counts the DRA amounts when it ranks Pods |
| ResourceQuota, HPA, `kubectl describe node` | all count the extra amounts as well |

What to know as a Pod author:

- A container's total need is its own `resources` plus the amounts from its claims.
- With Pod-level resources, the sum of container requests and DRA amounts must stay within the Pod-level request, and each container's limit plus its DRA amounts within the Pod-level limit; otherwise the Pod will not schedule.
- For `cpu`, `memory` and `ephemeral-storage`, the DRA amount is added to a limit only when you set that limit. Hugepages are enforced even without a limit, unless there is a Pod-level hugepages limit.
- Claims that use `mapping` cannot be shared between Pods. Claims with `overhead` can be shared, and the overhead is tracked per Pod or per container.
- In-place resize of ordinary requests still works, and the scheduler checks that resized requests plus the fixed DRA amounts fit.

> **Note:** In v1.38 `status.extraNodeAllocatableResources` replaces an alpha field with a different name. If you tried the feature in v1.37, recreate the Pods that use such devices after upgrading.

> **Key idea:** A DeviceClass with an `extendedResourceName` lets old `limits: example.com/gpu` Pods run on DRA devices, and `nodeAllocatableResources` lets a device declare the CPU or memory it consumes so that the node's accounting stays true.
