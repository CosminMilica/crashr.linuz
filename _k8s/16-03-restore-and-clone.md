---
title: "Restore & clone"
order: 3
level: storage-ops
summary: "Create a new PVC pre-filled from a VolumeSnapshot or from another PVC with dataSource, the rules that cloning has, and the volume mode change that needs an annotation."
topics: ["dataSource", "restore", "clone", "sourceVolumeMode"]
takeaways:
  - "`spec.dataSource` on a new claim makes the volume start filled from a `VolumeSnapshot` or another PVC."
  - "A snapshot source needs `apiGroup: snapshot.storage.k8s.io`; a PVC source leaves `apiGroup` out; both stay in the claim namespace."
  - "A clone needs a bound source not used by a Pod, the same volume mode and a size equal or larger."
  - "Restored and cloned volumes are independent, and changing the volume mode on restore needs an admin annotation on the content."
---

## A claim that starts with data

A new `PersistentVolumeClaim` normally gets an empty volume. The field `spec.dataSource` changes that: the driver is asked to create the volume **already filled** from a source. Two kinds of source are built in.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Three sources can fill a new volume. No data source gives an empty volume. A VolumeSnapshot as dataSource restores the volume from the snapshot. A PVC as dataSource clones the volume. The claim is bound to a new PersistentVolume that is independent of the source.">
    <defs><marker id="rst-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="30" y="20" width="250" height="44" rx="6" /><text x="155" y="42">no dataSource</text></g>
    <g class="node node--proc"><rect x="30" y="100" width="250" height="44" rx="6" /><text x="155" y="122">VolumeSnapshot</text></g>
    <g class="node node--proc"><rect x="30" y="180" width="250" height="44" rx="6" /><text x="155" y="202">PVC (same namespace)</text></g>
    <g class="node node--ok"><rect x="470" y="20" width="200" height="204" rx="6" /><text x="570" y="122">new volume</text></g>
    <path class="edge" d="M280 42H468" marker-end="url(#rst-head)" />
    <path class="edge" d="M280 122H468" marker-end="url(#rst-head)" />
    <path class="edge" d="M280 202H468" marker-end="url(#rst-head)" />
    <text class="edge-label" x="375" y="34">empty</text>
    <text class="edge-label" x="375" y="114">restore</text>
    <text class="edge-label" x="375" y="194">clone</text>
  </svg>
  <figcaption>The source decides what the new volume starts with; afterwards the volume stands on its own</figcaption>
</figure>

## Restore from a snapshot

Point `dataSource` at the snapshot. The claim must be in the same namespace as the snapshot.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-db-restored
  namespace: shop
spec:
  storageClassName: fast
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 20Gi
  dataSource:
    apiGroup: snapshot.storage.k8s.io
    kind: VolumeSnapshot
    name: nightly
```

The `apiGroup` is needed for a snapshot because it is not a core kind. Ask for at least the size of the original volume.

## Clone another claim

A **clone** is a duplicate of an existing volume made by the backend, with no snapshot object in between. The source here is another PVC, so `apiGroup` is left out (core group).

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-db-copy
  namespace: shop
spec:
  storageClassName: fast
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 20Gi
  dataSource:
    kind: PersistentVolumeClaim
    name: shop-db
```

Rules for cloning:

| Rule | Detail |
|---|---|
| CSI only | the driver must support cloning, and the volume must come from a dynamic provisioner |
| same namespace | source and new claim live in one namespace |
| source must be free | it has to be bound and not in use by a Pod |
| same volume mode | a `Block` clone needs a `Block` source, and a `Filesystem` clone a `Filesystem` source |
| size | `resources.requests.storage` is required and must be equal to or larger than the source |
| class | the new claim may use the same `StorageClass` or a different one; leave `storageClassName` out to get the default |

After provisioning, the clone is an ordinary, independent volume. You can snapshot, resize, clone or delete it, and the source can change or disappear without any effect on it.

## Restore or clone?

| You have | Use | Why |
|---|---|---|
| a running volume and want a copy for testing | clone | one step, no extra object |
| a point in time to return to, maybe several copies later | snapshot, then restore | the snapshot is a reusable record |
| data to keep after the claim is deleted | snapshot | a clone can only be made while the source claim exists and is free |

## Changing the volume mode on restore

Restoring a `Filesystem` snapshot as a `Block` volume (or the other way round) reads the data in a different way, so it is blocked by default. If you are sure you need it, an administrator adds the annotation `snapshot.storage.kubernetes.io/allow-volume-mode-change: "true"` to the `VolumeSnapshotContent` of that snapshot. The check can only work when the content records `spec.sourceVolumeMode`, which a driver sets for dynamic snapshots and an administrator sets for imported ones.

```yaml
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotContent
metadata:
  name: imported-shop-db
  annotations:
    snapshot.storage.kubernetes.io/allow-volume-mode-change: "true"
spec:
  deletionPolicy: Retain
  driver: csi.example.com
  source:
    snapshotHandle: 7bdd0de3-aaeb-11e8-9aae-0242ac110002
  sourceVolumeMode: Filesystem
  volumeSnapshotRef:
    name: restore-point
    namespace: shop
```

> **Note:** On a cluster with several zones, a snapshot may only be usable where its data is stored. Recording that placement and using it when the volume is restored is an alpha feature of the CSI sidecars, behind the `VolumeSnapshotTopology` feature gate on the csi-snapshotter and the external-provisioner. It is not a Kubernetes core gate.

> **Key idea:** Put a `VolumeSnapshot` or a PVC in `spec.dataSource` and the new claim starts full instead of empty. Restore needs a snapshot; clone needs a free source claim in the same namespace and the same volume mode; either way the result is independent.
