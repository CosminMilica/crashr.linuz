---
title: "Rollouts"
order: 4
level: deployments
summary: "How a template change becomes a rollout: the new ReplicaSet scaling up while the old one scales down, maxSurge and maxUnavailable, Recreate, minReadySeconds and overlapping updates."
topics: ["rollout", "maxSurge", "maxUnavailable", "Recreate"]
takeaways:
  - "A rollout starts only when `spec.template` changes; changing `replicas` just scales."
  - "`maxSurge` adds Pods above `replicas` and `maxUnavailable` lets some be down; both cannot be 0, and each defaults to 25%."
  - "The rollout advances only when new Pods are available, so without a readiness probe it rolls through a broken version."
  - "`Recreate` removes all old Pods first: downtime, but only one version runs, for when two versions cannot coexist."
  - "`kubectl rollout restart` makes a harmless template change to roll the same version again."
---

## What starts a rollout

A **rollout** is the move from one version of the Pod template to the next. It starts when, and only when, `spec.template` changes: a new image, a changed label or environment variable, a new resource request. Changing `replicas` is not a rollout; it only scales.

```
kubectl set image deployment/web web=nginx:1.29-alpine -n shop
kubectl rollout status deployment/web -n shop
```

`kubectl set image` takes `deployment/NAME CONTAINER=IMAGE`, where the container name is the one in the template. Editing the file and running `kubectl apply` does the same, and is the way to do it when the manifest lives in Git. To roll out the same template again (for example, to make Pods pick up a changed Secret or an image whose tag was moved), use `kubectl rollout restart deployment/web -n shop`; it makes a harmless change to the template so the controller starts a new rollout.

## The rolling update

With the default `RollingUpdate` strategy the Deployment creates a **new ReplicaSet** for the new template and moves the Pods across in small steps. It scales the new ReplicaSet up, waits for those Pods to be available, and scales the old one down. Both ReplicaSets exist for a while, so two versions of your app run side by side.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Replica counts over time for a Deployment with 3 replicas, maxSurge 1 and maxUnavailable 0. At the start the old ReplicaSet has 3 Pods and the new one 0. Then old 3 and new 1. Then old 2 and new 2. Then old 1 and new 3. At the end old 0 and new 3.">
    <text class="edge-label" x="60" y="26">start</text>
    <text class="edge-label" x="210" y="26">surge</text>
    <text class="edge-label" x="360" y="26">swap</text>
    <text class="edge-label" x="510" y="26">swap</text>
    <text class="edge-label" x="660" y="26">done</text>
    <g class="node node--muted"><rect x="2" y="44" width="116" height="36" rx="8" /><text x="60" y="62">old: 3</text></g>
    <g class="node node--muted"><rect x="152" y="44" width="116" height="36" rx="8" /><text x="210" y="62">old: 3</text></g>
    <g class="node node--muted"><rect x="302" y="44" width="116" height="36" rx="8" /><text x="360" y="62">old: 2</text></g>
    <g class="node node--muted"><rect x="452" y="44" width="116" height="36" rx="8" /><text x="510" y="62">old: 1</text></g>
    <g class="node node--muted"><rect x="602" y="44" width="116" height="36" rx="8" /><text x="660" y="62">old: 0</text></g>
    <g class="node node--ok"><rect x="2" y="100" width="116" height="36" rx="8" /><text x="60" y="118">new: 0</text></g>
    <g class="node node--ok"><rect x="152" y="100" width="116" height="36" rx="8" /><text x="210" y="118">new: 1</text></g>
    <g class="node node--ok"><rect x="302" y="100" width="116" height="36" rx="8" /><text x="360" y="118">new: 2</text></g>
    <g class="node node--ok"><rect x="452" y="100" width="116" height="36" rx="8" /><text x="510" y="118">new: 3</text></g>
    <g class="node node--ok"><rect x="602" y="100" width="116" height="36" rx="8" /><text x="660" y="118">new: 3</text></g>
  </svg>
  <figcaption>Three replicas with one extra Pod allowed and none missing: the total never drops below 3 or exceeds 4</figcaption>
