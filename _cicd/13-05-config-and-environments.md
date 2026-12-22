---
title: "Config & environments"
order: 5
level: delivery
summary: "Build once and promote the same artifact, keep configuration in version control, and roll configuration out as carefully as code."
topics: ["configuration", "environments", "promotion"]
takeaways:
  - "Build one artifact and promote that exact digest through every environment; only config changes."
  - "Never rebuild per environment: a rebuild may pick up different dependencies."
  - "Treat config like code: version control, review, CI validation, staged rollout, one revert away."
  - "Settings live in the repository; secrets live in a secrets manager and are only referenced."
  - "Keep each release's config tagged with its code, or a rollback restores only half."
---

## Build once, promote the artifact

A common mistake: build the application separately for staging and for production. The two builds differ (a dependency moved, a base image was updated in between), so what you tested is not what you ship.

The rule: **build one artifact, then promote that exact artifact through every environment**. Only the configuration changes between environments, never the build.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 216" role="img" aria-label="On the left, one artifact built once, a container image addressed by digest. Three arrows lead to three environments: dev, staging and production. Each environment also receives its own configuration from a box on the right: dev config, staging config, production config.">
    <defs><marker id="ce-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M220 106H250V36H288" marker-end="url(#ce-head)" />
    <path class="edge" d="M220 106H288" marker-end="url(#ce-head)" />
    <path class="edge" d="M220 106H250V176H288" marker-end="url(#ce-head)" />
    <path class="edge" d="M540 36H438" marker-end="url(#ce-head)" />
    <path class="edge" d="M540 106H438" marker-end="url(#ce-head)" />
    <path class="edge" d="M540 176H438" marker-end="url(#ce-head)" />
    <g class="node node--proc"><rect x="0" y="76" width="220" height="60" rx="8" /><text x="110" y="98">artifact</text><text x="110" y="118">image@sha256</text></g>
    <g class="node node--muted"><rect x="290" y="14" width="148" height="44" rx="8" /><text x="364" y="36">dev</text></g>
    <g class="node node--muted"><rect x="290" y="84" width="148" height="44" rx="8" /><text x="364" y="106">staging</text></g>
    <g class="node node--ok"><rect x="290" y="154" width="148" height="44" rx="8" /><text x="364" y="176">production</text></g>
    <g class="node node--call"><rect x="540" y="14" width="220" height="44" rx="8" /><text x="650" y="36">dev config</text></g>
    <g class="node node--call"><rect x="540" y="84" width="220" height="44" rx="8" /><text x="650" y="106">staging config</text></g>
    <g class="node node--call"><rect x="540" y="154" width="220" height="44" rx="8" /><text x="650" y="176">prod config</text></g>
  </svg>
  <figcaption>The same bits everywhere; only the settings differ</figcaption>
</figure>

| Practice | Why |
|---|---|
| Build once, on the first commit that passes | the artifact you tested is the artifact you ship |
| Address by digest, not by a moving tag | `latest` and even `v1` can change; the digest cannot |
| Never rebuild for an environment | a rebuild may pick up different dependencies |
| Use the same deploy tool for every environment | staging then rehearses the production deploy for real |
| Keep environments alike, and write down the differences | the more staging resembles production, the more a pass there means; reproducing the same load and infrastructure is costly, so know the gap |

The build itself should be **hermetic**: the same source gives the same result on any machine, independent of what is installed there (the Build systems section covers how). A hermetic build is also what lets you rebuild an old release for a patch, using the toolchain it was first built with, not today's.

## Configuration is a release too

Many outages come from configuration changes: a bad timeout, a typo in a URL, a flag flipped at the wrong time. Treat configuration like code.

| Rule | How |
|---|---|
| **In version control** | every setting is a file in a repository, with history and blame |
| **Reviewed** | the same pull request review and CODEOWNERS as code |
| **Validated in CI** | lint YAML, check against a schema, render templates and diff the result (`helm template`, `kustomize build`) |
| **Rolled out gradually** | one cluster or a share of instances first, then the rest; a setting applied to every server at once is a deploy with no canary |
| **Reversible** | the previous version is one revert away |
| **Separate from secrets** | settings live in the repository; secrets live in a secrets manager and are referenced, not stored (see the container course on [secrets]({{ site.baseurl }}{% link _ctr/04-04-app-flaws-and-secrets.md %})) |

Google's site reliability team describes four ways to ship configuration. They map to tools you already use.

| Model | Description | Trade-off |
|---|---|---|
| **Main branch** | config files change at the head of the main branch and are applied from there | simple; binary and config release independently, but the running config can lag behind the checked-in one |
| **Config in the artifact** | the config files are packaged with the binary | one version to install; but every config change needs a new build |
| **Separate config package** | config built and versioned as its own artifact, tied to a binary by a label or release name | change config without a new binary, and still reproduce any past state |
| **External store** | the app reads config at runtime from a key-value store or service | changes apply live; needs its own safe rollout, audit and fallback |

Pick per service. A helpful default today: a Kubernetes manifest or Helm values file in a Git repository (the second or third model), and a flag service for what must change live.

```
deploy-config/
  base/              # shared manifests
    deployment.yaml
    service.yaml
  overlays/
    staging/         # replicas: 2, staging URLs
      kustomization.yaml
    production/      # replicas: 10, production URLs
      kustomization.yaml
```

The overlays (Kustomize, see [Overlays]({{ site.baseurl }}{% link _gitops/04-04-overlays.md %})) or per-environment values files (Helm, see [Charts]({{ site.baseurl }}{% link _gitops/05-01-charts.md %})) hold only the **differences**. The image reference is the one value the pipeline updates on promotion.

## Where the desired state lives

A step further is **GitOps**: the Git repository holds the desired state of the cluster, and an agent inside it (Argo CD or Flux) pulls and applies it, so a deploy is a commit and a rollback is a revert. It pairs well with everything above. The GitOps course covers it: start with [What it is]({{ site.baseurl }}{% link _gitops/01-01-what-is-gitops.md %}), then [Argo CD]({{ site.baseurl }}{% link _gitops/07-01-first-application.md %}) or [Flux]({{ site.baseurl }}{% link _gitops/09-01-flux-architecture.md %}), and [Flux vs Argo CD]({{ site.baseurl }}{% link _gitops/10-07-flux-vs-argo.md %}) to choose. For the cloud resources under the cluster, the Terraform course shows a pipeline that plans on the pull request and applies on merge ([Pipeline shape]({{ site.baseurl }}{% link _tf/16-01-pipeline-shape.md %})) and a layout with one state per environment ([Repository layout]({{ site.baseurl }}{% link _tf/22-07-repository-layout.md %})).

> **Note:** Config and code can drift apart. If a service reads a setting that the new code renamed, a code rollback with the new config fails too. Keep each release's config in the same repository, or tagged with the same version, so a rollback restores both.

> **Key idea:** Build once and promote the same artifact, and let only the configuration differ per environment. Keep configuration in version control, review and validate it, and roll it out in stages, because a config change is as able to break production as a code change.
