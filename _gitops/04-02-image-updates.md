---
title: "Image updates"
order: 2
level: kustomize
summary: "Change the image name or tag from kustomization.yaml with the images field, by hand or with kustomize edit."
topics: ["images", "newTag", "kustomize edit"]
takeaways:
  - "The `images` list rewrites every matching container, so you retag without editing the Deployment."
  - "`newTag` changes the tag, `newName` the repository (for a mirror), `digest` pins the content."
  - "`kustomize edit set image` is the one-liner a CI job commits to bump a version."
  - "The `name` must match the manifest exactly, host included, or it silently matches nothing."
---

## One field, no file edits

A new release means a new image tag. Instead of editing `deployment.yaml`, add an `images` list. Kustomize finds every container (and init container) that uses that image name, in any resource, and rewrites it.

<figure class="flow" style="--w: 624px">
  <svg viewBox="-2 -2 624 138" role="img" aria-label="The base deployment file uses tag 1.0.0. A box above kustomize build holds the images entry with newTag 1.1.0. The build output uses tag 1.1.0.">
    <defs><marker id="g0402-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 112H211" marker-end="url(#g0402-arrow)" />
    <path class="edge" d="M391 112H431" marker-end="url(#g0402-arrow)" />
    <path class="edge" d="M301 41V90" marker-end="url(#g0402-arrow)" />
    <g class="node node--muted"><rect x="1" y="90" width="170" height="44" rx="8" /><text x="86" y="112">base: shop:1.0.0</text></g>
    <g class="node node--proc"><rect x="211" y="90" width="180" height="44" rx="8" /><text x="301" y="112">kustomize build</text></g>
    <g class="node node--ok"><rect x="431" y="90" width="190" height="44" rx="8" /><text x="526" y="112">output: shop:1.1.0</text></g>
    <g class="node node--call"><rect x="191" y="1" width="220" height="40" rx="8" /><text x="301" y="21">images: newTag: 1.1.0</text></g>
  </svg>
  <figcaption>The tag is replaced at build time; the file in the base keeps its original value</figcaption>
</figure>

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - ../../base
images:
  - name: registry.example.com/team/shop   # match this image name
    newTag: 1.1.0-rc1
```

Rendered with Kustomize v5.8.3 (trimmed):

```yaml
      containers:
      - image: registry.example.com/team/shop:1.1.0-rc1
        name: shop
```

## What you can change

| Field | Effect |
|---|---|
| `newTag` | replace the tag |
| `newName` | replace the repository (for example, point to a mirror) |
| `digest` | pin by digest; if a tag is also set, the result is `name:tag@sha256:...` |

```yaml
images:
  - name: registry.example.com/team/shop
    newName: mirror.internal/team/shop
    digest: sha256:0123abcd...   # placeholder, use the real digest
```

Digests give immutable deployments. See [admission verification]({{ site.baseurl }}{% link _ctr/12-06-admission-verification.md %}) for checking them at admission time.

## Edit from the command line

```bash
cd overlays/dev
kustomize edit set image registry.example.com/team/shop=registry.example.com/team/shop:1.2.0
```

This rewrites the `images:` entry in place. It is the building block of a CI job that bumps a version and commits it. [Kustomize update and push to Git]({{ site.baseurl }}{% link _gitops/06-09-kustomize-push.md %}) builds that pipeline, and [Image Updater]({{ site.baseurl }}{% link _gitops/07-05-image-updater.md %}) automates it.

> **Note:** the `name` must match the image **without** the tag exactly as written in the manifest (registry host included). A name that differs by a hostname silently matches nothing, so check the rendered output after every change.

> **Key idea:** `images` with `newTag`, `newName` or `digest` retags a deployment at build time, and `kustomize edit set image` makes that a one-line change a pipeline can commit.
