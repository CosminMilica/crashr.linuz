---
title: "HelmReleases"
order: 5
level: flux-basics
summary: "HelmRelease declares a Helm release: where the chart comes from, values, drift detection and what to do when an upgrade fails."
topics: ["HelmRelease", "chartRef", "remediation", "drift detection"]
takeaways:
  - "A `HelmRelease` is a real Helm release run by helm-controller, with Helm's release history, unlike Argo CD's `helm template`."
  - "Name the chart with `chart.spec` or `chartRef`, never both; the docs recommend `OCIRepository` plus `chartRef` for production."
  - "`values` is inline and `valuesFrom` merges ConfigMaps and Secrets, with inline values winning."
  - "Failed actions are left alone unless you set remediation `retries` or `RetryOnFailure`."
  - "`driftDetection` mode `enabled` re-applies edits and `warn` only reports; renaming `releaseName` uninstalls the old release first."
---

## A release as a Kubernetes object

`HelmRelease` (`helm.toolkit.fluxcd.io/v2`) lets helm-controller run the Helm actions (install, upgrade, test, rollback, uninstall) for you. You never run `helm install`; you commit the object. For the Helm side, see [Charts]({{ site.baseurl }}{% link _gitops/05-01-charts.md %}); for the Argo CD view, [Helm integration]({{ site.baseurl }}{% link _gitops/07-04-argo-helm.md %}). One difference: Argo CD renders the chart with `helm template` and applies the YAML, while Flux runs a real Helm release and keeps Helm's release history.

## Where the chart comes from

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 168" role="img" aria-label="The HelmRelease points to a chart source, an OCIRepository or a HelmChart. The artifact goes to helm-controller, which installs or upgrades. If the action passes, the release is Ready. If it fails, the controller retries or undoes the change.">
    <defs><marker id="g0905-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H211" marker-end="url(#g0905-arrow)" />
    <path class="edge" d="M461 40H541" marker-end="url(#g0905-arrow)" />
    <path class="edge" d="M565 60V120" marker-end="url(#g0905-arrow)" />
    <path class="edge" d="M715 60V120" marker-end="url(#g0905-arrow)" />
    <text class="edge-label" x="166" y="28">uses</text>
    <text class="edge-label" x="501" y="28">chart</text>
    <text class="edge-label" x="595" y="90">pass</text>
    <text class="edge-label" x="738" y="90">fail</text>
    <g class="node node--muted"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">HelmRelease</text></g>
    <g class="node node--proc"><rect x="211" y="20" width="250" height="40" rx="8" /><text x="336" y="40">OCIRepository / HelmChart</text></g>
    <g class="node node--proc"><rect x="541" y="20" width="198" height="40" rx="8" /><text x="640" y="40">install / upgrade</text></g>
    <g class="node node--ok"><rect x="440" y="120" width="150" height="40" rx="8" /><text x="515" y="140">release Ready</text></g>
    <g class="node node--call"><rect x="619" y="120" width="140" height="40" rx="8" /><text x="689" y="140">retry or undo</text></g>
  </svg>
  <figcaption>The controller turns every failed Helm action into a visible state</figcaption>
</figure>

Two ways to name the chart; set one, never both:

| Style | Field | Behavior |
|---|---|---|
| Template | `spec.chart.spec` | the controller **creates** the chart source for you (kind `HelmChart`, or `OCIRepository` with `chart.kind`). Values and chart version change atomically in one commit. The source cannot be shared |
| Reference | `spec.chartRef` | you create an `OCIRepository` (or `HelmChart`) yourself and point to it. It can feed several releases, but a values change and a new chart version in one commit may apply in two steps |

The docs recommend OCI charts with an `OCIRepository` and `chartRef` for production. Example:

```yaml
apiVersion: source.toolkit.fluxcd.io/v1
kind: OCIRepository
metadata:
  name: shop-chart
  namespace: shop
spec:
  interval: 5m
  url: oci://registry.example.com/charts/shop
  ref:
    semver: ">=1.0.0 <2.0.0"
---
apiVersion: helm.toolkit.fluxcd.io/v2
kind: HelmRelease
metadata:
  name: shop
  namespace: shop
spec:
  interval: 30m
  releaseName: shop
  chartRef:
    kind: OCIRepository
    name: shop-chart
  values:
    replicaCount: 2
```

For a classic repository use the template form with a `HelmRepository` and `chart.spec.chart`, `sourceRef`, `version` (a semver range).

## Values

| Field | Notes |
|---|---|
| `values` | inline YAML |
| `valuesFrom` | list of `ConfigMap` or `Secret` references (`valuesKey`, `targetPath`, `optional`); merged in order, inline values win over them |

Secrets in `valuesFrom` are how you keep credentials out of the chart; see [SOPS]({{ site.baseurl }}{% link _gitops/10-02-sops.md %}). Label those objects `reconcile.fluxcd.io/watch: Enabled` so a change triggers an upgrade at once.

## When something fails

By default a failed action is left as it is. Add remediation:

| Setting | Effect |
|---|---|
| `install.remediation.retries`, `upgrade.remediation.retries` | on failure, undo (uninstall or rollback) and try again, up to N times |
| `install.strategy` / `upgrade.strategy` with `RetryOnFailure` | retry in place, no rollback; fit for stateful apps with slow rollouts |
| `test.enable: true` | run the chart's Helm tests; a failed test counts as failure |
| `rollback`, `uninstall` | tune those actions |
| `dependsOn` | wait for other `HelmRelease` objects to be Ready (same idea as in Kustomizations) |

## Drift

```yaml
spec:
  driftDetection:
    mode: enabled   # warn = only report
```

Flux compares the manifest stored by Helm with the live objects (server-side dry-run) and re-applies it on `enabled`. `ignore` takes JSON pointers for fields that another controller changes, such as `/spec/replicas` under an autoscaler.

> **Note:** renaming `releaseName`, changing `targetNamespace` or switching to a chart with a different name **uninstalls** the old release first. Plan such a change like a migration.

> **Key idea:** a `HelmRelease` is a real Helm release run by a controller: pick the chart source once, put values in Git, and set retries and drift detection so failures and edits are handled for you.
