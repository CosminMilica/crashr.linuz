---
title: "Populators"
order: 4
level: storage-ops
summary: "dataSourceRef versus dataSource, how a volume populator fills a new volume from a custom resource, and cross-namespace data sources with ReferenceGrant."
topics: ["dataSourceRef", "volume populator", "AnyVolumeDataSource", "ReferenceGrant"]
takeaways:
  - "With a volume populator, a claim can be filled from any custom resource, such as a bucket import or a golden image."
  - "`dataSource` takes only a PVC or snapshot and ignores bad values; `dataSourceRef` takes any non-core object and rejects bad ones."
  - "Write `dataSourceRef` on current clusters; the API server copies it into `dataSource` and you cannot change either later."
  - "Without the matching populator installed, the claim stays `Pending`."
  - "Cross-namespace sources are alpha, off by default and need a `ReferenceGrant` from the owner of the source namespace."
---

## Beyond snapshots and clones

`dataSource` accepts only two things: a PVC or a `VolumeSnapshot`. What if the data you want lives somewhere else, for example in an object-store bucket, a backup repository or a golden image? Kubernetes lets you describe that source as **your own custom resource** and install a **volume populator** for it.

- A **data source** is the object a claim refers to. Built in, it is a snapshot or a PVC; with populators, it can be any custom resource.
- A **volume populator** is a controller that watches for claims pointing to its kind of resource, and fills the new volume.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 270" role="img" aria-label="A PVC refers through dataSourceRef to a custom resource of kind BucketImport. A populator controller watches for such claims, reads the custom resource, fills a new volume with the data and then lets the claim bind to the filled volume.">
    <defs><marker id="pop-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="30" y="20" width="250" height="44" rx="6" /><text x="155" y="42">PVC shop-seed</text></g>
    <g class="node node--proc"><rect x="420" y="20" width="250" height="44" rx="6" /><text x="545" y="42">BucketImport seed</text></g>
    <g class="node node--call"><rect x="420" y="110" width="250" height="44" rx="6" /><text x="545" y="132">populator controller</text></g>
    <g class="node node--ok"><rect x="420" y="210" width="250" height="44" rx="6" /><text x="545" y="232">filled volume</text></g>
    <path class="edge" d="M280 42H418" marker-end="url(#pop-head)" />
    <text class="edge-label" x="350" y="32">dataSourceRef</text>
    <path class="edge" d="M545 110V66" marker-end="url(#pop-head)" />
    <text class="edge-label" x="600" y="92">reads</text>
    <path class="edge" d="M545 154V208" marker-end="url(#pop-head)" />
    <text class="edge-label" x="600" y="186">fills</text>
    <path class="edge" d="M155 64V232H418" marker-end="url(#pop-head)" />
    <text class="edge-label" x="215" y="252">claim binds to it</text>
  </svg>
  <figcaption>The claim names a custom resource; a populator controller does the copying</figcaption>
</figure>

A claim that uses a populator:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-seed
  namespace: shop
spec:
  storageClassName: fast
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 10Gi
  dataSourceRef:
    apiGroup: imports.example.com
    kind: BucketImport
    name: seed
```

`BucketImport` is an imaginary custom resource of an imaginary populator; the shape of the claim is what matters. The populator is an external component: you install it and its CRD, and it reports progress as Events on the claim.

## dataSourceRef versus dataSource

| | `dataSource` | `dataSourceRef` |
|---|---|---|
| accepts | a PVC or a `VolumeSnapshot` | a PVC, or any object from a non-core API group |
| invalid value | ignored, as if the field were empty | an error: the claim is rejected |
| namespace field | no | yes, when cross-namespace sources are enabled |

If you set one of the two, the API server copies the value into the other, so they always agree. You cannot change either after creation, and giving them different values is a validation error. The pair exists for compatibility between old and new controllers. On a current cluster, write `dataSourceRef`.

Custom populators are enabled by the `AnyVolumeDataSource` feature gate, which is stable since v1.33 and needs no switching on. Before that it was beta (default on since v1.24).

> **Note:** If the matching populator is not installed, nothing fills the claim, and it stays `Pending`. The optional "volume data source validator" controller from the Kubernetes CSI project adds a warning Event to such a claim.

## Sources in another namespace

Normally the source must sit in the same namespace as the claim. With `CrossNamespaceVolumeDataSource`, `dataSourceRef` gains a `namespace` field.

- The feature is **alpha** (since v1.26) and **off by default**.
- It needs the gate on `kube-apiserver` and `kube-controller-manager`, plus `AnyVolumeDataSource` (already on), and the gate on the csi-provisioner.
- The namespace that owns the source must allow the use with a `ReferenceGrant`, an object from the Gateway API extension. The cluster must have at least that CRD installed.

The owner of the source namespace grants access:

```yaml
apiVersion: gateway.networking.k8s.io/v1beta1
kind: ReferenceGrant
metadata:
  name: allow-shop-claims
  namespace: backups
spec:
  from:
    - group: ""
      kind: PersistentVolumeClaim
      namespace: shop
  to:
    - group: snapshot.storage.k8s.io
      kind: VolumeSnapshot
      name: nightly
```

and then the claim in `shop` names the snapshot in `backups`:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: shop-db-from-backups
  namespace: shop
spec:
  storageClassName: fast
  accessModes:
    - ReadWriteOnce
  resources:
    requests:
      storage: 20Gi
  dataSourceRef:
    apiGroup: snapshot.storage.k8s.io
    kind: VolumeSnapshot
    name: nightly
    namespace: backups
```

With a namespace set, the two fields are no longer copied into each other, and `dataSource` stays empty. The grant is the safety catch: without it, any user could read another team's snapshots by naming them.

> **Key idea:** `dataSourceRef` lets a claim point at any custom resource, and a populator controller installed in the cluster fills the volume from it. Use `dataSourceRef` on current clusters; cross-namespace sources are alpha and need a `ReferenceGrant` from the owner of the source.
