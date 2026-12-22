---
title: "Snapshot classes"
order: 2
level: storage-ops
summary: "VolumeSnapshotClass fields, the default class per driver, deletionPolicy Delete or Retain, and importing an existing backend snapshot as a pre-provisioned one."
topics: ["VolumeSnapshotClass", "deletionPolicy", "pre-provisioned", "VolumeSnapshotContent"]
takeaways:
  - "A `VolumeSnapshotClass` names the CSI `driver` and a required `deletionPolicy`, and cannot be edited after creation."
  - "With no class named, the default class of the PVC storage driver is used; keep exactly one default per driver or creation fails."
  - "`Delete` suits rotating snapshots; `Retain` suits the one before a major upgrade, but someone must clean up the backend."
  - "To import an existing backend snapshot, write a `VolumeSnapshotContent` with `snapshotHandle` and bind a `VolumeSnapshot` to it."
---

## The class

A `VolumeSnapshotClass` plays the role a `StorageClass` plays for volumes. It says which CSI driver takes the snapshot, what happens to the backend copy when the snapshot object is deleted, and any driver-specific settings. A separate class kind is needed because snapshot settings can differ for snapshots of the same volume, and a `StorageClass` cannot express that.

```yaml
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotClass
metadata:
  name: fast-snap
  annotations:
    snapshot.storage.kubernetes.io/is-default-class: "true"
driver: csi.example.com
deletionPolicy: Delete
```

| Field | Rule |
|---|---|
| `driver` | required; the CSI driver that takes the snapshots |
| `deletionPolicy` | required; `Delete` or `Retain` |
| `parameters` | free-form, driver-specific settings; see the driver's documentation |
| annotation `snapshot.storage.kubernetes.io/is-default-class: "true"` | makes the class the default for its driver |

The name of the class is how users pick it, and a class cannot be edited after it is created. To change a setting, create a new class and point new snapshots at it.

## Which class does a snapshot get

When a `VolumeSnapshot` names no class, Kubernetes looks at the PVC's `StorageClass`, takes its CSI driver, and picks the default `VolumeSnapshotClass` for **that driver**. So a cluster with two drivers can have two default snapshot classes, one each.

> **Note:** Keep exactly one default class per driver. With two defaults for the same driver, Kubernetes cannot choose and creating the snapshot fails.

## What happens on delete

Deleting a `VolumeSnapshot` triggers the `deletionPolicy`. The policy is copied from the class into the content object when the snapshot is made.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 290" role="img" aria-label="Deleting a VolumeSnapshot leads to a decision on the deletionPolicy. With Delete, the VolumeSnapshotContent object and the snapshot on the storage backend are both removed. With Retain, both are kept and only the VolumeSnapshot object is gone.">
    <defs><marker id="scls-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="220" y="20" width="260" height="44" rx="6" /><text x="350" y="42">delete VolumeSnapshot</text></g>
    <g class="node node--call"><rect x="260" y="110" width="180" height="44" rx="6" /><text x="350" y="132">deletionPolicy?</text></g>
    <g class="node node--muted"><rect x="30" y="210" width="290" height="60" rx="6" /><text x="175" y="233">content object removed</text><text x="175" y="255">backend snapshot removed</text></g>
    <g class="node node--ok"><rect x="380" y="210" width="290" height="60" rx="6" /><text x="525" y="233">content object kept</text><text x="525" y="255">backend snapshot kept</text></g>
    <path class="edge" d="M350 64V108" marker-end="url(#scls-head)" />
    <path class="edge" d="M300 154V180H175V208" marker-end="url(#scls-head)" />
    <path class="edge" d="M400 154V180H525V208" marker-end="url(#scls-head)" />
    <text class="edge-label" x="130" y="172">Delete</text>
    <text class="edge-label" x="580" y="172">Retain</text>
  </svg>
  <figcaption>Delete cleans up everything; Retain leaves the real snapshot behind for an administrator to use or remove</figcaption>
</figure>

- `Delete` is right for routine snapshots, such as nightly ones that you rotate.
- `Retain` is right for a snapshot you must not lose by accident, such as the one taken before a major upgrade. It also means that someone has to clean up the backend later, or it will cost money forever.

## Pre-provisioned snapshots

Sometimes the snapshot already exists on the backend: it was made by a backup tool or created in another cluster. An administrator can **import** it by writing the content object by hand, and a user then binds a `VolumeSnapshot` to it.

```yaml
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshotContent
metadata:
  name: imported-shop-db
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

```yaml
apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata:
  name: restore-point
  namespace: shop
spec:
  source:
    volumeSnapshotContentName: imported-shop-db
```

| Field | Meaning |
|---|---|
| `source.snapshotHandle` | the driver's own ID of the snapshot on the backend (pre-provisioned); a dynamic snapshot has `source.volumeHandle`, the ID of the volume, instead |
| `sourceVolumeMode` | `Filesystem` or `Block`, the mode of the volume that was copied |
| `volumeSnapshotRef` | which `VolumeSnapshot` may claim this content |

The content object may be created before the `VolumeSnapshot` it points to. Until both exist, the snapshot stays unbound.

> **Key idea:** A `VolumeSnapshotClass` names the driver and the `deletionPolicy`, and the default class is chosen per driver, so keep one default each. Use `Delete` for rotating snapshots, `Retain` for the ones you must not lose, and write a `VolumeSnapshotContent` by hand to import a snapshot that already exists.
