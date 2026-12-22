---
title: "Other sources"
order: 4
level: volumes
summary: "hostPath and node-local volumes, network shares, image volumes that mount a container image as files, and CSI, the plug-in interface behind most storage."
topics: ["hostPath", "image volume", "CSI", "nfs"]
takeaways:
  - "`hostPath` mounts a node path and ties the Pod to that node; keep it for node agents, with a narrow path and `readOnly: true`."
  - "`local` works only inside a PersistentVolume; `nfs`, `iscsi` and `fc` are usable inline or in a PersistentVolume."
  - "An `image` volume mounts an OCI image read-only, so data like a model ships on its own release rhythm."
  - "CSI is the plug-in contract, and the common case is a PersistentVolume that uses `csi` behind a claim."
  - "In-tree volume plug-ins are replaced by CSI drivers, and FlexVolume is deprecated since v1.23."
---

## Where the files come from

Besides scratch space and Kubernetes data, a Pod can mount files that already exist somewhere. Pick by the source.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 260" role="img" aria-label="A decision diagram. The question, where do the files already live, branches four ways. In a path on the node leads to hostPath. In a container image or OCI artifact leads to an image volume. On a network share leads to nfs. Behind a storage product with a driver leads to csi through a claim.">
    <defs><marker id="oth-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="100" width="190" height="56" rx="6" /><text x="105" y="120">where do the</text><text x="105" y="138">files live?</text></g>
    <g class="node node--proc"><rect x="330" y="10" width="360" height="44" rx="6" /><text x="510" y="32">a path on the node: hostPath</text></g>
    <g class="node node--proc"><rect x="330" y="76" width="360" height="44" rx="6" /><text x="510" y="98">files in an image: image</text></g>
    <g class="node node--proc"><rect x="330" y="142" width="360" height="44" rx="6" /><text x="510" y="164">a network share: nfs</text></g>
    <g class="node node--ok"><rect x="330" y="208" width="360" height="44" rx="6" /><text x="510" y="230">a storage product: csi</text></g>
    <path class="edge" d="M200 128H265V32H328" marker-end="url(#oth-head)" />
    <path class="edge" d="M200 128H265V98H328" marker-end="url(#oth-head)" />
    <path class="edge" d="M200 128H265V164H328" marker-end="url(#oth-head)" />
    <path class="edge" d="M200 128H265V230H328" marker-end="url(#oth-head)" />
  </svg>
  <figcaption>The source decides the type</figcaption>
</figure>

## hostPath

A `hostPath` volume mounts a file or directory of the **node** into the Pod. Its data stays after the Pod is removed, because it was never the Pod's.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: log-reader
spec:
  containers:
    - name: reader
      image: busybox:1.37
      command: ["sh", "-c", "tail -f /host-logs/syslog"]
      volumeMounts:
        - name: node-logs
          mountPath: /host-logs
          readOnly: true
  volumes:
    - name: node-logs
      hostPath:
        path: /var/log
        type: Directory
```

`type` checks what is at the path before the container starts:

| `type` | Requirement |
|---|---|
| (empty) | no check |
| `Directory` / `File` | it must exist as that kind |
| `DirectoryOrCreate` / `FileOrCreate` | create it if missing (directory mode 0755, file mode 0644, owned like the kubelet) |
| `Socket`, `CharDevice`, `BlockDevice` | it must exist as that kind |

Treat `hostPath` as a last resort:

- It ties the Pod to one node. On another node the path holds other data, or nothing. It is only reasonable on a single-node dev cluster.
- It gives the container a view of the node's filesystem, so a wide path is a way to break out. Security teams ban it for ordinary workloads: see [Pod threats]({{ site.baseurl }}{% link _ctr/11-02-pod-threats.md %}). If you must use it, mount the narrowest path and set `readOnly: true`.
- There is no size limit and no isolation between Pods.
- It does not support ownership management or SELinux relabelling.

Legitimate users are node agents: log collectors, monitoring agents, CNI and CSI components.

## local, nfs, iscsi and fc

| Type | What it is | Notes |
|---|---|---|
| `local` | a disk, partition or directory of a node | only usable in a PersistentVolume, never inline; the claim keeps the Pod on that node |
| `nfs` | a network file share | many Pods on many nodes can mount it at once; usable inline or in a PersistentVolume |
| `iscsi` | block storage over IP | usable inline or in a PersistentVolume |
| `fc` | Fibre Channel block storage | usable inline or in a PersistentVolume |

For durable data, `local` and the network types normally sit behind a PersistentVolume and a claim, which the Persistent volumes section explains. Use `local` instead of `hostPath` there.

## image: files from a container image

An `image` volume mounts the contents of a container image or other OCI artifact, **read-only**, as a directory. The reference works like a container `image`, including pull secrets, and `pullPolicy` follows the same rules (`Always` for a `:latest` tag, otherwise `IfNotPresent`). The type is stable since v1.36.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: toolbox
spec:
  containers:
    - name: app
      image: nginx:1.29
      volumeMounts:
        - name: extra-tools
          mountPath: /opt/tools
  volumes:
    - name: extra-tools
      image:
        reference: busybox:1.37
        pullPolicy: IfNotPresent
```

It is useful when data has a different release rhythm from the app: a machine-learning model, a rules file set, a plug-in bundle or a set of debugging tools. The data ships as its own image, so you avoid baking it into the app image or copying it with an init container. The kubelet reports the exact image digest it used in the Pod status under `volumeStatuses`.

## csi: the plug-in interface

CSI is how storage products connect to Kubernetes. An administrator installs a driver (a set of Pods in the cluster). From then on, a `csi` volume source can name the driver. A `csi` volume can reach a Pod in three ways:

| Way | Use |
|---|---|
| a PersistentVolumeClaim whose PersistentVolume uses `csi` | durable storage; the common case |
| a generic ephemeral volume | per-Pod storage created from a claim template (Inline volumes module) |
| an inline `csi` volume | only for drivers written to support it (Inline volumes module) |

A CSI PersistentVolume carries fields for the driver: `driver` (its name), `volumeHandle` (the volume's ID in the storage system), `fsType`, `readOnly`, `volumeAttributes` and secret references for the different driver calls. You rarely write these by hand; the Persistent volumes section shows how a StorageClass produces them.

Two older things you may still meet:

- **In-tree plug-ins.** Volume types for specific clouds and products used to be compiled into Kubernetes. They are removed and replaced by CSI drivers. Through CSI migration (stable since v1.25), existing objects that name the old type are handled by the matching CSI driver, which you must have installed yourself.
- **FlexVolume.** An older plug-in interface that runs binaries on each node. It is deprecated since v1.23: move to a CSI driver.

> **Key idea:** Use `hostPath` only for node agents, `image` to ship data as an image, and `csi` (normally behind a claim) for real storage. The network and block types and `local` belong behind PersistentVolumes.
