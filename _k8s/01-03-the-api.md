---
title: "The API"
order: 3
level: what-is-kubernetes
summary: "The HTTP API at the centre of Kubernetes: resource paths, groups and versions, alpha/beta/stable, discovery and OpenAPI, and how the API can be extended."
topics: ["API server", "API groups", "versions", "OpenAPI"]
takeaways:
  - "The API server is the only door to cluster state; `kubectl`, nodes and controllers are all HTTP clients."
  - "etcd holds the one stored copy; API versions are just different views of it."
  - "`apiVersion` says group and version: `v1` is the core group, `apps/v1` holds Deployments."
  - "`v1` = stable promise, `v1beta1` = safe to try, `v1alpha1` = may break on upgrade."
  - "`kubectl api-resources` shows what this cluster actually serves before you write a manifest."
---

## Everything is an API call

The `kube-apiserver` exposes an ordinary HTTP API. You, the scheduler, the kubelets, the controllers and any tool you install are all its clients, and none of them has another way in. `kubectl`, `kubeadm` and the client libraries (Go, Python and others) are convenient wrappers: each ends up as HTTP requests. The API lets a client read and change **API objects**: Pods, Namespaces, ConfigMaps, Events and many more. The API server writes the serialized state of every object into etcd, and that is the only place the cluster state lives.

Who may call the API, and what they may do, is decided there too: see [The API server]({{ site.baseurl }}{% link _ctr/08-02-api-server.md %}) and [Authorization flow]({{ site.baseurl }}{% link _ctr/10-01-authorization-flow.md %}) in the container security course.

## Reading a resource path

A path tells you exactly which object you address.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>/apis</code><small>prefix</small></span>
    <span class="part part--1"><code>/apps</code><small>group</small></span>
    <span class="part part--2"><code>/v1</code><small>version</small></span>
    <span class="part part--3"><code>/namespaces/shop</code><small>namespace</small></span>
    <span class="part part--4"><code>/deployments</code><small>resource type</small></span>
    <span class="part part--plain"><code>/web</code><small>name</small></span>
  </div>
  <figcaption>The Deployment named web in the namespace shop: GET reads it, PUT or PATCH changes it, DELETE removes it</figcaption>
</figure>

Objects of the oldest kinds (Pod, Service, ConfigMap, Namespace, Node) live in the **core group**, which has no name and a shorter prefix: `/api/v1/namespaces/shop/pods/web-0`. Cluster-wide kinds such as Node have no namespace part. A collection path (without the final name) lists objects, and a list request can also ask to **watch** for changes. Watch is how controllers learn about new work without polling.

A resource is identified by its group, its type, its namespace (if it has one) and its name.

## Groups and versions

The API is split into **groups** so that parts of it can grow, be switched on or off, and change on their own. Each group has its own versions. In a manifest, the group and version are the first line:

| `apiVersion` | Group | Example kinds |
|---|---|---|
| `v1` | core | Pod, Service, ConfigMap, Secret |
| `apps/v1` | `apps` | Deployment, StatefulSet, DaemonSet |
| `batch/v1` | `batch` | Job, CronJob |
| `rbac.authorization.k8s.io/v1` | `rbac.authorization.k8s.io` | Role, RoleBinding |

Versioning is done for the whole API, not per field. That keeps the picture consistent and lets the project hold back experimental or end-of-life APIs.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 702 144" role="img" aria-label="Two clients, one asking for an object through a hypothetical v1beta1 API and one through v1, both send requests to the kube-apiserver. The kube-apiserver converts between versions and stores a single copy of the object in etcd.">
    <defs><marker id="api-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="180" height="40" rx="8" /><text x="90" y="30">client: v1beta1</text></g>
    <g class="node node--proc"><rect x="0" y="86" width="180" height="40" rx="8" /><text x="90" y="106">client: v1</text></g>
    <g class="node node--call"><rect x="280" y="38" width="190" height="60" rx="8" /><text x="375" y="58">kube-apiserver</text><text x="375" y="80">converts versions</text></g>
    <g class="node node--muted"><rect x="570" y="38" width="128" height="60" rx="8" /><text x="634" y="58">etcd</text><text x="634" y="80">one copy</text></g>
    <path class="edge" d="M180 30H230V58H278" marker-end="url(#api-head)" />
    <path class="edge" d="M180 106H230V78H278" marker-end="url(#api-head)" />
    <path class="edge" d="M470 68H568" marker-end="url(#api-head)" />
  </svg>
  <figcaption>Versions are views of the same stored data: an object created through one version can be read through another</figcaption>
</figure>

When the project retires a version, you carry on with the newer one, and nothing is lost because only one copy was ever stored.

## Alpha, beta, stable

The version string says how much the project promises:

| Version looks like | Stage | What you can count on |
|---|---|---|
| `v1`, `v2` | stable (GA) | strong compatibility promise: it will not break existing clients, and removal follows the published deprecation policy |
| `v1beta1`, `v2beta3` | beta | data you stored through it stays readable through the stable version when the feature graduates; you must move to a later version before the beta one stops being served |
| `v1alpha1` | alpha | the project tries to stay compatible, but may not manage it: read the release notes before every upgrade, because you may have to delete all alpha objects first |

New kinds and new fields can appear at any time. Removing one needs the deprecation process. For features, the docs add a second label, the **feature gate**: a named switch such as `AggregatedDiscoveryEndpoint` that turns a feature on or off per cluster. This course names the stage (alpha, beta, stable) wherever it matters.

## What the cluster knows about itself

Each cluster publishes a description of the API it serves, and tools such as `kubectl` read it to complete commands and to know which kinds exist. Two mechanisms exist:

| Mechanism | Endpoints | Gives you |
|---|---|---|
| **Discovery API** | `/api` and `/apis` (and one document per group version) | a short list: names, scope (cluster or namespace), URL, verbs, short names, group, version, kind |
| **OpenAPI** | `/openapi/v2` and `/openapi/v3` | the full schema of every kind and field; v3 is preferred because it loses nothing |

Aggregated discovery (all resources in two requests) is stable. Two commands read the discovery data for you:

```
kubectl api-resources --namespaced=false
kubectl api-versions
```

The first lists the kinds, here only the cluster-wide ones; the second the group versions the cluster serves. Use them before you write a manifest for a kind you have not used before, because a cluster only serves what it has enabled and installed.

> **Note:** the validation rules in the published OpenAPI schema are usually incomplete. For a full check, including admission rules, ask the server itself: `kubectl apply --dry-run=server -f file.yaml`.

## Making the API bigger

The API is meant to grow. There are two ways to add to it without touching Kubernetes source: **custom resources** let you declare a new kind, and the API server then serves it like a built-in one; an **aggregation layer** lets you plug in your own API server for a set of paths. Operators and most cluster add-ons are built from these; the Extending Kubernetes section covers them.

> **Key idea:** the API server is the only door to the cluster state: every client speaks HTTP to it, paths say group, version, namespace, type and name, versions are views of one stored copy, and the version suffix (alpha, beta, stable) tells you how far to trust it.
