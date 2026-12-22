---
title: "Image automation"
order: 1
level: flux-in-practice
summary: "Let Flux scan a registry, pick the newest tag by a policy and commit the new tag back to Git."
topics: ["ImageRepository", "ImagePolicy", "ImageUpdateAutomation", "setters"]
takeaways:
  - "`ImageRepository` lists tags, `ImagePolicy` picks one, and `ImageUpdateAutomation` commits it to Git."
  - "The image controllers are not installed by default; bootstrap with `--components-extra` and `--read-write-key`."
  - "Policies are `semver.range`, `alphabetical.order` or `numerical.order`; `filterTags` narrows and extracts."
  - "Mark the YAML field with a `$imagepolicy` comment, with suffix `:name`, `:tag` or `:digest` for partial fields."
  - "For production set a different `push.branch` and merge it through a pull request."
---

Image updates are the one place where the cluster writes to Git. Three objects do the job: one scans, one decides, one commits. The Argo CD version of this idea is in [Image Updater]({{ site.baseurl }}{% link _gitops/07-05-image-updater.md %}); here it is built into Flux.

## 1. The three objects

<figure class="flow" style="--w: 745px">
  <svg viewBox="-2 -2 745 145" role="img" aria-label="A flow in two rows. Top row: container registry, ImageRepository, ImagePolicy, ImageUpdateAutomation. From the automation an arrow goes down to Git. Bottom row, right to left: Git, Kustomization, cluster. So a new tag is scanned, chosen, written to Git and then applied.">
    <defs><marker id="g1001-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="100" height="40" rx="8" /><text x="51" y="21">registry</text></g>
    <g class="node node--proc"><rect x="145" y="1" width="163" height="40" rx="8" /><text x="226.5" y="21">ImageRepository</text></g>
    <g class="node node--proc"><rect x="352" y="1" width="127" height="40" rx="8" /><text x="415.5" y="21">ImagePolicy</text></g>
    <g class="node node--call"><rect x="523" y="1" width="217" height="40" rx="8" /><text x="631.5" y="21">ImageUpdateAutomation</text></g>
    <path class="edge" d="M101 21H145" marker-end="url(#g1001-arrow)" />
    <path class="edge" d="M308 21H352" marker-end="url(#g1001-arrow)" />
    <path class="edge" d="M479 21H523" marker-end="url(#g1001-arrow)" />
    <g class="node node--muted"><rect x="331" y="101" width="91" height="40" rx="8" /><text x="376.5" y="121">cluster</text></g>
    <g class="node node--proc"><rect x="485" y="101" width="145" height="40" rx="8" /><text x="557.5" y="121">Kustomization</text></g>
    <g class="node node--ok"><rect x="685" y="101" width="55" height="40" rx="8" /><text x="712.5" y="121">Git</text></g>
    <path class="edge" d="M685 121H630" marker-end="url(#g1001-arrow)" />
    <text class="edge-label" x="657.5" y="113">sync</text>
    <path class="edge" d="M485 121H422" marker-end="url(#g1001-arrow)" />
    <text class="edge-label" x="453.5" y="113">apply</text>
    <path class="edge" d="M631.5 41V71H712.5V101" marker-end="url(#g1001-arrow)" />
    <text class="edge-label" x="623.5" y="75" style="text-anchor:end">commit and push</text>
  </svg>
  <figcaption>Scan, choose, commit, then the normal sync applies it</figcaption>
</figure>

| Object | Question it answers | Key fields |
|---|---|---|
| `ImageRepository` | Which tags exist? | `spec.image`, `spec.interval`, `spec.secretRef`, `spec.provider`, `spec.exclusionList` |
| `ImagePolicy` | Which tag is the newest one I want? | `spec.imageRepositoryRef`, `spec.policy`, `spec.filterTags` |
| `ImageUpdateAutomation` | Where do I write it? | `spec.sourceRef`, `spec.git`, `spec.update` |

