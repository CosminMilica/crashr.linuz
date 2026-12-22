---
title: "Snapshots"
order: 1
level: storage-ops
summary: "What a VolumeSnapshot is, how it maps to VolumeSnapshotContent and a copy on the storage backend, who does the work, and what a snapshot is not."
topics: ["VolumeSnapshot", "VolumeSnapshotContent", "CSI", "snapshot controller"]
takeaways:
  - "A `VolumeSnapshot` is your namespaced request and a `VolumeSnapshotContent` is the cluster record of the copy, bound one to one."
  - "Snapshots are custom resources: the CRDs, the snapshot controller and a snapshot-capable CSI driver must be installed."
  - "`status.readyToUse` turns `true` when the snapshot is usable; `kubectl wait --for=jsonpath` can wait on it."
  - "A snapshot is not a backup: it usually sits on the same storage system, so copy data off the backend to survive its loss."
---

## A copy of a volume at one moment

A **snapshot** is a point-in-time copy of a volume, made by the storage system itself. It is fast and cheap on most backends, and it does not create a second usable volume. You take one before a risky change, such as a schema migration, and you can build a new volume from it later.

The snapshot API copies the pattern of persistent storage you already know:

| Storage | Snapshots | Who owns it | Scope |
|---|---|---|---|
| `PersistentVolumeClaim` | `VolumeSnapshot` | you, the user: "take a snapshot of this claim" | namespaced |
| `PersistentVolume` | `VolumeSnapshotContent` | the cluster: the real snapshot on the backend | cluster-wide |
| `StorageClass` | `VolumeSnapshotClass` | the administrator: which driver and policy to use | cluster-wide |

Binding works as it does for claims: a `VolumeSnapshot` is bound to exactly one `VolumeSnapshotContent`, one to one.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 270" role="img" aria-label="A PVC named shop-db is the source of a VolumeSnapshot named nightly. The snapshot controller binds the VolumeSnapshot one to one to a cluster-wide VolumeSnapshotContent object. The csi-snapshotter sidecar of the CSI driver then asks the storage backend to create the real snapshot.">
    <defs><marker id="snap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="30" y="20" width="240" height="44" rx="6" /><text x="150" y="42">PVC shop-db</text></g>
    <g class="node node--proc"><rect x="30" y="110" width="240" height="44" rx="6" /><text x="150" y="132">VolumeSnapshot nightly</text></g>
    <g class="node node--call"><rect x="410" y="110" width="260" height="44" rx="6" /><text x="540" y="132">VolumeSnapshotContent</text></g>
    <g class="node node--ok"><rect x="410" y="210" width="260" height="44" rx="6" /><text x="540" y="232">snapshot on the backend</text></g>
    <path class="edge" d="M150 64V108" marker-end="url(#snap-head)" />
    <text class="edge-label" x="215" y="92">source</text>
    <path class="edge" d="M270 132H408" marker-end="url(#snap-head)" />
    <text class="edge-label" x="340" y="122">bound 1:1</text>
    <path class="edge" d="M540 154V208" marker-end="url(#snap-head)" />
    <text class="edge-label" x="610" y="186">csi-snapshotter</text>
  </svg>
  <figcaption>You create the VolumeSnapshot; controllers create the content object and the real snapshot behind it</figcaption>
</figure>

## Not part of core Kubernetes

The three snapshot kinds are **custom resources**, not built-in objects. That has consequences:

- The CRDs, the snapshot controller and an optional validating webhook must be installed in the cluster. Distributions and managed services usually do this. If the CRDs are missing, creating any snapshot object fails with "no matches for kind".
- Only **CSI drivers** can take snapshots, and only if the driver implements the feature. The CSI driver's documentation says so.
- Two pieces of software do the work. The **snapshot controller** runs in the control plane, watches `VolumeSnapshot` and `VolumeSnapshotContent`, binds them and creates or deletes content objects. The **csi-snapshotter** sidecar runs next to the driver, watches `VolumeSnapshotContent` and calls the driver's `CreateSnapshot` and `DeleteSnapshot`.

```
kubectl get crd volumesnapshots.snapshot.storage.k8s.io
```

If that command finds the CRD, the API group is `snapshot.storage.k8s.io/v1`.

## Take a snapshot

Ask for a snapshot of a claim in the same namespace:

```yaml
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: nightly
  namespace: shop
spec:
  volumeSnapshotClassName: fast-snap
  source:
    persistentVolumeClaimName: shop-db
```

| Field | Meaning |
|---|---|
| `spec.source.persistentVolumeClaimName` | the claim to copy; this is how you ask for a **dynamic** snapshot |
| `spec.source.volumeSnapshotContentName` | an existing content object; this is how you use a **pre-provisioned** snapshot (next module) |
| `spec.volumeSnapshotClassName` | which class to use; if you leave it out, the default class for the driver is chosen |

The snapshot is usable when `status.readyToUse` becomes `true`. A script that must wait can use that field:

```
kubectl wait --for=jsonpath='{.status.readyToUse}'=true volumesnapshot/nightly -n shop --timeout=120s
```

## The claim is protected while it is copied

If you delete a PVC while a snapshot is being taken from it, the claim is not removed straight away. Deletion waits until the snapshot is ready or has been aborted. This protection stops you losing the data in the middle of a copy.

## What a snapshot is and is not

> **Note:** A snapshot is not a backup. It usually lives on the same storage system as the volume, so if that system or the account behind it is lost, the snapshots go with it. Copy data off the backend if you need to survive that.

- **Consistency**: the storage system copies blocks at one instant. A database that keeps data in memory or has writes half done is captured as if its power had been cut. Quiesce or flush the application first when that matters.
- **Cost**: many backends store only the changed blocks, so a snapshot is small at first and grows as the volume changes. Old snapshots you forget are a slow cost leak.
- **Group snapshots** of several volumes at once exist, but through the CSI project's own documentation and not through the API in this section.

> **Key idea:** A `VolumeSnapshot` is your request, a `VolumeSnapshotContent` is the cluster's record of the real copy, and the CSI driver makes it. These are custom resources, so the CRDs, the snapshot controller and a driver that supports snapshots must all be installed.
