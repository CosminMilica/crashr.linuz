---
title: "Custom resources"
order: 2
level: extending
summary: "Teach the API server a new kind with a CustomResourceDefinition: what a custom resource is, a minimal CRD, how objects are named and served, and when a ConfigMap is the better choice."
topics: ["CustomResourceDefinition", "custom resource", "API group", "ConfigMap"]
takeaways:
  - "A CustomResourceDefinition teaches the API server a new kind with no server code; `kubectl` and RBAC then work on it."
  - "A CRD is named plural dot group, exactly one version has `storage: true`, and v1 requires an OpenAPI schema."
  - "A custom resource only stores data; add a controller to make it a real declarative API."
  - "Users need RBAC rules for the new group, and deleting a CRD deletes every object of that kind."
  - "Keep custom resources small and declarative, never an application database or an imperative \"do this\" API."
---

## A new kind, served by the API server

A **resource** is an endpoint in the API that stores a collection of objects of one kind. The `pods` resource stores Pod objects. A **custom resource** is a resource that a default cluster does not have: you add it, and from then on it behaves like a built-in one. `kubectl`, RBAC, watches, labels, finalizers and audit logs all work on it.

Custom resources can be added and removed in a running cluster, and without upgrading the cluster. Many core features of Kubernetes are themselves built this way, which keeps the core small.

You add a resource type by creating a **CustomResourceDefinition** (CRD). The control plane then serves the new endpoint and stores the objects (in the same datastore as everything else). You write no server code.

A custom resource on its own only **stores and returns structured data**. Pair it with a controller that watches the objects and acts, and you have a real declarative API. That pairing is covered in the Operators module.

## A minimal CRD

The story for this section: a `Database` kind that a team can ask for, instead of writing a StatefulSet by hand.

```yaml
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: databases.db.example.com
spec:
  group: db.example.com
  scope: Namespaced
  names:
    kind: Database
    listKind: DatabaseList
    plural: databases
    singular: database
    shortNames: ["db"]
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              properties:
                engine:
                  type: string
                version:
                  type: string
                storage:
                  type: string
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>databases</code><small>plural: the resource</small></span>
    <span class="part part--plain"><code>.</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>db.example.com</code><small>group</small></span>
  </div>
  <figcaption>The name of the CRD object is always <code>&lt;plural&gt;.&lt;group&gt;</code></figcaption>
</figure>

| Field | Purpose |
|---|---|
| `metadata.name` | must equal `<names.plural>.<group>` and be a valid DNS subdomain name |
| `spec.group` | the API group; use a domain you control (here `example.com`) so names never clash |
| `spec.scope` | `Namespaced` (objects live in a namespace) or `Cluster` (one flat set, like Nodes) |
| `spec.names` | `kind` (CamelCase, used in manifests), `plural` (used in URLs and `kubectl get`), `singular`, optional `shortNames`, `listKind` |
| `spec.versions[]` | each served version: `name`, `served` (is it available?), `storage` (is it the version written to etcd? exactly one version must be true) |
| `versions[].schema.openAPIV3Schema` | the shape of the objects; required for `apiextensions.k8s.io/v1` |

The kind you invent lives in a group you invent, so group, `plural` and `kind` are yours to choose. Pick them once: they are part of every client's code and of every object name stored in the cluster.

## Using the new kind

After `kubectl apply -f` the CRD, the API server serves a new URL space and accepts objects of the kind:

```yaml
apiVersion: db.example.com/v1
kind: Database
metadata:
  name: orders-db
  namespace: shop
spec:
  engine: postgres
  version: "17"
  storage: 20Gi
```

```
$ kubectl get databases -n shop
$ kubectl get db orders-db -n shop -o yaml
$ kubectl get crd
$ kubectl api-resources --api-group=db.example.com
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>/apis/</code><small>named groups</small></span>
    <span class="part part--2"><code>db.example.com/</code><small>group</small></span>
    <span class="part part--3"><code>v1/</code><small>version</small></span>
    <span class="part part--4"><code>namespaces/shop/</code><small>namespace</small></span>
    <span class="part part--1"><code>databases/</code><small>resource</small></span>
    <span class="part part--plain"><code>orders-db</code><small>object</small></span>
  </div>
  <figcaption>The URL of one namespaced custom object; built-in kinds such as Pods live under <code>/api/v1</code> and <code>/apis</code> in the same way</figcaption>
</figure>

Rules that follow from this:

- The name of every `Database` object must be a valid **DNS subdomain name**, as for most built-in kinds.
- The standard behaviours come free: create, read, update, delete, list, **watch**, JSON-patch and merge-patch updates, HTTPS, the authentication and audit of the core API server, labels and annotations, finalizers and owner references.
- Clients are `kubectl`, the generic dynamic clients (Go and Python libraries support custom resources), your own REST code, or typed clients you generate.
- **Most users cannot use it until you grant access.** RBAC roles only cover resources that exist when they are written, and most do not name new kinds. Apart from `cluster-admin` and roles with wildcard rules, you must add rules for the new group yourself. Operators and Helm charts usually bring those roles with them.
- Deleting a CRD deletes **all** objects of that kind. Treat a CRD like a database table definition.

## Is it a ConfigMap or a custom resource?

Both hold data. They are used differently.

| Choose a **ConfigMap** when | Choose a **custom resource** when |
|---|---|
| the data is a file in an existing format (`my.cnf`, a properties file) and one key can hold it all | you want `kubectl get <your-kind>` and the API conventions `.spec`, `.status`, `.metadata` |
| a program in a Pod reads it as a file or environment variable | clients and automation read it through the Kubernetes API |
| you want a Deployment roll out when it changes | you want a controller that reacts to creates, updates and deletes |
| it is plain configuration for one app | it summarizes or abstracts a set of other objects |

If the data is sensitive, a Secret is the sibling of a ConfigMap. The Container & Kubernetes Security course has a module on [Secret objects]({{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}).

## Should this be in the Kubernetes API at all?

A custom resource is good when the API is **declarative**: a small number of small objects, which describe the configuration of applications or infrastructure, are changed rarely, are read and written by people, and are used with plain create, read, update and delete. They describe a wanted state, with no transactions across objects.

Signs that you are building an **imperative** API, which belongs in a stand-alone service and not in the cluster API:

- a client says "do this" and waits for the answer, or gets an operation ID to poll
- you think in remote procedure calls
- objects are large (more than a few kB each) or numerous (thousands), or need sustained high request rates (tens per second)
- it would store end-user data, files or monitoring data

> **Note:** custom resources use datastore space just like ConfigMaps do, and too many of them can overload the API server's storage. Do not use them as an application database; run a real backing service or use an external one, so the workload does not depend on the Kubernetes API for its routine work.

## What a CRD adds, and what it does not

Creating a CRD does not run third-party code on your API server. The risk is in what travels with it: Helm charts and other bundles often include a Deployment of third-party controller code next to the CRD, and that code has permissions in your cluster. Review what you install.

> **Key idea:** a CustomResourceDefinition teaches the API server a new kind in a new group, with a schema, and the new objects get the standard API features for free; by itself it only stores data, and it suits small, declarative objects, not application data.
