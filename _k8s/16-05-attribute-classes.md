---
title: "Attribute classes"
order: 5
level: storage-ops
summary: "VolumeAttributesClass changes performance settings such as IOPS on a live volume: how a class is defined, how a PVC switches to another, and how to read the progress."
topics: ["VolumeAttributesClass", "volumeAttributesClassName", "ModifyVolume", "modifyVolumeStatus"]
takeaways:
  - "A `StorageClass` is fixed at creation; a `VolumeAttributesClass` holds mutable settings such as IOPS and throughput."
  - "Switch by editing `spec.volumeAttributesClassName` on the claim; the CSI driver must implement `ModifyVolume`."
  - "The parameters of a class are driver-specific strings and immutable, so new numbers mean a new class."
  - "`status.modifyVolumeStatus.status` is `Pending`, `InProgress` or `Infeasible`; revert the field to cancel an infeasible change."
---

## Changing a volume without moving it

A `StorageClass` fixes the properties of a volume when it is created, and it cannot be switched later. But performance needs change: the database that was fine with 3000 IOPS in the first month needs more at the end of the quarter. Copying the data to a bigger volume is slow and risky.

A **VolumeAttributesClass** (VAC) describes a set of *mutable* properties, for example IOPS and throughput. A claim can move from one class to another while the volume is in use, and the driver changes the backend volume in place. Kubernetes does not interpret the settings; they are an opaque map handed to the CSI driver.

| Need | Use |
|---|---|
| choose the kind of storage once, at creation | `StorageClass` |
| tune a volume's settings later, in place | `VolumeAttributesClass` |

The feature has been **stable since v1.34** and is on by default. It works only with CSI drivers that implement the `ModifyVolume` call, so check the driver first.

## Define classes

```yaml
apiVersion: storage.k8s.io/v1
kind: VolumeAttributesClass
metadata:
  name: silver
driverName: csi.example.com
parameters:
  iops: "3000"
  throughput: "50Mi"
---
apiVersion: storage.k8s.io/v1
kind: VolumeAttributesClass
metadata:
  name: gold
driverName: csi.example.com
parameters:
  iops: "4000"
  throughput: "60Mi"
```

The parameter names and values are specific to the driver, and every value is a string. `driverName` is required. The parameters of an existing class are **immutable**, so a change of numbers means a new class. A class can hold at most 512 parameters, and the whole `parameters` map, keys and values, may be at most 256 KiB.

## Use a class, then switch

A claim picks a class with `spec.volumeAttributesClassName`. Unlike `storageClassName`, the field can be changed later.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-db
  namespace: shop
spec:
  storageClassName: fast
  volumeAttributesClassName: silver
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 20Gi
```

To move the volume to `gold`, change that one field and apply the claim again:

```
kubectl patch pvc shop-db -n shop --type merge -p '{"spec":{"volumeAttributesClassName":"gold"}}'
```

Two components do the work. The **external-provisioner** sidecar applies the class when the volume is first created. The **external-resizer** sidecar notices a changed name and asks the driver to modify the existing volume.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="You change volumeAttributesClassName on the PVC from silver to gold. The external-resizer sidecar sees the change and calls ModifyVolume on the CSI driver. The driver changes the backend volume. The PVC status moves from InProgress to a current class of gold.">
    <defs><marker id="vac-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="30" y="20" width="270" height="44" rx="6" /><text x="165" y="42">PVC: silver to gold</text></g>
    <g class="node node--call"><rect x="400" y="20" width="270" height="44" rx="6" /><text x="535" y="42">external-resizer</text></g>
    <g class="node node--call"><rect x="400" y="110" width="270" height="44" rx="6" /><text x="535" y="132">CSI driver</text></g>
    <g class="node node--ok"><rect x="400" y="200" width="270" height="44" rx="6" /><text x="535" y="222">backend volume</text></g>
    <path class="edge" d="M300 42H398" marker-end="url(#vac-head)" />
    <text class="edge-label" x="350" y="32">sees</text>
    <path class="edge" d="M535 64V108" marker-end="url(#vac-head)" />
    <text class="edge-label" x="600" y="92">ModifyVolume</text>
    <path class="edge" d="M535 154V198" marker-end="url(#vac-head)" />
    <text class="edge-label" x="595" y="182">changes</text>
  </svg>
  <figcaption>The class name on the claim is a request; the resizer and the driver carry it out on the live volume</figcaption>
</figure>

## Watch the result

The claim's status tells you where the change is.

| Field | Meaning |
|---|---|
| `status.currentVolumeAttributesClassName` | the class the volume has right now; empty if none was ever applied |
| `status.modifyVolumeStatus.targetVolumeAttributesClassName` | the class being applied |
| `status.modifyVolumeStatus.status` | `Pending`, `InProgress` or `Infeasible` |

| `modifyVolumeStatus.status` | What it means | What to do |
|---|---|---|
| `Pending` | the change cannot start yet, for example the named class does not exist | create the class |
| `InProgress` | the driver is modifying the volume | wait |
| `Infeasible` | the driver rejected the request as invalid | switch to a valid class, or set the field back to its earlier value to cancel |

When no change is being attempted, `modifyVolumeStatus` is not set.

> **Note:** A parameter you leave out of a class is not necessarily reset. What happens to omitted settings when a claim moves between classes depends on the driver, so read its documentation before relying on it.

> **Key idea:** A `StorageClass` is chosen once; a `VolumeAttributesClass` can be changed later by editing `volumeAttributesClassName` on the claim. The CSI driver applies the new settings in place, and `status.modifyVolumeStatus` shows whether the change is pending, running or impossible.
