---
title: "Error budgets"
order: 5
level: risk-budgets
summary: "The error budget is 100% minus the SLO: how to compute it, spend it, and use it to settle the argument between shipping and stability."
topics: ["error budget", "SLO", "burn", "PromQL"]
takeaways:
  - "Error budget = `1 - SLO`; at 99.9% on 20 million requests, 20,000 may fail."
  - "The budget turns \"ship or stabilise?\" into a number you read off a gauge, and it gives developers and operators one shared goal."
  - "Measure incidents as a share of the budget, not in minutes: 4,000 bad of 20,000 is 20%."
  - "Decide in advance what counts: your bugs and chosen dependencies do; load tests and client `4xx` do not."
  - "If you end every window with most of the budget unused, your target is too tight; spend it."
---

## The idea

If the target is 99.9%, then 0.1% of requests are **allowed** to fail. That allowance is the **error budget**:

```
error budget = 1 - SLO
```

It turns a vague fight ("is it stable enough to release?") into a question with a number: *how much budget is left?*

| SLO | Budget | 20,000,000 requests in 28 days |
|---|---|---|
| 99% | 1% | 200,000 bad requests |
| 99.9% | 0.1% | 20,000 bad requests |
| 99.99% | 0.01% | 2,000 bad requests |

## Spend it on purpose

Budget is spent by anything that makes requests fail or slow: bugs, bad releases, dependency outages, maintenance, even your own experiments. You decide what is a good use.

<figure class="flow" style="--w: 696px">
  <svg viewBox="-2 -2 696 144" role="img" aria-label="Measure the SLI over the window and compute the remaining error budget. If budget is left, ship features and take risks. If the budget is spent, put reliability work first until the service is back within its objective.">
    <defs><marker id="o0105-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 70H241" marker-end="url(#o0105-arrow)" />
    <path class="edge" d="M411 55H456V30H501" marker-end="url(#o0105-arrow)" />
    <path class="edge" d="M411 85H456V110H501" marker-end="url(#o0105-arrow)" />
    <text class="edge-label" x="436" y="46">yes</text>
    <text class="edge-label" x="436" y="104">no</text>
    <g class="node node--proc"><rect x="1" y="45" width="180" height="50" rx="8" /><text x="91" y="70">Measure SLI</text></g>
    <g class="node node--call"><rect x="241" y="40" width="170" height="60" rx="8" /><text x="326" y="60">Budget left</text><text x="326" y="82">this window?</text></g>
    <g class="node node--ok"><rect x="501" y="5" width="190" height="50" rx="8" /><text x="596" y="30">Ship and try</text></g>
    <g class="node node--muted"><rect x="501" y="85" width="190" height="50" rx="8" /><text x="596" y="110">Reliability first</text></g>
  </svg>
  <figcaption>The same number serves product (how fast can we go) and engineering (what must we fix)</figcaption>
</figure>

Why teams like it:

- **Shared goal.** Developers want to ship, operators want stability. Both now watch one gauge.
- **Self-regulating.** A risky release is fine while budget remains. After a bad month, the team slows down on its own.
- **Prioritises work.** Estimate how much budget each failure class used, and fix the biggest first.
- **Lets you be too good.** If you end every window with most of the budget unused, your target is too tight or you are shipping too slowly. Spend it.

## Compute it

A four-week rolling window is a good starting point: it always holds the same number of weekends. Calendar windows (a month or a quarter) match planning but make mid-period forecasts uncertain. Whichever you choose, write it in the SLO.

```yaml
groups:
  - name: checkout-slo
    rules:
      - record: job:http_availability:ratio_rate28d
        expr: |
          sum by (job) (rate(http_requests_total{code!~"5.."}[28d]))
          /
          sum by (job) (rate(http_requests_total[28d]))
      - record: job:slo_error_budget:remaining_ratio
        expr: 1 - ((1 - job:http_availability:ratio_rate28d) / (1 - 0.999))
```

`remaining_ratio` is 1 for an untouched budget, 0 when spent, and negative when the SLO is missed. Plot it as a gauge in Grafana: see [Grafana architecture]({{ site.baseurl }}{% link _obs/10-01-grafana-architecture.md %}). Tools such as Grafana SLO can generate rules like these for you: see [SLOs as code]({{ site.baseurl }}{% link _obs/02-09-slos-as-code.md %}).

### How big was that incident?

Measure incidents in budget, not minutes. Say the budget is 20,000 bad requests, and a bad release failed 4,000 of them before rollback:

```
4,000 / 20,000 = 20% of the window's budget
```

Compare incident classes by their budget use. A bad release that costs 20% twice a month matters more than a rare hardware failure that costs 30% once a year.

> **Note:** A budget treats all bad requests alike. Four separate five-minute blips and one 20-minute outage cost the same but feel different. Look at the shape of the failures too, not only at the total.

## What counts

Decide before the first incident which events consume budget:

| Event | Usually counts? |
|---|---|
| Bug in your code | Yes |
| Failure of a dependency you chose | Yes, it is still your users' error |
| Planned maintenance | Yes, unless a maintenance window is agreed in advance |
| Load tests and security scans | No, exclude them from "valid" |
| Client errors (`4xx`) | No |

Rates of consumption, and when to wake someone, are in [burn rates]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}).

> **Key idea:** The error budget is 100% minus the SLO, measured in the same unit as the SLI, and it turns "ship or stabilise" into a decision you read off a gauge.
