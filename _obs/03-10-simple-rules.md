---
title: "Simple rules"
order: 10
level: monitoring
summary: "Keep what pages a person small and boring: four questions for every alert, regular pruning, and monitoring that survives years."
topics: ["alert design", "simplicity", "pruning", "long term"]
takeaways:
  - "Before an alert may page, ask: does it hurt users, is a human needed, is it urgent, is it new information."
  - "If a restart script or autoscaler fixes it every time, automate that and alert only when automation fails."
  - "A good page rule is a symptom with a `for:` to ignore blips and a link to the dashboard that explains it."
  - "Prune on a schedule: delete alerts that never lead to action, drop unused series, and review every page after each on-call week."
  - "Keep the critical path boring and short; a flood of alerts is a design problem, not a staffing problem."
---

Monitoring tends to grow: another threshold, another dashboard, another special case. Left alone it becomes fragile and nobody dares touch it. The cure is to treat it like code that must stay simple.

## Four questions before an alert may page

<figure class="flow" style="--w: 687px">
  <svg viewBox="-2 -2 687 145" role="img" aria-label="An alert fires. If users are not hurt it becomes a dashboard only. If users are hurt but nothing needs doing now it becomes a ticket. If action is needed now it pages a human.">
    <defs><marker id="o0310-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="123" height="40" rx="8" /><text x="62.5" y="22">alert fires</text></g>
    <g class="node node--proc"><rect x="184" y="1" width="123" height="40" rx="8" /><text x="245.5" y="22">users hurt?</text></g>
    <g class="node node--proc"><rect x="367" y="1" width="159" height="40" rx="8" /><text x="446.5" y="22">act needed now?</text></g>
    <g class="node node--call"><rect x="586" y="1" width="96" height="40" rx="8" /><text x="634" y="22">page</text></g>
    <g class="node node--muted"><rect x="170" y="101" width="150" height="40" rx="8" /><text x="245" y="122">dashboard only</text></g>
    <g class="node node--muted"><rect x="397" y="101" width="96" height="40" rx="8" /><text x="445" y="122">ticket</text></g>
    <path class="edge" d="M124 21H184" marker-end="url(#o0310-arrow)" />
    <path class="edge" d="M307 21H367" marker-end="url(#o0310-arrow)" />
    <text class="edge-label" x="337" y="13">yes</text>
    <path class="edge" d="M526 21H586" marker-end="url(#o0310-arrow)" />
    <text class="edge-label" x="556" y="13">yes</text>
    <path class="edge" d="M245.5 41V101" marker-end="url(#o0310-arrow)" />
    <text class="edge-label" x="253.5" y="76" style="text-anchor:start">no</text>
    <path class="edge" d="M445 41V101" marker-end="url(#o0310-arrow)" />
    <text class="edge-label" x="453" y="76" style="text-anchor:start">not now</text>
  </svg>
  <figcaption>The questions that decide whether something may wake a person</figcaption>
</figure>

Ask these of every new alert, in order:

1. **Does it detect a condition that is, or soon will be, hurting users?** If not, it is a dashboard line.
2. **Is a human needed?** If a restart script, an autoscaler or a retry fixes it every time, automate that and keep the alert only for when automation fails.
3. **Is it urgent?** If it can wait until work hours, make it a ticket.
4. **Is it new information?** If you have already been paged for the same fault, group or suppress the extra alerts ([routing]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %})).

Also ask who will act and what they will do. An alert with no runbook step is a question, not a task.

## A page rule, kept plain

```yaml
groups:
  - name: pager
    rules:
      - alert: CheckoutErrorRatioHigh
        expr: |
          sum(rate(http_server_request_duration_seconds_count{job="checkout", http_response_status_code=~"5.."}[5m]))
          /
          sum(rate(http_server_request_duration_seconds_count{job="checkout"}[5m])) > 0.02
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "Checkout: {% raw %}{{ $value | humanizePercentage }}{% endraw %} of requests fail"
          dashboard: "https://grafana.example.com/d/checkout-red"
```

It is a symptom, has a `for:` to ignore blips, and links to the dashboard that explains. A fixed threshold like this is a good start; [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}) replace it once you have an SLO. Check rules with unit tests ([testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %})).

## Prune on a schedule

- **Alerts that never fire or never lead to action**: delete or demote. A rule that only runs once a quarter is a candidate for removal, unless it guards something rare and severe.
- **Collected but unused**: a series that is on no dashboard and in no alert is cost without value. Drop it at the scrape (relabeling) or stop emitting it.
- **Dashboards**: Grafana's guidance is to give each one a purpose, keep it in version control, link it from the alert, and delete test copies. A dashboard that tells no story is clutter ([dashboard design]({{ site.baseurl }}{% link _obs/10-05-dashboard-design.md %})).
- **Review pages**: after each on-call week, list every page and mark it useful, noisy or wrong. Fix the worst before adding anything new. After a real incident, [the postmortem]({{ site.baseurl }}{% link _srs/18-07-postmortem.md %}) should say which signal was missing and which one lied.

## Keep the critical path small

The rules that catch most real incidents should be the most boring: few inputs, one clear threshold, easy to reason about at 3 am. Fancy logic belongs in exploration and capacity work, where a missed sample does not matter. Do not make the page depend on a long chain of exporters and rules if a single probe would tell you the same.

## For the long term

Three ideas worth keeping from large operations teams, in short:

- **A flood of alerts is a design problem, not a staffing problem.** Cut paging down to the few rules that track user pain, move the rest to tickets, and spend the time you win on removing the causes. Sometimes that means loosening a target for a while.
- **Rote pages are a red flag.** If the response to a page is always the same script, automate it or fix the cause. A team that keeps answering it by hand is building up debt.
- **Reliability is a long project.** Sometimes you accept a small dip now to remove a recurring cause for good. Monitoring is how you see that cost and know that the change paid off.

Always compare against a goal: the [SLO]({{ site.baseurl }}{% link _obs/02-01-sli-slo-sla.md %}) tells you what is good enough, and the error budget tells you when to stop adding features and fix reliability.

> **Key idea:** let only simple, user-facing, actionable rules page a person, and keep pruning the rest so the monitoring stays understandable.
