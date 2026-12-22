---
title: "Charts"
order: 1
level: helm
summary: "Build a first chart: Chart.yaml, values.yaml and templates, rendered locally with helm template."
topics: ["Helm", "Chart", "values", "templates"]
takeaways:
  - "A chart is templates plus default `values.yaml` plus `Chart.yaml`; `version` is the chart, `appVersion` the software inside."
  - "Value precedence: `values.yaml`, then each `-f` file, then `--set`, last one wins."
  - "`helm template` renders plain YAML with no cluster, which is what GitOps tools run for you."
  - "`helm install` stores a release record in the cluster as a Secret, which `helm history` and `rollback` read."
  - "Keep writing `apiVersion: v2` charts; Helm 4 still installs them unchanged."
---

## Helm in one minute

Kustomize patches plain YAML. Helm does the opposite: you write **templates** with holes in them, and Helm fills the holes from **values**. The result is a **chart**: a folder (or an archive) that you can version, share and install as one unit.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 222" role="img" aria-label="Three inputs on the left, Chart.yaml, values.yaml and the templates folder, all flow into the helm template step in the middle. Its output on the right is plain Kubernetes YAML.">
    <defs><marker id="g0501-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 40H251V88H301" marker-end="url(#g0501-arrow)" />
    <path class="edge" d="M201 110H301" marker-end="url(#g0501-arrow)" />
    <path class="edge" d="M201 180H251V132H301" marker-end="url(#g0501-arrow)" />
    <path class="edge" d="M501 110H561" marker-end="url(#g0501-arrow)" />
    <g class="node node--muted"><rect x="1" y="20" width="200" height="40" rx="8" /><text x="101" y="40">Chart.yaml</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="200" height="40" rx="8" /><text x="101" y="110">values.yaml</text></g>
    <g class="node node--proc"><rect x="1" y="160" width="200" height="40" rx="8" /><text x="101" y="180">templates/</text></g>
    <g class="node node--proc"><rect x="301" y="80" width="200" height="60" rx="8" /><text x="401" y="110">helm template</text></g>
    <g class="node node--ok"><rect x="561" y="90" width="198" height="40" rx="8" /><text x="660" y="110">plain YAML</text></g>
  </svg>
  <figcaption>A chart is a template engine with its inputs: the output is ordinary manifests</figcaption>
</figure>

## The layout

```
hello-web/
├── Chart.yaml        # name, chart version, app version
├── values.yaml       # defaults for every hole in the templates
└── templates/
    ├── deployment.yaml
    └── service.yaml
```

| File | What it holds |
|---|---|
| `Chart.yaml` | `apiVersion: v2`, `name`, `version` (the chart), `appVersion` (the software inside), `type: application` |
| `values.yaml` | The defaults. Users override them per install |
| `templates/` | Kubernetes YAML with Go template actions. Files starting with `_` are helpers, not manifests |

`helm create hello-web` generates a larger starter chart if you prefer to edit rather than type.

## A minimal template

{% raw %}
```yaml
# templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}-{{ .Chart.Name }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app.kubernetes.io/name: {{ .Chart.Name }}
      app.kubernetes.io/instance: {{ .Release.Name }}
  template:
    metadata:
      labels:
        app.kubernetes.io/name: {{ .Chart.Name }}
        app.kubernetes.io/instance: {{ .Release.Name }}
    spec:
      containers:
        - name: web
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          securityContext:
            {{- toYaml .Values.securityContext | nindent 12 }}
          ports:
            - containerPort: {{ .Values.port }}
```
{% endraw %}

```yaml
# values.yaml
replicaCount: 1
port: 8080
image:
  repository: registry.example.com/demo/hello-web
  tag: ""            # empty: fall back to appVersion
securityContext: {}
```

Where the names come from:

| Expression | Source |
|---|---|
| {% raw %}`.Values.*`{% endraw %} | `values.yaml`, then `-f` files, then `--set` (last one wins) |
| {% raw %}`.Chart.*`{% endraw %} | `Chart.yaml` (capitalised first letter: `.Chart.Name`, `.Chart.AppVersion`) |
| {% raw %}`.Release.*`{% endraw %} | The install: `.Release.Name`, `.Release.Namespace`, `.Release.Revision` |

Two functions do the heavy lifting. {% raw %}`default`{% endraw %} supplies a fallback. {% raw %}`toYaml … | nindent N`{% endraw %} turns a whole values object into YAML and indents it correctly. Using {% raw %}`.Release.Name`{% endraw %} in resource names lets you install the same chart twice in one namespace.

## Render first, install later

```bash
helm template demo ./hello-web                      # print the YAML, touch nothing
helm template demo ./hello-web --set replicaCount=3 # override one value
helm template demo ./hello-web -f prod-values.yaml  # override from a file
```

`helm template` needs no cluster. That is why it is the heart of GitOps with Helm: a pipeline or a GitOps controller renders the chart and applies the result. Installing by hand looks like this:

```bash
helm install demo ./hello-web
helm history demo
helm uninstall demo
```

`helm install` also stores a **release** record in the cluster (a Secret named `sh.helm.release.v1.…`). That record is what `helm history` and `helm rollback` read. See [updating and rolling back]({{ site.baseurl }}{% link _gitops/05-03-image-values.md %}).

> **Note:** Helm 4 is current (v4.3.3 at the time of writing). It still builds and installs `apiVersion: v2` charts unchanged. A "chart v3" format exists only as an experiment behind an environment variable, so keep writing v2 charts. Details of the Helm 4 changes that matter to you appear in the next modules. Source: the Helm 4 overview at helm.sh/docs/overview.

> **Key idea:** A chart is templates plus default values plus metadata; `helm template` turns it into plain YAML without a cluster, and that rendering step is what GitOps tools run for you.
