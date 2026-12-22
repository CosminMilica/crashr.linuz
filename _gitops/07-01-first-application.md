---
title: "First application"
order: 1
level: argo-cd
summary: "Install Argo CD, describe one app in an Application resource and sync it from Git to the cluster."
topics: ["Argo CD", "Application", "install", "sync"]
takeaways:
  - "An `Application` links one source (repo, revision, path) to one destination (cluster, namespace)."
  - "Install with `kubectl apply --server-side` because some Argo CD CRDs are too big for client-side apply."
  - "Sync status asks if live matches Git; health asks if the resources work."
  - "Without `automated`, the app stays OutOfSync until you run `argocd app sync`."
  - "Cascade delete needs the `resources-finalizer.argocd.argoproj.io` finalizer on the Application."
---

Argo CD is a controller that lives in your cluster and keeps it equal to a Git repository. You tell it what to watch with one resource: the **Application**. This module installs Argo CD (the 3.x line in late 2026) and deploys a first app.

<figure class="flow" style="--w: 727px">
  <svg viewBox="-2 -2 727 85" role="img" aria-label="Argo CD loop. The repo-server clones the Git repository and renders manifests, the application controller compares them with the live state it watches in the cluster and applies the difference.">
    <defs><marker id="g0701-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M103 21H173" marker-end="url(#g0701-arrow)" />
    <text class="edge-label" x="138" y="12">clone</text>
    <path class="edge" d="M302 21H404" marker-end="url(#g0701-arrow)" />
    <text class="edge-label" x="353" y="12">manifests</text>
    <path class="edge" d="M560 21H630" marker-end="url(#g0701-arrow)" />
    <text class="edge-label" x="595" y="12">apply</text>
    <path class="edge" d="M676 41V63H482V41" marker-end="url(#g0701-arrow)" />
    <text class="edge-label" x="579" y="79">watch live state</text>
    <g class="node node--muted"><rect x="1" y="1" width="102" height="40" rx="8" /><text x="52" y="21">Git repo</text></g>
    <g class="node node--proc"><rect x="173" y="1" width="129" height="40" rx="8" /><text x="237" y="21">repo-server</text></g>
    <g class="node node--proc"><rect x="404" y="1" width="156" height="40" rx="8" /><text x="482" y="21">app-controller</text></g>
    <g class="node node--ok"><rect x="630" y="1" width="93" height="40" rx="8" /><text x="676" y="21">cluster</text></g>
  </svg>
  <figcaption>The repo-server renders Git, the controller compares it with the cluster and applies the difference</figcaption>
</figure>

## Install

Argo CD runs in its own namespace. The `stable` manifest installs the full set of components (API server, repo server, application controller, Redis, Dex and more).

```bash
kubectl create namespace argocd
kubectl apply -n argocd --server-side --force-conflicts \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd rollout status deploy/argocd-server
```

> **Note:** server-side apply is needed because some Argo CD CRDs are too big for the client-side annotation. For production use a pinned version tag instead of `stable`, or the Helm chart or the Kustomize install (see the [Kustomize]({{ site.baseurl }}{% link _gitops/04-01-kustomize-basics.md %}) and [Helm]({{ site.baseurl }}{% link _gitops/05-01-charts.md %}) sections).

## Log in

| Step | Command |
|---|---|
| Reach the UI and API | `kubectl -n argocd port-forward svc/argocd-server 8080:443` |
| Read the first admin password | `argocd admin initial-password -n argocd` |
| Log in with the CLI | `argocd login localhost:8080 --username admin --insecure` |
| Change it, then delete the bootstrap secret | `argocd account update-password`, then `kubectl -n argocd delete secret argocd-initial-admin-secret` |

Use `--insecure` only against a local port-forward with a self-signed certificate. For real clusters put an Ingress with TLS in front and set up SSO.

## The Application resource

An Application links **one source** (repo, revision, path) to **one destination** (cluster, namespace). It lives in the `argocd` namespace.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: notes
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://git.example.com/acme/deploy.git
    targetRevision: main
    path: apps/notes
  destination:
    server: https://kubernetes.default.svc
    namespace: notes
  syncPolicy:
    syncOptions:
      - CreateNamespace=true
```

| Field | Meaning |
|---|---|
| `project` | the AppProject that limits repos, clusters and namespaces (`default` allows everything) |
| `source.path` | folder with plain YAML, a Kustomize base or a Helm chart: Argo CD detects which |
| `targetRevision` | branch, tag or commit; a branch means "follow it" |
| `destination.server` | `https://kubernetes.default.svc` is the cluster Argo CD runs in |
| `CreateNamespace=true` | let Argo CD create the namespace |

## Apply and sync

```bash
kubectl apply -f notes-app.yaml
argocd app list
argocd app diff notes
argocd app sync notes
argocd app get notes
```

Without an `automated` policy the app shows **OutOfSync** until you sync by hand. Two statuses matter:

| Status | Question it answers | Values |
|---|---|---|
| Sync | does live match Git? | `Synced`, `OutOfSync` |
| Health | do the resources work? | `Healthy`, `Progressing`, `Degraded`, `Missing` |

Deleting the Application with `argocd app delete notes` also removes the resources it created (cascade) when the finalizer `resources-finalizer.argocd.argoproj.io` is set on it. Without the finalizer only the Application goes away.

> **Note:** Argo CD 3.0 made annotation-based resource tracking the default (the tracking ID moved from a label to an annotation) and removed the old repository settings inside `argocd-cm`. Fresh installs need nothing; if you upgrade from 2.x, read the 2.14 to 3.0 upgrade guide first.

> **Key idea:** an Application is the unit of GitOps in Argo CD: one Git source, one destination, and two statuses (sync and health) that tell you if the cluster matches Git and works.
