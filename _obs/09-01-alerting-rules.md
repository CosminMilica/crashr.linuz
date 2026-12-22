---
title: "Alerting rules"
order: 1
level: alerting
summary: "An alerting rule is a PromQL expression plus a wait time, labels and text: Prometheus evaluates it and sends firing alerts to Alertmanager."
topics: ["alerting rules", "for", "labels", "templates"]
takeaways:
  - "Every series an alert expression returns is one alert, so write it as something `> threshold`, which filters."
  - "`for` keeps an alert pending until the series is returned continuously; use at least two evaluation intervals."
  - "`keep_firing_for` stops flapping alerts from becoming repeated firing and resolved messages."
  - "Labels route and give identity, annotations tell humans; keep `$value` out of labels or each value is a new alert."
  - "`up == 0` misses targets gone from discovery, so pair it with `absent()`, and add an always-firing Watchdog."
---

An alerting rule answers one question every evaluation cycle: "does this expression return anything?" Every series it returns is one alert. Prometheus only decides *whether* an alert is active. Who is told, and how often, is the job of [Alertmanager]({{ site.baseurl }}{% link _obs/09-02-alertmanager-architecture.md %}).

## Anatomy of a rule

Alerting rules live in the same rule files as recording rules, loaded with `rule_files` in `prometheus.yml`:

{% raw %}
```yaml
groups:
  - name: checkout-alerts
    labels:
      team: payments
    rules:
      - alert: CheckoutErrorRatioHigh
        expr: |
          sum by (job) (rate(http_requests_total{job="checkout", code=~"5.."}[5m]))
          /
          sum by (job) (rate(http_requests_total{job="checkout"}[5m])) > 0.02
        for: 5m
        keep_firing_for: 10m
        labels:
          severity: page
        annotations:
          summary: "Checkout: {{ $value | humanizePercentage }} of requests fail"
          description: "Job {{ $labels.job }} has had an error ratio above 2% for 5 minutes."
          runbook_url: "https://runbooks.example.com/checkout/errors"
```
{% endraw %}

| Field | Job |
|---|---|
| `alert` | the name; the community uses CamelCase |
| `expr` | PromQL; every returned series is an alert, and its labels become the alert's labels |
| `for` | how long the expression must return the series, continuously, before the alert fires |
| `keep_firing_for` | how long to keep firing after the expression stops returning it |
| `labels` | extra labels, used for **routing and grouping**; they overwrite labels with the same name |
| `annotations` | text for humans: summary, description, runbook link, dashboard link |
| group `labels` | labels added to every rule of the group (here `team`) |

A comparison such as `> 0.02` is a *filter*: when the ratio is below the limit the series disappears, and the alert is no longer active. That is why the expression of an alert is usually "something > threshold", not a boolean.

## The three states

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 156" role="img" aria-label="An alert is inactive. When the expression returns a series it becomes pending. When the for duration has passed it becomes firing and is sent to Alertmanager. If the expression returns nothing while pending, the alert goes back to inactive. If it returns nothing while firing, the alert resolves after keep_firing_for.">
    <defs><marker id="o0901-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="4" width="160" height="56" rx="8" /><text x="81" y="26">inactive</text><text x="81" y="48">no series</text></g>
    <g class="node node--proc"><rect x="300" y="4" width="160" height="56" rx="8" /><text x="380" y="26">pending</text><text x="380" y="48">timer is running</text></g>
    <g class="node node--call"><rect x="599" y="4" width="160" height="56" rx="8" /><text x="679" y="26">firing</text><text x="679" y="48">to Alertmanager</text></g>
    <path class="edge" d="M161 32H300" marker-end="url(#o0901-arrow)" />
    <text class="edge-label" x="230" y="24">expr returns it</text>
    <path class="edge" d="M460 32H599" marker-end="url(#o0901-arrow)" />
    <text class="edge-label" x="529" y="24">for has passed</text>
    <path class="edge" d="M380 60V100H56V62" marker-end="url(#o0901-arrow)" />
    <text class="edge-label" x="120" y="94" style="text-anchor:start">expr empty: start over</text>
    <path class="edge" d="M679 60V140H106V62" marker-end="url(#o0901-arrow)" />
    <text class="edge-label" x="400" y="134">expr empty and keep_firing_for passed: resolved</text>
  </svg>
  <figcaption>A pending alert is invisible to Alertmanager; only firing alerts are sent</figcaption>
