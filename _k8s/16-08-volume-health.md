---
title: "Volume health"
order: 8
level: storage-ops
summary: "How a CSI driver reports a broken volume or backend into status fields on PVC, Pod and CSINode, which values exist, how to enable it and why Kubernetes only reports."
topics: ["CSIVolumeHealth", "healthStatus", "CSINode", "status"]
takeaways:
  - "CSI volume health is alpha, behind the `CSIVolumeHealth` gate, and off by default."
  - "Health appears as status fields: Pod `volumeStatuses`, `CSINode` `storageHealth` and PVC `healthStatus`."
  - "Values are `Inaccessible`, `DataLoss` and `Degraded` for volumes, `StorageUnreachable` and `StorageDegraded` for backends."
  - "Node and controller views are independent, and Kubernetes only shows them: it never reschedules or repairs anything."
---

## Seeing a sick volume

A volume can fail in ways that a Pod does not notice at once: the disk is gone on the backend, the data path from one node is cut, or the storage is slow and damaged. Without a standard way to report that, you find out from application errors or from a vendor's dashboard.

**CSI volume health monitoring** lets the driver report these problems to Kubernetes, which stores them in status fields. Tools and people can read those fields instead of piecing the story together from short-lived Events.

> **Note:** This feature is **alpha** in v1.38, behind the `CSIVolumeHealth` feature gate, and it is **off by default**. The gate name is old (v1.21), but today's mechanism is a redesign of that first version. The old Event and metric based reports are gone.

## Where the reports appear

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 270" role="img" aria-label="The kubelet calls the node plugin and writes volume health to the Pod status and storage backend health to CSINode status. The csi-external-health-monitor-controller sidecar calls the controller plugin and writes volume health to the PVC status.">
    <defs><marker id="hlth-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="30" y="30" width="270" height="44" rx="6" /><text x="165" y="52">kubelet (node side)</text></g>
    <g class="node node--call"><rect x="30" y="190" width="270" height="60" rx="6" /><text x="165" y="213">health-monitor sidecar</text><text x="165" y="235">(controller side)</text></g>
    <g class="node node--proc"><rect x="420" y="10" width="250" height="44" rx="6" /><text x="545" y="32">Pod status</text></g>
    <g class="node node--proc"><rect x="420" y="80" width="250" height="44" rx="6" /><text x="545" y="102">CSINode status</text></g>
    <g class="node node--proc"><rect x="420" y="198" width="250" height="44" rx="6" /><text x="545" y="220">PVC status</text></g>
    <path class="edge" d="M300 44H360V32H418" marker-end="url(#hlth-head)" />
    <path class="edge" d="M300 60H360V102H418" marker-end="url(#hlth-head)" />
    <path class="edge" d="M300 220H418" marker-end="url(#hlth-head)" />
  </svg>
  <figcaption>Node-observed reports come from the kubelet; controller-observed reports come from a sidecar in the control plane</figcaption>
</figure>

| Field | Written by | Content |
|---|---|---|
| Pod: per-volume health under `status.volumeStatuses` | the kubelet, calling the node plugin's `NodeGetVolumeHealth` for each CSI volume mounted for the Pod | how this volume looks from this node |
| `CSINode` `status.storageHealth`, per driver | the kubelet, calling `NodeGetStorageHealth` | how the whole storage backend looks from this node |
| PVC `status.healthStatus` | the `csi-external-health-monitor-controller` sidecar, calling `ControllerListVolumeHealth` or `ControllerGetVolumeHealth` | how the controller sees the volume |

The node-side and controller-side views are independent. A node that lost its data path can see a volume as unreachable while the controller still considers it healthy, and the other way round.

## Values

Each report has a `status` from a small fixed set, a driver-defined `reason`, and an optional `message` for people.

| Used on | Status values |
|---|---|
| Pod volume health, PVC `healthStatus` | `Inaccessible`, `DataLoss`, `Degraded` |
| `CSINode` `storageHealth` | `StorageUnreachable`, `StorageDegraded` |

A report on a PVC looks like this:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-db
  namespace: shop
spec:
  storageClassName: fast
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 20Gi
status:
  healthStatus:
    healthConditions:
      - status: Inaccessible
        reason: VolumeNotFound
        message: "volume not found on the storage backend"
    lastTransitionTime: "2026-07-20T12:00:00Z"
```

The status block is written by the system. You only read it, for example with `kubectl get pvc shop-db -n shop -o jsonpath='{.status.healthStatus}'`. A `CSINode` entry can also name an `accessMode` or `volumeMode`, for backends that degrade for one kind of access only, such as `ReadWriteMany` while `ReadWriteOnce` still works.

The kubelet checks volumes every `volumeStatsAggPeriod` (the flag `--volume-stats-agg-period`), and it exposes the gauge `csi_node_storage_health_status`, labeled `driver_name`, `status` and `reason`, with the value 1 for each condition reported for a driver on that node.

## Switching it on

| Part | What to do |
|---|---|
| `kube-apiserver` | enable `CSIVolumeHealth`, so the new fields are accepted and served; if you turn it off later, the fields vanish from an object the next time it is written, though the stored values stay |
| kubelet | enable `CSIVolumeHealth`; it starts the periodic node-side checks |
| controller side | deploy the `csi-external-health-monitor-controller` sidecar with the driver; there is no separate gate |
| the driver | must advertise and implement at least one of the four health calls |

If the driver implements none of the calls, nothing is ever asked and no health data shows up, whatever the gates say.

## What it does not do

Kubernetes only **shows** the reports. It does not reschedule Pods, fail over volumes or repair anything because a volume is `Degraded`. A remediation controller built on these fields is a job for cluster operators or storage vendors.

Only the sidecar in the control plane writes the PVC field. No node writes it, so a broken or hostile node cannot change what other users see on a claim.

> **Key idea:** With the alpha `CSIVolumeHealth` gate on, a capable CSI driver reports volume and backend problems into status fields on PVCs, Pods and `CSINode`. Kubernetes only displays them, so alerts and automated fixes have to be built on top.
