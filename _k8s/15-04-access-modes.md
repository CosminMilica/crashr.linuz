---
title: "Access modes"
order: 4
level: persistent-storage
summary: "ReadWriteOnce, ReadOnlyMany, ReadWriteMany and ReadWriteOncePod, what they limit and what they do not, plus filesystem and raw block volume modes."
topics: ["accessModes", "ReadWriteOncePod", "volumeMode", "Block"]
takeaways:
  - "RWO means one node, not one Pod: two Pods on that node can both write; use `ReadWriteOncePod` for exactly one Pod."
  - "`ReadOnlyMany` and `ReadWriteMany` allow many nodes; what the storage supports decides, so block disks are usually RWO only."
  - "Modes are for matching, not enforcement; only `ReadWriteOncePod` really limits the volume to one Pod."
  - "`volumeMode: Block` hands the Pod a raw device through `volumeDevices`, and PV and PVC must agree on the mode to bind."
---

## Four modes

`accessModes` says how a volume may be mounted. A PV lists the modes its storage supports; a claim lists the modes the app needs; binding requires the volume to support them.

| Mode | Short | Meaning |
|---|---|---|
| `ReadWriteOnce` | RWO | read-write by **one node**; several Pods on that node may all use it |
| `ReadOnlyMany` | ROX | read-only by many nodes |
| `ReadWriteMany` | RWX | read-write by many nodes |
| `ReadWriteOncePod` | RWOP | read-write by **one Pod** in the whole cluster |

The short forms are what `kubectl get pv` and `kubectl get pvc` print.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 154" role="img" aria-label="Three rows. ReadWriteOnce: two pods on node A are allowed, a pod on node B is refused. ReadWriteMany: pods on nodes A, B and C are all allowed. ReadWriteOncePod: one pod is allowed, a second pod is refused even on the same node.">
    <g class="node node--muted"><rect x="1" y="4" width="150" height="36" rx="8" /><text x="76" y="22">ReadWriteOnce</text></g>
    <g class="node node--ok"><rect x="170" y="4" width="160" height="36" rx="8" /><text x="250" y="22">pod, node A</text></g>
    <g class="node node--ok"><rect x="340" y="4" width="160" height="36" rx="8" /><text x="420" y="22">pod, node A</text></g>
    <g class="node node--call"><rect x="510" y="4" width="160" height="36" rx="8" /><text x="590" y="22">refused: node B</text></g>
    <g class="node node--muted"><rect x="1" y="57" width="150" height="36" rx="8" /><text x="76" y="75">ReadWriteMany</text></g>
    <g class="node node--ok"><rect x="170" y="57" width="160" height="36" rx="8" /><text x="250" y="75">pod, node A</text></g>
    <g class="node node--ok"><rect x="340" y="57" width="160" height="36" rx="8" /><text x="420" y="75">pod, node B</text></g>
    <g class="node node--ok"><rect x="510" y="57" width="160" height="36" rx="8" /><text x="590" y="75">pod, node C</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="150" height="36" rx="8" /><text x="76" y="128">ReadWriteOncePod</text></g>
    <g class="node node--ok"><rect x="170" y="110" width="160" height="36" rx="8" /><text x="250" y="128">one pod</text></g>
    <g class="node node--call"><rect x="340" y="110" width="160" height="36" rx="8" /><text x="420" y="128">refused: pod 2</text></g>
  </svg>
  <figcaption>RWO limits nodes, not Pods; only RWOP limits Pods</figcaption>
</figure>

A few facts that surprise people:

- **RWO is per node, not per Pod.** Two Pods on the same node can both write to the volume. If you need exactly one Pod in the cluster, use `ReadWriteOncePod`. That mode works only with CSI volumes, and its CSI sidecars must be recent enough (the driver's documentation says which).
- **A volume uses one mode at a time**, even if it supports several.
- **Modes are for matching, not enforcement.** A PV marked `ReadOnlyMany` is not guaranteed to be read-only: the storage itself, and the `readOnly` setting on a Pod's mount, do the enforcing. `ReadWriteOncePod` is the exception, and does limit the volume to one Pod.
- **A volume mounted by many nodes lives in one namespace.** Claims are namespaced and a bind is one-to-one, so ROX and RWX sharing works only for Pods in the namespace of the bound claim.
- **What the storage supports decides.** Block disks usually support RWO only; file systems such as NFS support RWX; for a CSI driver, read its documentation.

An RWO volume under a Deployment with several replicas works only if all Pods land on one node, which is rarely what you want. A StatefulSet, with a claim per Pod, is the usual answer (see the StatefulSets section).

## Filesystem or raw block

`volumeMode` says what the Pod receives. Both volume and claim default to `Filesystem`: the volume is mounted as a directory, and if the backing device is empty, Kubernetes puts a file system on it before the first mount.

`Block` hands the Pod the raw device, with no file system in between. It is the fastest path to the disk, but the application must know how to use a block device (a database that manages its own storage, for example). Raw block works with CSI, Fibre Channel, iSCSI and `local` volumes.

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: raw-data
spec:
  accessModes:
    - ReadWriteOnce
  volumeMode: Block
  resources:
    requests:
      storage: 10Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: block-user
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sleep", "3600"]
      volumeDevices:
        - name: data
          devicePath: /dev/xvda
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: raw-data
```

For a raw volume the container uses `volumeDevices` with a `devicePath`, not `volumeMounts` with a `mountPath`.

For static volumes, the modes must agree for binding: a volume and claim bind only if both are `Block` or both are `Filesystem`, and a volume with no `volumeMode` counts as `Filesystem`.

| PV | PVC | Result |
|---|---|---|
| Filesystem or unset | Filesystem or unset | bind |
| Block | Block | bind |
| Block | Filesystem or unset | no bind |
| Filesystem or unset | Block | no bind |

> **Note:** A claim's size is the outer size from the storage backend. With a file system on top, you can write a little less than the number you requested, and the gap is most visible with XFS.

> **Key idea:** Access modes say how many nodes (or one Pod) may mount a volume and are used for matching, not for write protection; `volumeMode: Block` hands the Pod a raw device through `volumeDevices`.
