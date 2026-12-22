---
title: "Notification text"
order: 5
level: alerting
summary: "Alertmanager templates build the message from the grouped alerts: what the data looks like, how to write a template, and what makes alert text useful."
topics: ["templates", "receivers", "runbooks", "amtool template"]
takeaways:
  - "A notification is built twice: Prometheus fills one alert's annotations, Alertmanager renders one message for the whole group."
  - "Rule templates see `$labels` and `$value`; notification templates see `.Alerts`, `.GroupLabels` and `.CommonLabels`."
  - "Use `with` so a missing label prints nothing, and a dash in the template braces trims blank lines in chat."
  - "Check templates with `amtool check-config` and `amtool template render` before deploying; sample data cannot confirm wording."
  - "Good text leads with the impact and carries one runbook link; keep secrets out of labels and annotations."
---

A notification is built twice. Prometheus fills each alert's **annotations** ([alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %})). Alertmanager then renders one **message for a whole group** from a template. Both use Go templates, but the data is different.

| | Prometheus rule templates | Alertmanager notification templates |
|---|---|---|
| Where | `labels:` and `annotations:` of a rule | receiver fields (`title`, `text`, `html`, webhook `payload`) |
| Sees | one alert: `$labels`, `$value`, `$externalLabels` | a whole group: `.Alerts`, `.GroupLabels`, `.CommonLabels`, `.Status` |
| Can query data | yes (`query`) | no |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="A group of alerts becomes one data object with Status, Alerts, GroupLabels and CommonLabels. A named template reads that data and renders a title and a text. The receiver integration sends them as one message.">
    <defs><marker id="o0905-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="160" height="60" rx="8" /><text x="81" y="52">1 group</text><text x="81" y="74">of alerts</text></g>
    <g class="node node--proc"><rect x="201" y="30" width="160" height="60" rx="8" /><text x="281" y="52">2 data object</text><text x="281" y="74">.Alerts, .Status</text></g>
    <g class="node node--call"><rect x="401" y="30" width="160" height="60" rx="8" /><text x="481" y="52">3 template</text><text x="481" y="74">define, range</text></g>
    <g class="node node--ok"><rect x="601" y="30" width="160" height="60" rx="8" /><text x="681" y="52">4 message</text><text x="681" y="74">title and text</text></g>
    <path class="edge" d="M161 60H201" marker-end="url(#o0905-arrow)" />
    <path class="edge" d="M361 60H401" marker-end="url(#o0905-arrow)" />
    <path class="edge" d="M561 60H601" marker-end="url(#o0905-arrow)" />
    <text class="edge-label" x="381" y="116">one message per group, not per alert</text>
  </svg>
  <figcaption>The template runs once per notification, over the whole group</figcaption>
</figure>

## The data you get

Every notification template receives one object, with these fields:

| Field | Content |
|---|---|
| `.Status` | `firing` if at least one alert fires, else `resolved` |
| `.Alerts` | all alerts of the group; `.Alerts.Firing` and `.Alerts.Resolved` filter them |
| `.GroupLabels` | the labels of `group_by` (the same for every alert in the group) |
| `.CommonLabels` | labels that are equal on *all* alerts |
| `.CommonAnnotations` | annotations equal on all alerts |
| `.ExternalURL` | link back to this Alertmanager |
| `.Receiver` | name of the receiver |

Each alert in `.Alerts` has `.Status`, `.Labels`, `.Annotations`, `.StartsAt`, `.EndsAt`, `.GeneratorURL` (a link into Prometheus) and `.Fingerprint`. Label maps offer `.SortedPairs`, `.Names`, `.Values` and `.Remove`. Helpers include `toUpper`, `toLower`, `title`, `join`, `reReplaceAll`, `humanizeDuration`, `since`, `date`, `tz`, `toJson` and `safeHtml`. The full list is in the notification template reference of the Prometheus docs.

## A small template file

Put named templates in a file and load it with `templates:`. Plain text, no HTML, so it works in chat and in tickets:

