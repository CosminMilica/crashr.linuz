---
title: "Using published charts"
order: 5
level: helm
summary: "Install charts from OCI registries and classic repositories, read their values first, and pin versions."
topics: ["helm install", "oci://", "helm repo", "helm show values"]
takeaways:
  - "OCI install references include the chart name, unlike `helm push`; always add `--version`."
  - "Classic repos use `helm repo add`, `update` and `search repo`; registries have no search."
  - "Run `helm show values` first and keep only your overrides in a small values file in Git."
  - "Vet a chart's maintainer and images, since Bitnami moved its free images in 2025."
  - "`--set` secrets land in shell history and the release record."
---

## Two sources, one command

You can install someone else's chart from either place. The chart is the same; only the address differs.

<figure class="flow" style="--w: 594px">
  <svg viewBox="-2 -2 594 134" role="img" aria-label="The helm client reaches a classic HTTP repository after a repo add step, or an OCI registry through an oci URL.">
    <defs><marker id="g0505-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 70H255V30H341" marker-end="url(#g0505-arrow)" />
    <path class="edge" d="M171 70H255V110H341" marker-end="url(#g0505-arrow)" />
    <text class="edge-label" x="298" y="14">repo add</text>
    <text class="edge-label" x="298" y="94">oci://</text>
    <g class="node node--proc"><rect x="1" y="50" width="170" height="40" rx="8" /><text x="86" y="70">helm client</text></g>
    <g class="node node--muted"><rect x="341" y="10" width="248" height="40" rx="8" /><text x="465" y="30">HTTP repo, index.yaml</text></g>
    <g class="node node--ok"><rect x="341" y="90" width="248" height="40" rx="8" /><text x="465" y="110">OCI registry</text></g>
  </svg>
  <figcaption>OCI needs no repo add: the address is in the command</figcaption>
</figure>

## From an OCI registry

```bash
helm show values oci://registry.example.com/charts/hello-web --version 0.1.0
helm install demo oci://registry.example.com/charts/hello-web --version 0.1.0 \
  --namespace demo --create-namespace -f my-values.yaml
```

Here the reference **includes** the chart name, unlike `helm push`. `show`, `pull`, `template`, `install` and `upgrade` all accept `oci://`. Always give `--version`; without it you get the latest, which changes under you.

## From a classic repository

```bash
helm repo add example https://charts.example.com
helm repo update
helm search repo hello
helm install demo example/hello-web --version 0.1.0
```

| Command | Does |
|---|---|
| `helm repo add NAME URL` | Remembers the repository locally |
| `helm repo update` | Re-downloads each `index.yaml` |
| `helm search repo WORD` | Finds charts in your added repositories (`--versions` lists all versions) |
| `helm repo list` | Shows what you added |

Registries have no search command. Look charts up on Artifact Hub (artifacthub.io) or in the registry's own web page.

## Read the values before you install

A third-party chart has dozens of settings. Print the defaults and override only what you need:

```bash
helm show values example/hello-web --version 0.1.0 > defaults.yaml
helm show readme example/hello-web --version 0.1.0
```

Keep your overrides in a small values file in Git. Do not copy the whole defaults file: each copied line is a default you now own and will not see change.

## The Bitnami change

The book installs PostgreSQL from `charts.bitnami.com`. Do not copy that today. In 2025 Bitnami moved its free container images to a `bitnamilegacy` registry where they no longer get updates, and the maintained images are a paid offer (see the Bitnami containers README on GitHub). A chart that still points at the old image names can fail to pull or silently run unpatched software.

| Check before you install any chart | Why |
|---|---|
| Who maintains it, and when was the last release? | Abandoned charts keep running old images |
| Which images does it pull (`helm template` and read `image:`)? | Registry or name changes break pulls |
| Pin chart `--version` and, in production, the image digest | Reproducible installs |
| Database in Kubernetes? | Prefer a maintained database operator over a bare chart |

> **Note:** Secrets given with `--set` (like a database password) end up in shell history and in the release record. Use a Secret created another way: see [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %}) or [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}).

## Registry login in Helm 4

`helm registry login` takes the **host only** (`registry.example.com`), never a scheme or a path. A script that passed a full URL breaks on Helm 4.

> **Key idea:** Install published charts from OCI with an explicit `--version`, read `helm show values` first, and vet who maintains the chart and its images before you trust it.
