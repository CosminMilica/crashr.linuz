---
title: "Tenancy models"
order: 6
level: network
summary: "Sharing one cluster between teams or customers: what namespaces, RBAC and quotas give you, what stays shared, and the spectrum from soft isolation to virtual clusters and clusters per tenant."
topics: ["multitenancy", "namespaces", "vcluster", "quotas"]
takeaways:
  - "Pick the model by trust: cooperating teams, semi-trusted units, or untrusted customers running their code."
  - "Soft tenancy is a namespace per tenant with RBAC, `ResourceQuota`, `LimitRange`, default-deny and PSA labels."
  - "Tenants still share the API server, etcd, nodes, kernel and cluster services such as DNS and Ingress."
  - "A tenant who controls anything cluster-wide, like a `ClusterRoleBinding`, webhook, CRD or `hostPath` Pod, owns the cluster."
  - "A virtual cluster isolates the API, not the node; untrusted code needs sandboxing, dedicated nodes or a cluster per tenant."
---

## Who are the tenants?

A **tenant** is a group that shares your cluster: teams of one company, products, or paying customers who upload their own code. The right design depends on how much you trust them:

| Trust | Example | What you defend against |
|---|---|---|
| Cooperating | teams in one company | mistakes, noisy neighbours, a stolen credential |
| Semi-trusted | many business units, contractors | all of the above, plus snooping |
| Untrusted | a SaaS platform running customer code | deliberate attacks: container escape, API abuse, resource exhaustion |

Isolation has two halves. The **control plane**: tenants must not read or change each other's API objects. The **data plane**: their workloads must not touch each other over the network, on the node, or by using up shared resources.

## Soft multitenancy: one cluster, many namespaces

This is the usual starting point: one namespace per tenant, and a standard bundle in each.

| Piece | What it gives |
|---|---|
| Namespace per tenant | the scope for everything below |
| RBAC (`Role` + `RoleBinding`) | tenants manage only their namespace; no cluster-wide roles, no `get secrets` elsewhere |
| `ResourceQuota` | caps CPU, memory, storage and object counts (Pods, Services, Secrets) |
| `LimitRange` | default and maximum requests and limits per Pod |
| Default-deny NetworkPolicy | stops cross-namespace traffic (earlier modules) |
| Pod Security Admission labels | blocks privileged Pods, host namespaces and host paths |
| Dedicated service accounts | no shared identities or credentials between tenants |

```
apiVersion: v1
kind: Namespace
metadata:
  name: team-a
  labels:
    pod-security.kubernetes.io/enforce: restricted
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-a-quota
  namespace: team-a
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 64Gi
    pods: "100"
    secrets: "50"
```

For cooperating teams, this is often enough: RBAC keeps one team out of another's objects, and quotas keep one team from starving the rest.

### What is still shared

- the **API server and etcd**: one tenant's flood of requests, or a bug in the API server, affects all; cluster-scoped objects (CRDs, `ClusterRole`s, `StorageClass`es, webhooks, `PriorityClass`es) are visible and sometimes editable across tenants;
- **nodes and the kernel**: a container escape on a shared node reaches every tenant on it (Part I, [Container escapes]({{ site.baseurl }}{% link _ctr/05-02-container-escapes.md %}));
- the **network** where policy is missing, and shared services: cluster DNS, the Ingress controller, logging, monitoring;
- **names**: namespaces are a flat list, and some tenants' tools need cluster-wide permissions.

> **Note:** Anything with cluster-wide reach that a tenant can control breaks the model: a tenant who can create a `ClusterRoleBinding`, a webhook, a CRD, a `hostPath` Pod or a node-level DaemonSet owns the cluster.

