---
title: "Upgrades and values"
order: 3
level: helm
summary: "Change the image tag with values, upgrade, read the history, roll back, and know what changed in Helm 4."
topics: ["helm upgrade", "rollback", "values files", "appVersion"]
takeaways:
  - "`helm install` creates a release; each `upgrade` or `rollback` adds a revision you can go back to."
  - "Upgrade by changing a value, then `helm upgrade`, `helm history` and `helm rollback demo 1`."
  - "Prefer values files in Git over `--set`, which leaves no trace."
  - "`version` changes with the chart, `appVersion` with the software; an empty image tag falls back to `appVersion`."
  - "Helm 4 renames `--atomic` to `--rollback-on-failure` and `--force` to `--force-replace`."
---

## Releases and revisions

Every `helm install` creates a **release**. Every `helm upgrade` or `helm rollback` adds a **revision** to it. Helm keeps the old revisions, so you can go back.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 84" role="img" aria-label="Revision 1 with tag 1.0.0 is upgraded to revision 2 with tag 1.1.0. A rollback to revision 1 creates revision 3, which again runs tag 1.0.0 and is the deployed one.">
    <defs><marker id="g0503-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 50H281" marker-end="url(#g0503-arrow)" />
    <path class="edge" d="M461 50H561" marker-end="url(#g0503-arrow)" />
    <text class="edge-label" x="231" y="35">upgrade</text>
    <text class="edge-label" x="511" y="35">rollback</text>
    <g class="node node--muted"><rect x="1" y="30" width="180" height="40" rx="8" /><text x="91" y="50">rev 1 · tag 1.0.0</text></g>
    <g class="node node--muted"><rect x="281" y="30" width="180" height="40" rx="8" /><text x="371" y="50">rev 2 · tag 1.1.0</text></g>
    <g class="node node--ok"><rect x="561" y="30" width="180" height="40" rx="8" /><text x="651" y="50">rev 3 · tag 1.0.0</text></g>
  </svg>
  <figcaption>A rollback is a new revision that copies an old one: history only grows</figcaption>
</figure>

## Upgrade by changing values

Do not edit the template to change the version. Edit the value:

```yaml
# values.yaml
image:
  repository: registry.example.com/demo/hello-web
  tag: "1.1.0"
```

```bash
helm upgrade demo ./hello-web
helm history demo
helm rollback demo 1
```

`helm history` prints one row per revision: number, time, status (`deployed`, `superseded`, `failed`), chart version, app version and a description.

## Three ways to override values

| Way | Use it for | Example |
|---|---|---|
| `--set key=value` | A quick single value, or a pipeline step | `--set image.tag=1.1.0` |
| `-f file.yaml` | A full set per environment. Repeat `-f` to layer files | `-f values-prod.yaml` |
| `values.yaml` in the chart | Safe defaults | edited in Git |

Order of precedence, lowest to highest: chart `values.yaml`, then each `-f` file in order, then `--set`. In GitOps the winning choice is **values files in Git**: a `--set` typed in a terminal leaves no trace. A controller such as [Argo CD]({{ site.baseurl }}{% link _gitops/07-04-argo-helm.md %}) takes the same files from the repository.

## Two version numbers

| Field | Changes when | Example |
|---|---|---|
| `version` | The chart (templates, defaults) changes | `0.2.0` |
| `appVersion` | The software inside changes | `"1.1.0"` |

They move independently. If the image tag in `values.yaml` is empty, the template falls back to `appVersion` (the {% raw %}`default .Chart.AppVersion`{% endraw %} pattern from [the first module]({{ site.baseurl }}{% link _gitops/05-01-charts.md %})). Whichever you choose, pick one place to bump the tag and say so in the repository docs.

## What changed in Helm 4

Read from helm.sh/docs/overview (Helm 4 overview):

| Change | What you do |
|---|---|
| `--atomic` renamed `--rollback-on-failure` | Old name still works but warns. Update scripts |
| `--force` renamed `--force-replace` | Same: old name warns |
| New installs use server-side apply by default | Upgrades follow the method the release used before, so releases created by Helm 3 keep client-side apply. Set `--server-side` to choose explicitly |
| Post-renderers are plugins | You pass a plugin name, not an executable path |
| Multi-document values | One values file can hold several YAML documents |

> **Note:** The command names in this course (`install`, `upgrade`, `rollback`, `history`) are the same in Helm 3 and 4. Check the overview page before upgrading CI images: automation that uses the renamed flags, or an executable post-renderer, needs edits.

> **Key idea:** Upgrade by changing values in Git and running `helm upgrade`; every change is a revision you can read with `history` and undo with `rollback`.
