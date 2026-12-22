---
title: "Auto sync"
order: 2
level: argo-cd
summary: "Let Argo CD apply every Git change by itself, and choose prune, self-heal and retry."
topics: ["syncPolicy", "prune", "selfHeal", "ignoreDifferences"]
takeaways:
  - "`automated` applies new commits; `selfHeal` reverts manual edits and `prune` deletes what Git dropped."
  - "`prune` is off by default because a wrong path or branch rename can look like everything was removed."
  - "Protect single resources with `Prune=false` or `Delete=false` sync options."
  - "`ignoreDifferences` skips fields other controllers own, such as autoscaled `/spec/replicas`; add `RespectIgnoreDifferences=true`."
  - "A bad merge to `main` deploys within minutes, so protect the branch."
---

By default Argo CD only **shows** drift and waits for a human to press Sync. The `automated` sync policy removes that human. Each part of it is a separate switch, because each one is a risk.

<figure class="flow" style="--w: 621px">
  <svg viewBox="-2 -2 621 155" role="img" aria-label="Two things trigger an automated sync. A commit in Git always does. A manual edit in the cluster does only when selfHeal is true. Both end in the Synced state.">
    <defs><marker id="g0702-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M188 21H307" marker-end="url(#g0702-arrow)" />
    <text class="edge-label" x="247" y="12">always</text>
    <path class="edge" d="M229 131H385V41" marker-end="url(#g0702-arrow)" />
    <text class="edge-label" x="307" y="122">selfHeal: true</text>
    <path class="edge" d="M463 21H527" marker-end="url(#g0702-arrow)" />
    <g class="node node--muted"><rect x="41" y="1" width="147" height="40" rx="8" /><text x="114" y="21">commit in Git</text></g>
    <g class="node node--call"><rect x="1" y="111" width="228" height="40" rx="8" /><text x="115" y="131">manual edit in cluster</text></g>
    <g class="node node--proc"><rect x="307" y="1" width="156" height="40" rx="8" /><text x="385" y="21">automated sync</text></g>
    <g class="node node--ok"><rect x="527" y="1" width="90" height="40" rx="8" /><text x="572" y="21">Synced</text></g>
  </svg>
  <figcaption>A commit always triggers a sync; a manual edit only does with selfHeal</figcaption>
</figure>

## The policy

```yaml
spec:
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    retry:
      limit: 5
      backoff:
        duration: 10s
        factor: 2
        maxDuration: 3m
```

| Switch | Default | When on |
|---|---|---|
| `automated: {}` | off | a new commit in Git is applied without a click |
| `prune` | false | a resource deleted from Git is deleted from the cluster |
| `selfHeal` | false | a manual change in the cluster is reverted to Git |
| `allowEmpty` | false | an app that renders to zero resources is allowed (otherwise the sync is refused, which protects you from an empty path) |
| `retry` | none | a failed sync is retried with exponential backoff |
| `enabled: false` | | pause automation but keep the other fields in the file |

Without `selfHeal`, a `kubectl edit` makes the app OutOfSync but nothing is reverted. With it, Argo CD undoes the edit within seconds (the default self-heal delay is a few seconds and has a backoff).

## Why prune is off by default

Pruning deletes things. A wrong path or a branch rename can make Argo CD think everything was removed from Git. You can protect single resources with an annotation:

| Protection | Where |
|---|---|
| `argocd.argoproj.io/sync-options: Prune=false` | on a resource: never prune it |
| `argocd.argoproj.io/sync-options: Delete=false` | on a resource: keep it when the app is deleted |
| `PruneLast=true` in `syncOptions` | prune after everything else is healthy |

## Ignore fields someone else owns

Some fields are changed on purpose by other controllers, for example `spec.replicas` under an autoscaler. Tell Argo CD not to count them as drift:

```yaml
spec:
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec/replicas
  syncPolicy:
    syncOptions:
      - RespectIgnoreDifferences=true
```

`jsonPointers`, `jqPathExpressions` and `managedFieldsManagers` select the fields. Without `RespectIgnoreDifferences=true` the field is hidden from the diff but a real sync can still overwrite it. Since Argo CD 3.0, ignored fields also do not trigger a refresh when only they change.

> **Note:** auto sync follows **Git**, not your intent. A bad merge to `main` is deployed within minutes. Protect the branch with reviews, and start with `prune` and `selfHeal` off for important apps. Applications created by an ApplicationSet must be switched off in the template, not on the generated Application (the controller reverts the edit).

> **Key idea:** `automated` turns Git into the only way to change the cluster; add `selfHeal` to revert manual edits and `prune` to remove what Git dropped, and use `ignoreDifferences` for fields other controllers own.
