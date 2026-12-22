---
title: "Reclaiming"
order: 5
level: persistent-storage
summary: "What happens to the data when a claim is deleted: Retain and Delete, handing a retained volume to a new claim, and the finalizers that stop in-use storage from being removed."
topics: ["reclaim policy", "Retain", "Delete", "finalizers"]
takeaways:
  - "`Delete` removes the storage with the claim and is the default for dynamic volumes; set `Retain` on anything you cannot recreate."
  - "Before deleting its claim, patch an existing PV so `persistentVolumeReclaimPolicy` is `Retain`."
  - "A `Released` volume keeps its old `claimRef`; clear it to make it `Available`, or delete the PV and clean the storage."
  - "A claim stuck `Terminating` is still used by a Pod; stop the Pod instead of removing the `pvc-protection` finalizer."
---

## The reclaim policy

Deleting a claim is the way to give a volume back. What the cluster then does with the volume and its data is set by the PV's `persistentVolumeReclaimPolicy`:

| Policy | After the claim is deleted | Use it when |
|---|---|---|
| `Delete` | the PV object **and** the real storage behind it are removed | data is disposable or can be rebuilt; the default for dynamically provisioned volumes |
| `Retain` | the PV stays, in phase `Released`, with its data; nothing else can use it until an administrator acts | the data matters: databases, anything you cannot recreate |
| `Recycle` | the volume is wiped with `rm -rf` and made available again | never: it is deprecated, and only `nfs` and `hostPath` ever supported it; use dynamic provisioning |

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 174" role="img" aria-label="Deleting a claim leaves its PersistentVolume Released. With the Delete policy the volume and its storage are removed. With the Retain policy the volume and data stay until an administrator cleans them up or hands them to a new claim.">
    <defs><marker id="pv5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 85H239" marker-end="url(#pv5-head)" />
    <path class="edge" d="M381 70L459 40" marker-end="url(#pv5-head)" />
    <path class="edge" d="M381 100L459 130" marker-end="url(#pv5-head)" />
    <text class="edge-label" x="420" y="38" text-anchor="middle">Delete</text>
    <text class="edge-label" x="420" y="144">Retain</text>
    <g class="node node--proc"><rect x="1" y="65" width="160" height="40" rx="8" /><text x="81" y="85">PVC deleted</text></g>
    <g class="node node--call"><rect x="241" y="65" width="140" height="40" rx="8" /><text x="311" y="85">PV Released</text></g>
    <g class="node node--muted"><rect x="461" y="15" width="258" height="50" rx="8" /><text x="590" y="40">PV and disk removed</text></g>
    <g class="node node--ok"><rect x="461" y="105" width="258" height="50" rx="8" /><text x="590" y="130">kept, waits for an admin</text></g>
  </svg>
  <figcaption>The policy is read when the claim goes away, not when the volume is created</figcaption>
</figure>

For a dynamically provisioned volume the policy is copied from the StorageClass (`reclaimPolicy`, default `Delete`). This is the classic way to lose data: a developer deletes a claim or a whole namespace and the disk is deleted with it. For data you want to keep, set the class to `Retain`, or change the policy of an existing volume before deleting its claim:

```
kubectl patch pv site-share -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'
```

## Reusing a retained volume

A `Released` volume still has `claimRef` pointing at the deleted claim and still holds the old data, so no new claim can take it. An administrator chooses one of two ways out.

**Throw it away.**

1. Delete the PV object. The storage behind it still exists.
2. Clean the data on the storage by hand, if needed.
3. Delete the storage asset itself.

**Give it to a new claim.** Edit the PV and remove the `claimRef` entry; the volume becomes `Available` again and the next fitting claim can bind it. To hand it to one particular claim, create that claim with `volumeName` set to the PV, as in the Binding lesson. If you want to reuse the same storage in a fresh PV, create a new PV object with the same storage definition.

## Finalizers that protect storage

Two finalizers stop you from pulling storage out from under a running Pod.

| Finalizer | On | Effect |
|---|---|---|
| `kubernetes.io/pvc-protection` | PVC | deleting a claim that a Pod still uses leaves it `Terminating` until no Pod uses it |
| `kubernetes.io/pv-protection` | PV | deleting a volume still bound to a claim leaves it `Terminating` until it is unbound |

A claim counts as in use when a Pod object that uses it exists. `kubectl describe pvc` shows the protection:

```
Name:          site-data
Namespace:     default
StorageClass:  fast
Status:        Terminating
Volume:
Finalizers:    [kubernetes.io/pvc-protection]
...
```

A claim stuck in `Terminating` is nearly always a Pod (or a Deployment's Pod that keeps being recreated) still using it. Stop the Pod and the delete completes; do not remove the finalizer by hand.

CSI volumes carry a third finalizer, `external-provisioner.volume.kubernetes.io/finalizer`, on volumes with the `Delete` policy. It keeps the PV object until the storage backend has deleted the real volume, whichever of the PV and the PVC you delete first. That way a failed backend delete leaves a PV you can see, instead of an orphaned disk that nothing in the cluster points at.

### Finding unused claims

Claims that nobody mounts still cost money. When the `PersistentVolumeClaimUnusedSinceTime` feature gate is on (beta since v1.37, on by default), the cluster adds an `Unused` condition to each claim. With status `"True"` no active Pod uses the claim, and `lastTransitionTime` says since when; with `"False"` a Pod does. A Pod that is still Pending counts as using the claim, and finished Pods (`Succeeded` or `Failed`) do not. Monitoring can list claims unused for 30 days.

> **Note:** The unused time can be shorter than the real one, if the feature was turned on after the claim became unused. Claims that are being deleted are not updated.

> **Key idea:** `Delete` removes the data with the claim and is the default for dynamic volumes, so set `Retain` on anything you cannot recreate; a released volume is reused by clearing its `claimRef`, and the protection finalizers keep storage that a Pod still uses from vanishing.
