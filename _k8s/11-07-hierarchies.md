---
title: "Hierarchies"
order: 7
level: workload-api
summary: "CompositePodGroup: gangs of gangs, multi-level topology, hierarchical quorum and the rules a tree must obey."
topics: ["CompositePodGroup", "minGroupCount", "parentCompositePodGroupName", "hierarchical quorum"]
takeaways:
  - "A `CompositePodGroup` holds child groups, and its gang policy uses `minGroupCount` instead of `minCount`."
  - "Pods still point at their leaf `PodGroup`, never at a composite; children name their parent in `parentCompositePodGroupName`."
  - "Quorum is checked bottom-up, then the scheduler places the tree top-down and binds all Pods at once or none."
  - "Each level may carry one topology constraint, carved out of the domain the parent already chose."
  - "A tree allows at most 5 levels, and all groups and Pods must share one priority, preemption policy and scheduler."
---

## A group of groups

Some applications are not one gang but several. Replicated training runs two identical replicas of four workers each, and either both replicas run or neither does. A single `minCount` cannot say that. A **CompositePodGroup** can: it holds child groups instead of Pods, and its policy applies to those children.

The feature is beta since v1.38 behind the `CompositePodGroup` gate (alpha in v1.37), off by default. It requires `GenericWorkload` and `TopologyAwareWorkloadScheduling` to be on as well.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="A tree. At the top, the root CompositePodGroup with a gang policy of minGroupCount 2. Below it two child PodGroups, replica-a and replica-b, each with a gang policy of minCount 4. Under each PodGroup, its Pods.">
    <defs><marker id="hi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M300 55L190 93" marker-end="url(#hi-head)" />
    <path class="edge" d="M400 55L510 93" marker-end="url(#hi-head)" />
    <path class="edge" d="M175 135V173" marker-end="url(#hi-head)" />
    <path class="edge" d="M525 135V173" marker-end="url(#hi-head)" />
    <g class="node node--call"><rect x="190" y="15" width="320" height="40" rx="8" /><text x="350" y="35">root: gang, minGroupCount 2</text></g>
    <g class="node node--proc"><rect x="40" y="95" width="270" height="40" rx="8" /><text x="175" y="115">replica-a: gang, minCount 4</text></g>
    <g class="node node--proc"><rect x="390" y="95" width="270" height="40" rx="8" /><text x="525" y="115">replica-b: gang, minCount 4</text></g>
    <g class="node node--muted"><rect x="40" y="175" width="270" height="40" rx="8" /><text x="175" y="195">4 Pods</text></g>
    <g class="node node--muted"><rect x="390" y="175" width="270" height="40" rx="8" /><text x="525" y="195">4 Pods</text></g>
  </svg>
  <figcaption>Interior nodes are CompositePodGroups; only the leaves are PodGroups, and only PodGroups hold Pods</figcaption>
</figure>

## Templates and runtime objects

In the Workload you nest templates: a `compositePodGroupTemplate` has its own policy and holds `podGroupTemplates` (or more composite templates). The composite gang policy uses `minGroupCount`, the number of child groups that must be placeable together.

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: Workload
metadata:
  name: sweep
  namespace: ml
spec:
  compositePodGroupTemplates:
  - name: root
    schedulingPolicy:
      gang:
        minGroupCount: 2
    podGroupTemplates:
    - name: replica-a
      schedulingPolicy:
        gang:
          minCount: 4
    - name: replica-b
      schedulingPolicy:
        gang:
          minCount: 4
```

At runtime a controller creates the objects top-down: the root `CompositePodGroup`, then each child `PodGroup` pointing at its parent with `spec.parentCompositePodGroupName`.

```yaml
apiVersion: scheduling.k8s.io/v1beta1
kind: CompositePodGroup
metadata:
  name: sweep-root-1
  namespace: ml
spec:
  workloadRef:
    workloadName: sweep
    templateName: root
  schedulingPolicy:
    gang:
      minGroupCount: 2
---
apiVersion: scheduling.k8s.io/v1beta1
kind: PodGroup
metadata:
  name: sweep-replica-a-1
  namespace: ml
spec:
  parentCompositePodGroupName: sweep-root-1
  workloadRef:
    workloadName: sweep
    templateName: replica-a
  schedulingPolicy:
    gang:
      minCount: 4
```

A root group leaves `parentCompositePodGroupName` empty. Pods still point at their leaf PodGroup with `schedulingGroup.podGroupName`, never at a composite.

## What the scheduler does with a tree

Quorum is computed bottom-up. A leaf gang group has quorum when it exists and at least `minCount` of its Pods exist (a `basic` leaf needs one Pod). A composite gang group has quorum when at least `minGroupCount` children have it (a `basic` composite needs one child). Only when the root has quorum, and at least one Pod is pending, does the tree enter the scheduling queue.

Then the scheduler works top-down on one snapshot: it generates candidate placements for the root, and for each one recursively places the children inside it, checking after each child whether the parent's policy is still reachable. If not, it rolls back and tries the next candidate. It scores the feasible candidates and commits the best, then binds all Pods at once. If the root cannot be placed, nothing is bound.

Conditions mirror PodGroups: `CompositePodGroupInitiallyScheduled`, with reasons `Scheduled`, `Unschedulable`, `SchedulerError` and `CompositePodGroupError` for an invalid layout. As with PodGroups, it is set once and never updated. If a parent loop exists (a group names itself as an ancestor) the tree never enters scheduling and gets no conditions.

## Multi-level topology

Each level may carry one topology constraint. Constraints resolve top-down: a child's candidate domains are carved out of the domain its parent already picked. This lets the whole run sit inside one zone while each part sits inside one rack of that zone. The keys are plain node labels, and the order you give them from parent to child is the order the scheduler subdivides.

## Rules a tree must obey

| Rule | Checked by |
|---|---|
| at most 5 levels (up to 4 composite levels plus the leaf PodGroups); at most 8 items in each template list | API server |
| a `basic` group cannot use disruption mode `all` | API server |
| the children of a `gang` composite must all be `gang` | API server at creation; scheduler at run time |
| the children of an `all` composite must all be `all` | API server and scheduler |
| all groups and Pods in the tree share one priority, preemption policy and `schedulerName` | scheduler |
| all groups refer to the same Workload | scheduler |
| every composite and every child that has a parent sets `workloadRef`; hierarchy references are immutable | API server |

A tree that breaks a run-time rule is not scheduled, and the groups report `CompositePodGroupError` or `PodGroupError`. Deleting is protected too: a composite cannot be fully deleted while any child group still exists.

The scheduler is greedy and visits siblings in a fixed order, so heterogeneous children that compete for the same nodes can fail depending on that order. Three habits help:

- Keep each leaf group uniform: the same requests, selectors and constraints. Put different Pod roles into different leaves under one composite.
- Send groups that need different hardware to different nodes (node selectors, affinity, taints), so one cannot take the other's nodes.
- Put a topology constraint only on the subtree that truly needs close placement. A root without constraints still gives you gang scheduling and shared preemption fate for the whole run.

Preemption treats composites the same way. A composite outranks a plain group of equal priority, a bigger composite outranks a smaller one, and the composite's `disruptionMode` decides whether children can be preempted separately.

> **Key idea:** A CompositePodGroup is a gang of groups: `minGroupCount` children must be placeable together, quorum is checked bottom-up, topology and preemption rules apply level by level, and the whole tree is validated for consistent policy, priority and scheduler before it is placed.
