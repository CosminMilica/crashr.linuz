---
title: "Updating"
order: 4
level: stateful-daemon
summary: "The StatefulSet update strategies: RollingUpdate from the highest ordinal, partition for canaries, maxUnavailable, OnDelete and Recreate, the stuck-rollout trap, and revision history."
topics: ["updateStrategy", "partition", "Recreate", "ControllerRevision"]
takeaways:
  - "`RollingUpdate` replaces Pods one at a time from the highest ordinal; `OnDelete` waits for you; `Recreate` stops everything first."
  - "`partition` holds back low ordinals: only Pods with an ordinal greater than or equal to it get the new template."
  - "Stage a rollout by setting `partition` to `replicas`, changing the template, then lowering it one step at a time."
  - "After a bad rollout, reverting the template is not enough: delete the Pods that run the bad template by hand."
  - "`kubectl rollout undo statefulset/queue --to-revision=3` restores a template from a ControllerRevision, never the data."
---

## Choosing a strategy

When you change `spec.template` (an image, a label, an annotation, resource requests), the StatefulSet decides what to do from `spec.updateStrategy.type`.

| Type | What happens | Use it when |
|---|---|---|
| `RollingUpdate` (default) | the controller replaces Pods one by one, highest ordinal first | you want automatic, ordered updates |
| `OnDelete` | nothing, until you delete a Pod; the new Pod then uses the new template | you want to decide the moment of every Pod, for example one per maintenance window |
| `Recreate` | all Pods are deleted, then new ones are created | two versions must never run together |

## Rolling update

The rolling update follows the same order as a scale-down. It deletes `queue-2`, creates it again from the new template, waits until it is ready, and only then does `queue-1`, then `queue-0`. If you set `minReadySeconds`, the controller also waits that many seconds after the Pod turned ready, which catches an app that passes its first probe and then crashes.

With one Pod at a time, a three-node cluster always keeps two nodes running. Make sure the readiness probe (see the Pod lifecycle section) really means "this node has joined and has caught up", because the update trusts it.

### Partition: update only some Pods

`spec.updateStrategy.rollingUpdate.partition` holds back the low ordinals. Pods with an ordinal **greater than or equal to** the partition are updated, the rest stay on the old template, and if you delete a held-back Pod it comes back with the old template.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 196" role="img" aria-label="A StatefulSet with five Pods and partition 3. When the template changes, queue-4 and queue-3 are updated to the new version. queue-2, queue-1 and queue-0 stay on the old version. Lowering the partition to 0 updates the rest.">
    <text class="edge-label" x="60" y="22">partition 3</text>
    <g class="node node--muted"><rect x="130" y="6" width="90" height="30" rx="6" /><text x="175" y="21">queue-0</text></g>
    <g class="node node--muted"><rect x="236" y="6" width="90" height="30" rx="6" /><text x="281" y="21">queue-1</text></g>
    <g class="node node--muted"><rect x="342" y="6" width="90" height="30" rx="6" /><text x="387" y="21">queue-2</text></g>
    <g class="node node--ok"><rect x="448" y="6" width="90" height="30" rx="6" /><text x="493" y="21">queue-3</text></g>
    <g class="node node--ok"><rect x="554" y="6" width="90" height="30" rx="6" /><text x="599" y="21">queue-4</text></g>
    <text class="edge-label" x="281" y="60">old template, below the partition</text>
    <text class="edge-label" x="571" y="60">new template</text>
    <text class="edge-label" x="60" y="122">partition 0</text>
    <g class="node node--ok"><rect x="130" y="106" width="90" height="30" rx="6" /><text x="175" y="121">queue-0</text></g>
    <g class="node node--ok"><rect x="236" y="106" width="90" height="30" rx="6" /><text x="281" y="121">queue-1</text></g>
    <g class="node node--ok"><rect x="342" y="106" width="90" height="30" rx="6" /><text x="387" y="121">queue-2</text></g>
    <g class="node node--ok"><rect x="448" y="106" width="90" height="30" rx="6" /><text x="493" y="121">queue-3</text></g>
    <g class="node node--ok"><rect x="554" y="106" width="90" height="30" rx="6" /><text x="599" y="121">queue-4</text></g>
    <text class="edge-label" x="387" y="160">lowering the partition releases the rest, highest first</text>
  </svg>
  <figcaption>With five replicas and partition 3, only queue-3 and queue-4 get the new template</figcaption>
</figure>

A common pattern: set the partition to `replicas`, change the template (nothing updates), then lower the partition by one at a time, checking each Pod. A partition larger than `replicas` keeps every Pod on the old template. This is a staged rollout, not a traffic canary: the controller does not look at errors for you.

```yaml
spec:
  updateStrategy:
    type: RollingUpdate
    rollingUpdate:
      partition: 3
```

### More than one Pod at a time

`rollingUpdate.maxUnavailable` sets how many Pods may be down during the update (a number or a percentage). It cannot be 0, and the default is 1. This field is beta; its gate `MaxUnavailableStatefulSet` is on by default in v1.38 (it was off by default from v1.35.4 to v1.36, and on again from v1.37). It counts the Pods in the update range, and any unavailable Pod in that range is part of the count.

Together with `podManagementPolicy: Parallel`, the controller terminates and recreates up to `maxUnavailable` Pods at once ("bursting"), and they may become ready in any order. Do not use it for software that needs strict ordering.

## Recreate

`Recreate` deletes every Pod at once, waits for all of them to stop, and then creates the new ones. The old and the new version never overlap, and the cost is downtime for the whole update. Use it for software that cannot share data between two versions: an on-disk format that changes, or exclusive access to a resource.

The new Pods are created following `podManagementPolicy`: one by one with `OrderedReady`, all together with `Parallel`.

> **Note:** the `Recreate` type is beta in v1.38 (alpha in v1.37), and on by default through the `StatefulSetRecreateStrategy` feature gate. To switch it off you must disable the gate on both the kube-apiserver and the kube-controller-manager.

## The stuck rollout

With `OrderedReady` and `RollingUpdate`, a template that never gets ready (a bad image, a wrong config) stops the rollout at the first Pod and it waits. Reverting the template is **not enough**: the controller keeps waiting for the broken Pod to turn ready, and it never does. After you revert, delete the Pods that already run the bad template, and the controller recreates them from the good one. This is a known issue of the controller.

## Revisions and rollback

Every template change is stored as a **ControllerRevision**, a snapshot that the controller uses for rollback, as ReplicaSets do for a Deployment. `spec.revisionHistoryLimit` caps how many are kept (default 10; do not set 0, which removes the ability to roll back).

```
kubectl rollout history statefulset/queue
kubectl rollout undo statefulset/queue --to-revision=3
kubectl get controllerrevisions
```

`undo` applies the template of that revision and records it as a new revision. Revisions record only the Pod template. They are not a backup of the data.

> **Key idea:** a StatefulSet updates one Pod at a time from the highest ordinal, and a partition lets you stage it; use `OnDelete` or `Recreate` when you must control the moment, and remember that after a failed rollout you must delete the broken Pods yourself.
