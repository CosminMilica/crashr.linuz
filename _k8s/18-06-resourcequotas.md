---
title: "ResourceQuotas"
order: 6
level: resources
summary: "A namespace budget for compute, storage and object counts: the quota keys, scopes such as BestEffort and PriorityClass, and what happens to a Deployment that goes over."
topics: ["ResourceQuota", "hard", "count/", "quota scopes"]
takeaways:
  - "A ResourceQuota caps the namespace total: compute requests and limits, storage, and object counts such as `count/jobs.batch`."
  - "With a compute quota, every new Pod must state its numbers, so pair it with a LimitRange that supplies defaults."
  - "Over-budget creates fail with `403`, and a Deployment can succeed while its ReplicaSet cannot create Pods."
  - "`scopes` narrow what is counted; `pods: \"0\"` on the `BestEffort` scope bans Pods with no numbers."
  - "A quota never touches existing objects, and whoever can edit the quota can lift it."
---

## A budget for a namespace

A LimitRange governs one object at a time. A **ResourceQuota** governs the **total** of a namespace, so that one team sharing a cluster cannot take more than its share. It can cap three kinds of things:

- the sum of **compute** requests and limits of all Pods;
- **storage** requests, optionally per StorageClass;
- the **number of objects** of a kind, such as Pods, Secrets or Jobs.

The usual setup: each team has its own namespace, RBAC keeps teams out of each other's namespace, and an administrator creates a quota in each one. A quota is enforced in a namespace as soon as one exists there, and the `ResourceQuota` admission plugin must be on in the API server (most distributions enable it).

## A quota for the shop namespace

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: shop-budget
  namespace: shop
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    limits.cpu: "8"
    limits.memory: 16Gi
    pods: "30"
    persistentvolumeclaims: "5"
    requests.storage: 100Gi
    count/jobs.batch: "10"
    count/secrets: "40"
