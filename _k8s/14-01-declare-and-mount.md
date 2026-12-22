---
title: "Declare & mount"
order: 1
level: volumes
summary: "What a volume is, the two-step spec.volumes plus volumeMounts pattern, how long each family of volumes lives, and which kinds exist."
topics: ["volumes", "volumeMounts", "lifetime", "CSI"]
takeaways:
  - "A volume takes two entries: declare it once in `spec.volumes`, then mount it per container in `volumeMounts` by the same `name`."
  - "A mount hides whatever the image had at that path, and each container picks its own `mountPath`."
  - "Data survives a container restart, but types like `emptyDir`, `configMap` and `secret` vanish with the Pod."
  - "`configMap`, `secret` and `downwardAPI` volumes are always read-only."
  - "Cloud disk types are now CSI drivers; old built-in names work only if you installed the matching driver."
---

## Why containers need volumes

A container sees the filesystem of its image, plus a thin writable layer on top. That layer belongs to one container instance. When the container crashes, the kubelet starts a new one from the image, and everything the old one wrote is gone. Two containers in the same Pod also have separate root filesystems, so they cannot swap files through them.

A **volume** fixes both problems. It is a directory, possibly with data in it, that the kubelet prepares on the node and mounts into containers. What fills the directory, and what stores it, depends on the **volume type**.

What a volume gives you:

| Need | Example |
|---|---|
| files that survive a container restart | a download cache that is expensive to rebuild |
| files shared by containers of one Pod | an app writes logs, a sidecar ships them |
| scratch space | sorting a big file, unpacking an archive |
| configuration as files | a ConfigMap rendered as `nginx.conf` |
| data that outlives the Pod | a database directory (the Persistent volumes section) |
| facts about the Pod itself | its labels, as a file |

## Two steps: declare, then mount

Every volume takes two entries in the Pod spec, written in two different places.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>spec.volumes[]</code><small>declare: a name and a type</small></span>
    <span class="part part--2"><code>name</code><small>the link between the two</small></span>
    <span class="part part--3"><code>containers[].volumeMounts[]</code><small>mount: where, per container</small></span>
  </div>
  <figcaption>A volume exists at Pod level; each container decides for itself whether and where to mount it</figcaption>
</figure>

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop
spec:
  containers:
    - name: web
      image: nginx:1.29
      volumeMounts:
        - name: pages
          mountPath: /usr/share/nginx/html
          readOnly: true
    - name: renderer
      image: busybox:1.37
      command: ["sh", "-c", "while true; do date > /out/index.html; sleep 10; done"]
      volumeMounts:
        - name: pages
          mountPath: /out
  volumes:
    - name: pages
      emptyDir: {}
```

The `renderer` container writes a page every ten seconds, and `web` serves it. The same volume is mounted at two different paths because each container lists its own `volumeMounts`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="A Pod box contains two containers, renderer and web, and one volume named pages. The renderer container mounts the volume at /out and the web container mounts it at /usr/share/nginx/html. Both arrows point to the same volume.">
    <defs><marker id="decl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="10" y="10" width="680" height="230" rx="10" fill="none" stroke="currentColor" stroke-dasharray="6 5" opacity="0.5" />
    <text class="edge-label" x="60" y="32">Pod shop</text>
    <g class="node node--proc"><rect x="60" y="54" width="200" height="40" rx="6" /><text x="160" y="74">renderer</text></g>
    <g class="node node--proc"><rect x="440" y="54" width="200" height="40" rx="6" /><text x="540" y="74">web</text></g>
    <g class="node node--ok"><rect x="230" y="170" width="240" height="44" rx="8" /><text x="350" y="192">volume: pages</text></g>
    <path class="edge" d="M160 94V120H300V168" marker-end="url(#decl-head)" />
    <path class="edge" d="M540 94V120H400V168" marker-end="url(#decl-head)" />
    <text class="edge-label" x="110" y="146">mountPath /out</text>
    <text class="edge-label" x="540" y="146">/usr/share/nginx/html</text>
  </svg>
  <figcaption>One volume, two mounts: the path is a property of the container, not of the volume</figcaption>
</figure>

Rules to remember:

- `name` must match between the two lists. A mount that names an undeclared volume is rejected.
- A volume is mounted over the path you give. Whatever the image had at that path is hidden while the mount is there.
- Every container mounts the volumes it needs on its own. A volume that no container mounts is created and never used.
- A volume cannot be mounted inside another volume, and it cannot hold a hard link to a file on a different volume.
- A Pod can use any number of volumes, of any mix of types.

## How long does a volume live

The type decides, and the types fall into three families.

| Family | Created | Removed | Examples |
|---|---|---|---|
| lives with the Pod | when the Pod is placed on a node | when the Pod is removed from the node | `emptyDir`, `configMap`, `secret`, `downwardAPI`, `projected`, `image` |
| references storage by location | exists before the Pod | never by the Pod | `hostPath`, `nfs`, `iscsi`, `fc` |
| goes through a claim | a claim finds or creates the storage | with the claim, or never | `persistentVolumeClaim`, `ephemeral` |

For every family, the data survives a **container** restart: the volume belongs to the Pod, and the Pod is still there. Only the first family is wiped when the **Pod** goes away. "Replaced" counts as gone: a new Pod from a Deployment starts with fresh `emptyDir` volumes, even if it keeps the old name.

> **Note:** `configMap`, `secret` and `downwardAPI` volumes are always read-only for the container. Writing to them fails. The ConfigMaps and Secrets section covers what they contain; this section covers how they are mounted.

## Kinds you will meet

| Type | What it is | Where this section covers it |
|---|---|---|
| `emptyDir` | empty scratch directory, disk or RAM | Scratch space |
| `projected` | several sources merged into one directory | Projected |
| `image` | files of a container image, mounted read-only | Other sources |
| `hostPath` | a path on the node | Other sources |
| `csi` | storage from an external driver | Other sources |
| `ephemeral` | a claim created and deleted with the Pod | Inline volumes |
| `persistentVolumeClaim` | durable storage requested through a claim | the Persistent volumes section |

Storage vendors used to ship their code inside Kubernetes (volume types for each cloud disk and each storage product). Those built-in drivers have been moved out. The **Container Storage Interface** (CSI) is the standard plug-in contract: a vendor writes a driver, you install it in the cluster, and Kubernetes talks to it. Old manifests that name a built-in cloud-disk type keep working because Kubernetes redirects them to the matching CSI driver, but only if you have installed that driver.

> **Key idea:** A volume is declared once in `spec.volumes` and mounted separately by each container in `volumeMounts`. Its type decides what fills it and how long it lives; data always survives a container restart, and only Pod-lifetime types vanish with the Pod.
