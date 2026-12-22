---
title: "Multi-tenancy"
order: 4
level: flux-in-practice
summary: "Share one cluster between teams: lockdown flags, service account impersonation, fleet repositories and remote clusters."
topics: ["tenants", "RBAC", "fleet repo", "multi-cluster"]
takeaways:
  - "Flux controllers run as cluster-admin by default, so several teams need lockdown."
  - "Flags `--no-cross-namespace-refs`, `--no-remote-bases` and `--default-service-account=default` restrict tenants."
  - "Give each tenant a namespace, a service account and a RoleBinding, and set `serviceAccountName` on its Kustomization."
  - "Flux impersonates that account, so a ClusterRole or foreign-namespace object is refused by the API server."
  - "The fleet repo splits `clusters/`, `policies/` and `tenants/`; tenants depend on policies."
---

By default Flux controllers run as cluster-admin, so anyone who can create a `Kustomization` can do anything. That is fine for one trusted team. For several teams you restrict *what Flux does on their behalf*. The Argo CD answer is in [multiple clusters and ApplicationSets]({{ site.baseurl }}{% link _gitops/08-04-multi-cluster.md %}); the general models are in [tenancy models]({{ site.baseurl }}{% link _ctr/14-06-tenancy-models.md %}).

## 1. Two roles

| Role | Can do | Works through |
|---|---|---|
| Platform admin | install Flux, CRDs, controllers, namespaces, RBAC, onboard tenants | cluster-admin |
| Tenant | deploy to own namespaces, register own sources, image automation, alerts | Git only, under a service account |

The trust boundary of a tenant is its **namespace**. Do not share a namespace between tenants.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 145" role="img" aria-label="Two rows. Top row: platform repository, flux-system Kustomization running as cluster-admin, which creates the tenant namespace, service account and RBAC. Bottom row: tenant repository, tenant Kustomization with serviceAccountName, which can only create workloads in the tenant namespace.">
    <defs><marker id="g1004-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="145" height="40" rx="8" /><text x="73.5" y="21">platform repo</text></g>
    <g class="node node--proc"><rect x="190" y="1" width="271" height="40" rx="8" /><text x="325.5" y="21">flux-system (cluster-admin)</text></g>
    <g class="node node--call"><rect x="540" y="1" width="199" height="40" rx="8" /><text x="639.5" y="21">namespace, SA, RBAC</text></g>
    <path class="edge" d="M146 21H190" marker-end="url(#g1004-arrow)" />
    <path class="edge" d="M461 21H540" marker-end="url(#g1004-arrow)" />
    <text class="edge-label" x="500.5" y="13">creates</text>
    <g class="node node--muted"><rect x="1" y="101" width="127" height="40" rx="8" /><text x="64.5" y="121">tenant repo</text></g>
    <g class="node node--proc"><rect x="172" y="101" width="235" height="40" rx="8" /><text x="289.5" y="121">Kustomization as team-a</text></g>
    <g class="node node--ok"><rect x="451" y="101" width="199" height="40" rx="8" /><text x="550.5" y="121">workloads in team-a</text></g>
    <path class="edge" d="M128 121H172" marker-end="url(#g1004-arrow)" />
    <path class="edge" d="M407 121H451" marker-end="url(#g1004-arrow)" />
    <path class="edge" d="M639.5 41V71H289.5V101" marker-end="url(#g1004-arrow)" />
    <text class="edge-label" x="281.5" y="75" style="text-anchor:end">limits</text>
  </svg>
  <figcaption>Admin sets the boundary, the tenant works inside it</figcaption>
</figure>

## 2. Lock Flux down

The admin patches the controllers once, at bootstrap (a patch in the cluster's `kustomization.yaml`). Effects:

| Flag | Effect |
|---|---|
| `--no-cross-namespace-refs=true` | a tenant cannot use another namespace's sources or events |
| `--no-remote-bases=true` (kustomize-controller) | no remote Kustomize bases; only reviewed sources change the cluster |
| `--default-service-account=default` | objects without `spec.serviceAccountName` use `default` of **their own** namespace |

Because `default` has no rights, tenants must name a service account to deploy anything. The `flux-system` Kustomization itself is set to a cluster-admin account so admins can still create cluster-wide objects. In Flux 2.10 the `source-watcher` accepts the default-service-account flag too; remove it from the patch on older versions.

## 3. Onboard a tenant

The admin creates, in the fleet repository:

```yaml
apiVersion: v1
kind: Namespace
metadata: { name: team-a }
---
apiVersion: v1
kind: ServiceAccount
metadata: { name: team-a, namespace: team-a }
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata: { name: team-a, namespace: team-a }
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: admin
subjects:
  - kind: ServiceAccount
    name: team-a
    namespace: team-a
---
apiVersion: source.toolkit.fluxcd.io/v1
kind: GitRepository
metadata: { name: team-a, namespace: team-a }
spec:
  interval: 5m
  url: https://git.example.com/team-a/apps
  ref: { branch: main }
---
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata: { name: team-a, namespace: team-a }
spec:
  interval: 10m
  path: ./deploy
  prune: true
  serviceAccountName: team-a
  sourceRef:
    kind: GitRepository
    name: team-a
```

Flux impersonates `team-a` for every read and write. If the tenant's repo contains a ClusterRole or an object in another namespace, the API server refuses it. The same field exists on `HelmRelease`. Flux grants the built-in `admin` role access to its own CRDs, so a tenant can manage Flux objects inside the namespace.

## 4. Fleet repository layout

The Flux team's multi-tenancy example uses three top directories:

```
clusters/   one folder per cluster (production, staging)
policies/   admission policies for tenants
tenants/    namespace, RBAC and sync objects per tenant
```

`clusters/<name>` has a `policies` Kustomization and a `tenants` one with `dependsOn: policies`, so tenant code is always judged by the policies. The example uses native `ValidatingAdmissionPolicy` objects to allow only listed source URL prefixes, and to forbid pods that run as the tenant's Flux service account. Other layouts from the docs: monorepo, repo per environment, repo per team, repo per app.

## 5. More than one cluster

Two options:

- **One Flux per cluster** (the default way): each cluster syncs its own `clusters/<name>` folder.
- **One control cluster**: `spec.kubeConfig` on a `Kustomization` or `HelmRelease` applies to a remote cluster. `kubeConfig.secretRef` points to a kubeconfig Secret. `kubeConfig.configMapRef` (recommended) builds access from workload identity; its `data.provider` is `aws`, `azure`, `gcp` or `generic`.

With both `kubeConfig` and `serviceAccountName`, Flux impersonates that account **on the remote cluster**, in a namespace of the same name.

> **Note:** a tenant that can create image automation, Buckets or any source can still point it at the world. Restrict sources with admission policies, as the example repository does.

> **Key idea:** multi-tenancy in Flux is Kubernetes RBAC: lock the controllers down, then make every tenant's Kustomization and HelmRelease run as a namespaced service account.
