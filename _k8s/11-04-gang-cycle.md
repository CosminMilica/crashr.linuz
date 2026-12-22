---
title: "Gang cycle"
order: 4
level: workload-api
summary: "How kube-scheduler admits, places and binds a group, and how to read the PodGroup conditions when it will not start."
topics: ["PreEnqueue", "PodGroupInitiallyScheduled", "minCount", "scheduler"]
takeaways:
  - "The gang is held at `PreEnqueue` until the PodGroup exists and at least `minCount` Pods have been created."
  - "The scheduler places the group on one snapshot and binds only if `minCount` Pods fit; otherwise nothing is bound."
  - "Read the verdict in the PodGroup condition `PodGroupInitiallyScheduled`, which never changes once `True`."
  - "`Unschedulable` means no room, while `PodGroupError` means Pods and group disagree on priority, preemption policy or scheduler."
  - "Placement is greedy and does not backtrack, so keep the Pods of a group alike."
---

## From held Pods to bound Pods

For a Pod in a `gang` group the scheduler changes its routine. It does not take the Pods one by one. It waits until the group could possibly start, then evaluates the whole group as one unit.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 274" role="img" aria-label="Flow of a gang. Pods wait in PreEnqueue until the PodGroup exists and at least minCount Pods exist. The group then enters the queue and the scheduler takes a snapshot, finds placements for the Pods, and checks the count against minCount. If at least minCount fit, those Pods are bound. If not, none are bound, the group is requeued, and preemption may run.">
    <defs><marker id="gc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 35H208" marker-end="url(#gc-head)" />
    <path class="edge" d="M410 35H448" marker-end="url(#gc-head)" />
    <path class="edge" d="M560 55V93" marker-end="url(#gc-head)" />
    <path class="edge" d="M530 137L400 193" marker-end="url(#gc-head)" />
    <path class="edge" d="M610 137L630 193" marker-end="url(#gc-head)" />
    <text class="edge-label" x="340" y="160">at least minCount fit</text>
    <text class="edge-label" x="650" y="170">fewer</text>
    <g class="node node--muted"><rect x="1" y="15" width="168" height="40" rx="8" /><text x="85" y="35">Pods created</text></g>
    <g class="node node--call"><rect x="210" y="15" width="200" height="40" rx="8" /><text x="310" y="35">PreEnqueue hold</text></g>
    <g class="node node--proc"><rect x="450" y="15" width="248" height="40" rx="8" /><text x="574" y="35">group enters queue</text></g>
    <g class="node node--proc"><rect x="450" y="95" width="248" height="40" rx="8" /><text x="574" y="115">snapshot, place Pods</text></g>
    <g class="node node--ok"><rect x="250" y="195" width="300" height="40" rx="8" /><text x="400" y="215">bind the placed Pods</text></g>
    <g class="node node--call"><rect x="570" y="195" width="128" height="40" rx="8" /><text x="634" y="215">bind none</text></g>
  </svg>
  <figcaption>The hold at PreEnqueue and the single placement decision are what make the group all-or-nothing</figcaption>
</figure>

The steps, for each gang `PodGroup`:

1. **Hold.** Pods wait in the `PreEnqueue` phase until the PodGroup object exists and the number of Pods created for it (placed or not) is at least `minCount`. Creating three of four Pods does nothing yet.
2. **Place.** The group enters the queue. The scheduler takes one snapshot of the cluster, sorts the pending Pods (by priority, then by when it first saw them) and finds a node for each with the normal filter and score steps. It does not run per-Pod preemption.
3. **Check.** After each Pod it asks whether the placed count, including Pods placed in earlier cycles, reaches `minCount`. The check is the `PlacementFeasible` extension point, implemented by the `GangScheduling` plugin.
4. **Decide.** If enough Pods fit, those Pods go to binding together. The rest are requeued at once, without backoff, so they can try to preempt. If not enough fit, nothing is bound. The Pods go back to the unschedulable queue, and other work can use the capacity meanwhile.

When the group is unschedulable, the scheduler runs a group-level preemption step (see the Priority module). Even if that step succeeds, no Pod is bound in that cycle: the group is requeued and tried again later, with the normal backoff.

> **Note:** From v1.38 the `GangScheduling` plugin works only at `PreEnqueue` and `PlacementFeasible`; it no longer uses the `Permit` extension point. A custom `KubeSchedulerConfiguration` that lists it under `plugins.permit.enabled` stops `kube-scheduler` from starting, so remove that line before upgrading.

## Reading the result

The scheduler writes one condition on the PodGroup, `PodGroupInitiallyScheduled`:

| Status | Reason | Meaning |
|---|---|---|
| `True` | `Scheduled` | placed; for a gang, at least `minCount` Pods |
| `False` | `Unschedulable` | no room, an affinity or anti-affinity rule blocks it, or an ancestor group could not be placed |
| `False` | `SchedulerError` | an internal scheduler error, for example while parsing a `nodeAffinity` |
| `False` | `PodGroupError` | the layout is invalid: scheduler names, priority or preemption policy differ between the group and its Pods, or a hierarchy is too deep |

Once the condition is `True` it never changes. It is a record of the first placement, not a health check. A Pod that failed only because its group failed shows a `PodScheduled=False` condition that names the group instead of repeating the reason; go to the group for the details:

```shell
kubectl describe podgroup trainer-workers-1
kubectl get podgroup trainer-workers-1 -o jsonpath='{.status.conditions}'
```

## Why a gang does not start

| Symptom | Likely cause |
|---|---|
| Pods Pending, the PodGroup has no condition yet | fewer than `minCount` Pods exist yet (held at `PreEnqueue`), or the PodGroup does not exist |
| `PodGroupInitiallyScheduled=False`, `Unschedulable` | the cluster cannot fit `minCount` Pods at once; the group waits for capacity or preemption |
| `False`, `PodGroupError` | Pods and group disagree on priority, preemption policy or `schedulerName` |
| Pod stays Pending after a node loss | the placed count is below `minCount`, and the replacement alone cannot bring it back |

The placement is greedy. It works through the Pods in a fixed order and does not backtrack, so for a group whose Pods differ in size or depend on each other (affinity, spread constraints) a valid placement may exist and still not be found. Groups of identical Pods without such dependencies are found reliably. Keep the Pods of a group alike.

> **Key idea:** A gang is held until `minCount` Pods exist, then placed in one cycle on one snapshot and bound only if `minCount` of them fit; read the verdict on the PodGroup's `PodGroupInitiallyScheduled` condition, which records the first placement only.
