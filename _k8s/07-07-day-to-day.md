---
title: "Day to day"
order: 7
level: deployments
summary: "Scaling a Deployment by hand or with an autoscaler, proportional scaling during a rollout, canary with two Deployments, and the safe ways to change a live object."
topics: ["kubectl scale", "proportional scaling", "kubectl patch", "replace --force"]
takeaways:
  - "`kubectl scale` changes `spec.replicas` without a rollout or a revision."
  - "Leave `replicas` out of the manifest when an autoscaler manages it, or the next `apply` fights it."
  - "Scaling during a rollout spreads extra Pods over the ReplicaSets in proportion to their sizes (proportional scaling)."
  - "A canary is two Deployments sharing a label the Service selects, with different `track` labels in each selector."
  - "`kubectl replace --force` deletes then recreates, so use it only for immutable fields such as the selector."
---

## Scaling

Change the number of Pods with one command:

```
kubectl scale deployment/web --replicas=10 -n shop
```

It updates `spec.replicas`; the Deployment hands the new number to its ReplicaSet, which creates or deletes Pods. Scaling is not a rollout, and it creates no revision.

To let the cluster choose the number, create a HorizontalPodAutoscaler:

```
kubectl autoscale deployment/web --min=3 --max=10 --cpu=80% -n shop
```

How the autoscaler decides is the subject of the Autoscaling section.

> **Note:** who owns `replicas`? If you keep `replicas: 3` in a manifest, every `kubectl apply` of that file resets a manual `kubectl scale` back to 3. If an autoscaler manages the Deployment, **leave `replicas` out of the manifest** entirely, or the next apply fights the autoscaler. One owner per field.

## Scaling in the middle of a rollout

When a rolling update is in progress (or paused) and the replica count changes, the extra Pods are not all added to the newest ReplicaSet. That would put all new capacity behind a version that might be broken. The controller spreads them over the ReplicaSets that have Pods, in proportion to their sizes, and gives any leftover to the largest one. A ReplicaSet with 0 Pods is not scaled up. This is **proportional scaling**.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 144" role="img" aria-label="Proportional scaling. A Deployment with replicas 10, maxSurge 3 and maxUnavailable 2 is stuck on a bad image. The old ReplicaSet has 8 Pods and the new one has 5 Pods. The replica count is raised to 15. The old ReplicaSet grows to 11 Pods, the new one to 7, so most of the new capacity goes to the stable version.">
    <defs><marker id="ps-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M281 40H401" marker-end="url(#ps-head)" />
    <path class="edge" d="M281 100H401" marker-end="url(#ps-head)" />
    <text class="edge-label" x="341" y="24">+3</text>
    <text class="edge-label" x="341" y="84">+2</text>
    <text class="edge-label" x="70" y="12">replicas 10</text>
    <text class="edge-label" x="530" y="12">replicas 15</text>
    <g class="node node--muted"><rect x="1" y="26" width="280" height="30" rx="8" /><text x="141" y="41">old ReplicaSet: 8 Pods</text></g>
    <g class="node node--call"><rect x="1" y="86" width="280" height="30" rx="8" /><text x="141" y="101">new ReplicaSet: 5 Pods</text></g>
    <g class="node node--muted"><rect x="401" y="26" width="338" height="30" rx="8" /><text x="570" y="41">old ReplicaSet: 11 Pods</text></g>
    <g class="node node--call"><rect x="401" y="86" width="338" height="30" rx="8" /><text x="570" y="101">new ReplicaSet: 7 Pods</text></g>
  </svg>
  <figcaption>A stuck rollout (maxSurge 3, maxUnavailable 2) and a scale from 10 to 15: the extra Pods go to both ReplicaSets, mostly the larger one</figcaption>
</figure>

## Canary with two Deployments

A Deployment has no built-in canary. The plain-Kubernetes way is two Deployments whose Pods share one label that a Service selects, and differ in another one:

| Deployment | Pod labels | Replicas |
|---|---|---|
| `web` (stable) | `app: web`, `track: stable` | 9 |
| `web-canary` | `app: web`, `track: canary` | 1 |

The Service selects only `app: web`, so about one request in ten reaches the canary. Change the replica counts to move the ratio. Each Deployment's own `selector` must include `track`, so the two never adopt each other's Pods. The pipeline side of canaries and promotion is in the [Labels & strategies]({{ site.baseurl }}{% link _cicd/12-06-labels-and-strategies.md %}) module of the CI/CD course.

## Changing a live object

| Way | What it does | Use it for |
|---|---|---|
| `kubectl apply -f` | compares your file with the live object and applies the differences | everything kept in Git |
| `kubectl diff -f` | shows what `apply` would change | a check before applying |
| `kubectl edit deployment/web` | opens the live object in your editor | a quick look or a one-off |
| `kubectl patch` | changes chosen fields from the command line | scripts and automation |
| `kubectl set image`, `set env`, `set resources` | one targeted template change | quick edits and pipelines |

Server-side apply, which tracks which tool owns which field, is covered in the Objects & metadata section.

Some fields never change after creation. A Deployment's `selector` is one of them. For those you must delete and recreate the object, and `kubectl replace --force` does both in one step:

```
kubectl replace --force -f web.yaml
```

> **Note:** `replace --force` deletes first, so the Pods are removed and the service is down until the new ones start. Use it only when an in-place change is impossible. To keep the Pods running while you recreate a Deployment, delete it with `--cascade=orphan` and make sure the new selector still matches those Pods.

## Guardrails around a Deployment

A Deployment is only one part of keeping an app up. Other objects limit what a rollout may do to the cluster, and each has its own section: a **PodDisruptionBudget** keeps a minimum number of Pods during voluntary disruptions, a **ResourceQuota** caps what a namespace may use (which is also why quota shows up as a stuck rollout), and topology spread constraints and taints decide where Pods may be placed.

> **Key idea:** `kubectl scale` or an autoscaler changes the replica count, and an autoscaled Deployment must not have `replicas` in its manifest. During a rollout, extra Pods are shared between old and new ReplicaSets. Change live objects with `apply`, patch commands or `set`, and recreate with `replace --force` only for immutable fields.
