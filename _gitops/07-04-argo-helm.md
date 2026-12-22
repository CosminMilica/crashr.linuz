---
title: "Helm apps"
order: 4
level: argo-cd
summary: "Deploy a chart from Git, from a chart repository or from OCI, with values kept in Git."
topics: ["Helm", "values", "multiple sources", "OCI"]
takeaways:
  - "Argo CD runs `helm template` and applies the result; there is no Helm release and `helm ls` shows nothing."
  - "A Git chart uses `path`; a repository or OCI chart uses `chart` and `targetRevision` as the version."
  - "Pin an exact chart version, because a range like `2.*` changes the cluster without a commit."
  - "Values precedence: `valueFiles`, then `values`, then `parameters`; the last file wins."
  - "Use `sources` with `ref` and `$name/` to keep a third-party chart and your own values apart."
---

Argo CD renders charts, it does not install them. For Helm sources it runs `helm template` in the repo server and applies the result like any other manifest. Chart basics are in the [Helm section]({{ site.baseurl }}{% link _gitops/05-01-charts.md %}).

<figure class="flow" style="--w: 650px">
  <svg viewBox="-2 -2 650 155" role="img" aria-label="A chart from a chart repository or OCI registry and a values file from a Git repository both go into helm template, run by Argo CD, and the result is applied to the cluster.">
    <defs><marker id="g0704-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M193 21H336" marker-end="url(#g0704-arrow)" />
    <text class="edge-label" x="264" y="12">chart version</text>
    <path class="edge" d="M202 131H409V41" marker-end="url(#g0704-arrow)" />
    <text class="edge-label" x="305" y="122">valueFiles</text>
    <path class="edge" d="M483 21H553" marker-end="url(#g0704-arrow)" />
    <text class="edge-label" x="518" y="12">apply</text>
    <g class="node node--muted"><rect x="10" y="1" width="183" height="40" rx="8" /><text x="101" y="21">chart repo or OCI</text></g>
    <g class="node node--muted"><rect x="1" y="111" width="201" height="40" rx="8" /><text x="101" y="131">values in Git (ref)</text></g>
    <g class="node node--proc"><rect x="336" y="1" width="147" height="40" rx="8" /><text x="409" y="21">helm template</text></g>
    <g class="node node--ok"><rect x="553" y="1" width="93" height="40" rx="8" /><text x="599" y="21">cluster</text></g>
  </svg>
  <figcaption>Argo CD renders the chart itself and applies plain manifests, there is no Helm release</figcaption>
</figure>

## Three kinds of chart source

```yaml
# 1. chart inside a Git repo
source:
  repoURL: https://git.example.com/acme/deploy.git
  targetRevision: main
  path: charts/notes
  helm:
    releaseName: notes
    valueFiles: [values-prod.yaml]

# 2. chart from a chart repository (note: chart, not path)
source:
  repoURL: https://charts.example.com
  chart: notes
  targetRevision: 2.3.1

# 3. chart from an OCI registry (no oci:// prefix in repoURL)
source:
  repoURL: registry.example.com/charts
  chart: notes
  targetRevision: 2.3.1
```

For a chart in a repository, `targetRevision` is the chart **version**. Use an exact version; a range such as `2.*` changes your cluster without a commit. The OCI format is explained in [OCI artifacts]({{ site.baseurl }}{% link _gitops/10-05-oci-artifacts.md %}).

## Values

| Where | How | Lives in Git? |
|---|---|---|
| Files in the repo | `helm.valueFiles` | yes |
| Inline | `helm.valuesObject` (structured YAML) or `helm.values` (a string) | yes, if the Application is in Git |
| Single keys | `helm.parameters` (`--set`) | only with the Application |
| `argocd app set -p k=v` | writes into the Application | no |

Later sources win: `valueFiles`, then `values`/`valuesObject`, then `parameters`. File order matters too, the last file wins.

## Chart from one place, values from another

A shared chart plus your own values is the classic case for the `sources` list. A source with `ref` is only a named handle; `$name/` in `valueFiles` points at its root.

```yaml
spec:
  sources:
    - repoURL: https://charts.example.com
      chart: notes
      targetRevision: 2.3.1
      helm:
        valueFiles:
          - $cfg/envs/prod/notes.yaml
    - repoURL: https://git.example.com/acme/deploy.git
      targetRevision: main
      ref: cfg
```

When `sources` is present, the singular `source` is ignored. Do not stack more than two or three sources: if you need more, you want an ApplicationSet or an app of apps (see [multi-cluster]({{ site.baseurl }}{% link _gitops/08-04-multi-cluster.md %})).

> **Note:** three Helm-specific surprises. (1) There is no Helm release: `helm ls` shows nothing, and Argo CD maps Helm hooks to its own hooks. (2) The bundled Helm moved to 4.x in Argo CD 3.5, and charts can render slightly differently: after the upgrade some apps may turn OutOfSync once, until the first sync. (3) Public Bitnami charts and images changed in 2025 (free images moved to a legacy registry): pick another chart or pin carefully and check the current status.

> **Key idea:** Argo CD runs `helm template`, so the chart version and the values files in Git are the whole release; use `sources` with `ref` to keep a third-party chart and your own values apart.
