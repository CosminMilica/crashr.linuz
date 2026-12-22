---
title: "QoS classes"
order: 7
level: pod-lifecycle
summary: "The three Quality of Service classes Kubernetes derives from requests and limits: Guaranteed, Burstable and BestEffort, the rules that assign them and what they change."
topics: ["QoS", "Guaranteed", "Burstable", "BestEffort"]
takeaways:
  - "QoS class is computed once from CPU and memory requests and limits and stored in `status.qosClass`; you never set it."
  - "`Guaranteed` needs every container to have requests equal to limits for CPU and memory; `BestEffort` has none; else `Burstable`."
  - "One container without a memory limit, even a sidecar or init container, keeps the whole Pod from being Guaranteed."
  - "Under node pressure eviction goes BestEffort, then Burstable, then Guaranteed, and Pods over their requests go first."
  - "A container over its limit is killed (memory) or throttled (CPU) alone; going over requests on a pressured node can evict the Pod."
---

## A label you do not write

Every Pod gets a **Quality of Service class**, and you never set it directly. Kubernetes computes it from the CPU and memory **requests and limits** in the Pod, once, when the Pod is created. It is stored in `status.qosClass`. Its main use is to decide who is evicted first when a node runs out of resources (the Priority & eviction section covers eviction in full).

What requests and limits are, and how to size them, belongs to the Requests, limits & quotas section. Here you only need the rules that turn them into a class.

## How the class is decided

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 264" role="img" aria-label="Decision tree for the QoS class. First question: does every container have a CPU and memory request and a CPU and memory limit, with request equal to limit for each? If yes, the class is Guaranteed. If no, second question: does any container have any CPU or memory request or limit? If yes, the class is Burstable. If no, the class is BestEffort.">
    <defs><marker id="qos-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M420 40H520" marker-end="url(#qos-head)" />
    <path class="edge" d="M210 80V120" marker-end="url(#qos-head)" />
    <path class="edge" d="M420 150H520" marker-end="url(#qos-head)" />
    <path class="edge" d="M210 180V218" marker-end="url(#qos-head)" />
    <text class="edge-label" x="470" y="28">yes</text>
    <text class="edge-label" x="230" y="104">no</text>
    <text class="edge-label" x="470" y="138">yes</text>
    <text class="edge-label" x="232" y="202">no</text>
    <g class="node node--call"><rect x="2" y="10" width="416" height="70" rx="8" /><text x="210" y="32">every container: CPU and memory</text><text x="210" y="56">request = limit, both above 0?</text></g>
    <g class="node node--ok"><rect x="520" y="20" width="200" height="40" rx="8" /><text x="620" y="40">Guaranteed</text></g>
    <g class="node node--call"><rect x="2" y="120" width="416" height="60" rx="8" /><text x="210" y="140">any CPU or memory request</text><text x="210" y="162">or limit anywhere in the Pod?</text></g>
    <g class="node node--proc"><rect x="520" y="130" width="200" height="40" rx="8" /><text x="620" y="150">Burstable</text></g>
    <g class="node node--muted"><rect x="2" y="220" width="416" height="38" rx="8" /><text x="210" y="239">BestEffort</text></g>
  </svg>
  <figcaption>Only CPU and memory count: a request for a GPU or another resource does not leave BestEffort</figcaption>
</figure>

| Class | Rule | Behaviour on a pressured node |
|---|---|---|
| `Guaranteed` | **every** container has CPU and memory requests **and** limits, all above zero, and request equals limit for each | last to be considered for eviction; cannot use more than its limits |
| `Burstable` | not Guaranteed, but at least one container has a CPU or memory request or limit | evicted after BestEffort Pods; may use more than it asked for when the node has room |
| `BestEffort` | no CPU or memory requests or limits anywhere | first to be evicted; may try to use any spare resources of the node |

Three small Pods show the difference.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: db-guaranteed
spec:
  containers:
    - name: db
      image: postgres:17
      resources:
        requests:
          cpu: 500m
          memory: 1Gi
        limits:
          cpu: 500m
          memory: 1Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: web-burstable
spec:
  containers:
    - name: web
      image: nginx:1.29
      resources:
        requests:
          cpu: 100m
          memory: 128Mi
        limits:
          memory: 256Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: scratch-besteffort
spec:
  containers:
    - name: shell
      image: busybox:1.37
      command: ["sleep", "3600"]
```

Check the result with:

```
kubectl get pod web-burstable -o jsonpath='{.status.qosClass}'
```

Common slips:

- **One container breaks it for the whole Pod.** If a Pod has three containers and one lacks a memory limit, the Pod is not Guaranteed. This includes sidecars and init containers that people forget.
- **Setting only the limit** makes the request default to the limit for that resource, which can make a Pod Guaranteed by accident.
- Setting a request without a limit is Burstable. Setting `cpu` limit equal to request but not memory is also Burstable.
- **Pod-level resources.** Pod-level resources are stable in v1.38: you can put requests and limits in `spec.resources`. Then Guaranteed means the Pod-level CPU and memory each have a request equal to the limit, above zero. If `spec.resources` sets neither, the class comes from the containers.

## What the class does, and what it does not

The class matters most in these places:

| Where | Effect |
|---|---|
| node-pressure eviction | the kubelet looks at BestEffort first, then Burstable, then Guaranteed; among candidates, only Pods **using more than they requested** are picked first |
| exclusive CPUs | Guaranteed Pods can get dedicated cores under the `static` CPU manager policy (Node resources section) |
| Linux memory protection (cgroup v2) | with the `MemoryQoS` feature gate (beta since v1.37, on by default) and kubelet settings `memoryThrottlingFactor` or `memoryReservationPolicy`, the class picks which protections apply; by default none of them is on |

Things the class does **not** control:

| Behaviour | Independent of the class |
|---|---|
| a container over its **limit** | the kubelet kills (memory) or throttles (CPU) that container; other containers in the Pod are untouched |
| a container over its **request** on a pressured node | the Pod becomes an eviction candidate, and **all** its containers stop |
| scheduler preemption | it does not look at the QoS class when choosing victims; priority decides (Priority & eviction section) |
| the Pod's total request or limit | always the sum over its containers |
| changing the class later | not possible; a resize that would change the class is refused |

> **Note:** BestEffort is fine for throwaway debug Pods. For a production service, aim for at least Burstable with real requests, and use Guaranteed (requests equal to limits) for the few workloads that must be the last to go, such as a database. The scheduler also uses **requests** to place Pods, so Pods without requests are packed onto nodes as if they were free.

> **Key idea:** QoS class is derived once from CPU and memory requests and limits: Guaranteed (all set and equal), Burstable (some set), BestEffort (none); under node pressure the order of removal is BestEffort, then Burstable, then Guaranteed.
