---
title: "Preemption"
order: 2
level: eviction
summary: "How the scheduler removes lower-priority Pods to place a pending one: the steps, nominatedNodeName, preemptionPolicy Never, the limits, and troubleshooting."
topics: ["preemption", "preemptionPolicy", "nominatedNodeName", "PodDisruptionBudget"]
takeaways:
  - "Preemption removes strictly lower-priority Pods on one node so the pending Pod fits; equal priority never preempts."
  - "`nominatedNodeName` is a reservation hint, not a promise; the Pod may land elsewhere if room frees sooner."
  - "`preemptionPolicy: Never` keeps the queue advantage but waits for room, and the Pod can still be preempted itself."
  - "Victims keep running through their grace period, and PodDisruptionBudgets are only best effort during preemption."
  - "There is no cross-node preemption: the scheduler never removes a Pod on node B to make room on node A."
---

## Making room

Priority only orders the queue. If a high-priority Pod is first in the queue and no node has room for it, ordering does not help. **Preemption** is the next step: the scheduler may remove lower-priority Pods so the pending one fits.

Call the pending Pod P. The steps are:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 120" role="img" aria-label="The four steps of preemption. One: Pod P is pending and no node has room. Two: the scheduler looks for a node where removing lower-priority Pods would make P fit. Three: it deletes those victims, who finish within their grace period, and P records the chosen node in nominatedNodeName. Four: once the room is free, P is scheduled.">
    <defs><marker id="pre-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M158 32H192" marker-end="url(#pre-head)" />
    <path class="edge" d="M350 32H384" marker-end="url(#pre-head)" />
    <path class="edge" d="M542 32H576" marker-end="url(#pre-head)" />
    <g class="node node--proc"><rect x="2" y="2" width="156" height="60" rx="8" /><text x="80" y="22">1 P is pending</text><text x="80" y="44">no node fits</text></g>
    <g class="node node--call"><rect x="194" y="2" width="156" height="60" rx="8" /><text x="272" y="22">2 find a node</text><text x="272" y="44">P could fit</text></g>
    <g class="node node--call"><rect x="386" y="2" width="156" height="60" rx="8" /><text x="464" y="22">3 stop victims</text><text x="464" y="44">grace period</text></g>
    <g class="node node--ok"><rect x="578" y="2" width="156" height="60" rx="8" /><text x="656" y="22">4 schedule P</text><text x="656" y="44">on freed room</text></g>
    <text class="edge-label" x="464" y="96">status.nominatedNodeName is set to the chosen node</text>
  </svg>
  <figcaption>Preemption removes only as many lower-priority Pods as needed, then places the pending Pod</figcaption>
</figure>

The scheduler only considers a node if the answer to this question is yes: "if every Pod with lower priority than P left this node, would P fit?" It then removes just enough victims, not all of them. Victims must always have strictly **lower** priority than P. An equal priority never preempts.

You can watch it from the Pod's side. While P waits for the victims to leave, its status carries `nominatedNodeName`. That field is a reservation hint, not a promise:

- the scheduler tries the nominated node first, but P may land on another node if one frees up sooner
- if an even higher-priority Pod arrives and takes the freed room, the scheduler clears `nominatedNodeName`, and P may preempt elsewhere

A victim also gets a `DisruptionTarget` condition with the reason `PreemptionByScheduler`, and a `Preempted` event.

## Not all Pods preempt: preemptionPolicy

Sometimes you want a Pod to go **ahead in the queue** but not to destroy running work. A PriorityClass can say that with `preemptionPolicy`:

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: shop-report-patient
value: 50000
preemptionPolicy: Never
description: "Runs before other waiting Pods but never removes a running one."
```

| `preemptionPolicy` | Behaviour of Pods in the class |
|---|---|
| `PreemptLowerPriority` (default) | may preempt lower-priority Pods |
| `Never` | queued ahead of lower-priority Pods, but waits for room to free up naturally |

A `Never` Pod is still subject to the scheduler's back-off, so if it cannot fit it is retried less often and lower-priority Pods get their turn. And it can still be **preempted** by someone with a higher priority: `Never` only stops it being the aggressor. It suits long jobs (such as a data-science run) that are important but should not throw away somebody else's progress.

## Limits you should know

| Limit | What happens |
|---|---|
| victims get their grace period | the victim keeps running until its `terminationGracePeriodSeconds` ends, so P waits; meanwhile the scheduler goes on placing other Pods. A short grace period on low-priority Pods shortens the wait |
| PodDisruptionBudgets are best effort | the scheduler tries to pick victims whose budgets stay intact, but if none exist it preempts anyway and the budget is violated (the Pod lifecycle section covers budgets) |
| inter-Pod affinity to a lower-priority Pod | if P needs to be next to a Pod it would have to preempt, the rule cannot hold once that Pod is gone, so the scheduler skips the node. Make affinity point only at Pods of equal or higher priority |
| no cross-node preemption | the scheduler never removes a Pod on node B to make room on node A, even when that would clear a zone-wide anti-affinity conflict |

Which node does the scheduler pick when several would work? It looks for the node whose victims have the lowest priority. A node holding a protected Pod (a budget that would break) can lose to a node with higher-priority victims. The victims are always lower than P.

## Preemption in newer corners

Three variations exist; the first is on by default, the others are not.

| Case | What it adds |
|---|---|
| in-place resize | if a Pod's in-place resize cannot fit (`Deferred`), the scheduler can preempt lower-priority Pods on **that node**. Beta since v1.38, on by default (`InPlacePodVerticalScalingSchedulerPreemption`). A node can opt out with `spec.podPreemptionPolicy.disableResizePreemption`, a list of owner names; if the list has any entry, resize preemption is off on that node |
| DRA devices | preempting Pods that hold exclusive devices from a ResourceClaimTemplate. Alpha in v1.38, off by default (`DRAPreemption` feature gate) |
| Pod groups | a PodGroup can start preemption or be a victim; `GenericWorkload` is beta since v1.37 and off by default. The Workloads and gang scheduling section explains it |

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Pods are preempted when nothing seems pending | a Pod got a higher class by mistake. Fix its `priorityClassName`, or leave it empty for the default. Preemption with no pending Pod of higher priority is a bug worth reporting |
| victims were removed, but P is still Pending | the grace period is still running, or a Pod with an even higher priority took the room. Both are expected |
| a higher-priority Pod was removed before a lower one | the lower Pods sat on a node where P could not fit, or their budgets would break. The scheduler chose a different node |
| P waits forever and nothing is preempted | no lower-priority Pods to remove, or removing them would not make P fit (a node selector no node matches, for example) |

> **Key idea:** When a pending Pod does not fit, the scheduler may delete strictly lower-priority Pods on one node to make room, records its choice in `nominatedNodeName`, and honours grace periods and PodDisruptionBudgets only as far as it can; `preemptionPolicy: Never` keeps the queue advantage without the removal.
