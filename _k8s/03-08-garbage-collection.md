---
title: "Garbage collection"
order: 8
level: architecture
summary: "How the cluster cleans up after itself: owner references and cascading deletion (foreground, background, orphan), and the kubelet's collection of unused images and containers."
topics: ["ownerReferences", "cascading deletion", "kubelet image GC", "--cascade"]
takeaways:
  - "Garbage collection is many cleanups with different owners: the GC controller for owners, the kubelet for images and containers."
  - "Deleting an owner cascades to dependents; `--cascade` takes `background` (default), `foreground` or `orphan`."
  - "Foreground keeps the owner visible with the `foregroundDeletion` finalizer until dependents with `blockOwnerDeletion` are gone."
  - "The kubelet deletes unused images when disk passes the high threshold, oldest-used first; `imageMaximumGCAge` adds an age rule."
  - "Never run an external container or image cleanup tool on a node; it can break the kubelet."
---

## Many kinds of cleanup

**Garbage collection** is the umbrella name for the ways Kubernetes removes things nobody needs any more. It is not one component; each kind of leftover has its own owner.

| What is cleaned | Cleaned by |
|---|---|
| objects whose owner is gone (for example Pods of a deleted ReplicaSet) | the garbage collector controller, through owner references (this module) |
| unused container images and dead containers | the kubelet, on each node (this module) |
| terminated Pods | Pod garbage collection (Pod lifecycle section) |
| finished Jobs | the TTL-after-finished mechanism (Jobs section) |
| dynamically provisioned PersistentVolumes whose StorageClass reclaim policy is `Delete` | the storage controllers (Persistent volumes section) |
| stale or expired CertificateSigningRequests | the control plane |
| Nodes deleted in the cloud | the cloud-controller-manager, or an addon like it on-premises |
| Node Lease objects | the control plane |

## Owners and dependents

Many objects point at other objects through **owner references**. An owner reference tells the control plane that this object depends on another one, so clients get the chance to clean up related things before the owner is removed. In most cases Kubernetes sets owner references for you: a ReplicaSet owns its Pods, and a Deployment owns its ReplicaSets.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 110" role="img" aria-label="A chain of ownership. A Deployment owns a ReplicaSet, and the ReplicaSet owns its Pods. Each dependent carries an owner reference that points back to its owner. Deleting the owner makes the dependents garbage.">
    <defs><marker id="gc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 40H270" marker-end="url(#gc-head)" />
    <path class="edge" d="M450 40H540" marker-end="url(#gc-head)" />
    <text class="edge-label" x="225" y="28">owns</text>
    <text class="edge-label" x="495" y="28">owns</text>
    <g class="node node--proc"><rect x="10" y="15" width="170" height="50" rx="8" /><text x="95" y="40">Deployment</text></g>
    <g class="node node--proc"><rect x="270" y="15" width="180" height="50" rx="8" /><text x="360" y="40">ReplicaSet</text></g>
    <g class="node node--proc"><rect x="540" y="15" width="170" height="50" rx="8" /><text x="625" y="40">Pods</text></g>
    <text class="edge-label" x="360" y="95">each dependent stores an ownerReferences entry pointing back at its owner</text>
  </svg>
  <figcaption>Ownership is recorded on the dependent, and the garbage collector follows it when an owner disappears</figcaption>
</figure>

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-7c5ddbdf54-x2k4q
  ownerReferences:
    - apiVersion: apps/v1
      kind: ReplicaSet
      name: web-7c5ddbdf54
      uid: a3f1c2d4-5b6e-4f70-8a9b-0c1d2e3f4a5b
      controller: true
      blockOwnerDeletion: true
spec:
  containers:
    - name: web
      image: nginx:1.29
