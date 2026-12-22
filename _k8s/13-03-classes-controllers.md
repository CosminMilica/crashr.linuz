---
title: "Classes & controllers"
order: 3
level: ingress-gateway
summary: "IngressClass links an Ingress to a controller: default class, parameters (cluster or namespaced), running several controllers, the old annotation, and which controllers the project maintains."
topics: ["IngressClass", "controller", "parameters", "default class"]
takeaways:
  - "An IngressClass names the controller that serves an Ingress, chosen with `spec.ingressClassName`."
  - "Mark at most one class as default with `ingressclass.kubernetes.io/is-default-class: \"true\"`, or class-less Ingresses fail."
  - "Class `parameters` can be cluster-scoped or namespaced, which lets an app team change its own settings with namespace RBAC."
  - "The old `kubernetes.io/ingress.class` annotation named the controller; `ingressClassName` names a class object."
  - "Controllers differ in annotations, TLS features and defaults, so read their docs and keep annotations in one place."
---

## Which controller owns this Ingress?

A cluster can run several Ingress controllers: one public, one internal, one from a cloud provider. Each Ingress must say which one should serve it. That is the job of the **IngressClass**, a small cluster-scoped object that names a controller.

```yaml
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: public
spec:
  controller: example.com/ingress-controller
```

`spec.controller` is the identifier the controller program watches for; it is defined by the controller, not by Kubernetes. An Ingress picks the class with `spec.ingressClassName: public`. The controller then handles only the Ingresses of classes that carry its identifier and ignores the others.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="Two Ingresses: shop with ingressClassName public and intranet with ingressClassName internal. The IngressClass public names one controller and internal names another controller. Each controller serves only the Ingresses of its own class.">
    <defs><marker id="ing3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 45H251" marker-end="url(#ing3-head)" />
    <path class="edge" d="M171 155H251" marker-end="url(#ing3-head)" />
    <path class="edge" d="M431 45H501" marker-end="url(#ing3-head)" />
    <path class="edge" d="M431 155H501" marker-end="url(#ing3-head)" />
    <text class="edge-label" x="211" y="33">class</text>
    <text class="edge-label" x="211" y="143">class</text>
    <text class="edge-label" x="466" y="33">names</text>
    <text class="edge-label" x="466" y="143">names</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="50" rx="8" /><text x="86" y="45">Ingress shop</text></g>
    <g class="node node--proc"><rect x="1" y="130" width="170" height="50" rx="8" /><text x="86" y="155">Ingress intranet</text></g>
    <g class="node node--call"><rect x="251" y="20" width="180" height="50" rx="8" /><text x="341" y="45">class public</text></g>
    <g class="node node--call"><rect x="251" y="130" width="180" height="50" rx="8" /><text x="341" y="155">class internal</text></g>
    <g class="node node--ok"><rect x="501" y="20" width="190" height="50" rx="8" /><text x="596" y="45">public proxy</text></g>
    <g class="node node--ok"><rect x="501" y="130" width="190" height="50" rx="8" /><text x="596" y="155">internal proxy</text></g>
  </svg>
  <figcaption>The class connects each Ingress to the controller that should program its proxy</figcaption>
</figure>

## The default class

If an Ingress leaves out `ingressClassName`, Kubernetes fills in the default class. Mark exactly one IngressClass as the default with the annotation `ingressclass.kubernetes.io/is-default-class: "true"`:

```yaml
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: public
  annotations:
    ingressclass.kubernetes.io/is-default-class: "true"
spec:
  controller: example.com/ingress-controller
```

> **Note:** with two default classes, the API server rejects every new Ingress that has no `ingressClassName`. Keep at most one default. Some controllers work with no class at all, but the project still recommends defining a default.

## Class parameters

An IngressClass can point at an object that holds extra settings for the controller (load balancer type, an API gateway definition, and so on). The kind of that object is the controller's own, often a custom resource or a ConfigMap. The `parameters` field has a scope:

| `scope` | Refers to | Extra field |
|---|---|---|
| `Cluster` (the default) | a cluster-scoped object, named by `apiGroup`, `kind`, `name` | none |
| `Namespace` | a namespaced object (a ConfigMap, for example) | `namespace` is required |

```yaml
apiVersion: networking.k8s.io/v1
kind: IngressClass
metadata:
  name: internal
spec:
  controller: example.com/internal-controller
  parameters:
    scope: Namespace
    apiGroup: k8s.example.com
    kind: IngressParameter
    namespace: edge
    name: internal-settings
```

Namespaced parameters let a platform team hand one namespace to an application team: they can change their own settings with ordinary namespace RBAC. Cluster-scoped parameters would force either an approval for every change or broad cluster-level permissions. The IngressClass object itself is always cluster-scoped.

### The old annotation

Before Kubernetes 1.18 the class was a `kubernetes.io/ingress.class` annotation on the Ingress. It was never formally defined, and it named the controller. The field `ingressClassName` replaces it, but it is not identical: it names an IngressClass object, which in turn names the controller. You will still meet the annotation in old manifests.

## Choosing a controller

Kubernetes supports and maintains two controllers, the AWS load balancer controller and the GCE one. Everything else is third party: many are built on a proxy you may already know (NGINX, HAProxy, Envoy-based projects, Traefik, Kong, Cilium) and several belong to cloud or hardware load balancers. All of them should honour the Ingress API, but in practice they differ in annotations, TLS features and defaults, so:

- read the controller's documentation before you pick it;
- keep controller-specific annotations in one place, since they do not move to another controller;
- run several controllers when you need different behaviour (public and internal), each with its own IngressClass.

> **Key idea:** an IngressClass names the controller that serves an Ingress; set `ingressClassName` on every Ingress (or mark exactly one class as the default), and treat controller annotations as non-portable.
