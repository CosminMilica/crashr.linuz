---
title: "Hooks and waves"
order: 7
level: argo-cd
summary: "Control the order of a sync with phases (hooks) and sync waves, and clean up hook Jobs."
topics: ["hooks", "sync-wave", "PreSync", "PostSync"]
takeaways:
  - "A hook is a normal resource, usually a Job, with `argocd.argoproj.io/hook`; `PreSync` suits a migration."
  - "`hook-delete-policy: BeforeHookCreation` is the default; do not use `ttlSecondsAfterFinished` on a hook Job."
  - "`sync-wave` is a string integer, default `\"0\"`, lowest first; Argo CD waits for Healthy before the next wave."
  - "Sync order is phase, then wave, then kind, then name; pruning runs highest wave first."
  - "A resource with no health check counts as ready at once, and waves only order resources inside one Application."
---

Argo CD applies a whole folder at once, in a built-in order: namespaces first, then things like ServiceAccounts, Secrets and ConfigMaps, then Services, workloads, and Ingress last. That is often enough. When it is not (a database before the schema job, a migration before the new Deployment) you add **phases** and **waves**.

<figure class="flow" style="--w: 690px">
  <svg viewBox="-2 -2 690 145" role="img" aria-label="A sync runs PreSync hooks, then the Sync phase wave by wave, then PostSync hooks. Each step waits for the previous one to be healthy. If the sync fails, SyncFail hooks run.">
    <defs><marker id="g0707-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M148 21H234" marker-end="url(#g0707-arrow)" />
    <text class="edge-label" x="191" y="12">Healthy</text>
    <path class="edge" d="M444 21H530" marker-end="url(#g0707-arrow)" />
    <text class="edge-label" x="487" y="12">Healthy</text>
    <path class="edge" d="M339 41V101" marker-end="url(#g0707-arrow)" />
    <text class="edge-label" x="347" y="71" style="text-anchor:start">on failure</text>
    <g class="node node--proc"><rect x="1" y="1" width="147" height="40" rx="8" /><text x="74" y="21">PreSync hooks</text></g>
    <g class="node node--proc"><rect x="234" y="1" width="210" height="40" rx="8" /><text x="339" y="21">Sync: waves -1, 0, 1</text></g>
    <g class="node node--ok"><rect x="530" y="1" width="156" height="40" rx="8" /><text x="608" y="21">PostSync hooks</text></g>
    <g class="node node--call"><rect x="261" y="101" width="156" height="40" rx="8" /><text x="339" y="121">SyncFail hooks</text></g>
  </svg>
  <figcaption>Phases first, then waves inside the Sync phase</figcaption>
</figure>

## Phases: hooks

A hook is a normal resource (usually a `Job`) with the annotation `argocd.argoproj.io/hook`. It runs in the chosen phase of a sync instead of being a permanent part of the app.

| Hook | Runs | Typical use |
|---|---|---|
| `PreSync` | before anything is applied; a failure stops the sync | database migration, backup, check |
| `Sync` | together with the manifests | custom rollout steps |
| `PostSync` | after the app is applied and Healthy | smoke test, notification |
| `SyncFail` | when the sync failed | cleanup, alert |
| `Skip` | never applied | resource you manage by hand |
| `PreDelete`, `PostDelete` | when the whole Application is deleted | drain, remove external things |

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  generateName: notes-migrate-
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/acme/notes:1.4.2
          args: ["migrate", "up"]
```

| `hook-delete-policy` | The Job is removed |
|---|---|
| `BeforeHookCreation` | just before the next run creates it again (the default) |
| `HookSucceeded` | after it succeeded |
| `HookFailed` | after it failed |

Hooks do not run in a selective sync. Do not set `ttlSecondsAfterFinished` on a hook Job: Argo CD must still be able to read the result, so use the delete policy.

## Waves: order inside a phase

`argocd.argoproj.io/sync-wave` takes an integer in a string. The default is `"0"`, negatives are allowed, lowest first. Argo CD waits until every resource of a wave is **Healthy** before it starts the next, and pauses a couple of seconds between waves (set `ARGOCD_SYNC_WAVE_DELAY` to change it).

```yaml
# database, wave 0 (default)
metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "0"
---
# schema Job, only after the database is Healthy
metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "1"
```

The full order of a sync is: **phase, then wave, then kind, then name**. Waves also work in reverse for pruning: the highest wave is deleted first.

> **Note:** Health decides when a wave is done, so a resource with no health check (many custom resources) counts as ready at once. A Job that never finishes blocks the sync. For operators and CRDs use a wave plus a custom health check, and always give Jobs a `backoffLimit`.

Waves order resources **within one Application**. To order several Applications (for example an operator, then its instances), put the waves on the Application objects of a parent app (app of apps), see [multi-cluster]({{ site.baseurl }}{% link _gitops/08-04-multi-cluster.md %}).

> **Key idea:** hooks place a Job in a phase of the sync, waves order resources inside it by Health; use PreSync for migrations and a wave for "A must be ready before B".
