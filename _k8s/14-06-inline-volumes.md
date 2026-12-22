---
title: "Inline volumes"
order: 6
level: volumes
summary: "Ephemeral volumes defined inside the Pod: generic ephemeral volumes backed by a claim template, CSI inline volumes, and the alpha way to add node-local volumes to a running Pod."
topics: ["ephemeral", "volumeClaimTemplate", "CSI inline", "DynamicNodeLocalEphemeralVolumes"]
takeaways:
  - "An `ephemeral` volume holds a claim template; the Pod owns the claim, named after the Pod and volume, and it goes with the Pod."
  - "Use it when scratch needs a guaranteed size, a chosen disk type or snapshots; `emptyDir` covers plain scratch."
  - "`WaitForFirstConsumer` binding is recommended, so storage is created where the Pod can use it."
  - "Whoever can create Pods can create claims this way, even without permission to create claims directly."
  - "Inline `csi` volumes work only with drivers made for them and skip capacity-aware scheduling."
---

## What an ephemeral volume is

An **ephemeral volume** is declared inside the Pod, follows the Pod's life, and needs no separate storage object that you create by hand. A Pod using them can be restarted or moved without waiting for some pre-made volume to be free. You already know the simplest ones. Here is the full list:

| Kind | Provided by | Use it for |
|---|---|---|
| `emptyDir` | the kubelet, on the node disk or in RAM | plain scratch space |
| `configMap`, `secret`, `downwardAPI`, `projected` | the kubelet | Kubernetes data as files |
| `image` | the kubelet and container runtime | files from an image |
| inline `csi` | a CSI driver written for it | special local volumes made by a driver |
| `ephemeral` (generic) | any CSI driver that can provision storage dynamically | scratch space with a guaranteed size, a chosen disk type, or snapshots |

The first three rows are managed by the kubelet on each node. The last two come from third-party drivers, which can offer what Kubernetes itself does not, such as storage faster than the node's root disk.

## Generic ephemeral volumes

An `ephemeral` volume holds a **claim template**. It is shaped like a PersistentVolumeClaim, and Kubernetes creates a real claim from it for each Pod.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: batch-worker
spec:
  containers:
    - name: worker
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: scratch
          mountPath: /scratch
  volumes:
    - name: scratch
      ephemeral:
        volumeClaimTemplate:
          metadata:
            labels:
              type: scratch
          spec:
            accessModes: ["ReadWriteOnce"]
            storageClassName: fast-scratch
            resources:
              requests:
                storage: 5Gi
```

The template accepts the full claim: labels, annotations, access modes, StorageClass, size and more. The Persistent volumes section explains those fields.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="A Pod with an ephemeral volume. A controller creates a PersistentVolumeClaim named batch-worker-scratch owned by the Pod. The claim is provisioned from a StorageClass into a PersistentVolume. When the Pod is deleted, the garbage collector deletes the claim and the volume usually goes with it.">
    <defs><marker id="eph-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="40" width="140" height="44" rx="6" /><text x="80" y="62">Pod</text></g>
    <g class="node node--call"><rect x="210" y="40" width="240" height="44" rx="6" /><text x="330" y="62">PVC batch-worker-scratch</text></g>
    <g class="node node--ok"><rect x="520" y="40" width="170" height="44" rx="6" /><text x="605" y="62">volume</text></g>
    <path class="edge" d="M150 62H208" marker-end="url(#eph-head)" />
    <path class="edge" d="M450 62H518" marker-end="url(#eph-head)" />
    <text class="edge-label" x="180" y="34">creates</text>
    <text class="edge-label" x="484" y="34">binds</text>
    <path class="edge" d="M330 84V140H80V86" marker-end="url(#eph-head)" />
    <text class="edge-label" x="205" y="164">owned by the Pod: deleted with it</text>
  </svg>
  <figcaption>The claim has the Pod as its owner, so deleting the Pod cleans up the claim</figcaption>
</figure>

How it works:

- When the Pod is created, the ephemeral volume controller creates the claim in the Pod's namespace and sets the Pod as its **owner**. Binding and provisioning then happen as for any claim.
- The claim is named `<pod name>-<volume name>` (here `batch-worker-scratch`). The name is predictable, so you can find the claim without searching.
- When the Pod is deleted, the garbage collector deletes the claim. The volume is usually deleted too, because the default reclaim policy of a StorageClass is to delete. A StorageClass with `Retain` leaves the storage behind, and you must clean it up yourself.
- While the claim exists, it is a normal claim. You can snapshot it, clone it, resize it or read its status.

The volume can also be local or network-attached, have a fixed size that the Pod cannot exceed, or start with data, depending on the driver.

Binding mode matters. A StorageClass with `WaitForFirstConsumer` waits until the scheduler has tentatively chosen a node for the Pod, so storage is created where the Pod can use it. That is the recommended mode for generic ephemeral volumes. With immediate binding the volume is created first and can force the scheduler's choice.

> **Note:** Two Pods can produce the same claim name: Pod `pod-a` with volume `scratch`, and Pod `pod` with volume `a-scratch` both give `pod-a-scratch`. So can a Pod and a claim you made by hand. Kubernetes never reuses a claim that the Pod does not own, and the second Pod simply cannot start. Choose Pod and volume names so that no two combine to the same string.

**Security.** Anyone who may create Pods can create claims through this field, even without permission to create claims directly. Namespace quotas for claims still apply. If that does not fit your security model, reject Pods with `ephemeral` volumes with an admission webhook.

## CSI inline volumes

A `csi` volume can sit directly in the Pod spec if the driver supports it (stable since v1.25).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: inline-csi
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: tokens
          mountPath: /data
  volumes:
    - name: tokens
      csi:
        driver: inline.storage.kubernetes.io
        volumeAttributes:
          foo: bar
```

The driver and the `volumeAttributes` are specific to the product. Treat the driver's own documentation as the manual.

How it differs from a generic ephemeral volume:

| | CSI inline | generic ephemeral |
|---|---|---|
| object behind it | none: the driver prepares it on the node | a real claim |
| created | after the Pod is placed on a node | before or during scheduling |
| storage capacity aware scheduling | not supported | supported |
| drivers | only those written for inline use | any driver that supports dynamic provisioning |

Because creation happens after scheduling, a failure leaves the Pod stuck, so these volumes must be very unlikely to fail.

Users supply `volumeAttributes` directly, so a driver that lets users set options meant for administrators (the kind normally in a StorageClass) is not safe to use inline. Administrators can forbid a driver here by removing `Ephemeral` from `volumeLifecycleModes` in its CSIDriver object, or by adding an admission webhook.

## Adding volumes to a running Pod

Pod volumes are fixed at creation. A new, alpha feature loosens that for node-local ephemeral volumes (`emptyDir`, `configMap`, `secret`, `projected` and `image`). It is alpha in v1.38, behind the `DynamicNodeLocalEphemeralVolumes` feature gate, and off by default.

With the gate on, you add or remove entries in `spec.volumes` through the Pod's `/dynamic` subresource, without recreating the Pod. The mounts of existing containers stay unchangeable, so a new volume is mounted by containers added later (new app containers need the `DynamicContainers` gate, also alpha in v1.38) or by ephemeral debug containers. You can remove a volume once no container mounts it. Progress is shown in `status.volumeStatuses[*].hostPhase` as `Pending`, `HostMounted` or `Unmounting`.

> **Key idea:** Pick `emptyDir` for plain scratch. When the scratch needs a guaranteed size or special storage, use an `ephemeral` volume: it creates a claim owned by the Pod and removes it with the Pod. Inline `csi` volumes work only with drivers made for them.
