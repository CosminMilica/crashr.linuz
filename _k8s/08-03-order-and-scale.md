---
title: "Order & scale"
order: 3
level: stateful-daemon
summary: "How a StatefulSet creates and removes Pods one at a time, what podManagementPolicy Parallel changes, and the traps around zero grace periods, deleting, and replicas under apply or an autoscaler."
topics: ["podManagementPolicy", "OrderedReady", "Parallel", "scaling"]
takeaways:
  - "`OrderedReady` creates Pods from 0 up and removes them from the highest number down, one at a time."
  - "Each step waits for the lower-numbered Pods to be ready, so one unhealthy `queue-0` blocks every scale operation."
  - "`podManagementPolicy: Parallel` starts and stops all Pods at once; names, DNS and claims stay the same."
  - "A manifest with `replicas: 3` overrides manual scaling on the next apply; leave `replicas` out when an HPA controls it."
  - "Never set `terminationGracePeriodSeconds: 0`: it could start a second Pod with the same identity while the old one still writes."
---

## One step at a time

Clustered software often needs members to start in a known order: node 0 forms the cluster, node 1 joins it, node 2 joins after that. The default behaviour of a StatefulSet fits this. Four rules describe it, for N replicas:

1. Pods are created in order, `0` up to `N-1`.
2. Pods are removed in reverse order, `N-1` down to `0`.
3. Before the controller creates or removes a Pod, every Pod with a lower number must be running and ready (available, if you set `minReadySeconds`).
4. Before a Pod is terminated, every Pod with a higher number must be completely gone.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Scaling the queue StatefulSet from zero to three Pods: queue-0 is created and becomes ready, then queue-1 is created and becomes ready, then queue-2. Scaling down to one removes queue-2 first, then queue-1, and queue-0 stays.">
    <text class="edge-label" x="60" y="22">scale up</text>
    <g class="node node--ok"><rect x="130" y="6" width="160" height="30" rx="6" /><text x="210" y="21">queue-0 ready</text></g>
    <g class="node node--ok"><rect x="320" y="6" width="160" height="30" rx="6" /><text x="400" y="21">queue-1 ready</text></g>
    <g class="node node--call"><rect x="510" y="6" width="170" height="30" rx="6" /><text x="595" y="21">queue-2 starting</text></g>
    <defs><marker id="ord-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M290 21H318" marker-end="url(#ord-head)" />
    <path class="edge" d="M480 21H508" marker-end="url(#ord-head)" />
    <text class="edge-label" x="350" y="64">each Pod waits for the one before it to be ready</text>
    <text class="edge-label" x="60" y="122">scale down</text>
    <g class="node node--muted"><rect x="130" y="106" width="160" height="30" rx="6" /><text x="210" y="121">queue-0 stays</text></g>
    <g class="node node--call"><rect x="320" y="106" width="160" height="30" rx="6" /><text x="400" y="121">queue-1 second</text></g>
    <g class="node node--call"><rect x="510" y="106" width="170" height="30" rx="6" /><text x="595" y="121">queue-2 first</text></g>
    <path class="edge" d="M508 121H482" marker-end="url(#ord-head)" />
    <path class="edge" d="M318 121H292" marker-end="url(#ord-head)" />
    <text class="edge-label" x="350" y="164">each Pod waits for the one after it to be gone</text>
    <text class="edge-label" x="350" y="214">a stuck Pod holds up everything behind it</text>
  </svg>
  <figcaption>OrderedReady: up from the lowest number, down from the highest</figcaption>
</figure>

The side effect matters: if `queue-0` crashes while `queue-2` is still waiting to be created, the controller does not create `queue-2` until `queue-0` is back and ready. One unhealthy low-numbered Pod blocks every scale operation behind it.

## Parallel mode

Ordering costs time: ten Pods that each take a minute to become ready need ten minutes. If your application does not care about the order (each node is independent, or finds its peers by itself), set `podManagementPolicy: Parallel`.

| Policy | Create | Remove | Waits for ready |
|---|---|---|---|
| `OrderedReady` (default) | one at a time, ascending | one at a time, descending | yes |
| `Parallel` | all at once | all at once | no |

```yaml
spec:
  podManagementPolicy: Parallel
```

Parallel mode keeps the identity guarantees: names, ordinals, DNS records and claims work as before. Only the ordering stops. It also changes updates, as the next module shows.

## Scaling by hand and by tool

Scale with `kubectl scale statefulset queue --replicas=5`, or edit `spec.replicas`. Two cautions:

- **A manifest overrides manual scaling.** If you scale by command and later run `kubectl apply -f` on a file that says `replicas: 3`, the set goes back to 3.
- **Leave `replicas` out when something else controls it.** If a HorizontalPodAutoscaler (see the Autoscaling section) manages the set, do not put `replicas` in the manifest, or every apply fights the autoscaler. `replicas` defaults to 1 when it is missing.

Remember that scaling down keeps the claims by default, so scaling up later brings the old data back.

## Deleting and stopping

Deleting a StatefulSet gives no promise about the order in which its Pods stop. If your application needs a clean, ordered shutdown, scale the set to 0 first, wait until it is gone, then delete it.

Never set `terminationGracePeriodSeconds: 0` in a StatefulSet's Pod template. A zero grace period makes the API object go away before the container has stopped, so a new Pod with the same name could start while the old process is still running and writing to its volume. The "at most one Pod with this identity" guarantee depends on a real shutdown. The same reason is why a Pod on a node that stopped answering is not replaced automatically: the controller cannot know that the old Pod is truly stopped, and force-deleting it by hand tells the cluster that you checked.

> **Note:** because of these rules, the Pod of a StatefulSet on a failed node can stay in `Terminating` or `Unknown` until the node returns or you remove it. This is deliberate. Deployments favour availability, StatefulSets favour never running two Pods with one identity.

> **Key idea:** the default `OrderedReady` policy creates Pods from the lowest number and removes them from the highest, each step waiting on its neighbour; choose `Parallel` when the application does not need the order, and never use a zero grace period.
