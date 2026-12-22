---
title: "Budget policy"
order: 6
level: risk-budgets
summary: "A budget only works if a written policy says what happens when it runs low: graded actions, owners, exceptions and who decides."
topics: ["policy", "release freeze", "escalation", "postmortem"]
takeaways:
  - "The budget policy is the signed agreement of product, dev and SRE on what happens when the budget runs out."
  - "If the three parties cannot agree on the policy, the SLO is wrong; iterate until all sign."
  - "Use graded steps (normal, extra review, canary only, freeze) instead of a single freeze at 100%."
  - "State exceptions up front: a freeze is for your own failures, not for a provider outage or counted load tests."
  - "The number declares the budget spent, not opinion; the first steps should raise a ticket, not a page."
---

## Why write it down

A number with no consequence is just a KPI. The **error budget policy** is the agreement, signed by product, development and SRE, that says: when the budget is gone, we do *this*. Writing it while everything is calm avoids the argument in the middle of an incident.

A good test: if the three parties cannot agree on the policy, the SLO is wrong. Too loose and users suffer before anyone acts. Too tight and the team is frozen all the time. Iterate on the SLO until all three sign.

## Graded actions

A policy that has only one action, "freeze at 100%", fires too late and hurts too much. Use steps:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 104" role="img" aria-label="Four steps of an example policy. Under 50 percent of the budget spent: ship normally. 50 to 75 percent: review risky changes. 75 to 100 percent: gradual rollouts only. 100 percent spent: freeze features and fix reliability.">
    <defs><marker id="o0106-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 50H201" marker-end="url(#o0106-arrow)" />
    <path class="edge" d="M361 50H401" marker-end="url(#o0106-arrow)" />
    <path class="edge" d="M561 50H601" marker-end="url(#o0106-arrow)" />
    <g class="node node--ok"><rect x="1" y="20" width="160" height="60" rx="8" /><text x="81" y="40">Under 50%</text><text x="81" y="62">ship normally</text></g>
    <g class="node node--proc"><rect x="201" y="20" width="160" height="60" rx="8" /><text x="281" y="40">50% to 75%</text><text x="281" y="62">extra review</text></g>
    <g class="node node--call"><rect x="401" y="20" width="160" height="60" rx="8" /><text x="481" y="40">75% to 100%</text><text x="481" y="62">canary only</text></g>
    <g class="node node--call"><rect x="601" y="20" width="160" height="60" rx="8" /><text x="681" y="40">100% spent</text><text x="681" y="62">freeze, fix</text></g>
  </svg>
  <figcaption>The thresholds are an example; each step asks for a little more caution than the one before</figcaption>
</figure>

## A policy skeleton

Keep it to one page, in the repository next to the SLO definition:

```
# Error budget policy: checkout API
Owner: checkout team    Approved by: product, dev, SRE    Review: every 6 months

Scope:    SLO "99.9% of requests good over a rolling 28 days"

Budget spent in window   Action
< 50%                    Normal release process
50% - 75%                Risky changes need a second reviewer; no Friday releases
75% - 100%               Releases only through canary; reliability bugs first in sprint
> 100%                   Freeze all changes except security and outage fixes
                         until the SLI is back above target

Always:   One incident that uses > 20% of the budget needs a postmortem
          with at least one top-priority action item.
Repeat:   One class of failure that uses > 20% in a quarter gets a
          planned project next quarter.
Escalate: A disagreement about the numbers goes to the engineering director.
```

## Exceptions that must be in the text

A freeze that punishes the team for things it cannot control makes people ignore the policy. Say in advance when work may continue:

| Situation | Keep shipping features? |
|---|---|
| Budget spent by your own bug or bad release | No, work on reliability |
| A postmortem shows a hard dependency should be soft | No, fix it |
| Outage in a shared platform or provider | Yes, but add a dependency action item |
| Traffic out of scope (load tests, scanners) was counted | Yes, and fix the SLI to exclude it |
| A dependency team has frozen its own releases | Yes, by agreement |

## Who decides

| Decision | Owner |
|---|---|
| Declare the budget spent | The number does, computed by the dashboard, not by opinion |
| Apply the freeze | The service owner, with SRE as advisor |
| Grant a one-off exception | Product and engineering lead together, written down |
| Settle a dispute | The named escalation owner |

The goal is **permission**, not punishment: the policy lets a team say "reliability first this sprint" without asking each time.

## Alert on the budget

Tie the first steps to a ticket, not a page. Two examples: a rule for remaining budget (from [error budgets]({{ site.baseurl }}{% link _obs/01-05-error-budgets.md %})) and a fast alert on burn rate, which is covered in [burn rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}).

```yaml
groups:
  - name: checkout-budget-policy
    rules:
      - alert: CheckoutBudgetBelow25Percent
        expr: job:slo_error_budget:remaining_ratio{job="checkout"} < 0.25
        for: 1h
        labels:
          severity: ticket
        annotations:
          summary: "Checkout has less than 25% of its error budget left"
```

Deployment gates can read the same number: a pipeline step or a progressive delivery tool such as [Flagger]({{ site.baseurl }}{% link _gitops/10-06-flagger.md %}) can stop a rollout when it falls below a limit. Start with humans following the written policy; automate the gate once the team trusts the SLI.

> **Note:** Review the policy after every freeze and every year. A policy that was never used, or never obeyed, is a sign that the SLO or the team agreement needs work.

> **Key idea:** Write down, with the owners' signatures, what each level of budget spent triggers, who decides, and which outages do not count, before you need it.
