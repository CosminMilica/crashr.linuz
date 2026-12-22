---
title: "Claims & volumes"
order: 1
level: persistent-storage
summary: "Why storage is split into PersistentVolume, PersistentVolumeClaim and StorageClass, who owns each, and how a Pod ends up with a disk that outlives it."
topics: ["PersistentVolume", "PersistentVolumeClaim", "StorageClass"]
takeaways:
  - "A PV is the real storage, a PVC is a namespaced request for it, and a StorageClass lets the cluster create volumes on demand."
  - "A Pod mentions only the claim (`persistentVolumeClaim.claimName`), never the PV, and the claim must be in the Pod namespace."
  - "Delete the Pod and recreate it: the new Pod mounts the same claim and sees the same files."
  - "A claim states needs (`storage`, `accessModes`, `storageClassName`), not a location; disks come from static or dynamic PVs."
---

## The problem

A plain volume in a Pod spec names the storage directly: this disk, this NFS export. That ties every app manifest to one storage system, and whoever writes the Pod must know how the cluster stores data. It also says nothing about who may create a disk or how long it should live.

Kubernetes separates the two sides with three objects.

| Object | Scope | Written by | It describes |
|---|---|---|---|
| **PersistentVolume** (PV) | cluster-wide, like a Node | an administrator, or a provisioner on their behalf | one real piece of storage: its size, access modes and where it lives |
| **PersistentVolumeClaim** (PVC) | one namespace | the app team | a request: "I need 20Gi, read-write, of this class" |
| **StorageClass** | cluster-wide | an administrator | a kind of storage the cluster can create on demand, such as `fast` or `cheap` |

A PV has a life of its own. It exists before a Pod uses it and, depending on its reclaim policy, after the Pod and even the claim are gone. A Pod never mentions a PV: it mentions a claim, and the cluster finds the volume behind it.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 180" role="img" aria-label="A Pod mounts a PersistentVolumeClaim, which is bound to a PersistentVolume, which is backed by real storage. A StorageClass creates the PersistentVolume on demand.">
    <defs><marker id="pv1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H199" marker-end="url(#pv1-head)" />
    <path class="edge" d="M321 40H399" marker-end="url(#pv1-head)" />
    <path class="edge" d="M521 40H599" marker-end="url(#pv1-head)" />
    <path class="edge" d="M460 122V82" stroke-dasharray="6 5" marker-end="url(#pv1-head)" />
    <text class="edge-label" x="160" y="28">mounts</text>
    <text class="edge-label" x="360" y="28">bound to</text>
    <text class="edge-label" x="560" y="28">backed by</text>
    <text class="edge-label" x="530" y="106">creates</text>
    <g class="node node--proc"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">Pod</text></g>
    <g class="node node--proc"><rect x="201" y="20" width="120" height="40" rx="8" /><text x="261" y="40">PVC</text></g>
    <g class="node node--call"><rect x="401" y="20" width="120" height="40" rx="8" /><text x="461" y="40">PV</text></g>
    <g class="node node--muted"><rect x="601" y="20" width="118" height="40" rx="8" /><text x="660" y="40">real disk</text></g>
    <g class="node node--call"><rect x="371" y="124" width="180" height="40" rx="8" /><text x="461" y="144">StorageClass</text></g>
    <text class="edge-label" x="130" y="150">namespaced:</text>
    <text class="edge-label" x="130" y="168">Pod and PVC</text>
  </svg>
  <figcaption>The Pod and the claim live in one namespace; the volume, the class and the disk belong to the cluster</figcaption>
</figure>

## A claim and a Pod that uses it

The app team writes only the claim and the Pod. Here a web app asks for 5Gi of storage for its uploaded files:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: site-data
spec:
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 5Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
    - name: nginx
      image: nginx:1.29
      volumeMounts:
        - name: data
          mountPath: /usr/share/nginx/html
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: site-data
```

The Pod's `volumes` entry is the same kind of entry you met with ordinary volumes; only its source is now `persistentVolumeClaim`. The claim must be in the Pod's namespace.

Delete the Pod and create it again, and the new Pod mounts the same claim and sees the same files. That is the whole point: data lives as long as the claim, not as long as any one Pod.

## What a claim asks for

A claim is a request, so it states needs, not a location:

| Field | Meaning |
|---|---|
| `resources.requests.storage` | the size wanted; the only resource a claim can request today |
| `accessModes` | how the volume will be mounted (the Access modes lesson covers the four values) |
| `storageClassName` | which class of storage to use; leave it out for the cluster default |
| `volumeMode` | `Filesystem` (default) or `Block` |
| `selector` | label filter, to pick among existing volumes |
| `volumeName` | pre-bind to one named volume |

The next lessons follow the life of this pair: how a volume is made, how a claim finds it, what happens when the claim is deleted, and how a StorageClass can make the volume appear by itself.

## Where the disks come from

There are two routes, and a cluster may use both:

- **Static.** An administrator creates PVs by hand, one per existing disk or share. Claims bind to those that fit.
- **Dynamic.** The administrator defines StorageClasses. When a claim names one, a provisioner creates the disk and the PV for it, and nobody has to touch the storage system.

Most clusters on a cloud use dynamic provisioning. Static volumes still matter for storage that already exists (an NFS export, a disk with data on it) and for node-local disks.

> **Note:** Which storage backends exist depends on the cluster. Almost all current ones are reached through CSI drivers. The old in-tree plugins for the big clouds and several storage products have been removed; the cluster redirects those volume types to the matching CSI driver, which must be installed.

> **Key idea:** A PersistentVolume is the storage, a PersistentVolumeClaim is a namespaced request for it, and a StorageClass lets the cluster create volumes on demand; a Pod mentions only the claim, so the data outlives the Pod.
