---
title: "First manifest"
order: 4
level: what-is-kubernetes
summary: "Write and apply your first manifest: the four top-level parts (apiVersion, kind, metadata, spec), what status is, and how the cluster reads the file."
topics: ["manifest", "apiVersion", "spec", "status"]
takeaways:
  - "Every manifest: `apiVersion` + `kind` pick the schema, `metadata` names it, `spec` says what you want."
  - "`status` is written by the cluster, never by you: edits to it are ignored."
  - "A Deployment's `selector` must match its Pod template labels, or the API server rejects it."
  - "`kubectl apply` is idempotent: re-applying the same file changes nothing, so files can live in Git."
  - "YAML indentation is structure: one space off moves a field to another parent."
---

## An object is a record of intent

Every thing you create in Kubernetes is an **object**: a record the API server stores to say "this should exist". A Deployment, a Pod and a Service are all objects. You describe one in a text file called a **manifest**, written in YAML (JSON also works; `kubectl` converts YAML to JSON before sending it).

Almost every manifest has the same four parts.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>apiVersion</code><small>API + version</small></span>
    <span class="part part--2"><code>kind</code><small>object type</small></span>
    <span class="part part--3"><code>metadata</code><small>name, labels</small></span>
    <span class="part part--4"><code>spec</code><small>what you want</small></span>
  </div>
  <figcaption>You write these four; the cluster adds a fifth, <code>status</code>, to report what is really happening</figcaption>
</figure>

| Part | Who writes it | Meaning |
|---|---|---|
| `apiVersion` and `kind` | you | choose the API and the type; together they pick the schema the server checks the rest against |
| `metadata` | you, plus fields the server fills in | identity: a `name` (unique per type and namespace), an optional `namespace`, `labels`, annotations, plus server-set fields such as `uid` and `creationTimestamp` |
| `spec` | you | the **desired state**: its shape depends on the kind |
| `status` | the cluster | the **observed state**: what the controllers and kubelets report. You do not write it |

A few kinds have no `spec` because they just hold data (a ConfigMap has `data` instead). The pattern spec-for-wanted and status-for-actual holds across nearly everything else.

## A small application

Here is the story we use through the course: a web server called `web` in a namespace called `shop`. Save this as `web.yaml`.

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: shop
---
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
        - name: nginx
          image: nginx:1.29
          ports:
            - containerPort: 80
```

Two objects in one file, separated by `---`. Read the Deployment from the top:

| Field | Meaning |
|---|---|
| `apps/v1`, `Deployment` | the API group and version, and the type that keeps copies of a Pod running and handles updates |
| `metadata.name`, `namespace` | the object is called `web` and lives in `shop` |
| `spec.replicas: 3` | the desired number of Pods |
| `spec.selector` | how the Deployment finds the Pods that belong to it |
| `spec.template` | a Pod description, used as the mould for each copy; its labels are what the selector looks for |
| `containers` | one container, called `nginx`, started from the image `nginx:1.29`, listening on port 80 |

> **Note:** `spec.selector.matchLabels` must match the labels in `spec.template.metadata.labels`. If they differ, the API server rejects the Deployment.

## Apply it

```
kubectl apply -f web.yaml
kubectl get deployment web -n shop
```

After a few seconds the second command shows the shape of the result:

```
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    3/3     3            3           18s
```

`READY 3/3` means three of three wanted Pods are ready. The namespace is created first because it comes first in the file. If you had put the Deployment first in a cluster that lacked `shop`, the apply would fail for that object.

The Deployment's `status` carries the same numbers in fields such as `replicas`, `readyReplicas` and `availableReplicas`, along with `conditions` that say whether the rollout is progressing. If you edit `status` in a manifest and apply it, the change is ignored: status belongs to the controllers.

## Editing is just editing the file

To change the app, change the file and apply it again. Set `replicas: 5`, run `kubectl apply -f web.yaml`, and the cluster works out the difference. Applying an unchanged file does nothing. That property is called **idempotence**, and it is why you can keep these files in Git and re-apply them freely.

> **Note:** manifests are YAML, so indentation is structure. A field one space too far to the left or right silently moves to a different parent, or is rejected as unknown. Keep two spaces per level, and let the editor show whitespace.

> **Key idea:** a manifest names an API (`apiVersion`, `kind`), identifies the object (`metadata`) and states what you want (`spec`); the cluster writes `status` with what it sees, and re-applying the same file is safe.
