---
title: "Local storage"
order: 7
level: volumes
summary: "The node's local ephemeral storage: what uses it, ephemeral-storage requests and limits, how the scheduler and kubelet count it, and when a Pod is evicted."
topics: ["ephemeral-storage", "eviction", "writable layer", "project quota"]
takeaways:
  - "Local ephemeral storage covers disk `emptyDir`, container writable layers and logs; memory-backed `emptyDir` counts as memory."
  - "Declare `ephemeral-storage` requests for the scheduler and limits for the kubelet, which evicts a Pod that goes over."
  - "Watch the suffix: `400m` means 0.4 bytes, you want `400Mi`."
  - "A ResourceQuota on `ephemeral-storage` counts only Pods that set the limit, so pair it with a LimitRange default."
  - "The kubelet enforces limits only on supported disk layouts; project quotas only monitor and are off by default."
---

## What lives on the node disk

Every node has local storage that Pods use without asking for a volume. It is called **local ephemeral storage**: it sits on devices attached to the node (sometimes RAM), and nothing promises it will last. If the node fails, the data can be lost, and you cannot expect any performance guarantee, such as a number of disk operations per second.

Pods use it for scratch space, caches and logs. The kubelet also uses it for the node-level container logs, the container images and the **writable layers** of running containers.

| What | Where it comes from | Counted as ephemeral storage? |
|---|---|---|
| `emptyDir` on disk | the volume you declared | yes |
| writable layer | files a container writes outside any volume | yes |
| container logs | what the app prints to stdout and stderr, kept as files on the node | yes |
| `emptyDir` with `medium: Memory` | tmpfs in RAM | no: counted as container memory |
| image layers | the pulled images | on the node, but not charged to a Pod |

> **Note:** If your app writes lots of files into the container's own filesystem, you are using ephemeral storage even though you declared no volume. Logs count too: a chatty app fills its own budget.

## Requests and limits

Like CPU and memory, you can declare how much local ephemeral storage a container needs and may use, with the resource name `ephemeral-storage`.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: transcoder
spec:
  containers:
    - name: encode
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          ephemeral-storage: 2Gi
        limits:
          ephemeral-storage: 4Gi
      volumeMounts:
        - name: work
          mountPath: /work
    - name: uploader
      image: busybox:1.37
      command: ["sh", "-c", "sleep 3600"]
      resources:
        requests:
          ephemeral-storage: 1Gi
        limits:
          ephemeral-storage: 2Gi
      volumeMounts:
        - name: work
          mountPath: /work
  volumes:
    - name: work
      emptyDir:
        sizeLimit: 3Gi
