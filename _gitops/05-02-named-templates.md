---
title: "Named templates"
order: 2
level: helm
summary: "Define a snippet once in _helpers.tpl and include it everywhere, so a label change is a one-line edit."
topics: ["_helpers.tpl", "define", "include", "labels"]
takeaways:
  - "Define a snippet once in `_helpers.tpl` and call it with `include \"name\" . | nindent N`."
  - "Prefix template names with the chart name, because they are global across subcharts."
  - "`include` returns a string you can pipe; the older `template` action only prints."
  - "Selector labels of an installed Deployment are immutable, so keep that set small and stable."
---

## The repetition problem

The same selector labels appear in the Deployment (twice) and in the Service. Change one and forget another, and the Service stops finding its pods. Helm lets you define a snippet once and call it by name.

<figure class="flow" style="--w: 604px">
  <svg viewBox="-2 -2 604 134" role="img" aria-label="The helpers file defines one named template. The deployment template and the service template both include it.">
    <defs><marker id="g0502-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 65H300V25H381" marker-end="url(#g0502-arrow)" />
    <path class="edge" d="M221 65H300V105H381" marker-end="url(#g0502-arrow)" />
    <text class="edge-label" x="330" y="10">include</text>
    <g class="node node--ok"><rect x="1" y="45" width="220" height="40" rx="8" /><text x="111" y="65">_helpers.tpl</text></g>
    <g class="node node--proc"><rect x="381" y="5" width="220" height="40" rx="8" /><text x="491" y="25">deployment.yaml</text></g>
    <g class="node node--proc"><rect x="381" y="85" width="220" height="40" rx="8" /><text x="491" y="105">service.yaml</text></g>
  </svg>
  <figcaption>One definition, many call sites</figcaption>
</figure>

## Define and include

{% raw %}
```yaml
# templates/_helpers.tpl
{{- define "hello-web.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
```

```yaml
# templates/deployment.yaml (excerpt)
  selector:
    matchLabels:
      {{- include "hello-web.selectorLabels" . | nindent 6 }}
  template:
    metadata:
      labels:
        {{- include "hello-web.selectorLabels" . | nindent 8 }}
```
{% endraw %}

| Piece | Meaning |
|---|---|
| {% raw %}`define "name"`{% endraw %} | Names a block. Prefix it with the chart name: template names are global across all subcharts |
| {% raw %}`include "name" .`{% endraw %} | Runs the block. The trailing `.` passes the current context, so `.Chart` and `.Values` work inside |
| {% raw %}`| nindent N`{% endraw %} | Adds a newline and indents every line by N spaces |
| {% raw %}`{{-` and `-}}`{% endraw %} | The dash trims the whitespace on that side, so no blank lines leak into the output |

Why {% raw %}`include`{% endraw %} and not the older {% raw %}`template`{% endraw %} action? Because {% raw %}`include`{% endraw %} returns a string you can pipe into {% raw %}`nindent`{% endraw %}, {% raw %}`quote`{% endraw %} or {% raw %}`sha256sum`{% endraw %}. The {% raw %}`template`{% endraw %} action only prints.

## Change it once

Add a label to the helper and every call site follows:

{% raw %}
```yaml
{{- define "hello-web.selectorLabels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/component: web
{{- end }}
```
{% endraw %}

Check with `helm template demo ./hello-web`: the label shows up in the Deployment selector, the pod labels and the Service selector.

> **Note:** Selector labels of an existing Deployment are immutable. Adding a label to the selector of an installed release makes the upgrade fail. Keep the selector set small and stable, and put changing data (like the app version) into ordinary labels in a second helper.

Any file in `templates/` whose name starts with `_` is read for definitions but is never rendered as a manifest. `_helpers.tpl` is only the convention.

> **Key idea:** Put every repeated snippet in a `_helpers.tpl` `define` block and call it with `include … | nindent`, so labels and names have exactly one source of truth.
