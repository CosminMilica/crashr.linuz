---
title: "Mount rules"
order: 3
level: volumes
summary: "Fine control over a mount: subPath and subPathExpr, read-only and recursive read-only, mount propagation, bind mount options, and who owns the files."
topics: ["subPath", "readOnly", "mountPropagation", "fsGroup"]
takeaways:
  - "`subPath` mounts one directory of a volume, and `subPathExpr: $(POD_NAME)` gives each Pod a folder; the two cannot combine."
  - "A `subPath` mount of a `configMap`, `secret`, `downwardAPI` or `projected` volume never receives updates."
  - "`readOnly: true` is not recursive by default; `recursiveReadOnly: Enabled` covers inner mounts or fails the Pod."
  - "`mountPropagation` and `bindMountOptions` are low-level node features that ordinary apps never need."
  - "Use `fsGroup`, `defaultMode` and `defaultUser` so a non-root process can read the files."
---

## subPath: one volume, several directories

By default a mount exposes the root of the volume. `subPath` mounts one directory inside the volume instead. It lets two containers (or two paths of one container) use different parts of a single volume, so you need only one volume to provision.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: uploader
spec:
  containers:
    - name: api
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: data
          mountPath: /var/uploads
          subPath: uploads
    - name: cleaner
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: data
          mountPath: /var/cache/app
          subPath: cache
  volumes:
    - name: data
      emptyDir: {}
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 230" role="img" aria-label="One volume named data contains two directories, uploads and cache. The api container mounts the uploads directory at /var/uploads. The cleaner container mounts the cache directory at /var/cache/app. Neither container sees the other directory.">
    <defs><marker id="sub-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect x="200" y="10" width="300" height="100" rx="8" fill="none" stroke="currentColor" opacity="0.5" />
    <text class="edge-label" x="350" y="30">volume: data</text>
    <g class="node node--ok"><rect x="220" y="46" width="120" height="44" rx="6" /><text x="280" y="68">uploads/</text></g>
    <g class="node node--ok"><rect x="360" y="46" width="120" height="44" rx="6" /><text x="420" y="68">cache/</text></g>
    <g class="node node--proc"><rect x="20" y="160" width="270" height="44" rx="6" /><text x="155" y="182">api: /var/uploads</text></g>
    <g class="node node--proc"><rect x="410" y="160" width="270" height="44" rx="6" /><text x="545" y="182">cleaner: /var/cache/app</text></g>
    <path class="edge" d="M280 90V125H155V158" marker-end="url(#sub-head)" />
    <path class="edge" d="M420 90V125H545V158" marker-end="url(#sub-head)" />
  </svg>
  <figcaption>Each container is given only the sub-directory it names</figcaption>
</figure>

`subPathExpr` builds the directory name from environment variables, which is how each Pod gets its own folder on a shared volume. The variable usually comes from the downward API (see the Pods section), and it is written with round brackets, not curly ones:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: logger-0
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sh", "-c", "echo started >> /logs/app.log; sleep 3600"]
      env:
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
      volumeMounts:
        - name: logs
          mountPath: /logs
          subPathExpr: $(POD_NAME)
  volumes:
    - name: logs
      emptyDir: {}
```

`subPath` and `subPathExpr` cannot be used together.

> **Note:** A `subPath` mount of a `configMap`, `secret`, `downwardAPI` or `projected` volume never receives updates. The kubelet refreshes those volumes by swapping a link, and a sub-path mount holds on to the old file. Mount the whole volume if the content changes while the Pod runs.

## Read-only mounts

`readOnly: true` on a `volumeMount` stops that container from writing. It does not change the volume: another container may mount the same volume read-write.

On Linux a read-only mount is **not recursive** by default. If something else is mounted under the directory (another filesystem on the host path you share, say), that inner mount stays writable. `recursiveReadOnly` closes this gap.

| `recursiveReadOnly` | Meaning |
|---|---|
| `Disabled` (default) | no recursive behaviour |
| `IfPossible` | recursive when kernel and runtimes can do it, otherwise as `Disabled` |
| `Enabled` | recursive, and the Pod fails to start if it cannot be done |

`Enabled` needs `readOnly: true`, `mountPropagation` unset or `None`, Linux kernel 5.12 or newer, and recursive read-only support in both the CRI runtime and the OCI runtime. The feature is stable (the `RecursiveReadOnlyMounts` gate is on by default). The kubelet reports the result in the container status under `volumeMounts[*].recursiveReadOnly`.

## Mount propagation

A mount made inside a volume (by the host, or by a privileged container) is not visible elsewhere by default. `mountPropagation` changes that.

| Value | Effect |
|---|---|
| `None` (default) | no mounts flow in or out |
| `HostToContainer` | the container sees mounts that appear under the volume |
| `Bidirectional` | the same, and mounts made by the container reach the host and other Pods; only allowed for privileged containers |

> **Note:** Propagation is a low-level feature that behaves differently across volume types. The project advises using it only with `hostPath` or memory-backed `emptyDir` volumes. `Bidirectional` can damage the host, and the container must unmount whatever it mounted before it ends. Storage drivers and node agents use it; ordinary apps never need it.

## Bind mount options

`bindMountOptions` takes a list of `noexec`, `nodev` and `nosuid` and applies them to one container's mount. Different containers in one Pod can mount the same volume with different flags, for instance `noexec` on an upload directory. The field is alpha, introduced in v1.37 behind the `VolumeBindMountOptions` feature gate, which is off by default. The runtime must support the CRI `mount_options` field, or the kubelet rejects the Pod. It does not work with `image` volumes and has no effect on Windows.

## File ownership and permissions

A process running as a non-root user must be allowed to read and write the files. Several fields control that.

| Field | Where | What it sets |
|---|---|---|
| `securityContext.fsGroup` | Pod | group ownership of files on volumes that support it (the Pod security course explains the security context) |
| `defaultMode` | `configMap`, `secret`, `projected` volume | permission bits of the created files |
| `items[].mode` | one entry of such a volume | permission bits of that one file |
| `defaultUser` | `configMap`, `secret`, `downwardAPI`, `projected` volume | owner UID of its files |
| `items[].user` | one entry of such a volume | owner UID of that file, wins over `defaultUser` |

The two user fields are in beta since v1.38 and are on by default (gate `AtomicWriteVolumeUserFields`).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: owned
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      volumeMounts:
        - name: settings
          mountPath: /etc/app
  volumes:
    - name: settings
      configMap:
        name: app-settings
        defaultMode: 0440
        defaultUser: 1000
```

For how `fsGroup` and the other security settings work together, see [the security context]({{ site.baseurl }}{% link _ctr/11-03-security-context.md %}) in the container security course.

> **Key idea:** A mount is configured per container. `subPath` picks a directory inside the volume, `readOnly` (plus `recursiveReadOnly`) restricts writes, propagation and bind options are for low-level node work, and the ownership fields decide who may read the files.
