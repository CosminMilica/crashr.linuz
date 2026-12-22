---
title: "Priority"
order: 5
level: workload-api
summary: "Priority, preemption policy and disruption mode for a PodGroup, and how workload-aware preemption picks victims."
topics: ["priorityClassName", "disruptionMode", "preemptionPolicy", "workload-aware preemption"]
takeaways:
  - "Name a `priorityClassName` on the PodGroup; every Pod must carry the same `priority` and `preemptionPolicy`, or `PodGroupError`."
  - "`preemptionPolicy: Never` turns workload-aware preemption off for the group."
  - "Disruption mode `single` (default) lets preemption take one Pod; `all` takes the whole group and needs a `gang` policy."
  - "`disruptionMode` governs scheduler preemption only; eviction API calls still follow PodDisruptionBudgets."
  - "Group-level preemption searches the whole cluster for victims, including whole groups, and keeps as many victims as possible."
---

## One priority for the whole group

A group gets its priority the same way a Pod does: from a PriorityClass. The class itself is the ordinary one; the Priority and eviction section explains it. What is new is where you name it: `spec.priorityClassName` on the PodGroup (or on a Workload template, which copies it).

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: training
value: 100000
preemptionPolicy: PreemptLowerPriority
---
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata:
  name: trainer-workers-1
  namespace: ml
spec:
  priorityClassName: training
  disruptionMode:
    all: {}
  schedulingPolicy:
    gang:
      minCount: 4
---
apiVersion: v1
kind: Pod
metadata:
  name: trainer-worker-0
  namespace: ml
spec:
  priorityClassName: training
  schedulingGroup:
    podGroupName: trainer-workers-1
  containers:
  - name: worker
    image: busybox:1.37
    command: ["sleep", "3600"]
```

The priority admission controller turns the class name into the integer `priority`. A name that does not exist is rejected. With no name, the `globalDefault` class applies, and with no such class the priority is 0.

The group's priority is the authority for all its Pods. That is why the Pod above names the same class: **every Pod must carry the same `priority` and `preemptionPolicy` as its group**. If one does not, the scheduler refuses the group and sets `PodGroupInitiallyScheduled=False` with reason `PodGroupError`. The priority also orders groups in the scheduling queue.

| Field | Behavior |
|---|---|
| `preemptionPolicy: PreemptLowerPriority` | the group may evict lower-priority Pods and groups to make room |
| `preemptionPolicy: Never` | workload-aware preemption is off for this group |
| omitted | resolved from the PriorityClass, else from the `globalDefault` class, else `PreemptLowerPriority` |

If you set `preemptionPolicy` yourself and it differs from what the class gives, admission rejects the group. In a Workload, every template must agree on `priorityClassName`, `priority` and `preemptionPolicy`; a Workload with templates that differ is rejected.

## Disruption mode

The disruption mode says how the scheduler may treat the group when it needs room for someone more important.

| Mode | Meaning | Use it when |
|---|---|---|
| `single` (default) | each Pod is its own victim; some can be taken and others left | the group tolerates losing a Pod, for example `basic` groups |
| `all` | if one Pod is preempted, all of them are | a gang that is useless with a missing member |

`all` needs a `gang` policy; the API server rejects `all` on a `basic` group, since a group placed Pod by Pod has no group-wide unit to disrupt.

> **Note:** The disruption mode governs scheduler preemption only. Voluntary evictions through the eviction API are still governed by PodDisruptionBudgets (the Pod lifecycle section), not by `disruptionMode`.

## Workload-aware preemption

Ordinary preemption looks at one Pod and one node at a time. That would be wrong for a gang: freeing room for one worker is pointless if the other three cannot fit. So when a group cannot be scheduled, the default preemption plugin runs a group-level step (at the `PodGroupPostFilter` extension point) with three differences:

1. **The cluster is one domain.** The scheduler looks for victims across all nodes at once.
2. **Groups are victims too.** It knows each victim's group and its disruption mode.
3. **One simulation, then give back.** It pretends to remove every candidate victim, places the whole preemptor group once, then adds victims back one by one wherever the group still fits. The result keeps as many victims as possible, though a different placement with fewer evictions may exist.

To decide who is spared, the scheduler ranks preemption units with a strict ladder:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 124" role="img" aria-label="The ranking of preemption victims, from most important to least. First priority: higher is more important. If equal, workload type: a PodGroup beats a single Pod. If equal, group size: a larger group beats a smaller one. If equal, start time: the one that started earlier wins.">
    <defs><marker id="pr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 35H189" marker-end="url(#pr-head)" />
    <path class="edge" d="M341 35H379" marker-end="url(#pr-head)" />
    <path class="edge" d="M531 35H569" marker-end="url(#pr-head)" />
    <text class="edge-label" x="170" y="12">tie</text>
    <text class="edge-label" x="360" y="12">tie</text>
    <text class="edge-label" x="550" y="12">tie</text>
    <g class="node node--call"><rect x="1" y="15" width="150" height="40" rx="8" /><text x="76" y="35">1 priority</text></g>
    <g class="node node--proc"><rect x="191" y="15" width="150" height="40" rx="8" /><text x="266" y="35">2 type</text></g>
    <g class="node node--proc"><rect x="381" y="15" width="150" height="40" rx="8" /><text x="456" y="35">3 group size</text></g>
    <g class="node node--proc"><rect x="571" y="15" width="127" height="40" rx="8" /><text x="634" y="35">4 age</text></g>
    <text class="edge-label" x="76" y="85">higher wins</text>
    <text class="edge-label" x="266" y="85">group over Pod</text>
    <text class="edge-label" x="456" y="85">larger wins</text>
    <text class="edge-label" x="634" y="85">older wins</text>
  </svg>
  <figcaption>The more important unit is spared; the first rule that separates two units decides</figcaption>
</figure>

Among candidate nodes the scheduler also prefers the ones that cost less: fewer PodDisruptionBudget violations first, then lower-priority and fewer victims.

When an ordinary single Pod preempts a Pod that belongs to a group, the group's priority and disruption mode count as well. That was not the case in v1.36, where only group-level preemption used these fields.

> **Key idea:** A group has one priority, taken from a PriorityClass and matched by every Pod in it; the disruption mode (`single` or `all`, and `all` only for gangs) says whether preemption may take one member or must take the whole group, and workload-aware preemption plans victims across the whole cluster.
