---
title: "ReplicaSets"
order: 2
level: deployments
summary: "What a ReplicaSet does: keep N Pods alive from a template, find them by selector and owner reference, adopt strays, and choose which Pod to remove when it scales down."
topics: ["ReplicaSet", "selector", "ownerReferences", "pod-deletion-cost"]
takeaways:
  - "A ReplicaSet counts Pods matching its selector and creates from the template or deletes until the count equals `replicas`."
  - "It adopts any matching Pod that has no controller, so keep selectors disjoint and never create a stray Pod with an app label."
  - "Scale-down deletes Pending Pods first, then lower `pod-deletion-cost`, then Pods on busier nodes, then newer Pods."
  - "Changing a Pod label pulls it out of the set: a replacement starts and the old Pod keeps running for inspection."
  - "A ReplicaSet never updates existing Pods, which is the gap a Deployment fills; `--cascade=orphan` keeps Pods on delete."
---

## One job: N identical Pods

A **ReplicaSet** keeps a fixed number of Pods running. It has three ingredients.

| Field | Purpose |
|---|---|
| `spec.replicas` | how many Pods should exist (default 1) |
| `spec.selector` | the label query that says which Pods count as "mine" |
| `spec.template` | the Pod blueprint used whenever it must create a new one |

The loop is short. Count the Pods that match the selector; if there are too few, create Pods from the template; if there are too many, delete some. Then wait for the next change.

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: web-rs
  namespace: shop
  labels:
    app: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: nginx:1.29
          ports:
            - containerPort: 80
```

The template labels must satisfy the selector, or the API server rejects the object. The template's `restartPolicy` can only be `Always`, which is also its default.

`kubectl get rs -n shop` lists ReplicaSets with the columns `DESIRED`, `CURRENT`, `READY` and `AGE`. The Pods it creates are named after it, with a random suffix, for example `web-rs-4kq7x`.

> **Note:** write a ReplicaSet by hand only if you need your own update logic or never update at all. In every other case, write a Deployment (next module) and let it manage ReplicaSets for you. A Deployment adds rolling updates and rollbacks, which a ReplicaSet does not have.

## How it finds its Pods

Matching is done twice, with two different mechanisms.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A ReplicaSet with selector app equals web. Two Pods it created carry an owner reference to it and the label app web. A bare Pod with the label app web and no owner matches the selector, so the ReplicaSet adopts it. A Pod labelled app api does not match and is ignored.">
    <defs><marker id="rs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 80H291V28H351" marker-end="url(#rs-head)" />
    <path class="edge" d="M241 80H351" marker-end="url(#rs-head)" />
    <path class="edge" d="M241 80H291V132H351" marker-end="url(#rs-head)" />
    <g class="node node--proc"><rect x="1" y="55" width="240" height="50" rx="8" /><text x="121" y="72">ReplicaSet web-rs</text><text x="121" y="90">selector app=web</text></g>
    <g class="node node--ok"><rect x="353" y="14" width="366" height="28" rx="8" /><text x="536" y="28">Pod web-rs-4kq7x  app=web  (made)</text></g>
    <g class="node node--ok"><rect x="353" y="66" width="366" height="28" rx="8" /><text x="536" y="80">Pod web-rs-9tz2m  app=web  (made)</text></g>
    <g class="node node--call"><rect x="353" y="118" width="366" height="28" rx="8" /><text x="536" y="132">Pod debug-web  app=web  (adopted)</text></g>
    <g class="node node--muted"><rect x="353" y="170" width="366" height="28" rx="8" /><text x="536" y="184">Pod cache-0  app=cache (ignored)</text></g>
  </svg>
  <figcaption>The selector decides which Pods count; Pods made from the template also carry an owner reference</figcaption>
</figure>

- **Selector**: any Pod in the namespace whose labels match counts toward the total.
- **Owner reference**: each Pod the ReplicaSet creates records the ReplicaSet in `metadata.ownerReferences`, with `controller: true`. The ReplicaSet follows this link to know the state of its own Pods, and the garbage collector uses it to delete them when the ReplicaSet goes (see [Owners & finalizers]({{ site.baseurl }}{% link _k8s/02-08-owners-and-finalizers.md %})).

A ReplicaSet also **adopts** any Pod that matches its selector and has no controlling owner. That makes label mistakes expensive.

| Situation | What happens |
|---|---|
| a bare Pod with a matching label is created after the ReplicaSet already has enough Pods | the ReplicaSet adopts it, sees one too many, and deletes the surplus, usually the stray because newer Pods go first |
| bare Pods with matching labels exist first, then the ReplicaSet is created | it adopts them and creates only the missing Pods |
| two ReplicaSets share one selector but have different template labels | each ignores the Pods of the other |
| two controllers select overlapping Pods | they fight over the count; Kubernetes does not stop you |

> **Note:** keep selectors disjoint. Give every app a label no other controller uses, and never create a stray Pod that carries an app's label.

## Scaling and choosing victims

Change `spec.replicas` (by `kubectl scale rs/web-rs --replicas=5 -n shop` or by editing the manifest) and the ReplicaSet creates or deletes Pods to match. Scaling up is simple. Scaling down needs a rule for **which** Pods to delete. The ReplicaSet sorts the candidates and removes from the top of this list:

1. Pods that are Pending and cannot be scheduled.
2. Pods with a lower `controller.kubernetes.io/pod-deletion-cost` annotation (see below).
3. Pods on nodes that hold more of this ReplicaSet's Pods, so replicas spread out evenly.
4. Pods created more recently, compared on a coarse (logarithmic) time scale.

If all of these tie, the choice is random.

### Pod deletion cost

An application that knows which of its Pods is cheapest to lose can say so. Annotate the Pod with `controller.kubernetes.io/pod-deletion-cost`, an integer between -2147483648 and 2147483647. Pods without the annotation count as 0, and a lower number is deleted first. The feature is beta, on by default (the `PodDeletionCost` feature gate turns it off).

> **Note:** the cost is a hint, honored on a best-effort basis. Set it once, just before a scale-down, and not from a fast-changing metric: every change is a Pod update that the API server must handle.

## Pulling a Pod out and deleting

Because matching is by label, you can **isolate** one Pod without deleting it: change its label so it no longer matches. The ReplicaSet no longer counts it, so it starts a replacement. The old Pod keeps running, outside the group, and you can inspect it. Delete it yourself when you are done.

Deleting the ReplicaSet normally deletes its Pods too, because they are dependents. To keep the Pods, orphan them:

```
kubectl delete rs web-rs -n shop --cascade=orphan
```

A new ReplicaSet with the same selector adopts those Pods. It does not change them to fit a new template, though: a ReplicaSet never updates Pods that already exist. That is the gap a Deployment fills.

A ReplicaSet can also be the target of a HorizontalPodAutoscaler (see the Autoscaling section).

> **Key idea:** a ReplicaSet counts the Pods that match its selector and creates or deletes Pods to hit `replicas`. It adopts matching strays, never changes a running Pod, and you will normally let a Deployment own it.
