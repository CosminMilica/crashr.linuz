---
title: "Declaring incidents"
order: 4
level: incidents
summary: "When to say 'this is an incident', why declaring early is cheap, and how to define severity levels in numbers that your alerts and SLOs can back up."
topics: ["declare", "severity levels", "SEV", "paging"]
takeaways:
  - "Declare early: it costs one message, and you can always downgrade; if you are unsure it is an incident, declare."
  - "Declare when customers see it, the SLO burns fast, more than one person is needed, or after about 30 minutes without a cause."
  - "Make declaring one click and put that link in the alert next to the runbook and dashboard."
  - "Alerts carry urgency (page or ticket); severity is a human decision about impact, written as numbers or yes/no tests."
  - "Severity can go up or down and is about impact, not effort; the level sets how much response and which postmortem."
---

## Declare early, close early

An incident is a **mode of working**: one commander, one channel, regular updates. Declaring it costs a message. Not declaring it costs the spiral from [unmanaged incidents]({{ site.baseurl }}{% link _obs/14-02-unmanaged-incident.md %}). The Workbook's rule is blunt: declare early and often, because a managed incident is usually resolved faster than an unmanaged one, and you can always downgrade it.

Declare when **any** of these is true:

- customers can see the problem, or your SLO is burning fast (see [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}))
- more than one person or one team is needed
- you have been trying for 30 minutes or so and the cause is still unknown
- the problem touches data, money or security
- someone says "I am not sure this is an incident"

That last line is the real test. Unsure means declare. PagerDuty's public response guide gives the same advice for severity: when you cannot decide between two levels, take the higher one and sort it out in the review.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 184" role="img" aria-label="Decision flow for declaring an incident. An alert or report arrives. If users are hurt or the budget is burning, ask whether more than one person is needed. If not, the on-call engineer handles it and writes notes. If more than one person is needed, declare the incident. If neither users nor budget are affected, open a ticket.">
    <defs><marker id="o1404-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H191" marker-end="url(#o1404-arrow)" />
    <path class="edge" d="M361 40H421" marker-end="url(#o1404-arrow)" />
    <path class="edge" d="M591 40H641" marker-end="url(#o1404-arrow)" />
    <path class="edge" d="M276 70V120" marker-end="url(#o1404-arrow)" />
    <path class="edge" d="M506 70V120" marker-end="url(#o1404-arrow)" />
    <text class="edge-label" x="391" y="30">yes</text>
    <text class="edge-label" x="616" y="30">yes</text>
    <text class="edge-label" x="294" y="100">no</text>
    <text class="edge-label" x="524" y="100">no</text>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="60" rx="8" /><text x="76" y="35">alert or</text><text x="76" y="55">report</text></g>
    <g class="node node--call"><rect x="191" y="10" width="170" height="60" rx="8" /><text x="276" y="35">users hurt or</text><text x="276" y="55">budget burning?</text></g>
    <g class="node node--call"><rect x="421" y="10" width="170" height="60" rx="8" /><text x="506" y="35">needs more than</text><text x="506" y="55">one person?</text></g>
    <g class="node node--ok"><rect x="641" y="10" width="120" height="60" rx="8" /><text x="701" y="35">declare</text><text x="701" y="55">it</text></g>
    <g class="node node--muted"><rect x="216" y="120" width="120" height="50" rx="8" /><text x="276" y="145">ticket</text></g>
    <g class="node node--muted"><rect x="421" y="120" width="170" height="60" rx="8" /><text x="506" y="140">on-call fixes,</text><text x="506" y="160">writes notes</text></g>
  </svg>
  <figcaption>Two questions are enough for the first decision; severity comes after, and can change</figcaption>
</figure>

## Make declaring one click

People hesitate to declare when it is awkward or feels like admitting failure. Make it a single step: a chat command, a button, a link in the page. Put that link **in the alert itself**, next to the runbook and the dashboard. This rule was checked with `promtool check rules`:

{% raw %}
```yaml
groups:
  - name: checkout-paging
    rules:
      - alert: CheckoutBudgetBurningFast
        expr: |
          checkout:error_budget_burn:rate1h > 14.4
          and
          checkout:error_budget_burn:rate5m > 14.4
        for: 2m
        labels:
          severity: page
          service: checkout
        annotations:
          summary: "Checkout is burning its error budget at {{ $value | humanize }}x"
          impact: "Customers see failed checkouts; at this rate the 28-day budget is gone in about two days"
          runbook_url: "https://runbooks.example.internal/checkout/error-budget-burn"
          dashboard: "https://grafana.example.internal/d/checkout-overview"
```
{% endraw %}

Notice that the alert carries **urgency** (`page` or `ticket`), not incident severity. Urgency says how to wake someone; the route tree maps it to a receiver and can be tested offline (`amtool config routes test --config.file=alertmanager.yml severity=page service=checkout` prints the receiver). Severity is a human decision made after looking at impact. Routing details are in [the routing tree]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %}); the first look is in [triage]({{ site.baseurl }}{% link _srs/17-01-triage.md %}).

## Severity levels

Severity answers "how big is this?" in order to decide **how much response**. Three to five levels are enough; more levels are never used correctly at 3 a.m. Whatever you pick, write it as **numbers or yes/no questions**, because words like "major" start arguments. An example you can adapt:

| Level | Meaning | Example test | Response |
|---|---|---|---|
| **SEV-1** | critical: most users cannot use a core function, or data is lost | checkout error ratio above 20%, or fast burn for 30 minutes, or any confirmed data loss | all roles, public status page, executives told, update every 30 minutes |
| **SEV-2** | major: a core function is degraded for a large group | error ratio 5% to 20%, or one region down | IC and ops, public status page, update every hour |
| **SEV-3** | minor: workaround exists or few users affected | one tenant failing, a slow report | on-call owner works it, internal note, ticket |
| **SEV-4** | no user impact yet | one replica lost, redundancy reduced | ticket during working hours |

The thresholds above are examples for a "checkout" service, not a standard. Derive yours from your SLOs ([choosing targets]({{ site.baseurl }}{% link _obs/02-06-choosing-targets.md %})), and review them after each incident. PagerDuty's and Atlassian's public guides both recommend exactly this: metric-driven definitions, and a single place that says what each level triggers.

Three rules keep the levels honest:

- **Severity can go up or down** during the incident. Say so in the channel: "raising to SEV-1, the error ratio is now 30%".
- **Severity is about impact, not effort.** A one-line config typo that takes checkout down is SEV-1.
- **The level sets the postmortem.** Most teams require a written review for the top two levels (see [postmortems]({{ site.baseurl }}{% link _obs/14-06-postmortems.md %})).

> **Note:** If you used Opsgenie for paging, Atlassian's own documentation says to migrate to Jira Service Management or Compass before 5 April 2027. Check the current announcement for your plan.

> **Key idea:** Declare as soon as users are hurt or more than one person is needed (and when unsure), and define severity levels as measurable impact, so the level decides how much response you start.