## The spectrum

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A line from soft to hard multitenancy with five steps. One: shared nodes and namespaces with RBAC, quota and policy. Two: dedicated node pools per tenant. Three: a sandboxed runtime per tenant. Four: a virtual cluster per tenant with its own API server. Five: a separate cluster per tenant. Isolation and cost both increase to the right.">
    <defs><marker id="tn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="1" y="14" style="fill: var(--text-dimmed);">soft: cheap, shared</text>
    <text class="band-label" x="759" y="14" style="text-anchor: end; fill: var(--text-dimmed);">hard: strong, costly</text>
    <path class="edge" d="M1 32H757" marker-end="url(#tn-head)" />
    <g class="node node--muted"><rect x="1" y="56" width="140" height="40" rx="8" /><text x="71" y="76">namespaces</text></g>
    <g class="node node--proc"><rect x="161" y="56" width="140" height="40" rx="8" /><text x="231" y="76">node pools</text></g>
    <g class="node node--proc"><rect x="321" y="56" width="140" height="40" rx="8" /><text x="391" y="76">sandboxes</text></g>
    <g class="node node--ok"><rect x="481" y="56" width="130" height="40" rx="8" /><text x="546" y="76">vcluster</text></g>
    <g class="node node--ok"><rect x="631" y="56" width="128" height="40" rx="8" /><text x="695" y="76">cluster</text></g>
    <text class="edge-label" x="71" y="122">RBAC, quota,</text>
    <text class="edge-label" x="71" y="140">policy</text>
    <text class="edge-label" x="231" y="122">own nodes,</text>
    <text class="edge-label" x="231" y="140">taints</text>
    <text class="edge-label" x="391" y="122">gVisor, Kata</text>
    <text class="edge-label" x="391" y="140">per tenant</text>
    <text class="edge-label" x="546" y="122">own API server</text>
    <text class="edge-label" x="546" y="140">and CRDs</text>
    <text class="edge-label" x="695" y="122">own everything</text>
    <text class="edge-label" x="695" y="140">per tenant</text>
    <text class="edge-label" x="380" y="186">steps combine: add them as the trust gets lower</text>
  </svg>
  <figcaption>Each step to the right removes something that was shared, and costs more to run</figcaption>
</figure>

## Hard multitenancy: virtual clusters and clusters

**Virtual cluster** (the best-known project is vcluster). A tenant gets its own control plane (an API server and a datastore) running as Pods inside a namespace of the host cluster. The tenant is cluster-admin in its virtual cluster: it can install CRDs and webhooks and cannot see other tenants. A syncer turns the tenant's Pods into real Pods in a host namespace. This solves the control-plane half of tenancy. **By default the tenant's Pods still run on shared nodes**, so a virtual cluster alone is not protection against a container escape. Combine it with dedicated nodes or a sandboxed RuntimeClass, and keep the host-side namespace under network policy and quota.

**Cluster per tenant.** The strongest boundary: own control plane, nodes and network, with the cloud account or VPC as an extra wall. You pay in cost, in upgrades and in policy drift across many clusters, so it needs fleet tooling (Cluster API, GitOps, a central policy engine). For regulated data and untrusted customers it is often the right answer, and NIST also names separate clusters per sensitivity level as an option.

## Choosing

| Situation | Reasonable minimum |
|---|---|
| Teams of one company, normal data | soft: namespaces, RBAC, quota, default-deny, PSA |
| Teams that need CRDs or cluster-admin of their own | virtual clusters on shared nodes |
| Mixed sensitivity (public web next to payments) | soft plus dedicated, tainted node pools (next module) |
| Customers upload and run code | sandbox runtime ([Choosing isolation]({{ site.baseurl }}{% link _ctr/05-05-choosing-isolation.md %})) plus dedicated nodes, or a cluster per customer |
| Compliance requires separation | separate clusters, often separate accounts |

The wider design lessons about compartments and walls are in [Compartments]({{ site.baseurl }}{% link _sec/10-02-compartments.md %}) and [Sideways walls]({{ site.baseurl }}{% link _sec/10-01-sideways-walls.md %}).

> **Key idea:** namespaces with RBAC, quotas and policy suit tenants who cooperate; when tenants may attack each other, remove what is shared, up to a cluster per tenant, and remember that a virtual cluster isolates the API, not the node.
