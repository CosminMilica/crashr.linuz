---
title: "In-cluster builds"
order: 5
level: containers
summary: "Build images inside Kubernetes with Shipwright, and what to do now that the original kaniko is archived."
topics: ["Shipwright", "kaniko", "BuildKit", "BuildRun"]
takeaways:
  - "Shipwright makes a build a Kubernetes object: `Build` is the recipe, `BuildRun` starts one execution."
  - "Switching engine means changing `strategy.name` in the `Build`."
  - "Create a `BuildRun` with `kubectl create`, not `apply`, because it uses `generateName`."
  - "kaniko was archived in June 2025; use BuildKit or Buildah for new builds."
  - "Sync `Build` objects with GitOps, but let CI or a trigger create the one-shot `BuildRun`."
---

## Why build in the cluster

CI is the usual place to build. But you may want builds as Kubernetes objects: declared in YAML, stored in Git, run as pods, with the same RBAC and quotas as everything else. **Shipwright Build** does this. It gives you one small API and lets you pick the engine underneath. It runs its pods with Tekton, so it needs Tekton Pipelines installed first.

<figure class="flow" style="--w: 628px">
  <svg viewBox="-2 -2 628 48" role="img" aria-label="A Build object describes source, strategy and output. Creating a BuildRun starts a build pod on the cluster, which pushes the image to a registry.">
    <defs><marker id="g0305-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 22H171" marker-end="url(#g0305-arrow)" />
    <path class="edge" d="M282 22H342" marker-end="url(#g0305-arrow)" />
    <path class="edge" d="M453 22H513" marker-end="url(#g0305-arrow)" />
    <g class="node node--proc"><rect x="0" y="0" width="111" height="44" rx="8" /><text x="55" y="22">Build</text></g>
    <g class="node node--proc"><rect x="171" y="0" width="111" height="44" rx="8" /><text x="226" y="22">BuildRun</text></g>
    <g class="node node--proc"><rect x="342" y="0" width="111" height="44" rx="8" /><text x="397" y="22">build pod</text></g>
    <g class="node node--ok"><rect x="513" y="0" width="111" height="44" rx="8" /><text x="568" y="22">registry</text></g>
  </svg>
  <figcaption>Shipwright objects: Build says what, BuildRun says now</figcaption>
</figure>

## The objects

| Object | Meaning |
|---|---|
| `ClusterBuildStrategy` | a recipe for one engine, cluster wide (`BuildStrategy` is the namespaced twin) |
| `Build` | source + strategy + output image |
| `BuildRun` | one execution of a `Build`; creating it starts the build |

A `Build` with the current API version (`v1beta1`; the book used `v1alpha1`):

```yaml
apiVersion: shipwright.io/v1beta1
kind: Build
metadata:
  name: site-build
spec:
  source:
    type: Git
    git:
      url: https://github.com/example/site.git
    contextDir: .
  strategy:
    name: buildah
    kind: ClusterBuildStrategy
  output:
    image: registry.example.com/team/site:1.0.0
    pushSecret: registry-push
---
apiVersion: shipwright.io/v1beta1
kind: BuildRun
metadata:
  generateName: site-build-run-
spec:
  build:
    name: site-build
```

Create the secret with `kubectl create secret docker-registry registry-push ...` (use a robot account or token, not a personal password). Use `kubectl create -f` for the `BuildRun`, not `apply`, because of `generateName`. Follow progress with `kubectl get buildruns` and the logs of the build pod.

## Which strategies exist

The current Shipwright docs list these cluster strategies. Install the ones you need from the project's release or sample files.

| Strategy | Input |
|---|---|
| `buildah`, `multiarch-native-buildah` | Dockerfile |
| `buildkit` | Dockerfile, rootless, runs daemonless |
| `kaniko` | Dockerfile |
| `buildpacks-v3`, `buildpacks-v3-heroku` | source code |
| `ko` | Go main package |
| `source-to-image` | source code |

Changing engine means changing `strategy.name` in the `Build`. Nothing else in the object changes (the parameters may).

<figure class="flow" style="--w: 664px">
  <svg viewBox="-2 -2 664 48" role="img" aria-label="Four engines you can pick as a Shipwright strategy. kaniko is marked as a warning because the original project is archived. BuildKit, Buildah and Buildpacks are marked as the usual choices.">
    <defs><marker id="g0305b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 22H180" marker-end="url(#g0305b-arrow)" />
    <path class="edge" d="M300 22H360" marker-end="url(#g0305b-arrow)" />
    <path class="edge" d="M480 22H540" marker-end="url(#g0305b-arrow)" />
    <g class="node node--call"><rect x="0" y="0" width="120" height="44" rx="8" /><text x="60" y="22">kaniko</text></g>
    <g class="node node--ok"><rect x="180" y="0" width="120" height="44" rx="8" /><text x="240" y="22">BuildKit</text></g>
    <g class="node node--ok"><rect x="360" y="0" width="120" height="44" rx="8" /><text x="420" y="22">Buildah</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="120" height="44" rx="8" /><text x="600" y="22">Buildpacks</text></g>
  </svg>
  <figcaption>Same Build object, different engine behind the strategy</figcaption>
</figure>

## kaniko is archived

> **Note:** The original `GoogleContainerTools/kaniko` repository was **archived on 2025-06-03** (last release v1.24.0). The old images under `gcr.io/kaniko-project` are no longer updated. Chainguard maintains a fork at `chainguard-forks/kaniko` that gets security fixes and upkeep but no major new features, and publishes no public binary images. The Shipwright docs still ship a `kaniko` strategy, but you should not choose it for new work.

| If you used kaniko for | Move to |
|---|---|
| Dockerfile builds in a pod, no daemon | **BuildKit** (`buildctl`, rootless, daemonless) via the `buildkit` strategy |
| same, and you prefer the Red Hat stack | **Buildah** via the `buildah` strategy |
| no Dockerfile wanted | Buildpacks ([Buildpacks]({{ site.baseurl }}{% link _gitops/03-04-buildpacks.md %})) |

If you must keep kaniko, take the Chainguard fork, pin an image you build or buy yourself, and plan the exit. Also check the security settings of the replacement: the Shipwright docs say the BuildKit strategy needs `allowPrivilegeEscalation`, so it does not fit a namespace that enforces the Restricted Pod Security level. See the [pod security admission]({{ site.baseurl }}{% link _ctr/11-04-pod-security-admission.md %}) for what that means.

## In a GitOps setup

`Build` objects are plain YAML, so they live in Git and Argo CD or Flux can sync them. A `BuildRun` is a one-shot object: let CI or a trigger create it, rather than syncing it. The image it produces is what your deployment manifests point to.

> **Key idea:** Shipwright makes a build a Kubernetes object with a swappable engine; since kaniko is archived, pick BuildKit or Buildah for new in-cluster builds.
