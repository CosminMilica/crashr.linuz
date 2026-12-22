---
title: "Binding"
order: 3
level: persistent-storage
summary: "How a claim finds its volume: the matching rules, claims that stay Pending, pre-binding with volumeName and claimRef, and the four PV phases."
topics: ["binding", "claimRef", "volumeName", "phase"]
takeaways:
  - "Binding is one-to-one: a controller matches a claim to a PV by class, access modes, size, volume mode and any selector."
  - "A claim gets at least what it asked for, so a 5Gi claim can bind a 100Gi volume."
  - "With no fit, a claim stays `Pending` with no timeout until a fitting volume appears."
  - "PV phases are `Available`, `Bound`, `Released` and `Failed`; a claim can also be `Lost`."
  - "To pair by hand, set `volumeName` on the claim and `claimRef` on the volume, and use `storageClassName: \"\"`."
---

## What the control loop does

A controller in the control plane keeps an eye on every new claim. For each one it searches for a PersistentVolume that fits and binds the two together. Binding is a **one-to-one** link, stored on both sides: the PV's `claimRef` points at the claim, and the claim's `volumeName` points at the volume. Once bound, no other claim can use that volume, however it was bound.

A volume is a candidate for a claim when all of these hold:

| Check | Rule |
|---|---|
| class | `storageClassName` is equal on both sides |
| access modes | the volume supports the modes the claim asks for |
| size | the volume is at least as big as the request |
| volume mode | `Filesystem` or `Block` is the same on both sides |
| selector | if the claim has a `selector`, the volume's labels match it |

The claim gets **at least** what it asked for, maybe more: a 5Gi claim can bind a 100Gi volume, and the extra space is simply unused by anyone else. If a PV was created dynamically for a claim, the loop always binds that PV to it.

If nothing fits, the claim stays `Pending`, with no timeout. It binds as soon as a fitting volume appears: a claim for 100Gi stays Pending in a cluster full of 50Gi volumes until someone adds a 100Gi one.

A claim has three phases: `Pending` (not bound yet), `Bound`, and `Lost` (it was bound to a volume that no longer exists, and the data on it is gone).

## The life of a volume

A PV has its own phase:

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 154" role="img" aria-label="A PersistentVolume is Available, becomes Bound when a claim binds to it, becomes Released when the claim is deleted, and then follows its reclaim policy. If automatic reclaiming fails it becomes Failed.">
    <defs><marker id="pv3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H249" marker-end="url(#pv3-head)" />
    <path class="edge" d="M391 40H499" marker-end="url(#pv3-head)" />
    <path class="edge" d="M570 62V100" marker-end="url(#pv3-head)" />
    <text class="edge-label" x="195" y="28">claim binds</text>
    <text class="edge-label" x="445" y="28">claim deleted</text>
    <text class="edge-label" x="650" y="86">reclaim fails</text>
    <g class="node node--muted"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">Available</text></g>
    <g class="node node--ok"><rect x="251" y="20" width="140" height="40" rx="8" /><text x="321" y="40">Bound</text></g>
    <g class="node node--call"><rect x="501" y="20" width="140" height="40" rx="8" /><text x="571" y="40">Released</text></g>
    <g class="node node--muted"><rect x="501" y="102" width="140" height="40" rx="8" /><text x="571" y="122">Failed</text></g>
  </svg>
  <figcaption>A volume is Available, Bound, then Released once its claim is gone; what happens next depends on the reclaim policy</figcaption>
</figure>

| Phase | Meaning |
|---|---|
| `Available` | free, not yet bound to any claim |
| `Bound` | bound to a claim |
| `Released` | the claim is deleted, but the storage is not yet reclaimed by the cluster |
| `Failed` | automatic reclaiming failed |

To see which claim holds a volume, describe it: `kubectl describe pv site-share` shows the claim in its `Claim` line. `kubectl get pv` and `kubectl get pvc` list volumes and claims with their status.

Reclaiming, the step after `Released`, has its own lesson.

## Choosing a specific volume

Sometimes the loop's choice is not enough: you want this claim on that volume. Two fields do it, and each solves a different half.

**`volumeName` on the claim** names the volume to use. The claim binds if that volume exists and is free. The class, access modes and size must still be valid, but other criteria, such as node affinity, are skipped. Set `storageClassName: ""` too, or the default class is filled in:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: site-data
spec:
  storageClassName: ""
  volumeName: site-share
  accessModes:
    - ReadWriteMany
  resources:
    requests:
      storage: 20Gi
```

That does not stop another claim from taking the volume first. **`claimRef` on the volume** reserves it for one claim:

```yaml
apiVersion: v1
kind: PersistentVolume
metadata:
  name: site-share
spec:
  capacity:
    storage: 20Gi
  accessModes:
    - ReadWriteMany
  storageClassName: ""
  claimRef:
    name: site-data
    namespace: default
  nfs:
    server: 10.0.0.20
    path: /exports/site
```

Use both together for volumes that hold data worth protecting, such as a `Retain` volume you are reusing. If the named volume is already bound to another claim, yours stays Pending.

## Claims with a label selector

A claim may carry a `selector` with `matchLabels` and `matchExpressions`, the same label selectors as everywhere else. Only volumes whose labels match can bind. Requirements from both parts, and the class, are combined with AND.

```yaml
spec:
  selector:
    matchLabels:
      release: stable
    matchExpressions:
      - { key: environment, operator: In, values: [dev] }
```

> **Note:** A claim with a non-empty `selector` cannot get a volume provisioned dynamically. It can only bind to volumes that already exist.

> **Key idea:** Binding is a one-to-one match of class, modes, size and volume mode (plus any selector); an unmatched claim waits as Pending forever, and `volumeName` with `claimRef` is how you pair a claim and a volume by hand.
