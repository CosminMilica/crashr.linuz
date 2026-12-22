---
title: "Capacity"
order: 6
level: storage-ops
summary: "How the scheduler avoids nodes that cannot create a volume: CSIStorageCapacity objects, the CSIDriver storageCapacity flag, WaitForFirstConsumer, and what still goes wrong."
topics: ["CSIStorageCapacity", "CSIDriver", "WaitForFirstConsumer", "scheduling"]
takeaways:
  - "Capacity tracking lets the scheduler skip nodes where the driver cannot create the volume, so Pods are not placed and dropped."
  - "The driver publishes `CSIStorageCapacity` objects per class, and its `CSIDriver` must set `storageCapacity: true`."
  - "It applies only to a not-yet-created volume of a CSI class with `WaitForFirstConsumer`, not to `Immediate` or inline volumes."
  - "Numbers can be stale, so a first-try placement is likelier but not guaranteed; a Pod with several new volumes can stick."
---

## The problem: a node that cannot provide the volume

Storage is not the same everywhere. A network disk may exist only in one zone. A local disk exists only on one node. And any backend can run out of space. If the scheduler puts a Pod on a node, only for the driver to find there is no room to create the volume, the Pod waits, the placement is dropped and the scheduler tries again.

**Storage capacity tracking** gives the scheduler the numbers up front, so it can leave out nodes that cannot provide the volume. It has been stable since v1.24.

## The two API pieces

| Piece | Who writes it | What it says |
|---|---|---|
| `CSIStorageCapacity` | the CSI driver, in the namespace where it is installed | for one `StorageClass`: how much space is free, the largest single volume, and which nodes can reach that storage |
| `CSIDriver` `spec.storageCapacity` | the driver's installation | `true` means "scheduler, take my capacity into account" |

A `CSIStorageCapacity` object looks like this. Drivers create it for you:

```yaml
apiVersion: storage.k8s.io/v1
kind: CSIStorageCapacity
metadata:
  name: csisc-zone-a
  namespace: kube-system
storageClassName: fast
capacity: 400Gi
maximumVolumeSize: 100Gi
nodeTopology:
  matchLabels:
    topology.kubernetes.io/zone: zone-a
```

| Field | Meaning |
|---|---|
| `storageClassName` | the class this number is for |
| `capacity` | free space in this segment of the storage |
| `maximumVolumeSize` | the largest single volume that could be created there |
| `nodeTopology` | a label selector: the nodes with access to this segment |

```
kubectl get csistoragecapacities -A
```

## When the scheduler uses the numbers

All three conditions must hold:

1. The Pod uses a volume that **does not exist yet**.
2. The volume's `StorageClass` uses a CSI driver and has `volumeBindingMode: WaitForFirstConsumer`.
3. The `CSIDriver` object sets `storageCapacity: true`.

Then the scheduler keeps only the nodes where the volume's size fits within a `CSIStorageCapacity` object whose topology includes that node. The check is simple: it compares size against capacity, nothing else.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 330" role="img" aria-label="The scheduler filters nodes using CSIStorageCapacity and picks a node. The driver is asked to create the volume on that node. If it succeeds the Pod runs. If it fails because the capacity information was out of date, the node choice is reset and the scheduler tries again.">
    <defs><marker id="cap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="30" y="20" width="300" height="44" rx="6" /><text x="180" y="42">filter by capacity, pick node</text></g>
    <g class="node node--proc"><rect x="30" y="120" width="300" height="44" rx="6" /><text x="180" y="142">driver creates volume there</text></g>
    <g class="node node--ok"><rect x="30" y="230" width="300" height="44" rx="6" /><text x="180" y="252">volume binds, Pod starts</text></g>
    <g class="node node--muted"><rect x="420" y="120" width="250" height="44" rx="6" /><text x="545" y="142">out of space: reset</text></g>
    <path class="edge" d="M180 64V118" marker-end="url(#cap-head)" />
    <path class="edge" d="M180 164V228" marker-end="url(#cap-head)" />
    <text class="edge-label" x="215" y="200">success</text>
    <path class="edge" d="M330 142H418" marker-end="url(#cap-head)" />
    <text class="edge-label" x="375" y="132">fails</text>
    <path class="edge" d="M545 120V42H332" marker-end="url(#cap-head)" />
    <text class="edge-label" x="470" y="32">try again</text>
  </svg>
  <figcaption>The node choice is a first guess; the driver's answer confirms it or sends the Pod back to the scheduler</figcaption>
</figure>

## Cases where it does not apply

- **`Immediate` binding**: the driver creates the volume as soon as the claim exists, without looking at Pods. The scheduler then places Pods where the volume is reachable.
- **CSI ephemeral volumes** (`csi:` inline in the Pod): scheduling ignores capacity, on the assumption that they are small and node-local.
- **Numbers that are out of date**: the check can still pass for a node that has just filled up. That case is the retry loop in the diagram.

> **Note:** One Pod with several new volumes can get stuck for good. The first volume may be created in a zone that then has no room for the second. Kubernetes does not undo this by itself: add capacity, or delete the volume that was already created.

> **Key idea:** With `WaitForFirstConsumer`, a driver that sets `storageCapacity: true` and publishes `CSIStorageCapacity` objects lets the scheduler skip nodes with too little room. It improves the odds of a first-try placement but cannot guarantee it, because the numbers can be stale.
