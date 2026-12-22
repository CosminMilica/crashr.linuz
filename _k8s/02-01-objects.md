---
title: "Objects"
order: 1
level: objects
summary: "What a Kubernetes object is: a record of intent with apiVersion, kind, metadata, spec and status, written as a manifest and checked by the API server."
topics: ["manifest", "spec", "status", "validation"]
takeaways:
  - "An object is a stored record of intent: you write `spec`, controllers write `status` and keep closing the gap."
  - "Every manifest needs `apiVersion`, `kind`, `metadata` and `spec`; a few kinds, like ConfigMap, keep content in `data` instead."
  - "The server fills in `uid`, `creationTimestamp`, `resourceVersion` and `generation`; read them, never write them."
  - "Leave `--validate=strict` on: without it a typo like `replica: 3` is silently dropped and you get a Deployment that ignores you."
---

## A record of intent

Everything you keep in a cluster is an **object**: a Deployment, a Service, a ConfigMap, a Node. An object is a persistent record that the API server stores. When you create one, you are not running a command. You are writing down what you want, and the cluster keeps working until reality matches the record.

Objects describe three kinds of things:

| They describe | Examples |
|---|---|
| which applications run, and where | Pod, Deployment, Job |
| the resources those applications may use | PersistentVolumeClaim, ResourceQuota |
| the rules they follow | restart policy, update strategy, network policy |

You always reach objects through the Kubernetes API. `kubectl` is only a client that builds the HTTP requests for you; your own programs can send the same requests.

## The four fields every manifest needs

You usually describe an object in a **manifest**, a YAML file (JSON works too). `kubectl` turns it into JSON and sends it to the API server.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>apiVersion</code><small>which API</small></span>
    <span class="part part--2"><code>kind</code><small>which type</small></span>
    <span class="part part--3"><code>metadata</code><small>who is it</small></span>
    <span class="part part--4"><code>spec</code><small>desired</small></span>
    <span class="part part--plain"><code>status</code><small>observed</small></span>
  </div>
  <figcaption>You write the first four fields; the cluster fills in <code>status</code></figcaption>
</figure>

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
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

| Field | Purpose |
|---|---|
| `apiVersion` | the API group and version that defines this type, such as `v1` or `apps/v1` |
| `kind` | the type of object, in CamelCase |
| `metadata` | data that identifies the object: a `name`, an optional `namespace`, labels, annotations |
| `spec` | the desired state. Its shape is different for every kind |

To create it, run `kubectl apply -f web.yaml`. The tool prints one line, for example `deployment.apps/web created`.

A few kinds have no `spec`. A ConfigMap, for instance, keeps its content in `data`. The four-field idea still holds: type, identity, content.

## Spec and status

Almost every object has two halves:

- **`spec`** is the desired state. You write it.
- **`status`** is the observed state. Kubernetes components write it. You read it and never set it.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 124" role="img" aria-label="You send a spec to the API server. A controller watches the API server for the spec, compares it with what exists, acts, and writes the status back to the API server.">
    <defs><marker id="obj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 55H251" marker-end="url(#obj-head)" />
    <path class="edge" d="M441 44H541" marker-end="url(#obj-head)" />
    <path class="edge" d="M541 72H441" marker-end="url(#obj-head)" />
    <text class="edge-label" x="201" y="42">spec</text>
    <text class="edge-label" x="491" y="31">watch</text>
    <text class="edge-label" x="491" y="94">status</text>
    <g class="node node--proc"><rect x="1" y="25" width="150" height="60" rx="8" /><text x="76" y="55">you</text></g>
    <g class="node node--call"><rect x="251" y="25" width="190" height="60" rx="8" /><text x="346" y="55">API server</text></g>
    <g class="node node--ok"><rect x="541" y="25" width="180" height="60" rx="8" /><text x="631" y="55">controller</text></g>
  </svg>
  <figcaption>A controller compares spec with reality and writes what it finds into status</figcaption>
</figure>

Say your Deployment asks for two replicas. A controller starts two pods and records that two are ready. If one pod dies, `status` no longer matches `spec`, and the controller starts another. That comparison never stops. The first section introduced this loop; the Deployments section shows this one in detail.

## What the server adds to metadata

You set the name and labels. The API server adds more fields to `metadata` that you can read but should not write:

| Field | Meaning |
|---|---|
| `uid` | an identifier unique in the whole cluster for this object (see [Names & UIDs]({{ site.baseurl }}{% link _k8s/02-02-names-and-uids.md %})) |
| `creationTimestamp` | when the object was created |
| `resourceVersion` | changes on every write; clients use it to detect concurrent updates and to watch for changes |
| `generation` | counts changes to `spec` |
| `deletionTimestamp` | set when deletion has been requested but not finished (see [Owners & finalizers]({{ site.baseurl }}{% link _k8s/02-08-owners-and-finalizers.md %})) |

Look at all of it with `kubectl get deployment web -o yaml`.

## Validation

The API server checks every manifest. Since v1.25 it validates fields on the server itself, and from v1.27 on every server does. It finds unknown field names and duplicate keys, which a typo such as `replica: 3` would otherwise hide. You choose how strict `kubectl` is with `--validate`:

| Value | Effect |
|---|---|
| `strict` (also `true`, the default) | a bad field fails the request |
| `warn` | the request goes through and the problem is printed as a warning |
| `ignore` (also `false`) | no field validation; unknown fields are dropped |

> **Note:** a manifest that parses as YAML can still be wrong. Without validation, an unknown field is silently dropped, and you get a Deployment that ignores what you meant. Leave the default on.

The API reference lists every field of every `spec` with its type and meaning.

> **Key idea:** an object is a stored record of intent. You write `apiVersion`, `kind`, `metadata` and `spec`; controllers write `status` while they work to make the two match, and the API server rejects fields it does not know.
