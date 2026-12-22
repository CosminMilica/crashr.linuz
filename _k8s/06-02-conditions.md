---
title: "Conditions"
order: 2
level: pod-lifecycle
summary: "Pod conditions as checkpoints: PodScheduled to Ready, what each one means, readiness gates, DisruptionTarget and resize conditions."
topics: ["conditions", "Ready", "readinessGates", "DisruptionTarget"]
takeaways:
  - "Conditions in `status.conditions` are checkpoints with `type`, quoted `status` (`\"True\"`, `\"False\"`, `\"Unknown\"`) and `reason`."
  - "The order is `PodScheduled`, `PodReadyToStartContainers`, `Initialized`, `ContainersReady`, `Ready`; Services trust `Ready`."
  - "When a Pod is stuck, read the conditions from the top: the first `False` shows which stage failed."
  - "A readiness gate lets an outside controller hold `Ready` back until its own condition is `True`."
  - "`DisruptionTarget` says a Pod is about to be deleted; its reason names who: scheduler, taint manager, Eviction API, GC or kubelet."
---

## Why one word is not enough

A Pod can be `Running` and still unable to serve a single request. The phase cannot say that, so each Pod also carries a list of **conditions** under `status.conditions`. Each condition is a checkpoint: has the Pod passed it or not? Controllers read them, Services read them, and you read them when you debug.

Every entry has the same shape:

| Field | Meaning |
|---|---|
| `type` | the name of the checkpoint, such as `Ready` |
| `status` | `"True"`, `"False"` or `"Unknown"` (quoted strings, not booleans) |
| `reason` | short machine-readable cause in UpperCamelCase |
| `message` | a sentence for humans |
| `lastTransitionTime` | when `status` last changed |
| `lastProbeTime` | when it was last checked |
| `observedGeneration` | the `metadata.generation` of the Pod when the condition was recorded |

## The five lifecycle conditions

The kubelet sets these roughly in this order as a Pod moves toward serving traffic.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 354" role="img" aria-label="Five Pod conditions in order. PodScheduled, then PodReadyToStartContainers, then Initialized, then ContainersReady, then Ready. A separate box, readiness gates, feeds into Ready: Ready is true only when ContainersReady is true and every readiness gate is true.">
    <defs><marker id="cond-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 44V66" marker-end="url(#cond-head)" />
    <path class="edge" d="M190 104V126" marker-end="url(#cond-head)" />
    <path class="edge" d="M190 164V186" marker-end="url(#cond-head)" />
    <path class="edge" d="M190 224V246" marker-end="url(#cond-head)" />
    <path class="edge" d="M470 265H342" marker-end="url(#cond-head)" />
    <g class="node node--call"><rect x="40" y="4" width="300" height="40" rx="8" /><text x="190" y="24">PodScheduled</text></g>
    <g class="node node--proc"><rect x="40" y="66" width="300" height="38" rx="8" /><text x="190" y="85">PodReadyToStartContainers</text></g>
    <g class="node node--proc"><rect x="40" y="126" width="300" height="38" rx="8" /><text x="190" y="145">Initialized</text></g>
    <g class="node node--proc"><rect x="40" y="186" width="300" height="38" rx="8" /><text x="190" y="205">ContainersReady</text></g>
    <g class="node node--ok"><rect x="40" y="246" width="300" height="38" rx="8" /><text x="190" y="265">Ready</text></g>
    <g class="node node--muted"><rect x="470" y="246" width="200" height="38" rx="8" /><text x="570" y="265">readinessGates</text></g>
    <text class="edge-label" x="410" y="243">all must be True</text>
    <text class="edge-label" x="190" y="328">Ready is what Services look at</text>
  </svg>
  <figcaption>The kubelet fills in the conditions one after another; Ready is the last and the one that matters for traffic</figcaption>
</figure>