{% raw %}
```text
{{ define "myorg.title" -}}
[{{ .Status | toUpper }}{{ if eq .Status "firing" }}:{{ .Alerts.Firing | len }}{{ end }}]
{{ .GroupLabels.alertname }} {{ template "myorg.where" . }}
{{- end }}

{{ define "myorg.where" -}}
{{ with .CommonLabels.cluster }}cluster={{ . }}{{ end }}{{ with .CommonLabels.service }} service={{ . }}{{ end }}
{{- end }}

{{ define "myorg.link" -}}
{{ with (index .Alerts 0).Annotations.runbook_url }}{{ . }}{{ else }}https://runbooks.example.com/{{ .GroupLabels.alertname | toLower }}{{ end }}
{{- end }}

{{ define "myorg.text" -}}
{{ range .Alerts.Firing }}*{{ .Annotations.summary }}*
{{ end }}
{{- if gt (len .Alerts.Resolved) 0 }}Resolved: {{ len .Alerts.Resolved }}
{{ end }}
{{- end }}
```
{% endraw %}

- `{% raw %}{{-{% endraw %}` and `{% raw %}-}}{% endraw %}` (with the dash) trim whitespace; without them you get blank lines in chat.
- `with` runs its body only when the value is non-empty, so a missing label prints nothing instead of `<no value>`.
- `else` inside `with` supplies a **default runbook link** built from the alert name when the rule has no `runbook_url`.

Use the templates in a receiver (a Slack token goes in a file, never inline):

{% raw %}
```yaml
templates:
  - /etc/alertmanager/templates/*.tmpl
receivers:
  - name: payments-chat
    slack_configs:
      - api_url_file: /etc/alertmanager/secrets/slack-url
        channel: "#payments-alerts"
        send_resolved: true
        title: '{{ template "myorg.title" . }}'
        title_link: '{{ template "myorg.link" . }}'
        text: '{{ template "myorg.text" . }}'
  - name: ticket-hook
    webhook_configs:
      - url: https://tickets.example.com/hook
        payload:
          title: '{{ .Status | toUpper }} {{ .CommonLabels.alertname }}'
          message: '{{ template "myorg.text" . }}'
```
{% endraw %}

The generic `webhook_configs` sends a fixed JSON by default; its `payload` field lets you shape the body for tools without a built-in integration. Built-in integrations ship with default templates (named like `slack.default.title`), so start by overriding only the field you dislike.

## Check a template before deploying

```bash
amtool check-config alertmanager.yml
amtool template render --template.glob='/etc/alertmanager/templates/*.tmpl' \
  --template.text='{% raw %}{{ template "myorg.title" . }}{% endraw %}'
```

`check-config` parses the template files, so a syntax error fails here and not at 3 am. `template render` runs a template against **built-in sample data** (placeholder labels and one firing, one resolved alert), so use it to catch missing definitions and syntax errors; the exact wording needs a real alert (`amtool alert add ...` against a test Alertmanager). A runtime error in a template makes the notification fail, and shows up as `alertmanager_notifications_failed_total{reason="templateError"}`.

## What good alert text contains

| Bad | Good |
|---|---|
| `Alert: HighErrorRate` | `Checkout: 5% of requests fail (since 14:02)` |
| a dump of all labels | the two or three labels that locate the problem |
| "check the system" | one link to a runbook step, one to the dashboard |
| the same text for page and ticket | page: what is broken and the first action; ticket: context and a deadline |
| `$value` as `0.0537284` | <code>{% raw %}{{ $value &#124; humanizePercentage }}{% endraw %}</code> |

- **Summary first**: it must make sense in a phone lock-screen preview.
- **Say the impact**, not only the metric: "checkout fails" beats "5xx ratio".
- **One link to act**: `runbook_url` in the rule, shown by the template. A runbook should say what to check first and when to escalate.
- **Group-aware**: with `group_by`, show the count and a few examples, not a hundred lines. Grouped messages are cut off by chat limits.
- **Do not leak secrets or personal data** into labels and annotations; they travel to third-party chat and paging services ([privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}) applies here too).

> **Note:** Keep wording in the rule annotations (one place per alert) and layout in templates (one place for all alerts). Per-alert text hidden in templates makes rules hard to review.

> **Key idea:** Annotations say what is wrong with one alert, templates turn a group into one short message, and every page should carry the impact and a link to the next step.
