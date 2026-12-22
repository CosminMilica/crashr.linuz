---
title: "SLOs as code"
order: 9
level: slos
summary: "Write the SLO once as a small YAML file in git; let OpenSLO, Sloth, Pyrra or Grafana SLO turn it into recording rules, burn-rate alerts and dashboards."
topics: ["OpenSLO", "Sloth", "Pyrra", "Grafana SLO"]
takeaways:
  - "Hand-writing burn-rate rules means dozens of recording rules and several alerts per SLO; generate them from one short spec."
  - "Sloth is one binary with no runtime, Pyrra adds a UI and a Kubernetes operator, and OpenSLO is a portable spec, not a generator."
  - "Sloth and Pyrra both build multi-window burn-rate alerts: fast burn pages, slow burn opens a ticket, and both windows must agree."
  - "Grafana SLO writes the rules for you and is managed with the `grafana_slo` Terraform resource; billing follows its series."
  - "Keep the spec in the service repo, generate rules in CI, run `promtool check rules`, and never hand-edit the output."
---

## Why not write the rules by hand

A correct SLO needs dozens of recording rules (the same ratio over 5m, 30m, 1h, 2h, 6h, 1d, 3d...), two alerts with two windows each, and a budget panel. By hand this is long, easy to get wrong, and different in every team. The book describes Google's internal rule language for this; you cannot use it, and you do not need to. The open-source tools below take **one short spec** and generate the rest.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 146" role="img" aria-label="An SLO spec file stored in git goes to a generator such as Sloth or Pyrra. The generator writes Prometheus recording rules and alert rules. Prometheus evaluates them and sends alerts to Alertmanager, while Grafana draws the budget. An OpenSLO file can also be fed to Sloth as an alternative input.">
    <defs><marker id="o0209-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M169 40H198" marker-end="url(#o0209-arrow)" />
    <path class="edge" d="M366 40H395" marker-end="url(#o0209-arrow)" />
    <path class="edge" d="M563 40H592" marker-end="url(#o0209-arrow)" />
    <path class="edge" d="M282 102V72" marker-end="url(#o0209-arrow)" />
    <text class="edge-label" x="310" y="92">or</text>
    <g class="node node--proc"><rect x="1" y="10" width="168" height="60" rx="8" /><text x="85" y="30">SLO spec</text><text x="85" y="52">in git</text></g>
    <g class="node node--call"><rect x="198" y="10" width="168" height="60" rx="8" /><text x="282" y="30">sloth / pyrra</text><text x="282" y="52">make rules</text></g>
    <g class="node node--proc"><rect x="395" y="10" width="168" height="60" rx="8" /><text x="479" y="30">Prometheus</text><text x="479" y="52">runs the rules</text></g>
    <g class="node node--ok"><rect x="592" y="10" width="168" height="60" rx="8" /><text x="676" y="30">alerts and</text><text x="676" y="52">budget panel</text></g>
    <g class="node node--muted"><rect x="198" y="102" width="168" height="40" rx="8" /><text x="282" y="122">OpenSLO file</text></g>
  </svg>
  <figcaption>The spec is reviewed like code; the rules are build output you never edit</figcaption>
</figure>

## One SLO, three formats

The same 99.9% checkout availability SLO. These files were run through the generators and the output through `promtool check rules`.

**Sloth** (`prometheus/v1`) reads the error and total query; `{% raw %}{{.window}}{% endraw %}` is replaced for each window it needs:

{% raw %}
```yaml
version: "prometheus/v1"
service: "checkout"
labels:
  team: "payments"
slos:
  - name: "requests-availability"
    objective: 99.9
    description: "Checkout requests that do not fail with a server error."
    sli:
      events:
        error_query: sum(rate(http_requests_total{job="checkout",code=~"5.."}[{{.window}}]))
        total_query: sum(rate(http_requests_total{job="checkout"}[{{.window}}]))
    alerting:
      name: "CheckoutAvailability"
      page_alert:
        labels:
          severity: page
      ticket_alert:
        labels:
          severity: ticket
```
{% endraw %}

`sloth generate -i checkout.yml -o rules.yml` produced 17 rules for a default 30-day window: 15 recordings (the error ratio over 5m to 30d, plus budget and burn-rate helpers) and a page and a ticket alert.

**Pyrra** (a `ServiceLevelObjective` object, also readable from a plain file):

