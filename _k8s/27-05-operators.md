---
title: "Operators"
order: 5
level: extending
summary: "The operator pattern: a custom resource plus a controller that carries the know-how of a human operator. What it automates, how it is deployed, how it is used and how to write one."
topics: ["operator pattern", "custom controller", "reconcile", "RBAC"]
takeaways:
  - "An operator is a custom resource plus a controller that encodes how to run one application: install, back up, upgrade, recover."
  - "It is an ordinary client of the API server, normally a Deployment outside the control plane under a ServiceAccount."
  - "Give it RBAC for exactly what it creates and keep it narrow; an operator that can delete data is a high-value target."
  - "Reconcile desired against actual state rather than reacting to events, and keep each step idempotent."
  - "Set owner references so deletion cleans up, and use a finalizer when deletion needs work first, like a snapshot."
---

## A controller that knows one application

A custom resource only stores data. A controller turns it into an API that does things. The **operator pattern** is the name for the combination: a **custom resource** that describes an application, and a **custom controller** that encodes how to run that application.

The idea comes from the people who look after a database or a message broker. They know how to install it, back it up, upgrade it and react when it breaks. An operator is that knowledge written as code, running as a control loop like the ones inside Kubernetes. It is just a client of the API server.

Kubernetes already gives you automation for generic work (run these Pods, keep three replicas). An operator adds automation for the work that is specific to one application, and that Kubernetes cannot know.

## What an operator can automate

- deploying the application on demand
- taking and restoring backups of its state
- upgrading the application together with related changes, such as database schema changes or new settings
- publishing a Service for software that cannot discover things through the Kubernetes API
- failing parts of the cluster on purpose, to test resilience
- picking a leader for a distributed application that has no member election of its own

## The Database operator

Using the `Database` kind from the earlier modules, an operator for it is made of these parts:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 300" role="img" aria-label="A Database object is watched by the operator, which runs as a Deployment. When a Database is created, the operator creates a StatefulSet, PersistentVolumeClaims, a Job for the first set-up and a CronJob for backups. The operator writes the result back into the status of the Database object.">
    <defs><marker id="op-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="120" width="190" height="60" rx="8" /><text x="105" y="145">Database</text><text x="105" y="167">orders-db</text></g>
    <g class="node node--call"><rect x="270" y="110" width="180" height="80" rx="8" /><text x="360" y="140">operator</text><text x="360" y="164">a Deployment</text></g>
    <g class="node node--ok"><rect x="520" y="10" width="190" height="44" rx="8" /><text x="615" y="37">StatefulSet</text></g>
    <g class="node node--ok"><rect x="520" y="82" width="190" height="44" rx="8" /><text x="615" y="109">PVCs</text></g>
    <g class="node node--ok"><rect x="520" y="154" width="190" height="44" rx="8" /><text x="615" y="181">Job: first setup</text></g>
    <g class="node node--ok"><rect x="520" y="226" width="190" height="44" rx="8" /><text x="615" y="253">CronJob: backups</text></g>
    <path class="edge" d="M270 135H202" marker-end="url(#op-head)" />
    <path class="edge" d="M452 125L518 38" marker-end="url(#op-head)" />
    <path class="edge" d="M452 140L518 104" marker-end="url(#op-head)" />
    <path class="edge" d="M452 160L518 176" marker-end="url(#op-head)" />
    <path class="edge" d="M440 188L518 245" marker-end="url(#op-head)" />
    <path class="edge" d="M270 168H202" marker-end="url(#op-head)" />
    <text class="edge-label" x="236" y="124">watch</text>
    <text class="edge-label" x="236" y="192">status</text>
    <text class="edge-label" x="435" y="70">creates</text>
  </svg>
  <figcaption>One small object in, a set of ordinary workloads out; the status goes back into the Database object</figcaption>
</figure>

1. The **CRD** (and its custom resource, `Database`).
2. A **Deployment** that keeps a Pod running with the controller code.
3. A **container image** with that code.
4. Code that asks the API server which `Database` objects exist.
5. Code that makes reality match them:
   - on create: PersistentVolumeClaims for durable storage, a StatefulSet that runs the database, a Job for the first-time configuration
   - on delete: take a snapshot, then remove the StatefulSet and the volumes
6. Backup scheduling: for each `Database`, start a Pod that connects and takes backups, using a ConfigMap and a Secret for the connection details.
7. Supporting logic: detect an old database version and create Jobs that upgrade it.

Everything the operator creates is an ordinary Kubernetes object, so you can inspect what it did with the usual tools.

## Deploying and using one

Deploying an operator means adding two things: the CRD, and the controller that serves it. The controller normally runs **outside the control plane**, like any other containerized application, for example as a Deployment in its own namespace.

It also needs **permissions**. The operator is a client of the API server, so it runs under a ServiceAccount and needs a role that allows what it does: read `Database` objects, write their status, and create the StatefulSets, volume claims, Jobs and the rest.

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: database-operator
rules:
  - apiGroups: ["db.example.com"]
    resources: ["databases"]
    verbs: ["get", "list", "watch", "update", "patch"]
  - apiGroups: ["db.example.com"]
    resources: ["databases/status"]
    verbs: ["get", "update", "patch"]
  - apiGroups: ["apps"]
    resources: ["statefulsets"]
    verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
  - apiGroups: ["batch"]
    resources: ["jobs", "cronjobs"]
    verbs: ["get", "list", "watch", "create", "update", "patch", "delete"]
  - apiGroups: [""]
    resources: ["persistentvolumeclaims", "configmaps"]
    verbs: ["get", "list", "watch", "create", "update", "patch"]
```

Keep such roles as narrow as you can: an operator with wide rights is a high-value target. The RBAC modules in the Container & Kubernetes Security course show [dangerous permissions]({{ site.baseurl }}{% link _ctr/10-04-dangerous-permissions.md %}).

Users never see any of this. Once the operator is installed, they work with the custom resource:

```
$ kubectl get databases
$ kubectl edit database/orders-db
```

The operator notices the change and applies it, and keeps the service healthy afterwards.

## Writing your own

If the ecosystem has no operator for your application, write one. A controller can be written in any language that has a client for the Kubernetes API. Frameworks that give you the watch, cache and retry machinery:

| Framework | Language |
|---|---|
| kubebuilder, Operator Framework | Go |
| Java Operator SDK | Java |
| Kopf | Python |
| kube-rs | Rust |
| KubeOps | .NET |
| shell-operator | shell scripts and hooks |
| Metacontroller | any language, behind webhooks you write |

A few habits make operators robust. They follow from how Kubernetes controllers work:

- **Reconcile, do not react.** Compare desired with actual state and fix the difference, whatever event woke you up. Events can be lost or repeated.
- **Make every step idempotent.** Running the same pass twice must change nothing.
- **Write results to `.status`**, so users and other tools can see what the operator thinks.
- **Set owner references** on the objects you create, so deleting a `Database` cleans up its StatefulSet and volumes. Use a **finalizer** when deletion needs work first, such as the snapshot in the example.
- **Handle your own restarts and upgrades**: the operator is a Pod and will be rescheduled, and its CRD will change over time.

An operator is also a place where mistakes are costly, because it holds the rights to delete data. Treat it as production software with tests and a way back.

> **Key idea:** an operator is a custom resource plus a controller running as an ordinary workload with narrow RBAC; users edit one small object, and the controller reconciles it into the StatefulSets, volumes, Jobs and backups that real operations need.
