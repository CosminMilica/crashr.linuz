---
title: "Grafana alerting"
order: 7
level: grafana
summary: "Grafana-managed alert rules, contact points and notification policies, and how they compare with Prometheus rules and Alertmanager."
topics: ["alert rules", "contact points", "notification policies", "provisioning"]
takeaways:
  - "Grafana-managed rules run in the Grafana server and can use any data source; the other kind runs in Prometheus, Mimir or Loki."
  - "If Grafana is down its rules stop, so keep paging rules where they survive."
  - "A rule is queries, expressions (reduce, threshold), a condition, an evaluation group, a pending period and labels."
  - "One rule makes one instance per series, and you must choose what No Data and Error mean for each rule."
  - "Notification policies route by label like the Alertmanager tree; mute timings handle recurring windows."
---

Grafana has its own alerting engine. It follows the same model as Prometheus and Alertmanager, so what you learned in [section 9]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) carries over.

<figure class="flow" style="--w: 701px">
  <svg viewBox="-2 -2 701 46" role="img" aria-label="An alert rule produces alert instances, notification policies route them by labels and group them, and contact points deliver the notification.">
    <defs><marker id="o1007-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="118" height="40" rx="8" /><text x="60" y="21">Alert rule</text></g>
    <g class="node node--proc"><rect x="179" y="1" width="109" height="40" rx="8" /><text x="233.5" y="21">Instances</text></g>
    <g class="node node--proc"><rect x="360" y="1" width="127" height="40" rx="8" /><text x="423.5" y="21">Policy tree</text></g>
    <g class="node node--ok"><rect x="551" y="1" width="145" height="40" rx="8" /><text x="623.5" y="21">Contact point</text></g>
    <path class="edge" d="M119 21H179" marker-end="url(#o1007-arrow)" />
    <text class="edge-label" x="149" y="13">eval</text>
    <path class="edge" d="M288 21H360" marker-end="url(#o1007-arrow)" />
    <text class="edge-label" x="324" y="13">labels</text>
    <path class="edge" d="M487 21H551" marker-end="url(#o1007-arrow)" />
    <text class="edge-label" x="519" y="13">group</text>
  </svg>
  <figcaption>Grafana alerting is the same route as Alertmanager, built in</figcaption>
</figure>

## Two kinds of rule

| | Grafana-managed | Data source-managed |
|---|---|---|
| Evaluated by | the Grafana server | the data source (Prometheus, Mimir, Loki ruler) |
| Queries | any backend data source, several in one rule | only that data source's language |
| Extras | expressions, no-data and error states, images | `for`, `keep_firing_for`, recording rules in YAML |
| Lives in | Grafana's database, or provisioning files | rule files in Git next to the Prometheus config |
| Alertmanager | built in, or an external one | the one Prometheus points at |

Choose by where you want the source of truth. Rules that only need PromQL and already live in Git are fine in Prometheus ([alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}), [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %})). Rules that join metrics with logs or SQL, or that non-experts create from the UI, fit Grafana. A rule evaluated in the Grafana server stops when Grafana is down, so keep your paging rules where they survive.

## Anatomy of a rule

A rule has queries, expressions, a condition, an evaluation group and labels.

- **Queries and expressions:** query A returns the data, `reduce` turns the series into one number, `threshold` compares it (see [transformations]({{ site.baseurl }}{% link _obs/10-04-transformations.md %})).
- **Evaluation group:** a named set of rules in one folder, evaluated at one interval.
- **Pending period:** the condition must stay true this long before the alert fires (Prometheus `for`).
- **Keep firing for:** stays firing after recovery, so a flapping alert sends one notification (Prometheus `keep_firing_for`).
- **Instances:** one per series. A rule that returns 12 pods can have 3 instances firing and 9 normal.
- **States:** Normal, Pending, Alerting, Recovering, plus **No Data** and **Error**. Pick for each rule what those two mean, or the rule raises its own alert when the query fails.
- **Labels** drive routing; **annotations** carry the summary and runbook URL.

## One rule as a file

This provisioning file created a contact point, a policy and a rule in a test Grafana 13.4.0 (the data source was not reachable, so the rule showed its error state, which proves it was loaded and scheduled):

```yaml
apiVersion: 1
contactPoints:
  - orgId: 1
    name: checkout-oncall
    receivers:
      - uid: checkout-webhook
        type: webhook
        settings:
          url: http://alert-sink:9000/hook
policies:
  - orgId: 1
    receiver: checkout-oncall
    group_by: [alertname, service]
    group_wait: 30s
    group_interval: 5m
    repeat_interval: 4h
groups:
  - orgId: 1
    name: checkout
    folder: Checkout
    interval: 1m
    rules:
      - uid: checkout-high-errors
        title: Checkout error ratio high
        condition: C
        for: 5m
        noDataState: OK
        execErrState: Error
        labels: { severity: page, service: checkout }
        annotations: { summary: "Error ratio is above 5% for checkout" }
        data:
          - refId: A
            relativeTimeRange: { from: 600, to: 0 }
            datasourceUid: prom-main
            model:
              refId: A
              instant: true
              expr: |
                sum(rate(http_server_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[5m]))
                / sum(rate(http_server_request_duration_seconds_count{job="checkout"}[5m]))
          - refId: B
            datasourceUid: __expr__
            model: { refId: B, type: reduce, expression: A, reducer: last }
          - refId: C
            datasourceUid: __expr__
            model:
              refId: C
              type: threshold
              expression: B
              conditions: [ { evaluator: { type: gt, params: [0.05] } } ]
```

Provisioned alerting resources cannot be edited in the UI; change the file and reload. Importing a resource that already exists is a conflict, so delete it first.

## Routing

The **notification policy** tree is the same idea as the Alertmanager route tree ([routing tree]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %})):

- the root (default) policy catches everything;
- child policies have label matchers (`=`, `!=`, `=~`, `!~`, all must match);
- the deepest matching policy handles the alert, unless a policy has *continue matching siblings*;
- each policy sets grouping and timing, and picks a **contact point** (email, Slack, webhook, PagerDuty and more).

Recent versions also let a rule pick a contact point directly, and let you keep several policy trees. Use the tree for anything shared by teams, and the direct choice only for experiments. Muting works as in Alertmanager: **silences** for one-off, **mute timings** for recurring windows.

To keep Alertmanager, add it as a data source of type Alertmanager and send Grafana alerts to it. Writing a good message and a runbook link is covered in [notification templates]({{ site.baseurl }}{% link _obs/09-05-notification-templates.md %}).

> **Note:** do not alert on a dashboard threshold by habit. Page on symptoms and burn rates ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})), and keep cause-based rules for tickets.

> **Key idea:** Grafana alerting is the Prometheus model with a UI and more data sources; keep rules and policies in files, route by labels, and keep paging rules where Grafana being down cannot silence them.