```yaml
apiVersion: pyrra.dev/v1alpha1
kind: ServiceLevelObjective
metadata:
  name: checkout-availability
  labels:
    pyrra.dev/team: payments
spec:
  target: "99.9"
  window: 4w
  description: Checkout requests that do not fail with a server error.
  indicator:
    ratio:
      errors:
        metric: http_requests_total{job="checkout",code=~"5.."}
      total:
        metric: http_requests_total{job="checkout"}
```

Pyrra produced 13 rules: an `increase` recording over the 4-week window, burn-rate recordings, four burn-rate alerts (two critical, two warning) and an alert for a missing metric. Pyrra also ships a UI that lists SLOs sorted by remaining budget; on Kubernetes an operator turns the objects into `PrometheusRule` resources.

**OpenSLO** is a vendor-neutral spec, not a generator. The `SLO` kind has an indicator, time windows, a budgeting method and objectives:

```yaml
apiVersion: openslo/v1
kind: SLO
metadata:
  name: checkout-availability
spec:
  service: checkout
  indicator:
    metadata:
      name: checkout-good-requests
    spec:
      ratioMetric:
        counter: true
        good:
          metricSource:
            type: Prometheus
            spec:
              query: sum(rate(http_requests_total{job="checkout",code!~"5.."}[5m]))
        total:
          metricSource:
            type: Prometheus
            spec:
              query: sum(rate(http_requests_total{job="checkout"}[5m]))
  timeWindow:
    - duration: 28d
      isRolling: true
  budgetingMethod: Occurrences
  objectives:
    - displayName: Availability
      target: 0.999
```

`Occurrences` means good events over total events, like the request ratios in this course. Other kinds in the spec (`AlertPolicy`, `AlertCondition`, `Service`, `DataSource`) describe alerts and ownership.

> **Note:** Sloth's own OpenSLO example uses `openslo/v1alpha`, and this was not re-tested with `openslo/v1`. Check your Sloth version before assuming it reads `openslo/v1`.

## What the generators agree on

Both tools generate the Workbook's multi-window, multi-burn-rate alerts: a fast burn pages, a slow burn opens a ticket, and each condition needs a long and a short window to be true together.

| Tool | Burn rate | Windows (long / short) | Action |
|---|---|---|---|
| Sloth | 14.4 | 1h / 5m | page |
| Sloth | 6 | 6h / 30m | page |
| Sloth | 3 | 1d / 2h | ticket |
| Sloth | 1 | 3d / 6h | ticket |
| Pyrra (4w) | 14 | 1h / 5m | critical |
| Pyrra (4w) | 7 | 6h / 30m | critical |
| Pyrra (4w) | 2 | 1d / 2h | warning |
| Pyrra (4w) | 1 | 4d / 6h | warning |

The numbers differ a little because the tools scale them to their window, but the shape is the same: fast burn pages, slow burn tickets, two windows must agree. The reasoning behind these windows is in [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}).

## Grafana SLO

Grafana Cloud has a built-in SLO app. You define an SLI as a ratio or a free-form PromQL query, a target and a window; Grafana writes the recording rules and the fast-burn and slow-burn alerts, and shows the budget dashboards. Each SLO creates roughly 10 to 12 recording rules, and billing follows the series they produce, so count them before you create hundreds.

It is also code: the Terraform provider has a `grafana_slo` resource, and there is an HTTP API. Sketch of the resource (check the provider docs for the current schema; not run here):

```hcl
resource "grafana_slo" "checkout_availability" {
  name        = "Checkout availability"
  description = "Checkout requests that do not fail with a server error."

  query {
    type = "ratio"
    ratio {
      success_metric  = "http_requests_total{job=\"checkout\",code!~\"5..\"}"
      total_metric    = "http_requests_total{job=\"checkout\"}"
      group_by_labels = ["route"]
    }
  }

  objectives {
    value  = 0.999
    window = "28d"
  }

  destination_datasource {
    uid = "grafanacloud-prom"
  }

  label {
    key   = "team"
    value = "payments"
  }
}
```

## Choosing

| Situation | Pick |
|---|---|
| Self-hosted Prometheus, rules in git | Sloth: one binary, no runtime |
| Want a UI and live budget view, on Kubernetes | Pyrra |
| Several tools or vendors, want one portable definition | write OpenSLO, convert where a tool supports it |
| Already on Grafana Cloud | Grafana SLO, managed with Terraform |

Whatever you choose: store the spec in the service's repository, generate rules in CI, run `promtool check rules` on the output, and never hand-edit generated files.

> **Key idea:** Keep the SLO as a short spec in git and generate the recording rules, burn-rate alerts and dashboards from it, instead of hand-writing them for every service.