All three use `image.toolkit.fluxcd.io/v1`. The two controllers behind them are **not** installed by default. Add them when you bootstrap:

```
flux bootstrap github \
  --components-extra=image-reflector-controller,image-automation-controller \
  --read-write-key \
  ...
```

`--read-write-key` gives the deploy key write access. Without it the push fails.

## 2. Scan and choose

```yaml
apiVersion: image.toolkit.fluxcd.io/v1
kind: ImageRepository
metadata:
  name: shop-web
  namespace: flux-system
spec:
  image: registry.example.com/team/shop-web
  interval: 5m
  # secretRef: { name: regcred }   # private registry
---
apiVersion: image.toolkit.fluxcd.io/v1
kind: ImagePolicy
metadata:
  name: shop-web
  namespace: flux-system
spec:
  imageRepositoryRef:
    name: shop-web
  policy:
    semver:
      range: ">=1.0.0 <2.0.0"
```

Three policy types exist:

| Policy | Picks | Typical use |
|---|---|---|
| `semver.range` | highest version inside the range | production releases |
| `alphabetical.order` (`asc` / `desc`) | last tag in alphabetical order | date-like tags |
| `numerical.order` | last tag in numeric order | build numbers |

`filterTags.pattern` keeps only tags that match a regular expression. `filterTags.extract` hands just a part of the tag (a named group) to the policy. This lets a branch build tag such as `main-<sha>-<unix time>` be ordered by its timestamp:

```yaml
  filterTags:
    pattern: '^main-[a-f0-9]+-(?P<ts>[0-9]+)$'
    extract: '$ts'
  policy:
    numerical:
      order: asc
```

Check the result: `flux get image repository shop-web` and `flux get image policy shop-web`.

## 3. Mark the field and commit

Flux edits YAML in Git. You show it which field with a **marker comment**:

```yaml
image: registry.example.com/team/shop-web:1.0.0 # {"$imagepolicy": "flux-system:shop-web"}
```

For fields that hold only a part of the reference, add a suffix: `:name`, `:tag` or `:digest`. This works in a Deployment, a `HelmRelease` `values` block, a Flux `Kustomization` `spec.images`, or a `kustomization.yaml` `images:` list. `:digest` needs `spec.digestReflectionPolicy` set to `IfNotPresent` or `Always` on the policy.

Then the automation:

{% raw %}
```yaml
apiVersion: image.toolkit.fluxcd.io/v1
kind: ImageUpdateAutomation
metadata:
  name: flux-system
  namespace: flux-system
spec:
  interval: 30m
  sourceRef:
    kind: GitRepository
    name: flux-system
  git:
    checkout:
      ref:
        branch: main
    commit:
      author:
        name: fluxbot
        email: fluxbot@example.com
      messageTemplate: |
        Update container images

        {{ .Changed.Summary }}
    push:
      branch: main
  update:
    path: ./clusters/prod
    strategy: Setters
```
{% endraw %}

`messageTemplate` is a Go template. `.Changed.Summary` expands to one line per changed image, so the commit body tells you what moved.

Every run does: clone `checkout`, rewrite the marked fields under `update.path`, commit, push to `push.branch`. The usual sync then applies the commit. Git history becomes the deployment log. Watch everything with `flux get images all --all-namespaces`.

## 4. Review before production

Set a different `push.branch`. Flux creates it, and you (or a CI job) open a pull request into the checkout branch. A common split:

| Environment | Policy | Push to |
|---|---|---|
| staging | latest build of `main` (`filterTags` + `numerical`) | `main` directly |
| production | `semver` range | a branch, merged by a human |

> **Note:** one `ImageUpdateAutomation` runs every policy in its namespace. The tag in the cluster only changes after the commit is synced, so a failed push means no rollout.

> **Key idea:** `ImageRepository` lists tags, `ImagePolicy` picks one, and `ImageUpdateAutomation` writes it into the marked YAML field in Git, so the registry never deploys anything by itself.
