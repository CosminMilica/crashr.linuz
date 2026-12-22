---
title: "Own storage"
order: 2
level: stateful-daemon
summary: "How volumeClaimTemplates give each Pod its own PersistentVolumeClaim, why the claims outlive the Pods, and how persistentVolumeClaimRetentionPolicy can delete them on scale-down or delete."
topics: ["volumeClaimTemplates", "PersistentVolumeClaim", "retention policy"]
takeaways:
  - "`volumeClaimTemplates` create one claim per Pod, named like `data-queue-0`, and a rebuilt Pod remounts the same claim."
  - "By default claims are never deleted, neither on scale-down nor when you delete the StatefulSet, so they keep costing money."
  - "`persistentVolumeClaimRetentionPolicy` has `whenDeleted` and `whenScaled`, each `Retain` (default) or `Delete`."
  - "The policy applies only to a delete or scale-down; a Pod replaced after a node failure always keeps its claim."
  - "A claim with no provisioner or matching PersistentVolume stays `Pending`, and so does its Pod."
---

## One claim per Pod

A Deployment that mounts one claim shares it between all replicas (or fails, if the volume can only attach to one node). A StatefulSet solves this with `volumeClaimTemplates`: a list of PersistentVolumeClaim blueprints. For each entry and each Pod, the controller creates a separate claim, and the Pod mounts it by the name of the template.

In the `queue` example the template is called `data` and the container mounts it at `/data`:

```yaml
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOncePod"]
        resources:
          requests:
            storage: 1Gi
```

Three replicas give three claims, one per Pod. By the usual naming rule they are `data-queue-0`, `data-queue-1` and `data-queue-2`: the template name, the StatefulSet name and the ordinal.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Three Pods queue-0, queue-1 and queue-2 each mount their own PersistentVolumeClaim data-queue-0, data-queue-1 and data-queue-2, and each claim is bound to its own PersistentVolume. A dashed arrow shows that when queue-1 is deleted, the new queue-1 Pod mounts the same claim again.">
    <defs><marker id="vol-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="75" y="20">Pod</text>
    <text class="edge-label" x="330" y="20">PersistentVolumeClaim</text>
    <text class="edge-label" x="610" y="20">PersistentVolume</text>
    <g class="node node--proc"><rect x="10" y="34" width="130" height="36" rx="6" /><text x="75" y="52">queue-0</text></g>
    <g class="node node--proc"><rect x="10" y="108" width="130" height="36" rx="6" /><text x="75" y="126">queue-1</text></g>
    <g class="node node--proc"><rect x="10" y="182" width="130" height="36" rx="6" /><text x="75" y="200">queue-2</text></g>
    <g class="node node--call"><rect x="230" y="34" width="200" height="36" rx="6" /><text x="330" y="52">data-queue-0</text></g>
    <g class="node node--call"><rect x="230" y="108" width="200" height="36" rx="6" /><text x="330" y="126">data-queue-1</text></g>
    <g class="node node--call"><rect x="230" y="182" width="200" height="36" rx="6" /><text x="330" y="200">data-queue-2</text></g>
    <g class="node node--ok"><rect x="520" y="34" width="170" height="36" rx="6" /><text x="605" y="52">volume 1</text></g>
    <g class="node node--ok"><rect x="520" y="108" width="170" height="36" rx="6" /><text x="605" y="126">volume 2</text></g>
    <g class="node node--ok"><rect x="520" y="182" width="170" height="36" rx="6" /><text x="605" y="200">volume 3</text></g>
    <path class="edge" d="M140 52H228" marker-end="url(#vol-head)" />
    <path class="edge" d="M140 126H228" marker-end="url(#vol-head)" />
    <path class="edge" d="M140 200H228" marker-end="url(#vol-head)" />
    <path class="edge" d="M430 52H518" marker-end="url(#vol-head)" />
    <path class="edge" d="M430 126H518" marker-end="url(#vol-head)" />
    <path class="edge" d="M430 200H518" marker-end="url(#vol-head)" />
    <text class="edge-label" x="330" y="242">a rebuilt queue-1 mounts data-queue-1 again</text>
  </svg>
  <figcaption>Each Pod owns a claim by name; the claim, not the Pod, owns the data</figcaption>
</figure>

## What provides the volume

The claims are ordinary claims, so a volume must appear by one of two routes:

| Route | What happens |
|---|---|
| dynamic provisioning | the claim names a StorageClass (or the cluster default is used) and a provisioner creates the volume on demand |
| pre-provisioned | an administrator created PersistentVolumes with a matching class and enough space |

Without either route the claim stays `Pending` and so does its Pod. How classes, volumes and claims work is the subject of the Storage section. For access modes, the docs' own example uses `ReadWriteOnce` for simplicity but recommend `ReadWriteOncePod` for production: only one Pod at a time can use the volume, which protects a database from two writers.

## Claims outlive Pods

When a Pod is deleted, evicted or its node dies, the replacement gets the same name and mounts the same claim, wherever it is scheduled (the volume is attached to the new node). This is the point of the design.

The flip side is a rule you must remember: **by default a StatefulSet never deletes its claims**, not when you scale down and not when you delete it. After `kubectl scale statefulset queue --replicas=1` the claims `data-queue-1` and `data-queue-2` stay, with their data, and cost money. Scaling up again reattaches them. The docs call this a safety choice: data is worth more than the convenience of cleanup. After deleting a StatefulSet you remove the claims by hand, and what happens to the volume behind each claim then depends on the reclaim policy of the PersistentVolume.

## Retention policy

The field `persistentVolumeClaimRetentionPolicy` lets you choose the cleanup per situation. It is stable (the `StatefulSetAutoDeletePVC` gate is on and no longer needs to be set).

| Field | When it applies | Values |
|---|---|---|
| `whenDeleted` | the StatefulSet object is deleted | `Retain` (default) or `Delete` |
| `whenScaled` | `replicas` is lowered | `Retain` (default) or `Delete` |

```yaml
spec:
  persistentVolumeClaimRetentionPolicy:
    whenDeleted: Retain
    whenScaled: Delete
```

This setting keeps the claims of a deleted set but drops the claims of Pods you scale away, which suits a cache you want to shrink. With `Delete`, a claim is removed only after its Pod has terminated, so the volume is unmounted cleanly first. The controller implements this with owner references (garbage collection works through them, see the Objects section).

The policy covers only removals caused by the StatefulSet itself: a delete or a scale-down. If a Pod is replaced because its node failed, the claim is always kept and reattached to the new Pod.

> **Note:** `Delete` is permanent. Use it where the data can be rebuilt, and keep real backups for the rest. If the controller is down while you force-delete Pods, the owner references may not have been set yet, so wait for the controller to return, or check the owner references on the claims before you rely on the policy.

> **Key idea:** `volumeClaimTemplates` give every Pod its own claim, named after the Pod, and the claim stays when the Pod goes; only `persistentVolumeClaimRetentionPolicy` can make a scale-down or a delete remove the claims, and the default is to keep them.
