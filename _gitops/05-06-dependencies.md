---
title: "Dependencies"
order: 6
level: helm
summary: "Declare subcharts in Chart.yaml, download them with helm dependency update, and wire values through to them."
topics: ["dependencies", "Chart.lock", "subcharts", "condition"]
takeaways:
  - "Declare subcharts under `dependencies` in `Chart.yaml`; `condition` skips one when its value is false."
  - "`helm dependency update` rewrites `Chart.lock`; `build` in CI fetches exactly what the lock says."
  - "Commit `Chart.lock` so renders are reproducible."
  - "Values under the subchart name reach it; values under `global` reach every chart."
  - "Run `helm show values` again after raising a dependency version."
---

## Charts that need charts

An app often needs a cache or a database. Instead of copying its manifests, you declare it as a **dependency**. Installing your chart then installs the subchart too.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 134" role="img" aria-label="The Chart.yaml dependencies list is resolved by helm dependency update. It produces the downloaded archive in the charts folder and the Chart.lock file.">
    <defs><marker id="g0506-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 70H326V30H401" marker-end="url(#g0506-arrow)" />
    <path class="edge" d="M251 70H326V110H401" marker-end="url(#g0506-arrow)" />
    <text class="edge-label" x="361" y="14">update</text>
    <g class="node node--proc"><rect x="1" y="50" width="250" height="40" rx="8" /><text x="126" y="70">Chart.yaml: dependencies</text></g>
    <g class="node node--muted"><rect x="401" y="10" width="338" height="40" rx="8" /><text x="570" y="30">charts/cache-1.4.2.tgz</text></g>
    <g class="node node--ok"><rect x="401" y="90" width="338" height="40" rx="8" /><text x="570" y="110">Chart.lock (versions, digest)</text></g>
  </svg>
  <figcaption>You declare ranges; Helm downloads and records exactly what it picked</figcaption>
</figure>

## Declare

```yaml
# Chart.yaml
apiVersion: v2
name: notes
version: 0.1.0
appVersion: "1.0.0"
dependencies:
  - name: cache                       # a neutral example chart name
    version: 1.4.2
    repository: oci://registry.example.com/charts
    condition: cache.enabled
```

| Field | Meaning |
|---|---|
| `name`, `version` | The chart and its version (a range like `1.4.x` is allowed; an exact number is better for GitOps) |
| `repository` | An `oci://` path **without** the chart name, or an `https://` repository URL |
| `condition` | A values path; when it is `false` the subchart is skipped |
| `alias` | Use the same chart twice under different names |

The book used a PostgreSQL chart from Bitnami here. See [the Bitnami change]({{ site.baseurl }}{% link _gitops/05-05-chart-repositories.md %}) for why to pick a maintained chart and pin it.

## Download and lock

```bash
helm dependency update notes     # fetch into charts/, write Chart.lock
helm dependency build notes      # fetch exactly what Chart.lock says
```

| Command | Use it |
|---|---|
| `update` | When you change the dependency list. Rewrites the lock |
| `build` | In CI. Reproducible: refuses to drift from the lock |

Commit `Chart.yaml` and `Chart.lock`. Whether you also commit `charts/*.tgz` depends on your tooling: a GitOps controller that renders the chart from Git must be able to get the subcharts, either from the repository or by running `dependency build` itself.

## Pass values to the subchart

Values under the subchart's name reach it. Values under `global` reach every chart.

```yaml
# notes/values.yaml
cache:
  enabled: true
  persistence:
    enabled: false   # one line for the subchart's own value
global:
  imageRegistry: registry.example.com/mirror
```

In your own templates, build the subchart's service name from the release name, because the subchart names its objects from {% raw %}`.Release.Name`{% endraw %} too:

{% raw %}
```yaml
- name: CACHE_HOST
  value: {{ printf "%s-cache" .Release.Name | quote }}
```
{% endraw %}

Check the real name with `helm template` rather than guessing.

> **Note:** A subchart's keys and defaults are its own business and can change between versions. After raising a dependency version, run `helm show values` on it again, and diff the rendered output before you deploy.

> **Key idea:** List subcharts in `Chart.yaml`, run `helm dependency update`, commit the lock file, and configure each subchart under its own key in your values.