```

Ownership is not the same as labels and selectors. A Service uses a selector to find its Pods; but the EndpointSlices that are made for a Service carry an owner reference too, so that different parts of Kubernetes do not meddle with objects they do not control.

> **Note:** an owner reference may not cross namespaces. A namespaced dependent can have a cluster-scoped owner or an owner in its own namespace. If the named namespaced owner is not in the same namespace, the reference counts as absent, and once all owners are absent the dependent can be deleted. A cluster-scoped dependent may only have cluster-scoped owners. If it names a namespaced kind as owner, the reference cannot be resolved and the object is never garbage collected. In both cases an Event with the reason `OwnerRefInvalidNamespace` is recorded.

## Cascading deletion

When you delete an owner, you choose what happens to its dependents. By default Kubernetes deletes them too, which is the **cascade**. There are three policies:

| Policy | Order | Use it when |
|---|---|---|
| **Background** (the default) | the owner is deleted at once, and the garbage collector removes the dependents afterwards | you want the delete to return fast |
| **Foreground** | the owner stays visible, marked as being deleted, until its dependents are gone | you must know that everything is really removed before moving on |
| **Orphan** | the owner is deleted and the dependents stay, now without an owner | you want to replace the owner but keep what it created |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="Three lanes show the order of events for each deletion policy. Foreground: the owner is marked as deleting but stays visible, then its dependents are deleted, then the owner is removed. Background: the owner is removed immediately, then the garbage collector deletes the dependents. Orphan: the owner is removed immediately and the dependents stay as orphans.">
    <defs><marker id="gcd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M300 42H350" marker-end="url(#gcd-head)" />
    <path class="edge" d="M540 42H590" marker-end="url(#gcd-head)" />
    <path class="edge" d="M300 112H350" marker-end="url(#gcd-head)" />
    <path class="edge" d="M300 182H350" marker-end="url(#gcd-head)" />
    <text class="edge-label" x="60" y="42">foreground</text>
    <text class="edge-label" x="60" y="112">background</text>
    <text class="edge-label" x="60" y="182">orphan</text>
    <g class="node node--call"><rect x="115" y="20" width="185" height="44" rx="8" /><text x="207" y="42">owner: deleting</text></g>
    <g class="node node--muted"><rect x="350" y="20" width="190" height="44" rx="8" /><text x="445" y="42">dependents gone</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="160" height="44" rx="8" /><text x="670" y="42">owner removed</text></g>
    <g class="node node--ok"><rect x="115" y="90" width="185" height="44" rx="8" /><text x="207" y="112">owner removed</text></g>
    <g class="node node--muted"><rect x="350" y="90" width="260" height="44" rx="8" /><text x="480" y="112">GC deletes dependents</text></g>
    <g class="node node--ok"><rect x="115" y="160" width="185" height="44" rx="8" /><text x="207" y="182">owner removed</text></g>
    <g class="node node--muted"><rect x="350" y="160" width="270" height="44" rx="8" /><text x="485" y="182">dependents stay, orphaned</text></g>
  </svg>
  <figcaption>Only foreground deletion keeps the owner around until the work below it is done</figcaption>
</figure>

Choose the policy when you delete with `kubectl`:

```
$ kubectl delete deployment web --cascade=foreground
$ kubectl delete deployment web --cascade=orphan
```

`--cascade` takes `background`, `orphan` or `foreground` and defaults to `background`.

### How foreground deletion works

In the foreground case the API server sets `metadata.deletionTimestamp` on the owner and adds the `foregroundDeletion` **finalizer** to `metadata.finalizers`. A finalizer is a marker that blocks removal until a controller has finished its cleanup (Objects & metadata section). The owner stays visible through the API. The controller deletes the dependents it knows about, and then the owner itself, which now disappears.

Only dependents that have `blockOwnerDeletion: true` and that are in the garbage collector's cache hold the owner back. The cache may miss objects of a resource type that cannot be listed or watched, or objects created at the moment the owner is deleted, so "foreground" is a strong promise but not a perfect one.

## Unused containers and images

Besides objects, nodes pile up junk: images that are no longer used and dead containers. The **kubelet** collects these on its own: unused images every five minutes, unused containers every minute. It only touches containers it manages.

> **Note:** do not run an external garbage collection tool on a node. It can break the kubelet, and it can remove containers that should still exist.

### Images

The kubelet's image manager (working with cAdvisor) watches disk usage against two thresholds, `HighThresholdPercent` and `LowThresholdPercent`. When usage goes above the high value, it deletes unused images, oldest-used first, until usage falls to the low value.

You can also set a maximum idle age for local images, regardless of disk use, with `imageMaximumGCAge` in the kubelet configuration file. It is a duration such as `12h45m`.

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
imageGCHighThresholdPercent: 85
imageGCLowThresholdPercent: 80
imageMaximumGCAge: 168h
```

> **Note:** the kubelet does not remember image usage across its own restarts. After a restart the tracked age begins again, so an image must wait the full `imageMaximumGCAge` before the age rule can remove it.

### Containers

Dead containers are removed according to three settings:

| Setting | Meaning | Turn off with |
|---|---|---|
| `MinAge` | the youngest age at which a container may be collected | `0` |
| `MaxPerPodContainer` | the most dead containers each Pod may keep | a value below 0 |
| `MaxContainers` | the most dead containers the node may keep | a value below 0 |

Unidentified and deleted containers are collected too, oldest first. If keeping `MaxPerPodContainer` for every Pod would exceed `MaxContainers`, the kubelet lowers `MaxPerPodContainer`, in the worst case to 1, and removes the oldest containers. Containers of Pods that were deleted go once they are older than `MinAge`.

Everything else has its tuning where the controller lives: cascading deletion at delete time, and the cleanup of finished Jobs in the Jobs section.

> **Key idea:** objects are cleaned up through owner references and the delete policy you pick (background by default, foreground to wait, orphan to keep the dependents), while each node's kubelet separately collects unused images and dead containers; never run another tool that does it for you.
