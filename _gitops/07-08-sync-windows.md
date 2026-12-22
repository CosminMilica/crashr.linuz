---
title: "Sync windows"
order: 8
level: argo-cd
summary: "Allow or deny syncs on a schedule with AppProject sync windows."
topics: ["sync windows", "AppProject", "cron", "manualSync"]
takeaways:
  - "Sync windows are allow or deny time rules on an AppProject, with a cron `schedule` and a `duration`."
  - "With no matching window syncs are always allowed; if allow and deny are both active, deny wins."
  - "`manualSync: true` keeps a human break-glass path during a deny window."
  - "`syncOverrun: true` lets a sync that started in time finish after the window closes."
  - "Windows block syncs, not Git changes or `kubectl`, and the app just turns OutOfSync."
---

Auto sync is great until a deploy lands at 17:55 on a Friday. **Sync windows** are time rules on an **AppProject** that allow or block syncs, whether manual or automatic.

<figure class="flow" style="--w: 637px">
  <svg viewBox="-2 -2 637 225" role="img" aria-label="A sync request is blocked if a deny window is active. Otherwise it runs if there is no allow window for the app or an allow window is active, and is blocked if allow windows exist but none is active.">
    <defs><marker id="g0708-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M157 21H248" marker-end="url(#g0708-arrow)" />
    <path class="edge" d="M449 21H540" marker-end="url(#g0708-arrow)" />
    <text class="edge-label" x="494" y="12">yes</text>
    <path class="edge" d="M348 41V91" marker-end="url(#g0708-arrow)" />
    <text class="edge-label" x="356" y="66" style="text-anchor:start">no</text>
    <path class="edge" d="M476 111H540" marker-end="url(#g0708-arrow)" />
    <text class="edge-label" x="508" y="102">no</text>
    <path class="edge" d="M348 131V181" marker-end="url(#g0708-arrow)" />
    <text class="edge-label" x="356" y="156" style="text-anchor:start">yes</text>
    <g class="node node--muted"><rect x="1" y="1" width="156" height="40" rx="8" /><text x="79" y="21">sync requested</text></g>
    <g class="node node--proc"><rect x="248" y="1" width="201" height="40" rx="8" /><text x="348" y="21">deny window active?</text></g>
    <g class="node node--call"><rect x="540" y="1" width="93" height="40" rx="8" /><text x="586" y="21">blocked</text></g>
    <g class="node node--proc"><rect x="221" y="91" width="255" height="40" rx="8" /><text x="348" y="111">allowed by allow windows?</text></g>
    <g class="node node--call"><rect x="540" y="91" width="93" height="40" rx="8" /><text x="586" y="111">blocked</text></g>
    <g class="node node--ok"><rect x="293" y="181" width="111" height="40" rx="8" /><text x="348" y="201">sync runs</text></g>
  </svg>
  <figcaption>Deny beats allow; with no matching window everything is allowed</figcaption>
</figure>

## Rules

| Rule | Effect |
|---|---|
| No window matches an app | syncs are always allowed |
| An `allow` window matches | syncs run only while an allow window is active |
| A `deny` window matches and is active | syncs are blocked |
| Allow and deny are both active | **deny wins** |

A window has a `kind`, a cron `schedule`, a `duration`, an optional `timeZone` (UTC by default) and a selector: `applications`, `namespaces` or `clusters` (globs allowed). If you give several selectors they are ORed, unless the window sets `useAndOperator: true`.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: AppProject
metadata:
  name: shop
  namespace: argocd
spec:
  sourceRepos: ["https://git.example.com/acme/*"]
  destinations:
    - server: https://kubernetes.default.svc
      namespace: "*"
  syncWindows:
    - kind: deny
      schedule: "0 16 * * 5"
      duration: 64h
      timeZone: "Europe/Berlin"
      applications: ["*-prod"]
      manualSync: true
    - kind: allow
      schedule: "0 8 * * 1-4"
      duration: 8h
      namespaces: ["staging"]
      syncOverrun: true
```

The first window freezes production from Friday 16:00 until Monday 08:00 but lets a person sync by hand (`manualSync: true`), which is your break-glass path. The second lets staging sync during working hours only, and lets a sync that started in time finish after the window closes (`syncOverrun`).

## Work with them

| Task | Command |
|---|---|
| List the windows | `argocd proj windows list shop` |
| Add one | `argocd proj windows add shop --kind deny --schedule "0 16 * * 5" --duration 64h --applications "*-prod"` |
| Allow manual sync in a window | `argocd proj windows enable-manual-sync shop 0` |
| See why an app is blocked | `argocd app get notes-prod` (field `SyncWindow`) |

The UI shows a red badge for denied, orange for "manual only", green for allowed.

> **Note:** windows stop **syncs**, not Git changes: the app turns OutOfSync and waits. They do not stop a rollout already running, and they do not stop other tools (a person with `kubectl`). Keep a way to ship a hotfix, and if you manage projects as code, a window is itself a Git change that needs a review.

> **Key idea:** sync windows are an AppProject schedule of allow and deny rules; deny always wins, and `manualSync` keeps a human override for emergencies.
