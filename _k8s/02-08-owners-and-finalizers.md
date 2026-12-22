---
title: "Owners & finalizers"
order: 8
level: objects
summary: "Which objects own which (ownerReferences), why labels are not ownership, and how finalizers hold an object in Terminating until a controller has cleaned up."
topics: ["ownerReferences", "finalizers", "deletionTimestamp", "blockOwnerDeletion"]
takeaways:
  - "`ownerReferences` carry the owner kind, name and `uid`; the garbage collector deletes dependents when every owner is gone."
  - "Owner references cannot cross namespaces, and a hand-written one with a missing owner gets the object deleted."
  - "Labels find a group; owner references decide what is cleaned up along with an owner."
  - "A finalizer means \"do this before deletion\": the object sits in `Terminating` until its controller removes the key."
  - "A stuck `Terminating` means a stalled controller; clearing finalizers by hand skips the cleanup they stood for."
---

## Owners and dependents

Some objects create others. A ReplicaSet creates Pods, a Deployment creates ReplicaSets. The creator is the **owner**, and what it creates is a **dependent**. Each dependent records its owner in `metadata.ownerReferences`, so Kubernetes knows what to clean up when the owner goes.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 84" role="img" aria-label="A Pod points to the ReplicaSet that owns it, and the ReplicaSet points to the Deployment that owns it. Each arrow is an owner reference stored in the dependent.">
    <defs><marker id="own-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 40H191" marker-end="url(#own-head)" />
    <path class="edge" d="M521 40H461" marker-end="url(#own-head)" />
    <text class="edge-label" x="221" y="28">owner</text>
    <text class="edge-label" x="491" y="28">owner</text>
    <g class="node node--call"><rect x="1" y="20" width="190" height="40" rx="8" /><text x="96" y="40">Deployment web</text></g>
    <g class="node node--proc"><rect x="251" y="20" width="210" height="40" rx="8" /><text x="356" y="40">ReplicaSet web-7d9c</text></g>
    <g class="node node--ok"><rect x="521" y="20" width="210" height="40" rx="8" /><text x="626" y="40">Pod web-7d9c-x2k4q</text></g>
  </svg>
  <figcaption>The reference is stored in the dependent and points up to its owner</figcaption>
</figure>

An owner reference names the owner's `kind`, `name` and **`uid`**. The UID is what makes it safe: a new object that reuses the name is a different owner. This excerpt is what a pod created by a ReplicaSet carries:

```yaml
metadata:
  name: web-7d9c-x2k4q
  ownerReferences:
    - apiVersion: apps/v1
      kind: ReplicaSet
      name: web-7d9c
      uid: 5b3e1f7a-0c2d-4e6a-9d84-1a7f3c9b2e10
      controller: true
      blockOwnerDeletion: true
```

Controllers set this field for you: Deployments, ReplicaSets, DaemonSets, Jobs, CronJobs and others. You rarely write it by hand.

| Field | Meaning |
|---|---|
| `controller: true` | this owner manages the dependent. At most one owner per object is the controller |
| `blockOwnerDeletion: true` | in foreground deletion, the owner cannot be removed until this dependent is gone |

Rules to remember:

- An owner reference cannot cross namespaces. A namespaced dependent may have an owner in its own namespace, or a cluster-wide owner. A cluster-wide dependent may only have a cluster-wide owner.
- If the named owner is not found in the namespace, the reference counts as missing. When every owner of an object is missing, the garbage collector deletes the object.
- The garbage collector reports an invalid cross-namespace reference with an Event whose reason is `OwnerRefInvalidNamespace`. Find them with `kubectl get events -A --field-selector=reason=OwnerRefInvalidNamespace`.
- Only people who may delete the owner can set `blockOwnerDeletion` on a dependent. That stops a user from stalling someone else's deletion.

> **Note:** invent an owner reference by hand and the object is deleted as soon as the garbage collector cannot find the owner. Hand-written references are for tools that really manage the owner.

### Owners are not labels

Labels and owner references both link objects, but for different things.

| | Labels and selectors | Owner references |
|---|---|---|
| Purpose | find a group | decide what to clean up |
| Set by | anyone, at any time | the creating controller |
| Used by | Services, controllers, you | the garbage collector |
| Effect of deletion | none | dependents are deleted along |

