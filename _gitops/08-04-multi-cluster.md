---
title: "Multi-cluster"
order: 4
level: argo-advanced
summary: "Register clusters in Argo CD and stamp out one Application per cluster or folder with an ApplicationSet."
topics: ["ApplicationSet", "generators", "multi-cluster"]
takeaways:
  - "Register clusters as Secrets labelled `argocd.argoproj.io/secret-type: cluster`; your own labels become selectors."
  - "An `ApplicationSet` renders one Application per row its generators produce."
  - "Use `goTemplate: true`; the older double-brace `cluster` style is legacy mode."
  - "`matrix` combines generators, so two folders on three clusters give six Applications."
  - "Deleting an ApplicationSet deletes the Applications it generated."
---

## Two steps

1. **Register** the target clusters with Argo CD.
2. **Generate** the Applications with an `ApplicationSet` instead of writing each by hand.

The ApplicationSet controller is built into Argo CD 3.x. You install nothing extra.

## Registering a cluster

`argocd cluster add CONTEXT` is the quick way. The declarative way is a Secret in the `argocd` namespace with the label `argocd.argoproj.io/secret-type: cluster`:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: prod-eu
  namespace: argocd
  labels:
    argocd.argoproj.io/secret-type: cluster
    env: prod
type: Opaque
stringData:
  name: prod-eu
  server: https://prod-eu.example.com
  config: |
    { "bearerToken": "<token>", "tlsClientConfig": { "insecure": false, "caData": "<base64 CA>" } }
```

Your own labels (`env: prod`) become selectors later. This Secret holds a credential: protect it like any other ([Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}), [External Secrets]({{ site.baseurl }}{% link _gitops/08-02-external-secrets.md %})). The cluster where Argo CD runs is always there as `https://kubernetes.default.svc`.

## One template, many Applications

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 226" role="img" aria-label="Two generators on the left, cluster Secrets and Git folders, feed one ApplicationSet in the middle. The ApplicationSet renders its template into three Applications on the right: staging, prod-eu and prod-us, each pointing at its own cluster.">
    <defs><marker id="g0804-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 66H241V101H281" marker-end="url(#g0804-arrow)" />
    <path class="edge" d="M201 156H241V121H281" marker-end="url(#g0804-arrow)" />
    <path class="edge" d="M481 111H521V21H561" marker-end="url(#g0804-arrow)" />
    <path class="edge" d="M481 111H561" marker-end="url(#g0804-arrow)" />
    <path class="edge" d="M481 111H521V201H561" marker-end="url(#g0804-arrow)" />
    <g class="node node--muted"><rect x="1" y="46" width="200" height="40" rx="8" /><text x="101" y="66">cluster Secrets</text></g>
    <g class="node node--muted"><rect x="1" y="136" width="200" height="40" rx="8" /><text x="101" y="156">Git folders</text></g>
    <g class="node node--proc"><rect x="281" y="91" width="200" height="40" rx="8" /><text x="381" y="111">ApplicationSet</text></g>
    <g class="node node--ok"><rect x="561" y="1" width="200" height="40" rx="8" /><text x="661" y="21">app-staging</text></g>
    <g class="node node--ok"><rect x="561" y="91" width="200" height="40" rx="8" /><text x="661" y="111">app-prod-eu</text></g>
    <g class="node node--ok"><rect x="561" y="181" width="200" height="40" rx="8" /><text x="661" y="201">app-prod-us</text></g>
  </svg>
  <figcaption>Generators produce parameters, the template turns each set of parameters into one Application</figcaption>
</figure>

Each generator yields rows of parameters. The template is an `Application` with holes; one Application is rendered per row.

{% raw %}
```yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: shop
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - clusters:
        selector:
          matchLabels:
            env: prod
  template:
    metadata:
      name: 'shop-{{.name}}'
    spec:
      project: default
      source:
        repoURL: https://git.example.com/acme/shop-config.git
        targetRevision: main
        path: overlays/prod
      destination:
        server: '{{.server}}'
        namespace: shop
      syncPolicy:
        syncOptions: [CreateNamespace=true]
```
{% endraw %}

Add a cluster Secret labeled `env: prod` and an Application appears. Remove it and the Application goes. Use `goTemplate: true`: the book's older `{% raw %}{{cluster}}{% endraw %}` style is the legacy mode.

## The generators you will use

| Generator | Rows come from | Typical use |
|---|---|---|
| `list` | a fixed list in the YAML | two or three known targets |
| `clusters` | cluster Secrets (filter with labels) | same app on every cluster |
| `git` directories | folders of a repo | one app per folder, or per environment |
| `git` files | JSON or YAML files in a repo | per-app config files |
| `matrix` | combines two generators | every app folder on every cluster |
| `merge` | merges generators by a key | defaults plus per-cluster overrides |
| `pullRequest` | open pull requests | [preview environments]({{ site.baseurl }}{% link _gitops/08-05-pr-environments.md %}) |

There are more (SCM provider, cluster decision resource); see the [generator docs](https://argo-cd.readthedocs.io/en/stable/operator-manual/applicationset/Generators-Cluster/).

## Matrix: apps times clusters

{% raw %}
```yaml
  generators:
    - matrix:
        generators:
          - git:
              repoURL: https://git.example.com/acme/platform.git
              revision: main
              directories:
                - path: addons/*
          - clusters:
              selector:
                matchLabels:
                  env: prod
  template:
    metadata:
      name: '{{.path.basename}}-{{.name}}'
    spec:
      project: default
      source:
        repoURL: https://git.example.com/acme/platform.git
        targetRevision: main
        path: '{{.path.path}}'
      destination:
        server: '{{.server}}'
        namespace: '{{.path.basename}}'
```
{% endraw %}

Two folders and three clusters give six Applications. If both child generators are `git`, set `pathParamPrefix` on at least one to avoid name clashes.

> **Note:** Deleting an ApplicationSet deletes the Applications it generated. Whether their cluster resources go too depends on the template. Read the docs on application pruning and resource deletion before production use.

Flux has no ApplicationSet; its answer is a fleet repository with one Kustomization per cluster ([multi-tenancy and fleets]({{ site.baseurl }}{% link _gitops/10-04-multi-tenancy.md %})).

> **Key idea:** Register clusters as labeled Secrets and let an ApplicationSet generate one Application per cluster, folder or both, so adding a target is adding data, not copying YAML.
