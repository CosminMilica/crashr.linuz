---
title: "Node limits"
order: 7
level: storage-ops
summary: "How many volumes a node can attach, where the limit comes from, how a driver updates it at runtime, and how to keep Pods off nodes that have no CSI driver."
topics: ["CSINode", "allocatable count", "CSIDriver", "attach limit"]
takeaways:
  - "Each node can attach only so many volumes, and the scheduler keeps a Pod off a node where its volumes would exceed the limit."
  - "The CSI driver reports the limit in `CSINode` `allocatable.count`; check it with `kubectl get csinode`."
  - "`nodeAllocatableUpdatePeriodSeconds` refreshes the count, and a `ResourceExhausted` attach error refreshes it at once."
  - "`preventPodSchedulingIfMissing: true` keeps Pods off nodes lacking the driver, but defaults to `false` for the autoscaler."
---

## A node can only hold so many volumes

A cloud machine can attach a limited number of block devices, and the limit depends on the machine type. If the scheduler ignored it, it could place a Pod on a node with no free attachment slot. The Pod would sit in `ContainerCreating`, waiting for a disk that will never attach.

So the scheduler counts the volumes already on each node and does not place a Pod where its volumes would exceed the node's limit.

## Where the number comes from

| Source | Detail |
|---|---|
| a built-in default | the scheduler has per-cloud defaults, for example 39 volumes per node for AWS EBS and 16 for Google Persistent Disk and Azure Disk |
| the volume plugin | for the old built-in cloud-disk types, Kubernetes works out the limit from the node's machine type, so it differs per node (EBS, for example, drops to 25 on some instance families) |
| the **CSI driver** | the driver reports the limit of each node when it registers, with its `NodeGetInfo` call; the scheduler honors it |

Today the third source is the one that matters, because old built-in volume types are migrated to CSI drivers and then use the driver's number. The limit is stored on the `CSINode` object, one per node:

```
kubectl get csinode ip-10-0-1-23.eu-west-1.compute.internal -o jsonpath='{.spec.drivers}'
```

Each entry lists a driver name and its `allocatable.count`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 260" role="img" aria-label="The CSI node plugin reports its attach limit to the kubelet through NodeGetInfo. The limit is stored as allocatable count on the CSINode object. The scheduler reads CSINode and places Pods only on nodes with free attachment slots. A periodic refresh sends new values from the driver to CSINode.">
    <defs><marker id="lim-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="30" y="20" width="250" height="44" rx="6" /><text x="155" y="42">CSI node plugin</text></g>
    <g class="node node--proc"><rect x="420" y="20" width="250" height="44" rx="6" /><text x="545" y="42">CSINode (per node)</text></g>
    <g class="node node--call"><rect x="420" y="170" width="250" height="44" rx="6" /><text x="545" y="192">kube-scheduler</text></g>
    <g class="node node--muted"><rect x="30" y="170" width="250" height="44" rx="6" /><text x="155" y="192">Pod, volumes fit?</text></g>
    <path class="edge" d="M280 42H418" marker-end="url(#lim-head)" />
    <text class="edge-label" x="350" y="32">NodeGetInfo</text>
    <path class="edge" d="M545 64V168" marker-end="url(#lim-head)" />
    <text class="edge-label" x="465" y="122">allocatable.count</text>
    <path class="edge" d="M420 192H282" marker-end="url(#lim-head)" />
    <text class="edge-label" x="350" y="182">checks</text>
  </svg>
  <figcaption>The driver reports the limit once; the scheduler compares each Pod's volumes against it</figcaption>
</figure>

## Limits that change at runtime

Some limits move: for example, a disk is attached to the machine outside Kubernetes and uses up a slot. If the stored number is out of date, an attach fails.

**Mutable CSINode allocatable count** lets the number be refreshed. It is **stable since v1.36**, so no gate is needed. A driver opts in by asking for periodic refreshes:

```yaml
apiVersion: storage.k8s.io/v1
kind: CSIDriver
metadata:
  name: csi.example.com
spec:
  attachRequired: true
  nodeAllocatableUpdatePeriodSeconds: 60
```

- Kubernetes calls the driver again every `nodeAllocatableUpdatePeriodSeconds` seconds (minimum 10) and updates the count.
- If an attach fails with the gRPC error `ResourceExhausted`, the count is refreshed at once, and the kubelet marks the affected Pods as Failed so their controllers create new ones. That is better than leaving them stuck in `ContainerCreating`.

### Reporting from the controller

By default every node's plugin looks up the limit and the topology itself, which for some drivers means holding cloud API credentials on every node. **`CSIControllerGetNodeInfo`** is **alpha in v1.38 and off by default**. With it, the driver's controller reports the information through `ControllerGetNodeInfo`, and the `external-attacher` sidecar writes it to `CSINode` and the Node labels. The node plugin only reports the node's ID. It needs driver support (the capabilities `NODE_INFO_FROM_CONTROLLER`, `GET_NODE_INFO` and `PUBLISH_UNPUBLISH_VOLUME`), attach enabled on the driver, and the gate turned on in the right order: `kube-apiserver` and `external-attacher` first, then the kubelet.

## Pods on nodes with no driver

A Pod can be placed on a node where the CSI driver has not started yet, for instance a node that has just joined the cluster. The Pod then waits until the driver registers.

`spec.preventPodSchedulingIfMissing` on the `CSIDriver` stops this: the scheduler skips nodes that have no `CSINode` entry for the driver.

```yaml
apiVersion: storage.k8s.io/v1
kind: CSIDriver
metadata:
  name: csi.example.com
spec:
  attachRequired: true
  preventPodSchedulingIfMissing: true
```

| Item | State |
|---|---|
| `VolumeLimitScaling` gate | beta since v1.37, on by default |
| `preventPodSchedulingIfMissing` | defaults to `false`; you must set it to `true` yourself |

The default stays `false` for backward compatibility and for the Cluster Autoscaler, which may not know about CSI limits when it plans a new node. If you use the autoscaler, set the field to `true` only when the autoscaler runs with `--enable-csi-node-aware-scheduling=true`. Without that flag its simulation of a new node lacks the CSI information, and it may not add nodes for Pods that are waiting on CSI volumes.

> **Key idea:** The scheduler keeps a node's volume count under the limit that the CSI driver reports in `CSINode`. Drivers can refresh the limit at runtime, and `preventPodSchedulingIfMissing` keeps Pods off nodes whose driver is not there yet, if you also take care of the Cluster Autoscaler.