A Job's controller finds its pods by label, but when you delete the Job, the owner references decide which pods are removed. A Service that manages EndpointSlices does both: labels to find them, and owner references so other components do not touch them. How the garbage collector deletes dependents (foreground, background, orphan) is the topic of the Cluster architecture section.

## Finalizers

A **finalizer** is a key in `metadata.finalizers` that means: "something must happen before this object may be deleted". It is a to-do marker, usually a name, not code. The controller that owns the key does the work and then removes the key.

Here is what happens when you delete an object that has one:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 284" role="img" aria-label="Four steps from top to bottom. One: the API server receives the delete request. Two: it sets deletionTimestamp and keeps the object, which now shows as Terminating, and answers 202. Three: the controller notices the timestamp, cleans up and removes its finalizer. Four: when the finalizers list is empty, the object is removed.">
    <defs><marker id="fin-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M371 40V80" marker-end="url(#fin-head)" />
    <path class="edge" d="M371 120V160" marker-end="url(#fin-head)" />
    <path class="edge" d="M371 200V240" marker-end="url(#fin-head)" />
    <text class="edge-label" x="470" y="66">HTTP 202</text>
    <text class="edge-label" x="545" y="146">controller sees the timestamp</text>
    <text class="edge-label" x="505" y="226">last finalizer removed</text>
    <g class="node node--proc"><rect x="151" y="0" width="440" height="40" rx="8" /><text x="371" y="20">kubectl delete: the API server gets it</text></g>
    <g class="node node--call"><rect x="151" y="80" width="440" height="40" rx="8" /><text x="371" y="100">deletionTimestamp set, object stays</text></g>
    <g class="node node--call"><rect x="151" y="160" width="440" height="40" rx="8" /><text x="371" y="180">controller cleans up, drops its key</text></g>
    <g class="node node--ok"><rect x="151" y="240" width="440" height="40" rx="8" /><text x="371" y="260">finalizers empty: object is removed</text></g>
  </svg>
  <figcaption>While a finalizer is present the object is only marked, not removed</figcaption>
</figure>

An object with a `deletionTimestamp` is **Terminating**. Its content is still there, so the controller can read it to clean up. For example, a ConfigMap that a custom controller must archive before it disappears:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-settings
  finalizers:
    - shop.example.com/archive
data:
  region: eu-west-1
```

A custom finalizer name must be a qualified name with a domain, like the one above; the API server rejects a bare name.

Once the timestamp is set, two things are locked:

- You can remove entries from `finalizers`, but you cannot add new ones.
- The `deletionTimestamp` cannot be changed, and the object cannot be brought back. The only way is to create a new, similar object.

Kubernetes itself uses finalizers too:

| Finalizer | Purpose |
|---|---|
| `kubernetes.io/pv-protection` | a PersistentVolume that a pod still uses cannot vanish; it stays Terminating until the pod stops |
| `foreground` | during foreground cascading deletion, the owner stays until its blocking dependents are gone |
| `orphan` | during orphan deletion, the controller leaves the dependents alone after the owner is deleted |

### When deletion hangs

An object stuck in `Terminating` almost always has a finalizer whose controller is not doing its job: it is down, broken, or waiting for something else. Look first:

```
kubectl get configmap shop-settings -o yaml
```

Check `metadata.deletionTimestamp`, then `metadata.finalizers`, then the owner references of the object and of its dependents, which can hold a delete up too. Fix the controller, or the thing it waits for.

> **Note:** removing a finalizer by hand makes the object vanish at once, and also skips the cleanup it stood for: a cloud disk may stay billed, a database may stay registered. Do it only when you know what the finalizer protected and have done that work yourself.

If you have done that, the patch below clears the list:

```
kubectl patch configmap shop-settings --type merge -p '{"metadata":{"finalizers":null}}'
```

> **Key idea:** owner references (with a UID) tell the garbage collector which dependents go when an owner is deleted, and labels only group. A finalizer turns a delete into "mark, clean up, then remove": the object waits in Terminating until the controller has taken its key out, so look for a stalled controller before you force anything.
