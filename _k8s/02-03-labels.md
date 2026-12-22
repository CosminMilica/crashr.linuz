---
title: "Labels"
order: 3
level: objects
summary: "Labels are key/value tags that group objects: key and value syntax, how to add and change them with kubectl, and the recommended app.kubernetes.io set."
topics: ["labels", "kubectl label", "app.kubernetes.io", "metadata"]
takeaways:
  - "Labels are short key/value tags in `metadata.labels` that let one object sit in many groups at once."
  - "A key is unique on one object but shared across many; an unprefixed key is yours, and `kubernetes.io/` and `k8s.io/` are reserved."
  - "Values are short strings (63 characters at most); put URLs or JSON in an annotation, and quote `\"17.2\"` so YAML keeps it a string."
  - "`kubectl label pod x tier=cache --overwrite` changes a value, and `tier-` removes the key."
  - "Removing the label a ReplicaSet selects on pulls that pod out of the group and a replacement starts."
---

## Tags for grouping

A **label** is a key/value pair in `metadata.labels`. Labels carry no meaning for Kubernetes itself. They are for you and your tools to mark what an object *is*: which app, which tier, which environment, which release track. You can then pick out a group of objects by those marks (the next module, [Selectors]({{ site.baseurl }}{% link _k8s/02-04-selectors.md %})).

```yaml
metadata:
  labels:
    app: shop
    tier: backend
    env: dev
```

Why not a folder tree or a naming scheme? Because real systems have many dimensions at once: one pod belongs to an app, a tier, an environment and a release track. Labels let each object sit in all of those groups, and any tool can slice along any dimension.

| Label | Example values |
|---|---|
| `env` | `dev`, `qa`, `production` |
| `tier` | `frontend`, `backend`, `cache` |
| `track` | `stable`, `canary` |
| `partition` | `customer-a`, `customer-b` |

A key is unique on one object (one `env`, not two), but many objects share the same label. You can add, change and remove labels at any time, on live objects.

## Syntax

A key has an optional **prefix** and a required **name**, joined by a slash.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>app.kubernetes.io</code><small>prefix: a DNS subdomain</small></span>
    <span class="part part--plain"><code>/</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>name</code><small>name: up to 63 characters</small></span>
    <span class="part part--plain"><code>=</code><small>&nbsp;</small></span>
    <span class="part part--3"><code>shop</code><small>value: up to 63 characters</small></span>
  </div>
  <figcaption>A label key is <code>prefix/name</code>; without a prefix the key belongs to you</figcaption>
</figure>

| Part | Rule |
|---|---|
| name | required; 63 characters at most; letters and digits at both ends, with `-`, `_` and `.` allowed between |
| prefix | optional; a DNS subdomain of at most 253 characters, then `/` |
| value | 63 characters at most, and it may be empty; if not empty, it begins and ends with a letter or digit, with `-`, `_` and `.` allowed between |

Two conventions follow from the prefix:

- A key **without** a prefix is private to the user. Your own labels (`app`, `env`) need none.
- Automated tools that add labels to your objects must use a prefix, so they never collide with yours. `kubernetes.io/` and `k8s.io/` are reserved for Kubernetes itself.

> **Note:** values are short strings. A URL, a sentence or a JSON document does not fit and does not belong here. Put it in an [annotation]({{ site.baseurl }}{% link _k8s/02-05-annotations.md %}).

## Labels in a manifest

For a workload, labels go in two places: on the Deployment itself, and on the pod template, where the pods get them. Only the second set is used to find pods.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  labels:
    app: shop
    tier: backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: shop
      tier: backend
  template:
    metadata:
      labels:
        app: shop
        tier: backend
        env: dev
    spec:
      containers:
        - name: api
          image: nginx:1.29
```

The selector must match the template labels, or the API server refuses the Deployment. The pod carries `env: dev` too, which the selector ignores: matching pods may have extra labels.

## Working with labels in kubectl

| Task | Command |
|---|---|
| show labels as a column | `kubectl get pods --show-labels` |
| show chosen keys as columns | `kubectl get pods -L app -L tier` |
| add a label | `kubectl label pod api-7d9c tier=backend` |
| change a label | `kubectl label pod api-7d9c tier=cache --overwrite` |
| remove a label | `kubectl label pod api-7d9c tier-` |
| label many objects | `kubectl label pods -l app=shop track=stable` |
| filter by label | `kubectl get pods -l app=shop` |

Without `--overwrite`, changing a value that already exists is an error. A trailing `-` after a key removes it.

`kubectl get pods -L app -L tier` prints one extra column per key, upper-cased:

```
NAME                  READY   STATUS    RESTARTS   AGE   APP    TIER
api-7d9c5b6f5d-2xk4q  1/1     Running   0          5m    shop   backend
api-7d9c5b6f5d-8hm7w  1/1     Running   0          5m    shop   backend
cache-0               1/1     Running   0          5m    shop   cache
```

> **Note:** relabelling a pod that a controller owns has side effects. If you remove the label a ReplicaSet selects on, the ReplicaSet no longer counts that pod and starts a replacement; the old pod keeps running, outside the group. That is a handy way to pull one misbehaving pod out of a Service for inspection, as long as you remember to clean it up.

## Recommended labels

Kubernetes has no built-in idea of an "application". An app is whatever your labels say it is. If every team invents its own keys, dashboards and tools cannot work across teams, so there is a shared set under the prefix `app.kubernetes.io`. None of them is required by Kubernetes, but tools such as Helm and many dashboards read them.

| Key | Meaning | Example |
|---|---|---|
| `app.kubernetes.io/name` | the application | `postgresql` |
| `app.kubernetes.io/instance` | this installation of it; unique | `shop-db` |
| `app.kubernetes.io/version` | the current version | `17.2` |
| `app.kubernetes.io/component` | the role in the architecture | `database` |
| `app.kubernetes.io/part-of` | the larger application it serves | `shop` |
| `app.kubernetes.io/managed-by` | the tool that manages it | `Helm` |

Put them on every object of the app. Keep the **name** and the **instance** apart: one `postgresql` application can be installed twice in a cluster, as `shop-db` and `reports-db`, and the instance label tells the copies apart. An object that belongs to a bigger system also names it, with `part-of`:

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: shop-db
  labels:
    app.kubernetes.io/name: postgresql
    app.kubernetes.io/instance: shop-db
    app.kubernetes.io/version: "17.2"
    app.kubernetes.io/component: database
    app.kubernetes.io/part-of: shop
    app.kubernetes.io/managed-by: Helm
spec:
  serviceName: shop-db
  selector:
    matchLabels:
      app.kubernetes.io/instance: shop-db
  template:
    metadata:
      labels:
        app.kubernetes.io/instance: shop-db
    spec:
      containers:
        - name: postgres
          image: postgres:17.2
```

Quote `"17.2"`: unquoted, YAML reads it as a number, and label values must be strings. The same applies to `true` and to values such as `1e3`.

The simple `app` and `tier` keys are fine for quick queries. Many teams carry both: the short key for people, the prefixed key for tools.

> **Key idea:** labels are short key/value tags that group objects along any dimension you choose. Keys may carry a prefix, values stay short, a key is unique per object but labels are shared across objects, and the `app.kubernetes.io/*` set gives every tool the same view of an application.
