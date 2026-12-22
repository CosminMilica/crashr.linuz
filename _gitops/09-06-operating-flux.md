---
title: "Operating Flux"
order: 6
level: flux-basics
summary: "The daily flux commands: get, events, trace, tree, reconcile, suspend, resume, diff and check."
topics: ["flux CLI", "reconcile", "suspend", "troubleshooting"]
takeaways:
  - "Read with `flux get`, `events`, `tree` and `trace`; act with `reconcile`, `suspend` and `resume`."
  - "`flux reconcile kustomization shop --with-source` fetches first, then applies."
  - "A suspended object stops applying and healing, so find forgotten ones with `flux get ks -A`."
  - "`flux diff kustomization` exits 0 for no difference and 1 when it finds some, so it fits a PR check."
  - "To debug: `flux get ks -A --status-selector ready=false`, then `flux events --for`, then fix in Git and reconcile."
---

## Look, then act

Most Flux work is reading status. Four commands answer the usual questions; a fifth makes Flux act now.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 48" role="img" aria-label="A debugging ladder of four commands. flux get shows what is not Ready. flux events shows why. flux trace or flux tree shows where it comes from. flux reconcile runs it again.">
    <defs><marker id="g0906-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 22H161" marker-end="url(#g0906-arrow)" />
    <path class="edge" d="M291 22H351" marker-end="url(#g0906-arrow)" />
    <path class="edge" d="M531 22H591" marker-end="url(#g0906-arrow)" />
    <text class="edge-label" x="131" y="10">what</text>
    <text class="edge-label" x="321" y="10">why</text>
    <text class="edge-label" x="561" y="10">fix</text>
    <g class="node node--proc"><rect x="1" y="2" width="100" height="40" rx="8" /><text x="51" y="22">flux get</text></g>
    <g class="node node--proc"><rect x="161" y="2" width="130" height="40" rx="8" /><text x="226" y="22">flux events</text></g>
    <g class="node node--proc"><rect x="351" y="2" width="180" height="40" rx="8" /><text x="441" y="22">flux trace / tree</text></g>
    <g class="node node--ok"><rect x="591" y="2" width="160" height="40" rx="8" /><text x="671" y="22">flux reconcile</text></g>
  </svg>
  <figcaption>Status first, then events, then origin, then a manual run</figcaption>
</figure>

All commands below are written for you to run on your own cluster; none was run while writing this module. The namespace defaults to `flux-system`; use `-n NS` or `-A` for others.

## Read

| Command | Use |
|---|---|
| `flux get kustomizations` (also `ks`, `hr`, `gitrepo`, `all`) | list status; `-A` all namespaces, `-w` watch, `--status-selector ready=false` only broken ones |
| `flux get hr/podinfo` | one object, kubectl-style `TYPE/NAME` |
| `flux events --for Kustomization/shop` | Kubernetes events of Flux objects; `--types warning`, `-w` to stream, `-A` all |
| `flux tree kustomization flux-system` | everything one Kustomization manages; `--compact` shows only Flux objects |
| `flux trace -n shop deployment web` | for any live object: which source and revision it came from and the last reconcile status |

`flux events`, `trace` and `tree` are labeled **preview** in the docs, so their output can change between versions.

## Act

| Command | Effect |
|---|---|
| `flux reconcile kustomization shop` | run now, wait for the result |
| `flux reconcile kustomization shop --with-source` | fetch the source first, then apply |
| `flux reconcile source git shop` | only fetch |
| `flux reconcile helmrelease shop --force` | one-off install or upgrade; `--reset` clears the failure count |
| `flux suspend kustomization shop` | stop reconciling (also `--all` for a namespace) |
| `flux resume kustomization shop` | start again; `--wait` goes one by one |

Suspend is the supported way to pause Flux while you debug live; without it Flux reverts your manual changes at the next interval. It is the counterpart of turning off [auto-sync]({{ site.baseurl }}{% link _gitops/07-02-auto-sync.md %}) in Argo CD. Suspending is stored in `spec.suspend`, so a suspended object is visible in `flux get`, and a plain `git push` of `suspend: true` does the same through GitOps.

> **Note:** a suspended Kustomization also stops applying new revisions and **drift correction**. Do not leave things suspended and forget them; look for them with `flux get ks -A`.

## Preview a change

```bash
flux diff kustomization shop --path ./deploy/production
```

It builds the local directory, makes a server-side dry-run against the cluster and prints the difference. Exit code 0 means no difference, 1 means differences found, above 1 means the diff failed, so it fits a CI job on pull requests. Options such as `--kustomization-file`, `--ignore-paths` and `--recursive` are in `flux diff kustomization --help`.

## Check the installation

```bash
flux check --pre   # before bootstrap: local setup and cluster prerequisites
flux check         # after bootstrap: are the controllers healthy
```

`flux check` talks to the cluster named in your kubeconfig, so it is something you run yourself against the right context. It cannot be used as an offline syntax test of your manifests. For that, render with Kustomize and `flux diff`.

## Typical problem, three commands

1. `flux get ks -A --status-selector ready=false` finds the broken object.
2. `flux events --for Kustomization/shop` shows the message, for example a failed health check or a missing Secret.
3. Fix it in Git, then `flux reconcile ks shop --with-source` instead of waiting.

> **Key idea:** read with `get`, `events`, `tree` and `trace`; act with `reconcile`, `suspend` and `resume`; and remember that a suspended object is not updated or healed until you resume it.
