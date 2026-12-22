---
title: "Image Updater"
order: 5
level: argo-cd
summary: "Roll out new image tags automatically: watch a registry, commit the new tag to Git, let Argo CD sync."
topics: ["Image Updater", "ImageUpdater CR", "write-back", "semver"]
takeaways:
  - "Image Updater polls the registry and records the best new tag; 1.x uses an `ImageUpdater` resource, not annotations."
  - "`updateStrategy` can be `semver` (default), `newest-build`, `alphabetical` or `digest`; `:~1.4` allows 1.4.x."
  - "The `argocd` write-back changes only the Application object, so Git is not the truth; `git` commits the new tag."
  - "For git write-back the Application must track a branch, not a tag or commit."
  - "A `latest` tag is not updated with `semver`, so tag images with versions or digests."
---

CI builds an image and pushes a tag. Something still has to put that tag into the manifests. **Argo CD Image Updater** (a separate project from argoproj-labs, version 1.x) does that step: it polls the registry, finds the best new tag and records it. This is the "image automation" idea; Flux has its own version, see [image automation in Flux]({{ site.baseurl }}{% link _gitops/10-01-image-automation.md %}).

<figure class="flow" style="--w: 570px">
  <svg viewBox="-2 -2 570 149" role="img" aria-label="Image Updater polls the registry, finds a new tag and commits it to Git. Argo CD sees the new commit and syncs it to the cluster.">
    <defs><marker id="g0705-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M103 21H189" marker-end="url(#g0705-arrow)" />
    <text class="edge-label" x="146" y="12">new tag</text>
    <path class="edge" d="M336 21H446" marker-end="url(#g0705-arrow)" />
    <text class="edge-label" x="391" y="12">write back</text>
    <path class="edge" d="M506 41V105" marker-end="url(#g0705-arrow)" />
    <text class="edge-label" x="514" y="73" style="text-anchor:start">poll</text>
    <path class="edge" d="M459 125H309" marker-end="url(#g0705-arrow)" />
    <text class="edge-label" x="384" y="116">sync</text>
    <g class="node node--muted"><rect x="1" y="1" width="102" height="40" rx="8" /><text x="52" y="21">registry</text></g>
    <g class="node node--proc"><rect x="189" y="1" width="147" height="40" rx="8" /><text x="262" y="21">Image Updater</text></g>
    <g class="node node--proc"><rect x="446" y="1" width="120" height="40" rx="8" /><text x="506" y="21">Git commit</text></g>
    <g class="node node--ok"><rect x="216" y="105" width="93" height="40" rx="8" /><text x="262" y="125">cluster</text></g>
    <g class="node node--proc"><rect x="459" y="105" width="93" height="40" rx="8" /><text x="505" y="125">Argo CD</text></g>
  </svg>
  <figcaption>Image Updater only writes the tag; Argo CD does the deploy</figcaption>
</figure>

## Install

Install it in the same namespace as Argo CD. It needs the Argo CD API (it reads Applications) and, for private registries, a pull secret.

```bash
kubectl apply -n argocd \
  -f https://raw.githubusercontent.com/argoproj-labs/argocd-image-updater/stable/config/install.yaml
```

> **Note:** until 1.0 you configured it with **annotations** on each Application (`argocd-image-updater.argoproj.io/image-list`, `...update-strategy`, `...write-back-method`). Since 1.x the main way is a custom resource, **ImageUpdater**. Old annotations still work only if the CR says `useAnnotations: true`. The project has a migration guide; the API is still `v1alpha1`, so check the current docs before you copy fields.

## Describe what to update

One ImageUpdater selects Applications by name or label and lists the images to track. The Application must use a Helm or Kustomize source (or a plugin), not plain YAML, because the tool changes parameters of that tool.

```yaml
apiVersion: argocd-image-updater.argoproj.io/v1alpha1
kind: ImageUpdater
metadata:
  name: notes
  namespace: argocd
spec:
  commonUpdateSettings:
    updateStrategy: semver
  writeBackConfig:
    method: git
    gitConfig:
      branch: main
      writeBackTarget: kustomization
  applicationRefs:
    - namePattern: notes-*
      images:
        - alias: app
          imageName: registry.example.com/acme/notes:~1.4
          commonUpdateSettings:
            pullSecret: pullsecret:argocd/registry-creds
```

| Field | Meaning |
|---|---|
| `applicationRefs[].namePattern` | glob on Application names; `labelSelectors` selects by label |
| `images[].alias` | short unique name for the image |
| `imageName` | repository plus an optional constraint: `:~1.4` allows 1.4.x |
| `updateStrategy` | `semver` (default), `newest-build`, `alphabetical`, `digest` |
| `allowTags`, `ignoreTags` | filter candidate tags, for example `regexp:^v[0-9.]+$` |
| `pullSecret` | credentials for a private registry, from a Secret in the CR's namespace |
| `manifestTargets.helm` | chart keys to set; defaults are `image.name` and `image.tag` |
| `manifestTargets.kustomize.name` | the original image name when you rename it |

Settings are layered: spec-wide, then per application, then per image; the most specific wins. Do not let two ImageUpdater resources select the same Application: they would overwrite each other.

## Choose a write-back method

| Method | What changes | Trade-off |
|---|---|---|
| `argocd` (default) | the parameter overrides inside the Application object | no commit, so Git is **not** the source of truth; fine for a test cluster |
| `git` | a commit in the repo | audit trail and rollback with `git revert`; needs push rights |

With `git` the default target is a file `.argocd-source-<app>.yaml` next to the manifests, which Argo CD merges at render time. Two other targets write into your own files: `writeBackTarget: kustomization` edits `kustomization.yaml`, and `helmvalues:<path>` edits a values file.

| Git option | Use |
|---|---|
| `gitConfig.branch: main` | commit to this branch |
| `gitConfig.branch: main:image-updates` | base `main`, write to a new branch (protected main: open a pull request) |
| `gitConfig.repository` | needed when the source is a chart repository, not Git |
| `method: git:secret:git-creds` | use a dedicated credential Secret, otherwise the Argo CD repository credentials are reused |

For write-back the Application should track a **branch**, not a tag or a commit, or Argo CD never sees the new commit.

> **Note:** a "latest" tag with `semver` is not updated, and `newest-build` against Docker Hub can hit rate limits. Tag images with versions or digests in CI, and treat the registry as untrusted input: verify signatures before the tag reaches a cluster ([supply chain]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %})).

> **Key idea:** Image Updater closes the CI-to-CD gap: an ImageUpdater resource picks the Applications and the tag rule, and the `git` write-back commits the new tag so Git stays the record of what runs.
