---
title: "Triage"
order: 2
level: troubleshooting
summary: "Turn an alert or a complaint into a usable report, size the impact, and stop the damage before you look for the cause."
topics: ["triage", "mitigation", "problem report", "evidence"]
takeaways:
  - "A usable report says what was expected, what happened and how to reproduce it; an alert adds dashboard and runbook links."
  - "Size the impact first: how many users, which ones, since when, and whether the burn is getting worse."
  - "Mitigate before you understand: roll back, flip a feature flag, move traffic or shed load."
  - "Add capacity only when the saturation metrics show the resource is full."
  - "Save evidence before mitigating, and log every triage action with its time."
---

## A good report says three things

Every investigation starts with a report. It may be an alert, a support ticket or a colleague saying "checkout is slow". A usable report contains:

| Field | Example |
|---|---|
| Expected | `POST /orders/{id}/pay` returns 2xx within 800 ms |
| Actual | 9% of calls return 502 since 14:05 UTC |
| Reproduce | the same call from the staging probe fails; here is the request id |

An alert can carry all of it. Put the numbers in the summary and two links in the annotations: the dashboard that shows the symptom and the runbook that says what to check first.

{% raw %}
```yaml
- alert: CheckoutErrorBudgetBurn
  expr: |
    (sum(rate(http_server_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[1h]))
     / sum(rate(http_server_request_duration_seconds_count{job="checkout"}[1h]))) > (14.4 * 0.005)
    and
    (sum(rate(http_server_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[5m]))
     / sum(rate(http_server_request_duration_seconds_count{job="checkout"}[5m]))) > (14.4 * 0.005)
  labels:
    severity: page
  annotations:
    summary: "checkout 5xx ratio is {{ $value | humanizePercentage }} over 1h"
    dashboard: "https://grafana.example.com/d/checkout-red/checkout-red?var-service=checkout"
    runbook: "https://runbooks.example.com/checkout/error-budget-burn"
```
{% endraw %}

The threshold is the fast-burn tier from the [SLO control loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %}): 14.4 times the budget rate, on a 1 h and a 5 m window, for a 99.5% target. Alert wording is covered in [simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %}).

Human reports are weaker. Give people a form (service, time, request id, screenshot) and always open one ticket per issue, even when the report came by chat. The ticket is the place where the notes live.

## Size the impact

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 50" role="img" aria-label="Triage flow: an alert arrives, you size the impact, you mitigate first, you keep evidence, and only then examine the cause.">
    <defs><marker id="o1302-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M70 23H103" marker-end="url(#o1302-arrow)" />
    <path class="edge" d="M263 23H296" marker-end="url(#o1302-arrow)" />
    <path class="edge" d="M447 23H480" marker-end="url(#o1302-arrow)" />
    <path class="edge" d="M622 23H655" marker-end="url(#o1302-arrow)" />
    <g class="node node--call"><rect x="1" y="1" width="69" height="44" rx="8" /><text x="35.5" y="23">alert</text></g>
    <g class="node node--proc"><rect x="104" y="1" width="159" height="44" rx="8" /><text x="183.5" y="23">size the impact</text></g>
    <g class="node node--call"><rect x="297" y="1" width="150" height="44" rx="8" /><text x="372" y="23">mitigate first</text></g>
    <g class="node node--proc"><rect x="481" y="1" width="141" height="44" rx="8" /><text x="551.5" y="23">keep evidence</text></g>
    <g class="node node--ok"><rect x="656" y="1" width="87" height="44" rx="8" /><text x="699.5" y="23">examine</text></g>
  </svg>
  <figcaption>Mitigation and evidence both come before the search for a root cause</figcaption>
</figure>

Ask four questions in the first minutes:

| Question | Where to look |
|---|---|
| How many users? | error ratio and request rate of the SLI |
| Which ones? | the same ratio split by route, region, customer tier |
| Since when? | the start of the graph, not the time the alert fired |
| Is it getting worse? | the burn rate: how fast the budget is going |

The answers pick the response. One customer with a workaround is a ticket. A fast burn on the main path is a page, an incident and several people. Do not run a full response for a small fault, and do not investigate quietly while the budget drains. For roles and communication, see [incident response]({{ site.baseurl }}{% link _srs/17-01-triage.md %}).

## Mitigate before you understand

Your first goal is to make the service work as well as it can right now. The cause can wait. Pick the fastest reversible lever:

| Lever | Use when | Check afterwards |
|---|---|---|
| Roll back the last deploy | the problem started at a release | error ratio by version drops |
| Switch a feature flag off | one feature fails | errors on that route stop |
| Move traffic away from a bad zone, cluster or version | the fault is local | per-zone error ratio |
| Shed load or degrade (skip recommendations, serve cache) | a dependency is overloaded | latency and saturation fall |
| Pause a rollout | a canary shows errors | see [canary and promote]({{ site.baseurl }}{% link _cicd/14-05-canary-and-promote.md %}) and [Flagger]({{ site.baseurl }}{% link _gitops/10-06-flagger.md %}) |

Adding capacity is a lever only when the saturation metrics of the [USE method]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}) show the resource is full. If they do not, more replicas only add noise. If the fault is data corruption, stopping the writes beats keeping the service up.

## Keep the evidence

A mitigation can erase the proof: a rollback removes the bad pods, a restart clears memory. Take a minute first:

- Save the dashboard link with the time range fixed (a snapshot or a short link).
- Copy two or three trace ids of failed requests into the ticket.
- Note the exact times: alert, first symptom, each action.
- Keep the logs of the bad pods if retention is short.

> **Note:** an action taken during triage is a change like any other. Write it down with its time, or it will look like a new symptom in an hour.

> **Key idea:** size the impact first, stop the damage with the fastest reversible lever, save a little evidence, and only then start looking for the cause.
