---
title: "Kustomize apps"
order: 3
level: argo-cd
summary: "Point an Application at a Kustomize overlay, override images and know who runs the build."
topics: ["Kustomize", "overlays", "images", "buildOptions"]
takeaways:
  - "A folder with a `kustomization.yaml` is built by the Argo CD repo server; only the path changes."
  - "Use one Application per overlay, for example `overlays/prod`."
  - "The `kustomize` block (`images`, `namePrefix`, `patches`) overrides the build without touching the folder."
  - "An image set in the Application lives in the cluster, not Git; commit the new tag instead."
  - "Argo CD bundles its own Kustomize version, so a laptop render can differ."
---

If the folder in `source.path` holds a `kustomization.yaml`, Argo CD builds it for you. The Application stays the same as for plain YAML: only the path changes. Read [Kustomize basics]({{ site.baseurl }}{% link _gitops/04-01-kustomize-basics.md %}) and [overlays]({{ site.baseurl }}{% link _gitops/04-04-overlays.md %}) first if the words below are new.

<figure class="flow" style="--w: 733px">
  <svg viewBox="-2 -2 733 145" role="img" aria-label="The repo-server runs kustomize build on the overlay folder; image and name overrides set in the Application are applied during the build; the manifests are then applied to the cluster.">
    <defs><marker id="g0703-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M148 21H212" marker-end="url(#g0703-arrow)" />
    <text class="edge-label" x="180" y="12">path</text>
    <path class="edge" d="M377 21H455" marker-end="url(#g0703-arrow)" />
    <text class="edge-label" x="416" y="12">render</text>
    <path class="edge" d="M566 21H636" marker-end="url(#g0703-arrow)" />
    <text class="edge-label" x="601" y="12">apply</text>
    <path class="edge" d="M294 101V41" marker-end="url(#g0703-arrow)" />
    <text class="edge-label" x="302" y="71" style="text-anchor:start">set in the Application</text>
    <g class="node node--muted"><rect x="1" y="1" width="147" height="40" rx="8" /><text x="74" y="21">overlays/prod</text></g>
    <g class="node node--proc"><rect x="212" y="1" width="165" height="40" rx="8" /><text x="294" y="21">kustomize build</text></g>
    <g class="node node--proc"><rect x="455" y="1" width="111" height="40" rx="8" /><text x="510" y="21">manifests</text></g>
    <g class="node node--ok"><rect x="636" y="1" width="93" height="40" rx="8" /><text x="682" y="21">cluster</text></g>
    <g class="node node--call"><rect x="239" y="101" width="111" height="40" rx="8" /><text x="294" y="121">overrides</text></g>
  </svg>
  <figcaption>Overrides in the Application are applied during the build, but they are not stored in Git</figcaption>
</figure>

## One overlay per environment

A common repo layout has one base and one overlay per environment. Each environment is its own Application:

```text
deploy/
  base/              kustomization.yaml, deployment.yaml, service.yaml
  overlays/
    staging/         kustomization.yaml  (patches, replicas: 1)
    prod/            kustomization.yaml  (patches, replicas: 4)
```

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: notes-prod
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://git.example.com/acme/deploy.git
    targetRevision: main
    path: overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: notes-prod
```

## Override from the Application

The `kustomize` block of the source changes the build without touching the folder:

```yaml
  source:
    path: overlays/prod
    kustomize:
      images:
        - registry.example.com/acme/notes:1.4.2
      namePrefix: prod-
      commonAnnotations:
        owner: team-notes
```

| Field | Same as |
|---|---|
| `images` | `kustomize edit set image` |
| `namePrefix`, `nameSuffix` | the same fields in `kustomization.yaml` |
| `commonLabels`, `commonAnnotations` | adds labels or annotations to everything |
| `patches` | inline patches, same shape as the `patches` field |
| `version` | choose a named Kustomize binary configured by the operator |

> **Note:** an image set in the Application (or with `argocd app set --kustomize-image`) lives in the cluster object, **not in Git**. Git no longer shows the full truth. Prefer to commit the new tag to `kustomization.yaml` (see [image updates]({{ site.baseurl }}{% link _gitops/04-02-image-updates.md %}) and the [Image Updater]({{ site.baseurl }}{% link _gitops/07-05-image-updater.md %})).

## Who builds

The **repo server** runs `kustomize build`, with the Kustomize version bundled in Argo CD (5.8 or newer in the late 3.x releases). Your local version can differ, so a build that works on a laptop can render differently in Argo CD. Check the bundled version in the release notes.

| Need | Setting |
|---|---|
| Extra build flags, for example `--enable-helm` | `kustomize.buildOptions` in `argocd-cm` |
| Remote bases (a URL in `resources`) | allowed, but pin them to a tag or commit |
| Preview what Argo CD sees | `argocd app manifests notes-prod` |

> **Key idea:** a folder with a `kustomization.yaml` is built by the Argo CD repo server, one Application per overlay; keep image tags in Git, because overrides stored in the Application hide the real state from your repository.
