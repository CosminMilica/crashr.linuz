---
title: "Shared clusters"
order: 6
level: pod-security
summary: "What it means to share one cluster: control plane and data plane isolation, and the Kubernetes tools for each: namespaces, RBAC, quotas, network policy, storage, sandboxes and dedicated nodes."
topics: ["multi-tenancy", "namespaces", "ResourceQuota", "node isolation"]
takeaways:
  - "Kubernetes has no \"tenant\" object; a tenant is whatever you map to namespaces, and teams and customers need different isolation."
  - "Namespaces scope names and policy but not cluster-scoped objects like CRDs and StorageClasses, so RBAC is the key control."
  - "A per-tenant bundle holds Pod Security labels, a ResourceQuota with object counts, and default-deny NetworkPolicy plus DNS allow."
  - "Data-plane isolation needs separate tools: network policy, mesh mTLS, StorageClass per tenant, sandboxes, dedicated nodes."
  - "Dedicated nodes still need a webhook adding toleration and selector, and they still share the control plane."
---

## Why share, and what goes wrong

A shared cluster costs less and has less to operate than one cluster per team. The price is that you must stop neighbours from harming each other. Two cases are common:

| Case | Who is in the cluster | What you worry about |
|---|---|---|
| **Multiple teams** | employees of one company, with `kubectl` or a GitOps tool | mistakes, fairness, noisy neighbours; some trust exists |
| **Multiple customers** | a service provider runs one instance of a workload per customer; customers never see the API | strong isolation between workloads, cost |

Kubernetes has no object called "tenant". A tenant is whatever you map onto namespaces: a team, a product, a customer. A tenant may be one namespace or several. Many organisations give each workload its own namespace, even inside one tenant, so every workload gets its own identity and its own policies.

The "hard" and "soft" multi-tenancy labels are best read as the ends of a scale: "hard" means tenants do not trust each other, "soft" means they mostly do. How hard you need depends on the case above.

## Two halves

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Control plane isolation</span><span class="stack-mode">the API</span></div>
    <ul><li>Namespaces</li><li>RBAC</li><li>Resource quotas and limit ranges</li><li>API priority and fairness</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Data plane isolation</span><span class="stack-mode">the nodes</span></div>
    <ul><li>Network policy, DNS</li><li>Storage classes and volumes</li><li>Sandboxed runtimes</li><li>Dedicated nodes</li></ul>
  </div>
  <figcaption>Control plane isolation protects the API objects, data plane isolation protects the running workloads: you need both</figcaption>
</figure>

## Control plane

**Namespaces** give two things: names that cannot clash between tenants, and a scope for policy (Roles, RoleBindings, NetworkPolicies, quotas and Pod Security labels are all per namespace). They do not cover cluster-scoped objects such as CustomResourceDefinitions, StorageClasses and webhooks, which every tenant shares.

**RBAC** is the most important control. If a tenant can edit another tenant's objects, or the namespace labels, every other policy can be switched off. Grant tenants roles only in their own namespaces, keep cluster-wide rights for administrators, and treat a permission that "needs" a wider role as a sign that the namespace should be split. Access control is in the Access control section of this course.

**Quotas** keep one tenant from using the whole cluster. A ResourceQuota caps the sum of CPU, memory and storage requests in a namespace, and also the number of objects: Pods, Services, ConfigMaps. The object counts protect the shared API server as well. Once a quota covers CPU or memory, every container must state requests and limits, and a LimitRange can supply defaults. The Requests, limits and quotas section has the details. A quota cannot cap things it does not count, such as network bandwidth.

A minimal bundle for one tenant namespace:

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: team-a
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/warn: restricted
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute
  namespace: team-a
spec:
  hard:
    pods: "50"
    requests.cpu: "20"
    requests.memory: 40Gi
    limits.memory: 60Gi
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: team-a
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress
```

The last object blocks all traffic in the namespace, so the tenant adds allow rules (including one for DNS) on top. A network policy has no effect unless the CNI plugin enforces it.

## Data plane

| Problem | Tool | Notes |
|---|---|---|
| Pods talk to any pod | NetworkPolicy, default deny plus allow rules | allow DNS explicitly; do not use an empty `namespaceSelector` (`{}`) to mean "other tenant" |
| Traffic is readable on the wire | service mesh mTLS | also gives rules by workload identity; more to run |
| Tenants find each other's services | restrict DNS lookups across namespaces (CoreDNS can) | by default every namespace can resolve every Service |
| A volume is reused by another tenant | dynamic provisioning, a StorageClass per tenant, reclaim policy `Delete` | PersistentVolumeClaims are namespaced, but PersistentVolumes are not |
| A container escape reaches the node | sandboxed runtime (RuntimeClass: gVisor, Kata) | pods run in a VM or user-space kernel; costs resources |
| A tenant slows or reads other tenants on the node | dedicated nodes: taint the nodes, tolerate in the tenant's pods | billing is easier per node; the kubelet and API server stay shared |

Prefer volume types that do not use node resources (no `hostPath`), and prefer dynamic provisioning to hand-made PersistentVolumes.

Node isolation has a catch: a mutating webhook or admission plugin must add the toleration and node selector to every pod in a tenant namespace, otherwise a tenant can omit them. The scheduling section covers taints in detail. And dedicated nodes still share the control plane: a skilled attacker can use the kubelet's permissions, or another pod on the node, to move sideways. Add seccomp, AppArmor or SELinux, a sandbox, or separate clusters if that matters.

> **Note:** Sandboxing is the usual answer when tenants run code you do not trust. Containers are processes on a shared kernel, and they mount parts of `/proc` and `/sys` from the host. Profiles can harden them, but one profile rarely fits every workload in a shared cluster.

> **Key idea:** Sharing a cluster means isolating two halves: the API (namespaces, RBAC, quotas) and the workloads (network policy, storage, sandboxes, dedicated nodes). Namespaces alone are only the unit of policy; every tool above has to be applied to each tenant namespace.
