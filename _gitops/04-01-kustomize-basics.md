---
title: "Kustomize basics"
order: 1
level: kustomize
summary: "What Kustomize does, the kustomization.yaml file, and how to render or apply a directory of plain manifests."
topics: ["Kustomize", "kustomization.yaml", "kubectl apply -k"]
takeaways:
  - "Kustomize keeps your YAML untouched and builds the final manifests from a `kustomization.yaml`."
  - "`kustomize build` prints, `kubectl apply -k` applies, `kubectl diff -k` previews the change."
  - "`kubectl` embeds its own, often older, Kustomize; pin the version in CI."
  - "In v5 use `resources`, `labels`, `patches` and `replacements`, not the deprecated names."
---

## Templates vs. overlays

Helm fills **templates** with values. Kustomize does the opposite: you keep **plain, valid YAML** and describe changes on top of it. The original files are never edited. That is why Kustomize fits GitOps well: what is in Git is what you can read, lint and diff.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 56" role="img" aria-label="Plain manifests in a base directory and a kustomization.yaml file go into kustomize build, which prints rendered YAML. The rendered YAML is what gets applied to the cluster.">
    <defs><marker id="g0401-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 26H181" marker-end="url(#g0401-arrow)" />
    <path class="edge" d="M381 26H411" marker-end="url(#g0401-arrow)" />
    <path class="edge" d="M591 26H621" marker-end="url(#g0401-arrow)" />
    <g class="node node--muted"><rect x="1" y="1" width="150" height="50" rx="8" /><text x="76" y="26">plain *.yaml</text></g>
    <g class="node node--proc"><rect x="181" y="1" width="200" height="50" rx="8" /><text x="281" y="26">kustomization.yaml</text></g>
    <g class="node node--proc"><rect x="411" y="1" width="180" height="50" rx="8" /><text x="501" y="26">kustomize build</text></g>
    <g class="node node--ok"><rect x="621" y="1" width="140" height="50" rx="8" /><text x="691" y="26">rendered YAML</text></g>
  </svg>
  <figcaption>Kustomize only reads files and prints YAML; applying is a separate step</figcaption>
</figure>

## The smallest project

A directory with your manifests and one file that lists them:

```
base/
├── deployment.yaml
├── service.yaml
└── kustomization.yaml
```

```yaml
# base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - deployment.yaml
  - service.yaml
```

| Field | Meaning |
|---|---|
| `resources` | files, or directories that hold another `kustomization.yaml`, to include |
| `namespace` | set this namespace on every namespaced object |
| `namePrefix` / `nameSuffix` | rename every object (references are fixed up for you) |
| `labels`, `commonAnnotations` | add metadata to every object |

## Render, then apply

| Command | What it does |
|---|---|
| `kustomize build base/` | print the final YAML, touch nothing |
| `kubectl kustomize base/` | same, using the Kustomize inside `kubectl` |
| `kubectl apply -k base/` | render and apply in one step |
| `kubectl diff -k base/` | show what would change in the cluster |

Rendering the base (output trimmed):

```yaml
apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  ports:
  - port: 80
    targetPort: 8080
  selector:
    app.kubernetes.io/name: shop
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop
spec:
  replicas: 1
  ...
      containers:
      - image: registry.example.com/team/shop:1.0.0
```

Output is sorted by kind and keys are in alphabetical order. Do not be surprised when it differs from your file layout.

> **Note:** `kubectl` carries its **own, often older** copy of Kustomize. `kubectl version` prints the embedded version. If a field in this section is rejected, upgrade `kubectl` or install the standalone `kustomize` binary, and pin the version in CI so everybody renders the same output.

> **Note:** the old field names `bases`, `commonLabels`, `patchesStrategicMerge`, `patchesJson6902` and `vars` are deprecated in v5. This course uses their replacements: `resources`, `labels`, `patches`, `replacements`. `kustomize edit fix` converts an old file for you.

In GitOps a controller (see [Argo CD with Kustomize]({{ site.baseurl }}{% link _gitops/07-03-argo-kustomize.md %}) or [Flux Kustomizations]({{ site.baseurl }}{% link _gitops/09-04-kustomizations.md %})) runs the build for you, so a directory with a `kustomization.yaml` is already a deployable unit.

> **Key idea:** Kustomize leaves your YAML untouched and builds the final manifests from a `kustomization.yaml` that lists resources and changes; render with `kustomize build` or `kubectl kustomize`, apply with `kubectl apply -k`.
