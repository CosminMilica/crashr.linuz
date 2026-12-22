---
title: "Kustomizations"
order: 4
level: flux-basics
summary: "The Flux Kustomization applies a path from a source: ordered by dependsOn, health-checked, pruned and drift-corrected."
topics: ["Kustomization", "dependsOn", "prune", "health checks"]
takeaways:
  - "The Flux `Kustomization` applies a `path` from a source; it is not the `kustomization.yaml` in your repo."
  - "Each run fetches, builds, validates, applies, health-checks and prunes; failures retry after `retryInterval`."
  - "`prune: true` deletes what left the source, so review `path` changes like deletions."
  - "`dependsOn` orders Kustomizations, and Ready includes health only with `wait: true` or `healthChecks`."
  - "Every interval fixes drift; use the `ssa` annotation to loosen it for fields another controller owns."
---

## Two things with the same name

| Name | API | Lives |
|---|---|---|
| Kustomize `Kustomization` | `kustomize.config.k8s.io` | `kustomization.yaml` in your repository, see [Kustomize basics]({{ site.baseurl }}{% link _gitops/04-01-kustomize-basics.md %}) |
| Flux `Kustomization` | `kustomize.toolkit.fluxcd.io/v1` | a cluster object that **applies** a path from a source |

The Flux object is the counterpart: it says which source, which directory, and how to treat what it applies. If the directory has no `kustomization.yaml`, the controller generates one from the plain YAML files. Compare with the Argo CD [Kustomize integration]({{ site.baseurl }}{% link _gitops/07-03-argo-kustomize.md %}).

```yaml
apiVersion: kustomize.toolkit.fluxcd.io/v1
kind: Kustomization
metadata:
  name: shop
  namespace: flux-system
spec:
  interval: 10m
  retryInterval: 2m
  timeout: 3m
  sourceRef:
    kind: GitRepository
    name: shop
  path: ./deploy/production
  targetNamespace: shop
  prune: true
  wait: true
```

## What one run does

`fetch the artifact` then `build` (Kustomize, optional SOPS decryption, optional variable substitution), `validate` against the API, `apply`, `health check`, `prune`. Failures are retried after `retryInterval`.

| Field | Meaning |
|---|---|
| `sourceRef` | `GitRepository`, `OCIRepository` or `Bucket` (cross-namespace allowed unless the admin forbids it) |
| `path` | directory inside the artifact; blank means the root |
| `interval` | required; minimum 60 s. Also the **drift check** period. A new revision or a spec change runs immediately |
| `targetNamespace` | sets the namespace of every object; it must already exist |
| `prune` | required. Delete what disappeared from the source (also on deletion of the Kustomization) |
| `wait` / `healthChecks` | wait until what was applied is ready; `wait: true` ignores the explicit list |
| `timeout` | limit for build, apply and health checks |
| `patches`, `images`, `components` | change manifests without editing the repository |
| `postBuild.substitute` | simple `${var}` substitution |
| `decryption` | SOPS, see [SOPS]({{ site.baseurl }}{% link _gitops/10-02-sops.md %}) |
| `serviceAccountName` | apply with this account's RBAC (multi-tenancy) |
| `suspend` | pause |

## Order with dependsOn

Kustomizations are independent unless you link them. When one needs another first (CRDs before their custom resources) write `dependsOn`:

<figure class="flow" style="--w: 676px">
  <svg viewBox="-2 -2 676 64" role="img" aria-label="Three Kustomizations in a row. infra-controllers must be Ready before infra-configs starts, and infra-configs must be Ready before apps starts.">
    <defs><marker id="g0904-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 30H291" marker-end="url(#g0904-arrow)" />
    <path class="edge" d="M441 30H551" marker-end="url(#g0904-arrow)" />
    <text class="edge-label" x="236" y="18">Ready</text>
    <text class="edge-label" x="496" y="18">Ready</text>
    <g class="node node--proc"><rect x="1" y="10" width="180" height="40" rx="8" /><text x="91" y="30">infra-controllers</text></g>
    <g class="node node--proc"><rect x="291" y="10" width="150" height="40" rx="8" /><text x="366" y="30">infra-configs</text></g>
    <g class="node node--ok"><rect x="551" y="10" width="120" height="40" rx="8" /><text x="611" y="30">apps</text></g>
  </svg>
  <figcaption>A dependent Kustomization waits for the Ready condition of the one before it</figcaption>
</figure>

```yaml
kind: Kustomization
metadata:
  name: apps
spec:
  dependsOn:
    - name: infra-configs
  # ...
```

"Ready" means the last apply succeeded. If the dependency has `healthChecks` or `wait: true`, Ready also means its workloads are healthy, which is what you want for "the controller runs before its resources". Circular chains never apply. `readyExpr` takes a CEL expression for custom readiness. In Argo CD the same need is met inside one Application with [sync waves]({{ site.baseurl }}{% link _gitops/07-07-sync-waves.md %}); Flux orders between objects instead.

## Health checks

`healthChecks` lists objects to watch: built-in kinds (Deployment, StatefulSet, Job, ...), Flux kinds such as `HelmRelease`, and custom resources that report a standard status. Use it for a few key objects, or `wait: true` for everything. Health also feeds the notifications that Flux sends.

## Prune and drift

- **Prune**: Flux keeps an inventory of what it applied. When a file leaves the source, the object is deleted. Opt one object out with the annotation `kustomize.toolkit.fluxcd.io/prune: disabled`.
- **Drift**: on every interval Flux runs a server-side dry-run and corrects differences. Your `kubectl edit` is reverted. Per-object annotations `kustomize.toolkit.fluxcd.io/ssa` (`Override`, `Merge`, `IfNotPresent`, `Ignore`) loosen this, for fields that another controller owns. This is what [selfHeal]({{ site.baseurl }}{% link _gitops/07-02-auto-sync.md %}) does in Argo CD.
- **Deletion**: `deletionPolicy` decides what happens to the objects when the Kustomization itself is deleted (`MirrorPrune` by default, `Delete`, `WaitForTermination`, `Orphan`).
- **Immutable fields**: `force: true` or the annotation `kustomize.toolkit.fluxcd.io/force: Enabled` recreates an object. Never on a StatefulSet.

> **Note:** with `prune: true` a wrong `path` or an empty artifact can delete a lot. Review path changes like deletions.

> **Key idea:** a Flux `Kustomization` is the apply step: it builds a path, orders itself after its `dependsOn`, waits for health, prunes what left Git and fixes drift on every interval.