| Condition | True when | Typical reason it stays False |
|---|---|---|
| `PodScheduled` | a node has been chosen | no node fits: see the Scheduling section |
| `PodReadyToStartContainers` | the sandbox exists, networking is set up, volumes are mounted and requested dynamic resources are allocated | CNI or volume problem |
| `Initialized` | every init container has finished successfully | an init container is failing or still running |
| `ContainersReady` | every container reports ready | a readiness probe is failing, or a container is still starting |
| `Ready` | the Pod can serve requests and belongs in the load-balancing pool of every matching Service | any of the above |

Notes on specific ones:

- `PodReadyToStartContainers` is stable since v1.37. In its early days it was called `PodHasNetwork`, so you may find old posts using that name. Image pulling and container creation happen only after it is `True`. It goes back to `False` if the node reboots without evicting the Pod, because the sandbox is gone.
- A Pod **without** init containers gets `Initialized: True` early, before the sandbox is even created.
- `Ready` needs more than `ContainersReady`. The extra input is the list of **readiness gates** (below). A Pod that is not `Ready` is removed from Service endpoints; the Services section covers how.

To wait for a condition from a script or a pipeline:

```
kubectl wait --for=condition=Ready pod/shop-api --timeout=120s
kubectl get pod shop-api -o jsonpath='{.status.conditions[*].type}'
```

## Readiness gates

Sometimes the containers being ready is not enough. Maybe the Pod must also be registered in an external load balancer before it should receive traffic. A **readiness gate** lets an outside controller add its own condition to the Pod and hold `Ready` back until that condition is `True`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-web
spec:
  readinessGates:
    - conditionType: "lb.shop.example/registered"
  containers:
    - name: web
      image: nginx:1.29
      ports:
        - containerPort: 80
```

The rules:

1. `readinessGates` lists condition **types**. If a Pod has no such condition in `status.conditions`, the kubelet treats it as `False`.
2. The Pod is `Ready` only when all containers are ready **and** every gate is `True`. When the containers are ready but a gate is not, `Ready` is `False` with the reason `ReadinessGatesNotReady`.
3. The name must follow the label-key format, so use your own DNS-style prefix.
4. Something must write the condition. It is a `PATCH` on the Pod's **status** subresource, from a controller or operator using a client library, or `kubectl patch` with `--subresource=status`.

Most people never write a gate; they meet one because a load-balancer controller added it for them.

## Conditions for disruption and resize

Two groups of conditions are not part of the normal start-up sequence. They appear in response to events.

**`DisruptionTarget`** means the Pod is about to be deleted because of a disruption. Its `reason` says who is doing it:

| Reason | Who |
|---|---|
| `PreemptionByScheduler` | the scheduler is making room for a higher-priority Pod |
| `DeletionByTaintManager` | a `NoExecute` taint the Pod does not tolerate |
| `EvictionByEvictionAPI` | someone used the Eviction API (for example `kubectl drain`) |
| `DeletionByPodGC` | the Pod's node no longer exists |
| `TerminationByKubelet` | node-pressure eviction, graceful node shutdown, or preemption for a system-critical Pod |

An eviction for exceeding a container's own limit does **not** get this condition, because it was caused by the Pod and would repeat. The disruption may also be interrupted: the condition can show up on a Pod that is then not deleted, and it is cleared after a while. A Job can use these reasons in its Pod failure policy (Jobs section).

**Resize conditions** report an in-place change of CPU or memory (`PodResizePending` with the reason `Infeasible` or `Deferred`, `PodResizeInProgress`, and, with the `InPlacePodVerticalScalingSchedulerPreemption` feature gate, `SchedulerEvaluationCompleted`). You change resources through the Pod's `/resize` subresource. The QoS class (a later module) is fixed at creation, so a resize that would change it is refused. The Requests & limits section covers resizing; the more common way remains to edit the Deployment's template and let it replace the Pods.

> **Note:** a good habit when a Pod is stuck: read the conditions from the top. The first one that is `False` tells you which stage failed, and its `reason` and `message` usually name the cause.

> **Key idea:** conditions are checkpoints (PodScheduled, PodReadyToStartContainers, Initialized, ContainersReady, Ready) that complement the one-word phase; `Ready` is what Services trust, and readiness gates let an outside controller hold it back.
