---
title: "Static volumes"
order: 2
level: persistent-storage
summary: "The PersistentVolume object field by field: capacity, modes, class, reclaim policy, mount options and node affinity, with an NFS share and a local disk as examples."
topics: ["PersistentVolume", "nodeAffinity", "mountOptions", "local"]
takeaways:
  - "A PV is cluster-wide and describes one existing disk or share: size, access modes, reclaim policy and the real source."
  - "A PV with a class binds only to claims asking for that class; a PV with no class binds only to claims that ask for none."
  - "Write `csi` for almost everything; use `hostPath` for single-node testing only, and move old in-tree manifests to the CSI driver."
  - "A `local` volume must carry `nodeAffinity`, so Pods land on that node; fast, but the data is tied to it."
---

## An administrator creates a PV

When a disk or file share already exists, an administrator describes it to Kubernetes with a PersistentVolume. The object is cluster-wide (no namespace), and its name must be a valid DNS subdomain name.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>capacity</code><small>size</small></span>
    <span class="part part--2"><code>accessModes</code><small>who may mount</small></span>
    <span class="part part--3"><code>storageClassName</code><small>which class</small></span>
    <span class="part part--4"><code>persistentVolumeReclaimPolicy</code><small>after the claim</small></span>
    <span class="part part--plain"><code>nfs / local / csi</code><small>where it lives</small></span>
  </div>
  <figcaption>The main parts of a PersistentVolume spec</figcaption>
</figure>

A share exported by an NFS server:

```yaml
apiVersion: v1
kind: PersistentVolume
metadata:
  name: site-share
spec:
  capacity:
    storage: 20Gi
  volumeMode: Filesystem
  accessModes:
    - ReadWriteMany
  persistentVolumeReclaimPolicy: Retain
  storageClassName: shared-files
  mountOptions:
    - hard
    - nfsvers=4.1
  nfs:
    server: 10.0.0.20
    path: /exports/site
```

The nodes need the helper program for the type: an NFS volume needs the NFS mount helper installed on every node that may use it.

| Field | Purpose |
|---|---|
| `capacity.storage` | size of the volume; today the only capacity you can set |
| `volumeMode` | `Filesystem` (default) mounts it as a directory; `Block` hands the Pod a raw device |
| `accessModes` | the modes this volume supports (next lessons) |
| `storageClassName` | the class this volume belongs to; leave it out for a volume with no class |
| `persistentVolumeReclaimPolicy` | what happens to the volume after its claim is deleted |
| `mountOptions` | extra options passed to `mount`; not validated, so a wrong one makes the mount fail |
| `nodeAffinity` | the nodes that can reach this volume |
| the source (`nfs`, `local`, `csi`, ...) | the real storage |

A class on the PV is a label for matching: a PV of a class binds only to claims asking for that class, and a PV without a class binds only to claims that ask for no class. Mount options work for CSI, iSCSI and NFS volumes only.

## Volume types

The PV source is a plugin. The ones you still write by hand:

| Source | Use it for |
|---|---|
| `csi` | nearly everything: cloud disks, shared file systems and storage appliances, through a CSI driver |
| `nfs` | an existing NFS export |
| `local` | a disk attached to one node |
| `hostPath` | a directory on one node, for single-node testing only; it does not work across several nodes, so use `local` instead |
| `iscsi`, `fc` | existing SAN storage |

The in-tree types for AWS EBS, Azure Disk and File, GCE persistent disk, vSphere, Cinder and Portworx have been removed (the last in v1.36); `flexVolume` is deprecated but still works. If you meet an old manifest with one of these, move it to the CSI driver of the same vendor.

## Node-local disks need nodeAffinity

A network volume can be mounted from any node. A `local` volume cannot: the disk is in one machine. For these, the PV must say which node, and the scheduler then places Pods that use the claim only on that node.

```yaml
apiVersion: v1
kind: PersistentVolume
metadata:
  name: ssd-node-1
spec:
  capacity:
    storage: 100Gi
  accessModes:
    - ReadWriteOnce
  persistentVolumeReclaimPolicy: Retain
  storageClassName: local-ssd
  local:
    path: /mnt/disks/ssd1
  nodeAffinity:
    required:
      nodeSelectorTerms:
        - matchExpressions:
            - key: kubernetes.io/hostname
              operator: In
              values:
                - node-1
```

For most volume types you leave `nodeAffinity` alone: it is required only for `local` volumes. The trade-off of local disks is clear: fast, but the data is tied to one node, and if the node dies the Pod waits for it. The class for local volumes needs a special binding mode, covered in the Late binding lesson.

The `nodeAffinity` field of a PV is normally fixed after creation. An alpha feature, behind the `MutablePVNodeAffinity` feature gate (alpha since v1.35, off by default), makes it mutable, so a controller can update it when data moves between zones or nodes.

> **Note:** A PV is not namespaced, and neither is the data on it. Anyone who can create a Pod in any namespace and write a claim that matches can bind a free PV. Where volumes hold different teams' data, pre-bind them with a `claimRef` (next lesson) or use separate classes.

> **Key idea:** A PersistentVolume describes one existing piece of storage and its limits; `local` volumes must carry `nodeAffinity`, and most other types go through a CSI driver.
