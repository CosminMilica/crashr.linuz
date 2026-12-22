---
title: "GitHub Actions"
order: 12
level: cloud-native-cicd
summary: "Build and push an image with GitHub Actions: workflow anatomy, pinned actions, least-privilege permissions and OIDC instead of stored keys."
topics: ["GitHub Actions", "workflow", "permissions", "OIDC"]
takeaways:
  - "A workflow has events, jobs, runners and steps; each step is a command or a reusable action."
  - "Pin actions to a full commit SHA, with the version in a comment."
  - "Start with `permissions: contents: read` and grant `packages: write` only in the job that pushes."
  - "Prefer OIDC (`id-token: write`) for cloud registries, and `GITHUB_TOKEN` for ghcr.io."
  - "Never put `github.event.*` text in a `run:` line; pass it through `env:`."
---

## Workflow anatomy

A workflow is one YAML file in `.github/workflows/`. An **event** starts it, it holds **jobs**, each job runs on a **runner**, and a job is a list of **steps** (a shell command or a reusable **action**).

<figure class="flow" style="--w: 657px">
  <svg viewBox="-2 -2 657 146" role="img" aria-label="Top row, left to right: push event, workflow, job on a runner. The job points down to steps with the label runs. The steps point left to the registry with the label push.">
    <defs><marker id="g0612-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 21H245" marker-end="url(#g0612-arrow)" />
    <path class="edge" d="M409 21H489" marker-end="url(#g0612-arrow)" />
    <path class="edge" d="M571 41V101" marker-end="url(#g0612-arrow)" />
    <path class="edge" d="M489 121H409" marker-end="url(#g0612-arrow)" />
    <text class="edge-label" x="205" y="11">starts</text>
    <text class="edge-label" x="449" y="11">has</text>
    <text class="edge-label" x="605" y="76">runs</text>
    <text class="edge-label" x="449" y="111">push</text>
    <g class="node node--muted"><rect x="1" y="1" width="164" height="40" rx="8" /><text x="83" y="21">push event</text></g>
    <g class="node node--proc"><rect x="245" y="1" width="164" height="40" rx="8" /><text x="327" y="21">workflow</text></g>
    <g class="node node--proc"><rect x="489" y="1" width="164" height="40" rx="8" /><text x="571" y="21">job on runner</text></g>
    <g class="node node--call"><rect x="489" y="101" width="164" height="40" rx="8" /><text x="571" y="121">steps</text></g>
    <g class="node node--ok"><rect x="245" y="101" width="164" height="40" rx="8" /><text x="327" y="121">registry</text></g>
  </svg>
  <figcaption>Every step runs with the powers of the job, so keep those small</figcaption>
</figure>

## A CI workflow for an image

{% raw %}
```yaml
name: ci
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

env:
  IMAGE: ghcr.io/${{ github.repository_owner }}/shop

jobs:
  build-and-push:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880 # v6.3.0
        with:
          java-version: "21"
          distribution: temurin
          cache: maven
      - name: Build and test
        run: mvn --batch-mode verify
      - name: Build image
        id: build
        uses: redhat-actions/buildah-build@fe349219661724c38ee6c7c550cf888f5516b32e # v3.2.0
        with:
          image: ${{ env.IMAGE }}
          tags: ${{ github.sha }}
          containerfiles: ./Dockerfile
      - name: Push image
        if: github.event_name == 'push'
        uses: redhat-actions/push-to-registry@8574edeb4472e7345a0730cd12948183718000d3 # v3.0.1
        with:
          image: ${{ steps.build.outputs.image }}
          tags: ${{ steps.build.outputs.tags }}
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
```
{% endraw %}

What changed against the book's workflow:

| Book (2023) | Now |
|---|---|
| `actions/checkout@v3`, `setup-java@v3` | current majors checked on 2026-12-22: `checkout` v7.0.1, `setup-java` v6.3.0, `buildah-build` v3.2.0, `push-to-registry` v3.0.1. Re-check on each action's releases page |
| tags like `@v3` | **full commit SHA**, version in a comment |
| no `permissions:` | read-only default, `packages: write` only in the job that pushes |
| `distribution: adopt` | `temurin` (the Adoptium distribution) |
| every pull request pushes an image | push only on `push` events; pull requests only build and test |
| token in an `env:` for the whole workflow | token only in the step that needs it |

Each SHA is the commit its release tag pointed to in December 2026 (`git ls-remote https://github.com/actions/checkout refs/tags/v7.0.1` shows it). Let Dependabot or Renovate keep the pins fresh. Pinning, least privilege and the other CI risks are explained in [CI and infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}).

## Secrets: prefer OIDC

| Case | Credential |
|---|---|
| Push to GitHub's own registry | `GITHUB_TOKEN`, created per run and limited by `permissions:` |
| Push to a cloud registry (ECR, Artifact Registry, ACR) | **OIDC**: the job asks GitHub for a signed token and the cloud exchanges it for short-lived access |
| Third-party registry without OIDC | a repository or environment **secret**, scoped to one environment with required reviewers |

For OIDC, the job needs `id-token: write` (it only lets the job request a token; it grants no write access to the repo), and the cloud side trusts a specific repository and branch. No password is stored, so nothing can leak from the settings page. The same `id-token` permission powers keyless image signing, see [Signing tools]({{ site.baseurl }}{% link _ctr/12-03-signing-tools.md %}).

> **Note:** Never put `github.event.*` text (PR titles, branch names) inside a `run:` line. Pass it through `env:` and quote the variable.

## Close the loop

The workflow stops at the image. To deploy, add a job that commits the new tag to the config repo, as in [Push to Git]({{ site.baseurl }}{% link _gitops/06-09-kustomize-push.md %}) or [Helm and PRs]({{ site.baseurl }}{% link _gitops/06-10-helm-pull-request.md %}), with a token limited to that repository.

> **Key idea:** A good Actions workflow pins every action to a commit SHA, starts with read-only permissions, grants more per job, and uses OIDC or the run's own token instead of stored keys.
