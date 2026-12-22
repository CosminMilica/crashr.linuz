---
title: "Storage versions"
order: 9
level: objects
summary: "The API version you use is not the version stored in etcd: how the API server converts between them, the storage flag on custom resources, and why storage versions matter for encryption, compression and API removal."
topics: ["storage version", "conversion", "CustomResourceDefinition", "StorageVersionMigration"]
takeaways:
  - "The API server stores each object in one storage version and converts on every read to the version the client asks for."
  - "A write re-encodes the object in the current storage version; untouched objects can stay in an old form forever."
  - "A CRD marks exactly one version as `storage: true`; with `strategy: None`, fields missing from the stored version are lost."
  - "Encryption keys, compression and old CRD versions are only safely retired after every object is rewritten."
  - "A StorageVersionMigration reads and writes every object of a resource once to re-encode it."
---

## Two versions of one object

The API server keeps objects in a backing store, usually etcd. Each stored object is written in **one** version of its type, the **storage version**: for a ConfigMap, say, the `v1` form. The version you use in a manifest or a request is a separate thing.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 114" role="img" aria-label="Two clients use different API versions of the same resource, v1 and v1beta1. Both talk to the API server, which converts between them and the one storage version that it writes to etcd.">
    <defs><marker id="stor-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 25L281 45" marker-end="url(#stor-head)" />
    <path class="edge" d="M171 85L281 65" marker-end="url(#stor-head)" />
    <path class="edge" d="M471 55H581" marker-end="url(#stor-head)" />
    <text class="edge-label" x="526" y="44">write</text>
    <g class="node node--proc"><rect x="1" y="5" width="170" height="40" rx="8" /><text x="86" y="25">client: v1</text></g>
    <g class="node node--proc"><rect x="1" y="65" width="170" height="40" rx="8" /><text x="86" y="85">client: v1beta1</text></g>
    <g class="node node--call"><rect x="281" y="20" width="190" height="70" rx="8" /><text x="376" y="42">API server</text><text x="376" y="68">converts</text></g>
    <g class="node node--ok"><rect x="581" y="20" width="158" height="70" rx="8" /><text x="660" y="42">etcd</text><text x="660" y="68">one version</text></g>
  </svg>
  <figcaption>Clients choose any served version; the stored form is fixed per resource</figcaption>
</figure>

Conversion is automatic. A HorizontalPodAutoscaler can be read and written through `v1` or `v2` in any mix, and the server translates each request, so no client ever sees which form is on disk. The version you ask for and the version stored are independent: `v1alpha1` and `v1beta1` objects of one resource look the same in storage while the storage version is unchanged.

## Rules of storage

- A resource has one active storage version at a time. Every write is stored in it.
- One object has one stored form at any moment, but different objects of the same resource can be in different forms, if the storage version was changed in between.
- Reads convert from whatever is stored to the version you asked for. An old form can sit in the store forever, as long as nobody writes that object.
- A write re-encodes the object in the current storage version.

Built-in kinds keep their stored form apart from their API versions: the storage form acts as a hub, and each served version converts to and from it. Custom resources work differently.

## Custom resources: you choose

A CustomResourceDefinition (CRD) lists the versions of your own kind. You mark which versions are served, and **exactly one** as the storage version. That version's schema is the one used to store every object.

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.shop.example.com
spec:
  group: shop.example.com
  scope: Namespaced
  names:
    plural: backups
    singular: backup
    kind: Backup
  versions:
    - name: v1beta1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              properties:
                target:
                  type: string
    - name: v1
      served: true
      storage: false
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              properties:
                target:
                  type: string
                schedule:
                  type: string
  conversion:
    strategy: None
```

Here `v1beta1` is stored. A client may write through `v1`, but the stored form has no `schedule` field, so that field is **lost**. The CRD with `strategy: None` only changes the `apiVersion` between versions and does not map fields. If versions differ in shape, they need real conversion, which is more than this module covers (see the Extending Kubernetes section).

Changing the `storage: true` mark to another version affects new writes only. Reading an existing object still converts it from the old form and does not rewrite it. Marking two versions as storage at once is invalid.

## Why it matters

| Area | The connection |
|---|---|
| **Encryption at rest** | the API server encrypts the stored form. After you rotate a key, objects keep the old key until written again, so the old key must stay available |
| **Compression** | alpha in v1.38: the API server can compress stored data for resources you pick. Objects keep the form they were written in until rewritten, and releases older than v1.38 cannot read compressed values |
| **Removing an old version** | you may not drop a CRD version until you are sure no object is still stored in it |

Compression runs before encryption, so a compressed object is also encrypted when encryption is on. A v1.38 or newer server reads both compressed and plain values whatever its own setting says.

You cannot see from the API which form an object is stored in: a read converts it and hides that. That is why "is this old key or version still in use?" has no easy answer.

## Rewriting everything: migration

The fix is to read and write every object once, which re-encodes it in the current form. A **storage version migration** does it for one resource. The API has an object for requesting one, StorageVersionMigration, which names the resource to rewrite:

```yaml
apiVersion: storagemigration.k8s.io/v1
kind: StorageVersionMigration
metadata:
  name: backups-to-current
spec:
  resource:
    group: shop.example.com
    resource: backups
```

After it completes, all objects of that resource are in the current storage version, and you can retire the old version, drop the old key or roll back across a release safely.

> **Note:** you need a migration in three cases: a CRD moves its storage version and you want the old one gone, an encryption key is rotated, or you must roll back below v1.38 after turning compression on.

> **Key idea:** the API server stores each object in one storage version and converts it to whichever version a client asks for. A CRD marks exactly one version as storage, and encryption keys, compression and old API versions are only retired safely after every object has been rewritten, for example by a storage version migration.