</figure>

- **Pending**: the series exists, but not for `for` yet. Nothing is sent. This is the cheap way to ignore blips.
- **Firing**: Prometheus sends the alert to every Alertmanager and keeps re-sending it (`--rules.alert.resend-delay`, default 1 minute) with an end time a few evaluation intervals ahead. When the expression stops returning it, Prometheus sends it once more as resolved. If Prometheus itself dies, the end time runs out and Alertmanager resolves it.
- No `for` means the alert fires on the first evaluation.

Rule of thumb: make `for` at least two evaluation intervals, so one missed scrape cannot page anyone. Use `keep_firing_for` for alerts whose series flaps or briefly vanishes, so one problem does not turn into five "firing, resolved, firing" messages.

> **Note:** `for` resets the moment the expression returns nothing once. An SLI that bounces around the threshold may never fire. For SLO alerts use [burn-rate windows]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}), not a long `for`.

## Labels versus annotations

| | Labels | Annotations |
|---|---|---|
| Purpose | identity and routing | text for the person who reads it |
| Changes the alert's identity? | yes: a new label value is a new alert | no |
| Typical keys | `severity`, `team`, `service` | `summary`, `description`, `runbook_url`, `dashboard` |
| Good practice | few, stable values | one short `summary`, one link to the next step |

Keep a value that changes every evaluation (like `$value`) out of labels: each new value would be a new alert, and the `for` timer would restart. Put numbers in annotations.

## Templates

Labels and annotations are Go templates. Three variables are available:

{% raw %}
| Expression | Gives |
|---|---|
| `{{ $labels.instance }}` | a label of the series that fired |
| `{{ $value }}` | the number the expression returned |
| `{{ $externalLabels.cluster }}` | an `external_labels` value from `global:` |
{% endraw %}

Useful formatting functions: `humanize`, `humanizePercentage`, `humanizeDuration`, `humanize1024` (bytes), and `printf`. Templates run on every evaluation for every firing alert, so keep them light. You *can* query inside one (`query "up"`), but a link to a dashboard is cheaper and easier to read. The full syntax is in the [template examples](https://prometheus.io/docs/prometheus/latest/configuration/template_examples/).

> **Note:** Prometheus templates (`$labels`, `$value`) are not the same as Alertmanager notification templates (`.Alerts`, `.GroupLabels`). The first fill alert fields; the second build the message, see [notification templates]({{ site.baseurl }}{% link _obs/09-05-notification-templates.md %}).

## Seeing the alerts

Every pending and firing alert is also a time series, `ALERTS`, with value 1:

```promql
ALERTS{alertname="CheckoutErrorRatioHigh", alertstate="firing"}
count by (alertname) (ALERTS{alertstate="firing"})
```

Use it for dashboards and for "how often did this alert fire last month". The **Alerts** page of the Prometheus UI shows the same information, with pending alerts and their label sets.

## Connect Prometheus to Alertmanager

```yaml
global:
  evaluation_interval: 30s
  external_labels:
    cluster: prod-eu
rule_files:
  - rules.yml
alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager-0:9093", "alertmanager-1:9093", "alertmanager-2:9093"]
```

Always list *every* Alertmanager ([why]({{ site.baseurl }}{% link _obs/09-06-alertmanager-ha.md %})). Check both files before reload: `promtool check rules rules.yml` and `promtool check config prometheus.yml` ([testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %})). A rule group is evaluated top to bottom on a timer, so a long, slow query delays the rest of its group. Mimir's ruler and Thanos Ruler evaluate the same rule format when you run Prometheus at scale ([remote write and long-term storage]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %})).

## What to alert on

The old advice still holds: alert on **symptoms** users feel, such as error ratio and latency at the edge of the service, and keep causes (CPU, disk, a restarted pod) for dashboards and tickets. The four-question filter is in [simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %}). Two special cases deserve a rule each:

- A **missing signal**: `up == 0` does not fire when the target is gone from discovery. Pair it with `absent(up{job="checkout"})` for jobs that must always exist.
- A **Watchdog**: an alert that always fires (`expr: vector(1)`) proves the whole path works; see [Alertmanager HA]({{ site.baseurl }}{% link _obs/09-06-alertmanager-ha.md %}).

> **Key idea:** An alerting rule turns a PromQL result into an alert, `for` and `keep_firing_for` control when it starts and stops, and labels decide where it goes while annotations tell a human what to do.
