---
title: "Config rollouts"
order: 7
level: helm
summary: "Make pods restart when a ConfigMap changes by putting a checksum of it in a pod annotation."
topics: ["ConfigMap", "sha256sum", "checksum annotation", "rolling update"]
takeaways:
  - "Changing a ConfigMap leaves the Deployment identical, so pods keep the old value."
  - "Put `checksum/config` with a `sha256sum` of the rendered ConfigMap in the pod template annotations."
  - "The annotation must be on `spec.template`; one on the Deployment itself restarts nothing."
  - "Compare `helm template` output before and after; a config change that keeps the hash is a chart bug."
---

## The problem

A pod reads a ConfigMap into environment variables when it starts. If you change the ConfigMap, the Deployment object stays identical, so Kubernetes sees nothing to roll out. The pods keep the old value until someone restarts them. An upgrade that "succeeded" has not changed the running app.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 64" role="img" aria-label="Four steps in a row. A ConfigMap edit changes the rendered file, so its hash changes, so the pod template annotation differs, so Kubernetes starts a rolling update.">
    <defs><marker id="g0507-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30H211" marker-end="url(#g0507-arrow)" />
    <path class="edge" d="M361 30H411" marker-end="url(#g0507-arrow)" />
    <path class="edge" d="M561 30H611" marker-end="url(#g0507-arrow)" />
    <g class="node node--call"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">ConfigMap edit</text></g>
    <g class="node node--proc"><rect x="211" y="10" width="150" height="40" rx="8" /><text x="286" y="30">hash changes</text></g>
    <g class="node node--proc"><rect x="411" y="10" width="150" height="40" rx="8" /><text x="486" y="30">annotation new</text></g>
    <g class="node node--ok"><rect x="611" y="10" width="148" height="40" rx="8" /><text x="685" y="30">rolling update</text></g>
  </svg>
  <figcaption>The hash turns a config change into a pod template change</figcaption>
</figure>

## The checksum annotation

Add an annotation to the **pod template** whose value is a hash of the rendered ConfigMap:

{% raw %}
```yaml
# templates/deployment.yaml (excerpt)
spec:
  template:
    metadata:
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
```
{% endraw %}

How to read it:

| Part | Does |
|---|---|
| {% raw %}`$.Template.BasePath`{% endraw %} | The `templates/` folder path. `$` is the root context |
| {% raw %}`print … "/configmap.yaml"`{% endraw %} | Builds the path of the ConfigMap template |
| {% raw %}`include … .`{% endraw %} | Renders that file to a string, with the current values |
| {% raw %}`sha256sum`{% endraw %} | Hashes the string to 64 hex characters |

Annotation names are free text; `checksum/config` is a convention. When the ConfigMap content changes, the hash changes, the pod template changes, and the Deployment controller does an ordinary rolling update.

## Try it

```bash
helm template demo ./greeter | grep checksum    # note the hash
# edit the greeting in values.yaml or the ConfigMap template
helm template demo ./greeter | grep checksum    # the hash differs
helm upgrade demo ./greeter                     # pods roll
kubectl rollout status deployment/demo-greeter
```

The comparison of two `helm template` runs is a cheap CI check: a config change that does not change the hash is a bug in your chart.

## Cases to remember

| Situation | What to do |
|---|---|
| ConfigMap rendered from `values.yaml` | The hash covers values too, because `include` renders them |
| Secret instead of ConfigMap | Same trick with the Secret template. Do not log the hash source |
| Config **mounted as a file** | Kubernetes refreshes it in the running pod, but the app may not reread it. The checksum still gives a clean restart |
| ConfigMap defined in a helper | Hash {% raw %}`include "mychart.configmap" .`{% endraw %} instead of the file path |
| Other tools | Kustomize does this with a generated name suffix, see [generators]({{ site.baseurl }}{% link _gitops/04-05-generators.md %}). Argo CD and Flux roll pods only if the rendered Deployment changes, so this trick works with both |

> **Note:** An annotation on the Deployment itself (outside `spec.template`) does not restart anything. It must be on the pod template.

> **Key idea:** Hash the rendered ConfigMap into a pod-template annotation, so every config change is also a Deployment change and Kubernetes rolls the pods.
