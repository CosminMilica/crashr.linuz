---
title: "The authorizer chain"
order: 1
level: authz
summary: "How the API server decides yes or no: the authorizer chain, Node, RBAC and Webhook modes, why ABAC and AlwaysAllow are out, and why unbounded admin access is the first risk."
topics: ["authorizer chain", "Node", "RBAC", "webhook"]
takeaways:
  - "Authorization asks whether this identity may do this verb on this resource, and the default answer is no."
  - "Authorizers run in order; the first allow or deny ends the chain, and if all have no opinion you get 403."
  - "Use `Node,RBAC` and optionally a webhook after RBAC; ABAC is legacy and AlwaysAllow is never for real clusters."
  - "A webhook with `failurePolicy: Deny` can lock you out when the external service is down, so test the failure case."
  - "Unbounded admin is the first risk: one over-broad permission is a cluster-wide problem, so grant least privilege."
---

## Who may do what

Authentication (the Authentication section) tells the API server **who** is calling. **Authorization** answers a second question: may this identity do this **verb** on this **resource**? Every request is reduced to a few attributes:

| Attribute | Example |
|---|---|
| user, groups | `alice`, `system:serviceaccount:shop:web` |
| verb | `get`, `list`, `watch`, `create`, `update`, `patch`, `delete`, plus special ones such as `impersonate`, `escalate`, `bind` |
| API group and resource | `apps` / `deployments`, `""` / `pods/exec` |
| namespace and name | `shop`, `web-7d9` |
| non-resource path | `/healthz`, `/metrics` |

The default answer is **no**. Authorization is about the identity and the request: what the object looks like (privileged pod, host path) is checked afterwards by admission control (the Pod security section covers admission, including ValidatingAdmissionPolicy). In the terms of the [access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}), authorization is the lookup in the matrix: rows are subjects, columns are resources, cells are verbs.

## A chain of authorizers

The API server runs the authorizers you configure **in order**. Each one answers *allow*, *deny* or *no opinion*. The first *allow* or *deny* ends the chain; if all have no opinion, the request gets **403 Forbidden**.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="An authenticated request enters the authorizer chain: Node, then RBAC, then Webhook. Each authorizer either allows, which sends the request on to admission control, or has no opinion and passes it to the next one. If the last authorizer has no opinion, the request is rejected with 403 Forbidden.">
    <defs><marker id="az1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 55H181" marker-end="url(#az1-head)" />
    <path class="edge" d="M281 55H361" marker-end="url(#az1-head)" />
    <path class="edge" d="M461 55H541" marker-end="url(#az1-head)" />
    <path class="edge" d="M651 55H701" marker-end="url(#az1-head)" />
    <path class="edge" d="M231 80V150" marker-end="url(#az1-head)" />
    <path class="edge" d="M411 80V150" marker-end="url(#az1-head)" />
    <path class="edge" d="M596 80V150" marker-end="url(#az1-head)" />
    <text class="edge-label" x="321" y="43">pass</text>
    <text class="edge-label" x="501" y="43">pass</text>
    <text class="edge-label" x="256" y="118">allow</text>
    <text class="edge-label" x="436" y="118">allow</text>
    <text class="edge-label" x="621" y="118">allow</text>
    <g class="node node--proc"><rect x="1" y="30" width="120" height="50" rx="8" /><text x="61" y="50">request</text><text x="61" y="68">+ identity</text></g>
    <g class="node node--proc"><rect x="181" y="30" width="100" height="50" rx="8" /><text x="231" y="60">Node</text></g>
    <g class="node node--proc"><rect x="361" y="30" width="100" height="50" rx="8" /><text x="411" y="60">RBAC</text></g>
    <g class="node node--proc"><rect x="541" y="30" width="110" height="50" rx="8" /><text x="596" y="60">Webhook</text></g>
    <g class="node node--muted"><rect x="701" y="30" width="56" height="50" rx="8" /><text x="729" y="60">403</text></g>
    <g class="node node--ok"><rect x="131" y="150" width="520" height="46" rx="8" /><text x="391" y="178">first allow wins: on to admission control</text></g>
  </svg>
  <figcaption>The authorizer chain, here <code>Node,RBAC,Webhook</code>: any allow lets the request on, silence everywhere means 403</figcaption>
</figure>

You set the chain with `--authorization-mode=Node,RBAC` on the API server. Current Kubernetes also accepts a structured **authorization configuration file** (`--authorization-config`), which lets you list several webhooks, give each its own failure policy and add CEL match conditions. You cannot use both the flag and the file at once.

| Mode | What it does | Use it? |
|---|---|---|
| **Node** | Special authorizer for kubelets: a node may read only the Secrets, ConfigMaps and volumes of pods scheduled **on it**, and write its own Node and Pod status. Works with the `NodeRestriction` admission plugin (the Securing the cluster section) | Always, first in the chain |
| **RBAC** | Roles with rules, bound to users, groups and service accounts. The standard for people and workloads | Yes: the main mode |
| **Webhook** | The API server POSTs a `SubjectAccessReview` to an external service, which answers allow, deny or no opinion. Good for policy that RBAC cannot express (time limits, ticket systems, cloud IAM mapping) | Optional, after RBAC; mind its latency and failure policy |
| **ABAC** | Static JSON policy file read at start; changing it means restarting the API server | Legacy. Do not use |
| **AlwaysAllow** | Every authenticated request passes | Never outside a throwaway test |
| **AlwaysDeny** | Everything fails | Tests only |

> **Note:** a webhook with `failurePolicy: Deny` can lock you out if the external service is down (even the API server's own components may be affected); `NoOpinion` falls through to the next authorizer. Always keep RBAC ahead of a custom webhook, and test the failure case.

## Why unbounded admin is the first risk

Many orchestrators began with one assumption: everyone who logs in is an administrator. NIST SP 800-190 names this **unbounded administrative access**: one cluster often runs many apps of different sensitivity for different teams, and a careless or malicious user with wide rights can read or change someone else's workloads. Its advice is plain least privilege: give each person or service only the actions, on only the namespaces and objects, that the role needs. A test team should not touch production containers.

Kubernetes makes this concrete: the cluster is one API, so one over-broad permission is a cluster-wide problem. The rest of this section shows how to grant narrowly, and which permissions that look small are not. This is also **separation of duties** in the sense of [Clark-Wilson]({{ site.baseurl }}{% link _sec/12-02-clark-wilson.md %}): the person who deploys should not also be the person who can grant themselves more.

> **Key idea:** the API server asks a chain of authorizers (Node, RBAC, optionally a webhook) and denies by default; use Node plus RBAC, never AlwaysAllow or ABAC, and treat wide admin rights as the core risk to design against.