```

Everything under `hard` is a maximum. The quota controller keeps a running total as `Used`, and you can read both:

```
$ kubectl describe quota shop-budget --namespace=shop
Name:                   shop-budget
Namespace:              shop
Resource                Used  Hard
--------                ----  ----
count/jobs.batch        0     10
count/secrets           3     40
limits.cpu              1     8
limits.memory           1Gi   16Gi
persistentvolumeclaims  0     5
pods                    2     30
requests.cpu            500m  4
requests.memory         512Mi 8Gi
requests.storage        0     100Gi
```

A quick way to create a count-only quota from the command line is `kubectl create quota test --hard=count/deployments.apps=2,count/pods=3 --namespace=shop`.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 206" role="img" aria-label="A namespace has a quota requests.cpu of 4 and 3500m is already used. A new Pod with an effective request of 800m would bring the total to 4300m, which is over the limit of 4000m, so the API server rejects it with 403 Forbidden. A Pod that requests 400m would bring the total to 3900m and is accepted.">
    <defs><marker id="rl6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="68" y="44">requests.cpu</text>
    <g class="node node--proc"><rect x="150" y="20" width="460" height="44" rx="8" /><text x="380" y="42">used: 3500m</text></g>
    <g class="node node--ok"><rect x="620" y="20" width="130" height="44" rx="8" /><text x="685" y="42">left: 500m</text></g>
    <path class="edge" d="M280 64V100" marker-end="url(#rl6-head)" />
    <path class="edge" d="M560 64V100" marker-end="url(#rl6-head)" />
    <g class="node node--muted"><rect x="150" y="102" width="260" height="86" rx="8" /><text x="280" y="124">new Pod: 800m</text><text x="280" y="146">3500m + 800m &gt; 4000m</text><text x="280" y="168">403 Forbidden</text></g>
    <g class="node node--ok"><rect x="430" y="102" width="320" height="86" rx="8" /><text x="590" y="124">new Pod: 400m</text><text x="590" y="146">3500m + 400m &lt;= 4000m</text><text x="590" y="168">accepted, used = 3900m</text></g>
  </svg>
  <figcaption>The check runs when the Pod is created: the object is refused at once, before it can get close to a node</figcaption>
</figure>

## What a quota can count

| Key | Counts |
|---|---|
| `requests.cpu`, `requests.memory` (also written `cpu`, `memory`) | sum of requests of Pods that are not finished |
| `limits.cpu`, `limits.memory` | sum of limits of Pods that are not finished |
| `hugepages-<size>` | huge page requests of that size |
| `requests.ephemeral-storage`, `limits.ephemeral-storage` | local scratch disk (the Volumes section) |
| `requests.example.com/gpu` | an extended resource: only the `requests.` prefix is allowed, since request and limit are equal |
| `requests.storage`, `persistentvolumeclaims` | storage asked for by PVCs, and their number |
| `gold.storageclass.storage.k8s.io/requests.storage` | the same, for one StorageClass called `gold` |
| `pods` | Pods that are not finished (`Succeeded` and `Failed` Pods are not counted) |
| `count/<resource>` and `count/<resource>.<group>` | objects of any kind that goes through the API server, custom resources included: `count/secrets`, `count/deployments.apps`, `count/jobs.batch` |
| `services`, `services.loadbalancers`, `services.nodeports`, `configmaps`, `secrets` | the older object-count names for those kinds |

Compute quota is computed from the **effective** Pod request and limit described earlier, so a heavy init container counts. Object-count quotas protect the control plane as well as the budget: a CronJob gone wrong can fill a namespace with Jobs, and very many Secrets can keep servers from starting. A `pods` quota also stops a namespace from using up the cluster's Pod IP addresses with tiny Pods.

## Scopes

A quota with `scopes` or a `scopeSelector` only counts objects that match all of them. A scoped quota may only name resources that make sense for its scope.

| Scope | Matches |
|---|---|
| `BestEffort` | Pods with the BestEffort QoS class |
| `NotBestEffort` | Pods that are Guaranteed or Burstable |
| `Terminating`, `NotTerminating` | Pods with or without `activeDeadlineSeconds` |
| `PriorityClass` | Pods that use a given PriorityClass (selected with `In`, `NotIn`, `Exists`, `DoesNotExist`) |
| `CrossNamespacePodAffinity` | Pods that use pod affinity across namespaces |
| `VolumeAttributesClass` | PVCs that use a given volume attributes class |

A neat use of a scope is to ban Pods without any numbers in a namespace: a hard `pods` limit of `0` on the BestEffort scope.

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: no-best-effort
  namespace: shop
spec:
  hard:
    pods: "0"
  scopeSelector:
    matchExpressions:
      - scopeName: BestEffort
        operator: Exists
```

The `PriorityClass` scope lets you give each priority its own budget, so that a namespace cannot fill the cluster with high-priority Pods. Administrators can go further and require, through the API server's admission configuration, that Pods of a given PriorityClass only exist in namespaces that hold a matching quota. Priority itself belongs to the Priority & eviction section.

## Rules and surprises

- **Numbers become mandatory.** In a namespace with a quota on `cpu` or `memory`, every new Pod must state requests or limits for that resource, or it may be refused. Pair the quota with a LimitRange that fills in defaults.
- **A Deployment can succeed and its Pods not.** The Deployment (or any controller) is accepted even if its Pods would exceed the quota. It is the ReplicaSet that then fails to create Pods. If a Deployment shows fewer Pods than wanted, run `kubectl describe` on the Deployment and its ReplicaSet and read the events for the `403` message.
- **Rejection is a `403 Forbidden`** whose message names the quota and the key that would be exceeded.
- **Existing objects stay.** Creating a quota, or lowering it below current use, does not remove anything. It only stops new consumption.
- **Absolute units.** A quota is not a share of the cluster. Adding nodes does not raise it, and the quotas of all namespaces may add up to more than the cluster holds. Contention is then settled first come, first served. A quota also does not pin a namespace to nodes: Pods of many namespaces share the same ones.
- **Guard the quota itself.** Whoever can edit or delete the ResourceQuota object in a namespace can lift its limit. Keep that permission with the administrator, and consider an admission policy for it (the Access control section covers RBAC).

Quota policies can also come from tooling that adjusts quotas over time, for example a controller that reads usage and changes `hard` per team. That is built from the same object.

> **Key idea:** a ResourceQuota gives a namespace a total budget for compute, storage and object counts; it rejects over-budget creates with `403`, requires Pods to state their numbers (so pair it with a LimitRange), and never touches what already exists.