</figure>

Two numbers set the pace.

| Field | Meaning | Value | Default |
|---|---|---|---|
| `maxSurge` | how many Pods above `replicas` may exist | a number, or a percentage that is **rounded up** | 25% |
| `maxUnavailable` | how many Pods below `replicas` may be missing | a number, or a percentage that is **rounded down** | 25% |

They cannot both be 0, because then no Pod could ever be added or removed. A rule of thumb for 3 replicas: the defaults become `maxSurge: 1` and `maxUnavailable: 0`, as in the figure. With 4 replicas they allow between 3 and 5 Pods.

```
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 2
    maxUnavailable: 0
```

| You want | Set | Cost |
|---|---|---|
| never lose capacity | `maxUnavailable: 0`, `maxSurge: 1` or more | needs room in the cluster for the extra Pods |
| no spare capacity at all | `maxSurge: 0`, `maxUnavailable: 1` | one Pod short during the update |
| the fastest update | large values, for example `50%` and `50%` | big dip, big spike |

> **Note:** terminating Pods are not counted in the totals. While old Pods are shutting down (up to their `terminationGracePeriodSeconds`), you can see more Pods, and use more resources, than `replicas + maxSurge`. The `DeploymentReplicaSetTerminatingReplicas` feature, beta and on by default since v1.35, adds a `status.terminatingReplicas` field so you can see how many.

## Available, not just ready

The rollout moves on only when new Pods are **available**: ready, and, if you set `spec.minReadySeconds`, still ready after that many seconds without a container crash. The default is 0, so a Pod is available the moment it is ready. A value such as 10 catches the app that passes its first readiness check and then crashes. The readiness probe itself is explained in the Pod lifecycle section; without one, a Pod is "ready" as soon as its containers start and the rollout rolls straight through a broken version. A Deployment's `progressDeadlineSeconds` must be larger than `minReadySeconds`.

## Recreate

```
strategy:
  type: Recreate
```

`Recreate` removes all the old Pods first and starts the new ones only after the old ones are gone. There is downtime, but only one version ever runs. Use it when two versions cannot coexist (for example, an exclusive lock on a data file) and downtime is acceptable.

> **Note:** the guarantee holds for updates only. If you delete a Pod by hand, the ReplicaSet starts the replacement at once, even while the old one is still terminating. If you need "at most one Pod" as a rule, use a StatefulSet instead (see the StatefulSets & DaemonSets section).

Compare the two:

| | RollingUpdate | Recreate |
|---|---|---|
| Downtime | none, if probes are right | yes |
| Versions at once | two | one |
| Extra capacity | `maxSurge` Pods | none |
| Default | yes | no |

Blue/green and canary releases, which move traffic between versions in other ways, are covered in the [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}) module of the CI/CD course.

## Changing course in the middle

If you change the template while a rollout is still running, the Deployment does not wait. It creates a new ReplicaSet for the newest template, starts scaling that up, and treats the ReplicaSet it was scaling up as one more old ReplicaSet to scale down. Suppose you ask for 5 replicas of `1.29`, change your mind to `1.29-alpine` when 3 Pods of `1.29` exist: those 3 start being removed at once, and Pods of `1.29-alpine` start. Nothing waits for all 5 old Pods to appear.

## Look at the event log

`kubectl describe deployment web -n shop` ends with the events the Deployment controller wrote, one `ScalingReplicaSet` line per step, such as `Scaled up replica set web-5b8d6c9f4 to 1` followed by `Scaled down replica set web-75675f5897 to 2`. The `Replicas:` line shows `3 desired | 3 updated | 3 total | 3 available | 0 unavailable`, and `RollingUpdateStrategy` shows the two limits in effect.

> **Key idea:** a template change starts a rollout: a new ReplicaSet grows while the old one shrinks, within `maxSurge` and `maxUnavailable`, and each step waits for Pods to be available. Use `Recreate` only when two versions cannot run together.
