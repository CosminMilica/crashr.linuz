---
title: "PodGroup"
order: 3
level: workload-api
summary: "The runtime PodGroup: policies, how Pods join it, creation order, deletion protection and its limits."
topics: ["PodGroup", "schedulingGroup", "basic", "gang"]
takeaways:
  - "A standalone `PodGroup` with no `workloadRef` is valid; Pods join it by name in the same namespace."
  - "`basic` places Pods independently; `gang` with `minCount: N` binds nothing unless N Pods fit at the same moment."
  - "`minCount` is the quorum, not the total: ten Pods with `minCount: 8` start once eight fit."
  - "Create the Workload, then the PodGroup, then Pods, and use a new PodGroup name for every run."
  - "Every Pod in a group must use the same `schedulerName`, and the group condition records only the first placement."
---

## One instance of a group

A `PodGroup` is the object the scheduler actually works with. It holds the scheduling policy for one running instance of a group and records whether that group was placed. A controller makes it from a `Workload` template, or you create it yourself.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 124" role="img" aria-label="A controller reads the Workload template, creates a PodGroup from it, then creates Pods. The scheduler reads the PodGroup and its Pods. Each Pod points back at its PodGroup through schedulingGroup.">
    <defs><marker id="pg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 35H188" marker-end="url(#pg-head)" />
    <path class="edge" d="M350 35H388" marker-end="url(#pg-head)" />
    <path class="edge" d="M550 35H588" marker-end="url(#pg-head)" />
    <text class="edge-label" x="169" y="12">creates</text>
    <text class="edge-label" x="369" y="12">creates</text>
    <text class="edge-label" x="569" y="12">read by</text>
    <g class="node node--muted"><rect x="1" y="15" width="148" height="40" rx="8" /><text x="75" y="35">Workload</text></g>
    <g class="node node--proc"><rect x="190" y="15" width="160" height="40" rx="8" /><text x="270" y="35">PodGroup</text></g>
    <g class="node node--proc"><rect x="390" y="15" width="160" height="40" rx="8" /><text x="470" y="35">Pods</text></g>
    <g class="node node--call"><rect x="590" y="15" width="108" height="40" rx="8" /><text x="644" y="35">scheduler</text></g>
    <text class="edge-label" x="370" y="90">each Pod points back to its PodGroup with schedulingGroup</text>
  </svg>
  <figcaption>The controller makes the group and its Pods; the scheduler reads them together and writes its verdict on the PodGroup</figcaption>
</figure>

The `Workload` is optional. A standalone PodGroup, with no `workloadRef`, is perfectly valid. This one asks for four Pods at once:

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata:
  name: trainer-workers-1
  namespace: ml
spec:
  schedulingPolicy:
    gang:
      minCount: 4
```

A Pod joins it through `spec.schedulingGroup`, which names a PodGroup in the same namespace:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: trainer-worker-0
  namespace: ml
spec:
  schedulingGroup:
    podGroupName: trainer-workers-1
  containers:
  - name: worker
    image: busybox:1.37
    command: ["sleep", "3600"]
```

Look at the group with `kubectl get podgroups` and `kubectl describe podgroup trainer-workers-1`.

## Two policies

| Policy | What the scheduler does | Use it when |
|---|---|---|
| `basic: {}` | places Pods independently, best effort; the group is feasible whatever number fits | you want the Pods grouped for visibility, priority or topology, but they can start one by one |
| `gang: {minCount: N}` | binds nothing unless at least N Pods fit at the same moment | the Pods are useless unless N of them run together |

Both policies evaluate the pending Pods of a group in one atomic scheduling cycle. Only `gang` adds the all-or-nothing rule. With `basic`, each Pod is otherwise scheduled as usual, and the group acts as a label.

`minCount` is the quorum, not the total. A group of ten Pods with `minCount: 8` starts once eight fit; the other two are placed when they can. Once running, the group can fall below `minCount` if Pods die. The scheduler then adds replacements only when the Pods already placed plus the newly feasible ones reach `minCount` again.

## Fields you may meet

| Field | Meaning |
|---|---|
| `spec.schedulingPolicy` | `basic` or `gang` (required) |
| `spec.workloadRef` | `workloadName` and `templateName`: the template this group came from |
| `spec.priorityClassName`, `spec.disruptionMode` | priority and preemption behavior (Priority module) |
| `spec.schedulingConstraints` | topology rules (Topology module) |
| `spec.parentCompositePodGroupName` | the parent in a hierarchy (Hierarchies module) |
| `spec.resourceClaims` | device claims shared by all Pods of the group; beta since v1.37 behind `DRAWorkloadResourceClaims`, off by default (the DRA section explains claims) |
| `status.conditions` | the scheduler's verdict, see the Gang cycle module |

## Lifecycle rules

- **Order of creation:** `Workload`, then `PodGroup`, then Pods. A PodGroup whose `workloadRef` points at a missing (or deleting) Workload is rejected by the API server. A Pod that names a PodGroup that does not exist yet simply stays Pending and is queued as soon as the group appears.
- **Ownership:** a controller-made PodGroup has an owner reference to the controller's object, so deleting that object garbage-collects the group.
- **Deletion protection:** a finalizer keeps a PodGroup alive until every Pod that refers to it is `Succeeded` or `Failed`.
- **Names:** a PodGroup name is a DNS subdomain, unique in the namespace. Use a new name for every run, for example by including the owner's UID. The scheduler cannot tell two runs apart if they reuse a name, and a reused name with a different policy can place Pods wrongly.
- **Immutable link:** `spec.schedulingGroup` on a Pod cannot change; a Pod never moves to another group.
- **One scheduler:** every Pod in a group must use the same `spec.schedulerName`, or the group is not scheduled.

Controller-managed groups (a Job creating its own) are the default. User-managed groups, where you create the PodGroup and put `schedulingGroup` in your Pod template, give you control over naming and timing at the price of doing the bookkeeping yourself.

> **Note:** The condition on a PodGroup describes the first placement only. If Pods later fail or get evicted, the PodGroup status is not updated; read the Pods for that.

> **Key idea:** A `PodGroup` carries one instance's policy and its scheduling verdict; Pods join it by name through `spec.schedulingGroup`, a `gang` group needs `minCount` Pods to fit at once, and every Pod in it must share one scheduler.