```

The Pod's request is the sum, 3Gi, and its limit is the sum, 6Gi. Quantities are bytes: plain numbers, or the suffixes `E P T G M k` and the power-of-two forms `Ei Pi Ti Gi Mi Ki`.

> **Note:** Watch the case of the suffix. `400m` means 0.4 **bytes**, which you almost certainly did not mean. You want `400Mi` or `400M`.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="The kubelet adds up three things: the emptyDir volumes on disk, the writable layers of the containers, and their logs. It compares the total with the limits. If the total is above the Pod limit, the Pod is marked for eviction. A memory-backed emptyDir is not in this sum, because it is counted as memory.">
    <defs><marker id="loc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="10" width="200" height="44" rx="6" /><text x="110" y="32">emptyDir on disk</text></g>
    <g class="node node--proc"><rect x="10" y="70" width="200" height="44" rx="6" /><text x="110" y="92">writable layers</text></g>
    <g class="node node--proc"><rect x="10" y="130" width="200" height="44" rx="6" /><text x="110" y="152">container logs</text></g>
    <g class="node node--call"><rect x="290" y="70" width="170" height="44" rx="6" /><text x="375" y="92">kubelet: sum</text></g>
    <g class="node node--muted"><rect x="500" y="70" width="190" height="44" rx="6" /><text x="595" y="92">over limit: evict</text></g>
    <g class="node node--muted"><rect x="10" y="196" width="200" height="44" rx="6" /><text x="110" y="218">emptyDir: Memory</text></g>
    <path class="edge" d="M210 32H250V86H288" marker-end="url(#loc-head)" />
    <path class="edge" d="M210 92H288" marker-end="url(#loc-head)" />
    <path class="edge" d="M210 152H250V98H288" marker-end="url(#loc-head)" />
    <path class="edge" d="M460 92H498" marker-end="url(#loc-head)" />
    <text class="edge-label" x="400" y="218">not in the sum: counted as memory</text>
  </svg>
  <figcaption>Disk-backed usage is added up and compared with the limit; RAM-backed volumes belong to the memory budget</figcaption>
</figure>

## Scheduling and eviction

**Scheduling.** Each node can offer a maximum amount of local ephemeral storage to Pods (its allocatable amount). The scheduler places a Pod only where the sum of the requests of all Pods, including the new one, fits.

**Eviction.** The kubelet measures use and enforces the limits:

| Scope | What is counted | Over the limit |
|---|---|---|
| a container | its writable layer and its logs | the Pod is marked for eviction |
| the Pod | the sum of all containers' usage plus the Pod's disk-backed `emptyDir` volumes, compared with the sum of the container limits | the Pod is marked for eviction |

An evicted Pod is not restarted in place. Its controller creates a replacement. Setting a limit with a number that fits the app's real behaviour makes a runaway fail early and alone, instead of filling the node and hurting everyone.

> **Note:** When the kubelet cannot measure local storage (an unsupported node layout, see below), a Pod that goes over its limit is **not** evicted for it. If the node itself runs low on space for layers, logs or `emptyDir` data, it adds a taint for short local storage, and that evicts any Pod that does not tolerate the taint.

## Namespace quota

A ResourceQuota can cap the totals of a namespace with `requests.ephemeral-storage`, `limits.ephemeral-storage` (and `ephemeral-storage`, which means the requests). It only works if the Pods set the limit: a Pod without an `ephemeral-storage` limit is not counted against the quota. Pair the quota with a LimitRange default, or require the field with admission policy.

## How the node must be laid out

The kubelet can measure local storage only for a few disk layouts.

| Layout | What goes where |
|---|---|
| single filesystem | `emptyDir`, writable layers, images and logs together; the kubelet's directory (`/var/lib/kubelet`) and logs (`/var/log`) normally sit on the root filesystem |
| runtime filesystem | Pod data (`emptyDir`, logs) on one filesystem; the container runtime keeps image layers and writable layers on a second one, which you configure in the runtime, not in the kubelet |
| split image filesystem | image layers on their own filesystem; writable layers with the kubelet data; needs support for the `containerfs` eviction signals |

If your node differs from these, the kubelet does not apply ephemeral-storage limits. Extra filesystems mounted under the kubelet or runtime directories can also make the numbers wrong. The node-pressure eviction page names the observed filesystems `nodefs`, `imagefs` and `containerfs`; these are not always separate mount points.

## How usage is measured

| Method | How | Weak point |
|---|---|---|
| periodic scanning (default) | the kubelet scans each `emptyDir`, log directory and writable layer on a schedule | a file that is deleted but still open is not counted, though it still uses space |
| filesystem project quotas | the filesystem tracks blocks per directory | faster and exact, but monitoring only: it never enforces |

Project quotas are beta since v1.31 and off by default. To use them, enable the `LocalStorageCapacityIsolationFSQuotaMonitoring` gate in the kubelet configuration, and also enable `UserNamespacesSupport` and run the Pod in a user namespace (the kernel then stops the Pod from changing project IDs, which keeps the figures trustworthy). The node filesystem must support project quotas and be mounted with `prjquota`: XFS supports them, and for ext4 you enable the feature while the filesystem is unmounted. Kubernetes uses project IDs from 1048576 upward, so register any IDs in that range that you use for other purposes in `/etc/projects` and `/etc/projid`.

> **Key idea:** Writable layers, logs and disk-backed `emptyDir` all draw on the node's local ephemeral storage. Declare `ephemeral-storage` requests so the scheduler can place the Pod and limits so the kubelet can evict a runaway, and remember that memory-backed volumes are counted as memory.
