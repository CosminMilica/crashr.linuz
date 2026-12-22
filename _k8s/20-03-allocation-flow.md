---
title: "Allocation flow"
order: 3
level: dra
summary: "What happens between creating a Pod with a claim and a container that holds the device: scheduling, claim status, kubelet preparation, binding conditions and preemption."
topics: ["scheduler", "status.allocation", "reservedFor", "binding conditions"]
takeaways:
  - "The controller creates the claim, the scheduler picks a device, writes `status.allocation` and `status.reservedFor`, then binds."
  - "The kubelet calls `NodePrepareResources` on the driver before any container starts, and CDI carries the device into the container."
  - "The scheduler uses first fit over pools and slices in alphabetical order of name."
  - "Never set `spec.nodeName` on a Pod with claims; pin with a `kubernetes.io/hostname` node selector so scheduling still runs."
  - "Binding conditions make the scheduler wait for slow devices (600 seconds by default); DRA preemption is alpha and off by default."
---

## From claim to running container

A Pod with claims goes through the normal scheduling path with extra steps. Three components share the work: kube-controller-manager creates claims, kube-scheduler allocates them, and the kubelet with the DRA driver prepares the device on the node.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 215" role="img" aria-label="Six steps in two rows. Row one: the claim is ready, either given directly or generated from a template; the scheduler filters the ResourceSlices for a free matching device on an eligible node; the scheduler writes the allocation into the claim status. Row two: the Pod is bound to a node that can reach the device; the kubelet asks the node's driver to prepare the device; the container starts with the device made available through CDI.">
    <defs><marker id="af3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 40H273" marker-end="url(#af3-head)" />
    <path class="edge" d="M485 40H538" marker-end="url(#af3-head)" />
    <path class="edge" d="M645 70V105H115V138" marker-end="url(#af3-head)" />
    <path class="edge" d="M220 165H273" marker-end="url(#af3-head)" />
    <path class="edge" d="M485 165H538" marker-end="url(#af3-head)" />
    <g class="node node--proc"><rect x="10" y="15" width="210" height="50" rx="8" /><text x="115" y="33">1 claim ready</text><text x="115" y="51">from a template</text></g>
    <g class="node node--call"><rect x="275" y="15" width="210" height="50" rx="8" /><text x="380" y="33">2 scheduler</text><text x="380" y="51">filters slices</text></g>
    <g class="node node--ok"><rect x="540" y="15" width="210" height="50" rx="8" /><text x="645" y="33">3 allocate</text><text x="645" y="51">status.allocation</text></g>
    <g class="node node--call"><rect x="10" y="140" width="210" height="50" rx="8" /><text x="115" y="158">4 bind Pod</text><text x="115" y="176">to the node</text></g>
    <g class="node node--muted"><rect x="275" y="140" width="210" height="50" rx="8" /><text x="380" y="158">5 kubelet asks</text><text x="380" y="176">driver to prepare</text></g>
    <g class="node node--ok"><rect x="540" y="140" width="210" height="50" rx="8" /><text x="645" y="158">6 container runs</text><text x="645" y="176">device via CDI</text></g>
  </svg>
  <figcaption>The scheduler decides which device, the driver on the node makes it usable</figcaption>
</figure>

| Step | Who | Detail |
|---|---|---|
| 1 | `resourceclaim-controller` | for a `resourceClaimTemplateName`, creates a claim for the Pod; for a `resourceClaimName`, only checks that the claim exists |
| 2 | kube-scheduler | looks through ResourceSlices for a device that matches the request (class selectors, claim selectors, constraints) on a node the Pod may run on |
| 3 | kube-scheduler | writes the result into the claim: `status.allocation` (which driver, pool and device) and `status.reservedFor` (which Pod may use it) |
| 4 | kube-scheduler | binds the Pod to a node that can reach the allocated device |
| 5 | kubelet and driver | the kubelet calls `NodePrepareResources` on the driver over gRPC; the driver sets the device up |
| 6 | container runtime | the device reaches the container through CDI (Container Device Interface), a standard that describes device files, mounts and environment in a file the runtime reads |

When the last Pod stops using a claim, the kubelet calls `NodeUnprepareResources`, and the claim is released: for a template claim it is deleted with the Pod, for a shared claim it stays until you remove it, but its allocation is cleared once no Pod reserves it.

## The claim's status

You can read the allocation straight from the claim. This is an abridged claim after step 3:

```yaml
apiVersion: resource.k8s.io/v1
kind: ResourceClaim
metadata:
  name: classifier-accelerator-x7k2p
spec:
  devices:
    requests:
      - name: gpu
        exactly:
          deviceClassName: gpu.example.com
status:
  allocation:
    devices:
      results:
        - request: gpu
          driver: gpu.example.com
          pool: worker-1
          device: gpu-0
  reservedFor:
    - resource: pods
      name: classifier
      uid: 9f2c0a8e-3b1d-4c7a-8e55-1d2f6a7b9c10
```

| Field | Meaning |
|---|---|
| `status.allocation.devices.results[]` | one entry per allocated device: the request it satisfies, and the driver, pool and device that name it |
| `status.allocation.nodeSelector` | where the allocation can be used; unset means everywhere |
| `status.reservedFor[]` | the consumers allowed to use the claim; a Pod not listed here will not start; at most 256 entries |
| `status.devices[]` | driver-reported device details, see the observability module |

Which device wins? The scheduler uses a **first-fit** strategy and walks pools and ResourceSlices in alphabetical order of their names. The first one that satisfies the request is chosen. Drivers can steer this by naming their pools and slices accordingly, and drivers built with the standard Go library do it for you.

## Pods that skip the scheduler

A Pod created with `spec.nodeName` already set is never scheduled. If its claims are missing, unallocated or not reserved for it, the kubelet refuses to run it and checks again later. Worse, such a Pod already blocks CPU and memory on that node while it waits.

To pin a Pod to one node and still go through scheduling, select the node by its hostname label:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: classifier-on-worker-1
spec:
  nodeSelector:
    kubernetes.io/hostname: worker-1
  resourceClaims:
    - name: accelerator
      resourceClaimTemplateName: one-gpu
  containers:
    - name: model
      image: busybox:1.37
      command: ["sleep", "3600"]
      resources:
        claims:
          - name: accelerator
```

If the scheduler was not DRA-aware when the Pod was placed (version skew, gate off), kube-controller-manager tries to repair it by reserving the claims. That only works for claims the scheduler already allocated for another Pod.

## Waiting for hardware: binding conditions

Some devices are not ready the moment they are allocated: a fabric-attached GPU must be attached to the node, an FPGA must be programmed. **Binding conditions** let the scheduler wait in the PreBind step before it binds the Pod. This is stable in v1.38. It depends on the claim device status feature (stable since v1.37), and both are on by default.

The driver adds three fields to a device in the ResourceSlice:

| Field | Meaning |
|---|---|
| `bindingConditions` | condition types that must become `True` in the claim's `status.devices[].conditions` before the Pod is bound |
| `bindingFailureConditions` | condition types that, if `True`, abort the binding; the Pod is scheduled again |
| `bindsToNode` | when `true`, the chosen node is written to `status.allocation.nodeSelector` of the claim, so an outside controller knows where to attach the device |

An external controller (not the scheduler) sets these conditions. The scheduler waits up to 600 seconds by default. On timeout or failure it clears the allocation and tries again. The timeout is the `bindingTimeout` argument of the `DynamicResources` plugin in the scheduler configuration:

```yaml
apiVersion: kubescheduler.config.k8s.io/v1
kind: KubeSchedulerConfiguration
profiles:
  - schedulerName: default-scheduler
    pluginConfig:
      - name: DynamicResources
        args:
          apiVersion: kubescheduler.config.k8s.io/v1
          kind: DynamicResourcesArgs
          bindingTimeout: 60s
```

Pools whose devices have binding conditions are tried after all other pools, whatever their names, since they are slower to become usable.

## Preemption

By default the scheduler does not remove a running low-priority Pod to free a DRA device. A high-priority Pod that needs the device stays Pending until the device is freed some other way. The Priority & eviction section explains preemption in general.

Alpha in v1.38, the `DRAPreemption` gate on kube-scheduler (off by default) enables it with the normal priority rules, and `preemptionPolicy: Never` is respected. It has narrow limits:

- only claims owned by the Pod (for example generated from a template) are counted as releasable;
- only devices local to one node, and exclusively allocated (no shared capacity, no admin access);
- no preemption by or of Pods that use extended resources backed by DRA, and no Pods that belong to a PodGroup;
- the scheduler keeps its holds on freed devices in memory only, so a restart can lose them.

After victims are deleted, the preemptor stays Pending with a nominated node until the claim controller has released the victims' claims.

> **Key idea:** The scheduler picks a device (first fit by pool and slice name) and records it in the claim's status; only then is the Pod bound, and the kubelet asks the driver to prepare the device before any container starts.
