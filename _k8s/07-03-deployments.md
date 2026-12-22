---
title: "Deployments"
order: 3
level: deployments
summary: "The Deployment object field by field: replicas, selector, template and strategy, what the controller builds from it, and the pod-template-hash that keeps ReplicaSets apart."
topics: ["Deployment", "selector", "pod-template-hash", "kubectl apply"]
takeaways:
  - "A Deployment is a selector, a Pod template and a replica count, with an update plan on top."
  - "The selector must match the template labels and cannot be changed after creation, so plan labels up front."
  - "`kubectl get deployments` shows `READY`, `UP-TO-DATE` and `AVAILABLE`; available means ready for `minReadySeconds`."
  - "Each template version gets its own ReplicaSet, tagged with a `pod-template-hash` label so the ReplicaSets never fight over Pods."
  - "Never edit or scale a ReplicaSet a Deployment owns, and never let two Deployments select the same Pods."
---

## A Deployment, field by field

A **Deployment** describes the Pods you want and how to move from one version to the next. The controller turns it into ReplicaSets, and the ReplicaSets into Pods.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>replicas</code><small>how many Pods</small></span>
    <span class="part part--2"><code>selector</code><small>which Pods are mine</small></span>
    <span class="part part--3"><code>template</code><small>the Pod blueprint</small></span>
    <span class="part part--4"><code>strategy</code><small>how to update</small></span>
  </div>
  <figcaption>The four parts of a Deployment's <code>spec</code>; only <code>selector</code> and <code>template</code> are required</figcaption>
</figure>

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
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

| Field | Meaning | Default |
|---|---|---|
| `spec.replicas` | number of Pods wanted | 1 |
| `spec.selector` | label query for the Pods this Deployment owns; **required** | none |
| `spec.template` | the Pod blueprint, with the same schema as a Pod but no `apiVersion` or `kind`; **required** | none |
| `spec.strategy` | `RollingUpdate` or `Recreate` (next module) | `RollingUpdate` |
| `spec.minReadySeconds` | how long a ready Pod must stay healthy before it counts as available | 0 |
| `spec.progressDeadlineSeconds` | how long a rollout may stall before it is reported as failed | 600 |
| `spec.revisionHistoryLimit` | how many old ReplicaSets to keep for rollback | 10 |
| `spec.paused` | stop template changes from starting rollouts | false |

Two rules often trip people up.

- **The selector must match the template's labels**, or the API server rejects the Deployment. In `apps/v1` neither one is filled in from the other, so you write both.
- **The selector cannot be changed after creation.** `kubectl apply`, `kubectl edit`, `kubectl patch` and Helm all fail on it. Changing it means deleting and recreating the Deployment, so plan the labels up front. Deleting with `--cascade=orphan` keeps the running Pods while you do so.

The Deployment name becomes part of the names of its ReplicaSets and Pods. It must be a DNS subdomain, but for the best result with Pod hostnames, follow the stricter DNS label rules (lowercase letters, digits and dashes, at most 63 characters).

> **Note:** the Pod template may only use `restartPolicy: Always`, which is the default. A Deployment is for services that keep running. For work that ends, use a Job (see the Jobs & CronJobs section).

## Create it and look around

```
kubectl apply -f web.yaml
kubectl get deployments -n shop
```

```
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    3/3     3            3           18s
```

| Column | Meaning |
|---|---|
| `READY` | Pods that are ready, over the number wanted |
| `UP-TO-DATE` | Pods that run the current template |
| `AVAILABLE` | Pods that are available to users (ready, and ready for `minReadySeconds`) |
| `AGE` | time since the Deployment was created |

To go faster for an experiment, `kubectl create deployment web --image=nginx:1.29 --replicas=3 -n shop` builds a similar object without a file. Prefer the file for anything you keep, as the [Managing objects]({{ site.baseurl }}{% link _k8s/02-07-managing-objects.md %}) module explains.

## What it builds

Look at the ReplicaSets and the Pods that appear:

```
kubectl get rs -n shop
```

```
NAME             DESIRED   CURRENT   READY   AGE
web-75675f5897   3         3         3       18s
```

The ReplicaSet name is the Deployment name plus a hash, and the Pods carry the same hash plus a random suffix.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="Deployment web owns ReplicaSet web-75675f5897, which owns three Pods whose names start with web-75675f5897. Every ReplicaSet and Pod carries the label pod-template-hash equal to 75675f5897, which is a hash of the Pod template.">
    <defs><marker id="dep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 80H231" marker-end="url(#dep-head)" />
    <path class="edge" d="M471 80H481V28H501" marker-end="url(#dep-head)" />
    <path class="edge" d="M471 80H501" marker-end="url(#dep-head)" />
    <path class="edge" d="M471 80H481V132H501" marker-end="url(#dep-head)" />
    <g class="node node--call"><rect x="1" y="60" width="180" height="40" rx="8" /><text x="91" y="80">Deployment web</text></g>
    <g class="node node--proc"><rect x="231" y="50" width="240" height="60" rx="8" /><text x="351" y="70">ReplicaSet</text><text x="351" y="90">web-75675f5897</text></g>
    <g class="node node--ok"><rect x="503" y="8" width="236" height="40" rx="8" /><text x="621" y="28">web-75675f5897-7ci7o</text></g>
    <g class="node node--ok"><rect x="503" y="60" width="236" height="40" rx="8" /><text x="621" y="80">web-75675f5897-kzszj</text></g>
    <g class="node node--ok"><rect x="503" y="112" width="236" height="40" rx="8" /><text x="621" y="132">web-75675f5897-qqcnn</text></g>
  </svg>
  <figcaption>Deployment, then one ReplicaSet per template version, then Pods</figcaption>
</figure>

### The pod-template-hash label

The Deployment controller adds a label, `pod-template-hash`, to every ReplicaSet it creates, to the ReplicaSet's selector, to the Pod template and to the Pods. Its value is a hash of the Pod template. Two versions of the template produce two different hashes, so the two ReplicaSets select different Pods and never fight over them. See it with `kubectl get pods -n shop --show-labels`.

> **Note:** do not edit `pod-template-hash`, and do not edit or scale a ReplicaSet that a Deployment owns. The Deployment controller manages them and will undo your change. Change the Deployment instead.

## Do not overlap

A Deployment terminates Pods that match its selector but whose template is different, and creates Pods when there are fewer than `replicas`. So a Pod you create by hand, with a label the selector matches, is treated as the Deployment's own. Another Deployment, ReplicaSet or ReplicationController with an overlapping selector does the same. Kubernetes does not block this, and the controllers then fight. Give each Deployment its own label values (a common choice is `app.kubernetes.io/name`).

> **Key idea:** a Deployment is a selector, a Pod template and a replica count, with an update plan on top. The controller maps each version of the template to one ReplicaSet, tags it with `pod-template-hash`, and the selector, which cannot change, ties the whole family together.
