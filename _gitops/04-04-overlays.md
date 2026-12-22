---
title: "Overlays"
order: 4
level: kustomize
summary: "One base, one overlay per environment: namespace, name prefix, image, replicas and patches layered on shared manifests."
topics: ["base", "overlays", "namespace", "environments"]
takeaways:
  - "Put what every environment shares in a base; each overlay lists `../../base` as a resource and adds only its differences."
  - "Overlays set `namespace`, `namePrefix`, `images`, `replicas` and `patches` per environment."
  - "`labels` with `includeSelectors: true` changes immutable Deployment selectors; keep it `false` after first deploy."
  - "Base plus one overlay per environment is usually enough, and Argo CD or Flux points at one overlay directory."
---

## Base plus overlays

Keep what every environment shares in a **base**. Each environment is an **overlay**: a small `kustomization.yaml` that points to the base and adds only its differences.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 138" role="img" aria-label="The base directory feeds two overlays, dev and prod. The dev overlay renders to the shop-dev namespace. The prod overlay renders to the shop-prod namespace.">
    <defs><marker id="g0404-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 67H186V23H221" marker-end="url(#g0404-arrow)" />
    <path class="edge" d="M151 67H186V111H221" marker-end="url(#g0404-arrow)" />
    <path class="edge" d="M441 23H511" marker-end="url(#g0404-arrow)" />
    <path class="edge" d="M441 111H511" marker-end="url(#g0404-arrow)" />
    <g class="node node--proc"><rect x="1" y="45" width="150" height="44" rx="8" /><text x="76" y="67">base/</text></g>
    <g class="node node--muted"><rect x="221" y="1" width="220" height="44" rx="8" /><text x="331" y="23">overlays/dev/</text></g>
    <g class="node node--muted"><rect x="221" y="89" width="220" height="44" rx="8" /><text x="331" y="111">overlays/prod/</text></g>
    <g class="node node--ok"><rect x="511" y="1" width="250" height="44" rx="8" /><text x="636" y="23">shop-dev output</text></g>
    <g class="node node--ok"><rect x="511" y="89" width="250" height="44" rx="8" /><text x="636" y="111">shop-prod output</text></g>
  </svg>
  <figcaption>The base is never deployed alone; each overlay is a deployable directory</figcaption>
</figure>

```
├── base/
│   ├── deployment.yaml
│   ├── service.yaml
│   └── kustomization.yaml
└── overlays/
    ├── dev/kustomization.yaml
    └── prod/
        ├── kustomization.yaml
        └── probe.yaml
```

```yaml
# overlays/dev/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-dev
namePrefix: dev-
resources:
  - ../../base          # a directory, not a file
images:
  - name: registry.example.com/team/shop
    newTag: 1.1.0-rc1
labels:
  - pairs:
      env: dev
    includeSelectors: false
```

```yaml
# overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-prod
resources:
  - ../../base
images:
  - name: registry.example.com/team/shop
    newTag: 1.0.3
replicas:
  - name: shop
    count: 3
patches:
  - path: probe.yaml
```

Rendered with `kustomize build overlays/dev` (trimmed):

```yaml
apiVersion: v1
kind: Service
metadata:
  labels:
    env: dev
  name: dev-shop
  namespace: shop-dev
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: dev-shop
  namespace: shop-dev
spec:
  replicas: 1
  ...
      - image: registry.example.com/team/shop:1.1.0-rc1
```

`prod` renders `replicas: 3`, tag `1.0.3`, namespace `shop-prod` and the readiness probe, with the original names.

## Transformers worth knowing

| Field | Does |
|---|---|
| `namespace` | sets the namespace on all objects (create the `Namespace` yourself as a resource) |
| `namePrefix`, `nameSuffix` | rename objects; references such as `configMapRef` and `Service` selectors-by-name are updated |
| `labels` | adds labels; `includeSelectors: true` also changes selectors, which are **immutable** on a Deployment |
| `commonAnnotations` | adds annotations everywhere |

> **Note:** `commonLabels` (deprecated) always touched selectors. The replacement `labels` lets you choose with `includeSelectors` (default `false`). Changing a Deployment selector after the first deploy fails, so keep it `false` unless the label is there from day one.

Overlays can build on overlays (`../staging`), but two levels (base + environment) is usually enough. Argo CD and Flux simply point at one overlay directory per environment or cluster, see [multiple clusters]({{ site.baseurl }}{% link _gitops/08-04-multi-cluster.md %}).

> **Key idea:** put shared manifests in a base and one thin overlay per environment that references it with `resources: ../../base` and sets namespace, image, replicas and patches.
