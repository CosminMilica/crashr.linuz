---
title: "Bootstrap"
order: 2
level: flux-basics
summary: "flux bootstrap installs the controllers and commits their manifests, so Flux manages itself from Git."
topics: ["flux bootstrap", "flux-system", "repository layout"]
takeaways:
  - "`flux bootstrap` pushes Flux manifests to the repo, deploys the controllers, and points them back at that repo."
  - "Use one `--path` per cluster, for example `clusters/dev`."
  - "SSH deploy keys are read-only unless you pass `--read-write-key`, which image automation needs."
  - "The controllers' Git credential is the Secret `flux-system`; delete it and bootstrap again to rotate."
  - "A `--token-auth` PAT breaks when it expires, while a GitHub App is not tied to one person."
---

## What bootstrap does

One command, three effects:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 130" role="img" aria-label="Three boxes in a row: the flux command, the Git repository, and the Flux controllers in the cluster. Step 1: flux pushes manifests to Git. Step 2: flux installs the controllers in the cluster. Step 3: the controllers fetch from Git and keep themselves up to date.">
    <defs><marker id="g0902-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H300" marker-end="url(#g0902-arrow)" />
    <path class="edge" d="M76 60V120H674V60" marker-end="url(#g0902-arrow)" />
    <path class="edge" d="M590 40H450" marker-end="url(#g0902-arrow)" />
    <text class="edge-label" x="225" y="28">1 push manifests</text>
    <text class="edge-label" x="375" y="110">2 install the controllers</text>
    <text class="edge-label" x="520" y="28">3 fetch</text>
    <g class="node node--muted"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">flux bootstrap</text></g>
    <g class="node node--proc"><rect x="300" y="20" width="150" height="40" rx="8" /><text x="375" y="40">Git repository</text></g>
    <g class="node node--ok"><rect x="590" y="20" width="168" height="40" rx="8" /><text x="674" y="40">Flux controllers</text></g>
  </svg>
  <figcaption>After step 3 the cluster pulls its own Flux manifests from Git</figcaption>
</figure>

The command pushes the Flux manifests to the repository (and creates the repository if it does not exist), deploys the controllers, and creates a `GitRepository` plus a `Kustomization` that point at the repository. From then on Flux updates itself like any other workload: a Flux upgrade is a Git push, not a cluster login.

## Run it

You need cluster-admin on the cluster and write access to the repository. For GitHub, the CLI also needs a personal access token with administration rights, exported as `GITHUB_TOKEN`. Written, not run:

```bash
export GITHUB_TOKEN=<token>

flux bootstrap github \
  --owner=my-org \
  --repository=fleet \
  --branch=main \
  --path=clusters/dev
```

| Flag | Meaning |
|---|---|
| `--owner`, `--repository`, `--branch` | where the files go |
| `--path` | the directory this cluster syncs; **one path per cluster** |
| `--personal` | the owner is a user, not an organization |
| `--private=false` | create a public repository (default: private) |
| `--token-auth` | controllers use the token over HTTPS instead of an SSH deploy key |
| `--read-write-key` | deploy key may push, needed for [image automation]({{ site.baseurl }}{% link _gitops/10-01-image-automation.md %}) |
| `--components-extra` | add image controllers (default installs the four core ones) |
| `--interval` | how often the bootstrap `GitRepository` syncs (default 1m) |

For a Git server that is not GitHub, use `flux bootstrap git --url=ssh://git@host/org/repo --private-key-file=...` (or HTTPS with `--username` and `--password`). There are also commands for GitLab, Gitea, Bitbucket Server and others.

## Credentials in the cluster

The credential that the controllers use to read Git is stored in a Secret named `flux-system` in the `flux-system` namespace. Which one depends on the mode:

| Mode | Stored | Note |
|---|---|---|
| SSH (default) | generated key pair, public half as a **deploy key** | read-only unless `--read-write-key` |
| `--token-auth` | your PAT | breaks when the token expires |
| GitHub App | app key, short-lived tokens | not tied to one person; the docs show it with `flux create secret githubapp` |

To rotate a deploy key, delete that Secret and bootstrap again. For key handling in general see [Private repositories]({{ site.baseurl }}{% link _gitops/07-06-private-repos.md %}).

## Resulting layout

```text
clusters/
├── dev/
│   └── flux-system/
│       ├── gotk-components.yaml   # the controllers
│       ├── gotk-sync.yaml         # GitRepository + Kustomization
│       └── kustomization.yaml
└── prod/
    └── flux-system/
```

Everything under `--path` is applied. Put your own `Kustomization` and `HelmRelease` files next to `flux-system/` and Flux picks them up on the next sync.

A common monorepo layout from the docs keeps `apps/`, `infrastructure/` and `clusters/` side by side. Each `clusters/<name>` directory points at the overlays that cluster needs, and the split lets you apply infrastructure before applications (see [Kustomizations]({{ site.baseurl }}{% link _gitops/09-04-kustomizations.md %})). Other options are a repository per environment, per team or per app.

> **Note:** bootstrap is the one step you do by hand, with powerful credentials. Keep the token out of shell history and CI logs.

> **Key idea:** `flux bootstrap` installs the controllers, commits their manifests and points them at that same repository, so Flux is managed by Git from the first minute.
