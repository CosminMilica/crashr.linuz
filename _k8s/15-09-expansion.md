---
title: "Growing volumes"
order: 9
level: persistent-storage
summary: "Resizing a claim in place: allowVolumeExpansion, what edits trigger a resize, online file system growth, and how to recover from a resize that cannot be satisfied."
topics: ["allowVolumeExpansion", "resize", "PVC", "Retain"]
takeaways:
  - "Raise `resources.requests.storage` on the claim, never on the PV, and the volume is resized in place."
  - "The class needs `allowVolumeExpansion: true`; you can only grow, never shrink."
  - "The file system (XFS, ext3 or ext4) grows when a Pod uses the claim, and running Pods need no restart."
  - "A stuck resize is fixed by asking for a smaller size, still above the current `status.capacity`."
---

## Grow by editing the claim

A volume that fills up does not need a new claim and a data copy. If its class has `allowVolumeExpansion: true`, raise the size in the claim:

```
kubectl patch pvc uploads -p '{"spec":{"resources":{"requests":{"storage":"50Gi"}}}}'
```

(or `kubectl edit pvc uploads`). No new PV is made: the existing volume is resized in place. Expansion works for CSI volumes, where the driver must support it, and for a few deprecated types.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 106" role="img" aria-label="Four steps. You edit the claim to a larger size. The controller resizes the backing volume. The kubelet grows the file system once a Pod uses the claim. The claim then reports the new capacity.">
    <defs><marker id="pv9-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 38H193" marker-end="url(#pv9-head)" />
    <path class="edge" d="M355 38H373" marker-end="url(#pv9-head)" />
    <path class="edge" d="M535 38H553" marker-end="url(#pv9-head)" />
    <g class="node node--proc"><rect x="2" y="20" width="172" height="36" rx="8" /><text x="88" y="38">edit PVC size</text></g>
    <g class="node node--call"><rect x="194" y="20" width="160" height="36" rx="8" /><text x="274" y="38">volume resized</text></g>
    <g class="node node--call"><rect x="374" y="20" width="160" height="36" rx="8" /><text x="454" y="38">file system</text></g>
    <g class="node node--ok"><rect x="554" y="20" width="164" height="36" rx="8" /><text x="636" y="38">new capacity</text></g>
    <text class="edge-label" x="88" y="84">you</text>
    <text class="edge-label" x="274" y="84">control plane</text>
    <text class="edge-label" x="454" y="84">kubelet, with a Pod</text>
    <text class="edge-label" x="636" y="84">PVC status</text>
  </svg>
  <figcaption>Growing is a request on the claim, carried out by the control plane and then the node</figcaption>
</figure>

Rules to know:

- **Grow only.** You cannot shrink a claim, and an expansion cannot go below the volume's current capacity.
- **The class must allow it.** `allowVolumeExpansion: true` on the StorageClass of the claim. Existing classes can be edited to add it.
- **File system resize needs a Pod.** For a volume with a file system (XFS, ext3 or ext4 only), the file system is grown when a Pod uses the claim read-write: at Pod start, or while it runs if the file system supports online growth. A claim nobody mounts finishes its expansion only when a Pod uses it.
- **In-use claims work.** You do not have to delete the Pod or Deployment; the new space shows up in the running Pod once the file system has grown.
- **Edit the claim, never the PV.** Changing the capacity on the PersistentVolume and then making the claim match it makes both sides agree, and the control plane concludes the backing volume was already resized and does nothing.

A claim's `status.capacity` shows the size actually reached, and `status.allocatedResourceStatuses` and the claim's events show the progress of a resize that is under way.

## When the resize cannot succeed

If you ask for more than the storage can give, the request is retried over and over until someone steps in. There are two ways out.

**Ask for a smaller size.** Edit the claim's request to a value that is below the failed one but still above the current `status.capacity`. This retries expansion within what the backend can deliver.

**Rebuild the claim around the volume.** This needs cluster-admin rights, and it is safe because the volume is kept:

1. Set the bound PV's reclaim policy to `Retain`.
2. Delete the PVC. The data stays.
3. Remove the `claimRef` entry from the PV, so it becomes `Available`.
4. Create the claim again with a size no larger than the PV, and `volumeName` set to that PV.
5. Put the PV's original reclaim policy back.

Step 5 is the one that gets forgotten, and leaves a `Retain` volume that nobody cleans up.

> **Note:** There is no shrinking in place. To go smaller, create a new, smaller claim, copy the data over, and retire the old one.

> **Key idea:** Edit the size on the claim (never on the PV) to grow a volume in place, as long as its class has `allowVolumeExpansion`; the file system grows when a Pod uses the claim, and a stuck request is fixed by asking for a smaller size.
