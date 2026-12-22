---
title: "Swap limits"
order: 6
level: node-resources
summary: "The alpha WorkloadControlledSwap behavior: setting limits.swap on a container or a Pod, the precedence rules, in-place resize and what the Pod status reports."
topics: ["WorkloadControlledSwap", "limits.swap", "swap resize", "SwapLimitNotEnforced"]
takeaways:
  - "`WorkloadControlledSwap` is alpha in v1.38: a workload sets `limits.swap` and the node uses that `swapBehavior`."
  - "Only a limit exists (`requests.swap` is rejected), and it is separate from the memory limit, not an extension of it."
  - "The first value found wins: container swap limit, then Pod swap limit, then the node default; `0` always means no swap."
  - "The scheduler, LimitRange and ResourceQuota ignore swap, so steer with node labels or taints."
  - "A swap limit on a node that cannot enforce it still starts the Pod, with a `SwapLimitNotEnforced` warning event."
---

## Let the workload ask

`LimitedSwap` decides for you, from the memory request. Sometimes the owner of the application knows better: a cache that may spill 1Gi to disk, a batch job that may not touch swap at all. For that, v1.38 adds a way to put the number in the Pod.

> **Note:** `WorkloadControlledSwap` is **alpha in v1.38, off by default**. Turn the `WorkloadControlledSwap` feature gate on in two places: the API server, and the kubelet of each node that should obey swap limits.

You write the limit for a resource named `swap`, next to `cpu` and `memory`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-cache
spec:
  containers:
    - name: cache
      image: nginx:1.29
      resources:
        requests:
          memory: 1Gi
        limits:
          memory: 2Gi
          swap: 1Gi
```

This container can hold 2Gi in RAM **and**, on top of that, 1Gi in swap. The swap limit is separate from the memory limit; it does not extend it.

To make the node honour it, set the behavior on the node:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
failSwapOn: false
featureGates:
  WorkloadControlledSwap: true
memorySwap:
  swapBehavior: WorkloadControlledSwap
```

On such a node a container swaps only if it has a swap limit, its own or its Pod's. Everything else stays in RAM.

## Rules

| Rule | Detail |
|---|---|
| Only a limit | `requests.swap` is rejected by the API server |
| Container or Pod | `resources.limits.swap` for a container (init containers too); `spec.resources.limits.swap` for the Pod, which uses pod-level resources |
| Container below Pod | a container's limit cannot be higher than its Pod's |
| QoS unchanged | a `swap` limit does not change the QoS class; a `Guaranteed` Pod can swap up to its limit |
| Not for | Windows Pods, or a Pod's overhead |
| No quota | LimitRange and ResourceQuota do not know the `swap` resource |
| Scheduler blind | placement ignores swap limits; steer with node labels or taints |
| Overcommit allowed | the swap limits of all Pods on a node may add up to more than the node's swap |

## Which number wins

For each container the kubelet takes the first value that exists:

1. the container's own swap limit,
2. the Pod's swap limit (containers without their own share it),
3. the node's default for its behavior.

| Swap limit set | `NoSwap` | `LimitedSwap` | `WorkloadControlledSwap` |
|---|---|---|---|
| not set | no swap | the calculated proportional limit | no swap |
| above `0` | no swap | swap up to your limit | swap up to your limit |
| `0` | no swap | no swap | no swap |

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 215" role="img" aria-label="A Pod with a swap limit of 200 megabytes holds three containers. The container worker has its own limit of 64 megabytes. The container cache has a limit of 0 and cannot swap. The container helper has no limit and shares the 200 megabytes of the Pod. Together the containers never use more than 200 megabytes of swap.">
    <g class="node node--call"><rect x="10" y="15" width="680" height="40" rx="6"/><text x="350" y="35">Pod: limits.swap 200Mi, the cap for all</text></g>
    <g class="node node--ok"><rect x="10" y="85" width="210" height="48" rx="6"/><text x="115" y="109">worker: 64Mi</text></g>
    <g class="node node--muted"><rect x="245" y="85" width="210" height="48" rx="6"/><text x="350" y="109">cache: 0, none</text></g>
    <g class="node node--proc"><rect x="480" y="85" width="210" height="48" rx="6"/><text x="585" y="109">helper: up to 200Mi</text></g>
    <text class="edge-label" x="350" y="170">helper has no swap limit of its own, so it draws on the Pod's</text>
    <text class="edge-label" x="350" y="195">the sum over all three never goes above the Pod's 200Mi</text>
  </svg>
  <figcaption>A Pod-level swap limit is a ceiling; containers can lower their part or opt out with 0</figcaption>
</figure>

The Pod that matches the picture:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-workers
spec:
  resources:
    limits:
      memory: 512Mi
      swap: 200Mi
  containers:
    - name: worker
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          memory: 64Mi
        limits:
          memory: 128Mi
          swap: 64Mi
    - name: cache
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          memory: 64Mi
        limits:
          memory: 128Mi
          swap: "0"
    - name: helper
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          memory: 64Mi
        limits:
          memory: 128Mi
```

> **Note:** On a `LimitedSwap` node, a Pod that sets pod-level CPU or memory but no `spec.resources.limits.swap` still gets a Pod-level cgroup cap from the calculated value (for example `0` for a `Guaranteed` Pod). A container's own swap limit cannot go above that cap; the kubelet records a `SwapLimitNotEnforced` event if you try. Set the Pod's swap limit too.

A Pod with a swap limit that lands on a node that cannot enforce it (a `NoSwap` node, or one with cgroup v1) still starts, without swap, and gets a `SwapLimitNotEnforced` warning event.

## Resize and status

You can change a swap limit on a running Pod through the `resize` subresource, the same way as CPU and memory, without a container restart. If you lower it below what the container already uses, the kubelet keeps the resize pending and finishes it once usage has dropped. While it waits, the `PodResizeInProgress` condition shows reason `Error` and a `ResizeError` event appears; that is expected and the kubelet keeps retrying.

Three resizes are refused as infeasible:

- editing the Pod-wide memory request when the Pod has no Pod-wide swap limit,
- raising a container's memory request to its limit while no swap limit exists on the container or on the Pod,
- changing a swap limit on a node where swap is off.

The applied limits appear in the Pod status: `status.containerStatuses[*].resources.limits.swap` for containers with their own limit, and `status.resources.limits.swap` for the Pod. A container that only inherits the Pod's limit does not show one, and a limit the kubelet did not apply is not shown at all.

> **Key idea:** `WorkloadControlledSwap` (alpha in v1.38) lets a container or a Pod state its own `limits.swap`; the first value found wins (container, then Pod, then node default), `0` always means no swap, and the scheduler never looks at it.
