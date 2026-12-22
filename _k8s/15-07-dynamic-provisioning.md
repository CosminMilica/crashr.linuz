---
title: "Provisioning"
order: 7
level: persistent-storage
summary: "Volumes created on demand: the claim-to-disk flow, the default class, portable manifests and the usual reasons a claim stays Pending."
topics: ["dynamic provisioning", "StorageClass", "Pending", "portable config"]
takeaways:
  - "A claim that names a class makes the cluster ask the provisioner for a disk, create the PV and bind the two."
  - "With the default `Delete` policy, deleting the claim destroys the real disk."
  - "Ship PVCs with your app, never PVs, and leave `storageClassName` out so the deployer picks or the default applies."
  - "A long `Pending` claim: run `kubectl describe pvc`; check the class exists, the driver runs and there is no `selector`."
---

## From claim to disk

With dynamic provisioning nobody creates PVs by hand. The administrator defines classes once; after that, a claim that names a class is all it takes.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 112" role="img" aria-label="Five steps. 1: a claim names a class. 2: the provisioner of that class is asked to make a volume. 3: the disk is created on the storage backend. 4: a PersistentVolume object describing it is created. 5: the PersistentVolume is bound to the claim, which becomes Bound.">
    <defs><marker id="pv7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 42H146" marker-end="url(#pv7-head)" />
    <path class="edge" d="M277 42H293" marker-end="url(#pv7-head)" />
    <path class="edge" d="M424 42H440" marker-end="url(#pv7-head)" />
    <path class="edge" d="M571 42H587" marker-end="url(#pv7-head)" />
    <text class="edge-label" x="66" y="14">1</text>
    <text class="edge-label" x="213" y="14">2</text>
    <text class="edge-label" x="360" y="14">3</text>
    <text class="edge-label" x="507" y="14">4</text>
    <text class="edge-label" x="654" y="14">5</text>
    <g class="node node--proc"><rect x="2" y="24" width="128" height="36" rx="8" /><text x="66" y="42">PVC</text></g>
    <g class="node node--call"><rect x="147" y="24" width="130" height="36" rx="8" /><text x="212" y="42">provisioner</text></g>
    <g class="node node--muted"><rect x="294" y="24" width="130" height="36" rx="8" /><text x="359" y="42">new disk</text></g>
    <g class="node node--call"><rect x="441" y="24" width="130" height="36" rx="8" /><text x="506" y="42">new PV</text></g>
    <g class="node node--ok"><rect x="588" y="24" width="130" height="36" rx="8" /><text x="653" y="42">Bound</text></g>
    <text class="edge-label" x="66" y="86">names a class</text>
    <text class="edge-label" x="212" y="86">is asked to act</text>
    <text class="edge-label" x="359" y="86">on the backend</text>
    <text class="edge-label" x="506" y="86">describes it</text>
    <text class="edge-label" x="653" y="86">PV is claimed</text>
  </svg>
  <figcaption>The volume exists only because the claim asked for it, and it is always bound to that claim</figcaption>
</figure>

A claim for the `fast` class from the last lesson:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: uploads
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: fast
  resources:
    requests:
      storage: 30Gi
```

Behind it, the cluster picks up the claim, asks the class's provisioner for a 30Gi volume, creates a PV that describes it, and binds the two. When the claim is deleted, the volume follows the class's `reclaimPolicy`. With the default `Delete` the real disk is destroyed.

The same flow is used when a claim carries a `dataSource` (a snapshot or another claim) or a `dataSourceRef` (a volume populator): the new volume starts filled with data. That belongs to the Storage operations section.

## Turning it on

Dynamic provisioning needs, in the cluster:

- at least one StorageClass whose provisioner is installed and working;
- for claims that leave out the class, one class marked as default and the `DefaultStorageClass` admission plugin enabled on the API server.

Without the plugin, a claim with no class is not defaulted, and the claim waits for a classless PV.

## Writing portable manifests

The same app manifests should run on a laptop cluster and on a cloud cluster. The rules that make that work:

- Ship **PersistentVolumeClaim** objects with the app, next to the Deployment and ConfigMap.
- Do **not** ship PersistentVolumes: the person deploying may not be allowed to create them, and they name storage that only exists in one place.
- Let the deployer choose the class. If they give a name, put it in `storageClassName`; if not, leave the field out so the default class is used.
- Have your tooling watch for claims still unbound after some time and show it to the user. It means the cluster has no dynamic storage (create a PV by hand) or no storage at all.

## Why a claim stays Pending

`Pending` is normal for a moment, and a problem when it lasts. Run `kubectl describe pvc uploads` and read the events at the end.

| Cause | What to check |
|---|---|
| the class does not exist | the name in `storageClassName` against `kubectl get storageclass` |
| no default class, and the claim names none | mark one, or set a class; claims without a class pick up a later default by themselves |
| the provisioner is not running | the CSI driver's Pods, and the events on the claim |
| the claim has `storageClassName: ""` | it can bind only to a classless PV, and nothing will be created |
| the claim has a `selector` | claims with a selector are never provisioned; remove it |
| `WaitForFirstConsumer` | the claim waits for a Pod to use it: normal, see the next lesson |
| no PV is big enough, or the modes differ | static case: a volume that fits must exist |

> **Note:** A claim in `Pending` does not break anything by itself, but a Pod that uses it stays `Pending` too, because the Pod cannot start without its volume.

> **Key idea:** A claim that names a class makes the cluster create the disk, the PV and the binding for it; ship claims, not volumes, in your manifests, and read the claim's events when it stays Pending.
