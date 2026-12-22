---
title: "SLO control loop"
order: 7
level: slos
summary: "An SLO is a control loop: measure the SLI, compare it with the target, decide whether to act, act, and measure again."
topics: ["control loop", "error budget", "burn rate", "expectations"]
takeaways:
  - "The loop is measure, compare, decide, act, then measure again to see if it worked."
  - "Budget remaining says how much is left; burn rate says how fast you spend it, and 1 means exactly the whole budget by window end."
  - "A burn rate of 6 on a 28-day SLO empties the budget in about 4.7 days; the raw SLI would not show that."
  - "Agree the policy before you need it: plenty left means ship, low means slow down, spent means freeze risky changes."
  - "Publish the SLO, not the measured number, and keep a tighter internal target."
---

## Four steps, repeated forever

An SLO is only useful if something changes when you miss it. The loop is simple:

1. **Measure** the SLI.
2. **Compare** it with the SLO and the budget left.
3. **Decide** whether to act, and what the cause is.
4. **Act**, then go back to step 1 and see if it worked.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="A loop of four steps. Measure the SLI, compare it with the SLO and budget, diagnose the cause, act. After acting, the arrow returns to measure so you can see whether the change worked.">
    <defs><marker id="o0207-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40H201" marker-end="url(#o0207-arrow)" />
    <path class="edge" d="M361 40H401" marker-end="url(#o0207-arrow)" />
    <path class="edge" d="M561 40H601" marker-end="url(#o0207-arrow)" />
    <path class="edge" d="M681 70V100H81V72" marker-end="url(#o0207-arrow)" />
    <text class="edge-label" x="381" y="116">did it work?</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="60" rx="8" /><text x="81" y="30">1 measure</text><text x="81" y="52">the SLI</text></g>
    <g class="node node--call"><rect x="201" y="10" width="160" height="60" rx="8" /><text x="281" y="30">2 compare</text><text x="281" y="52">with the SLO</text></g>
    <g class="node node--proc"><rect x="401" y="10" width="160" height="60" rx="8" /><text x="481" y="30">3 decide</text><text x="481" y="52">and diagnose</text></g>
    <g class="node node--ok"><rect x="601" y="10" width="160" height="60" rx="8" /><text x="681" y="30">4 act</text><text x="681" y="52">on the cause</text></g>
  </svg>
  <figcaption>Without a target in step 2, steps 3 and 4 have no trigger: every dip is either ignored or an emergency</figcaption>
</figure>

An example of the loop: p95 latency of the search API is creeping up and will cross the target in about a day. You hypothesize a CPU limit on the pods, check it, raise the replica count or fix the hot query, and watch the SLI come back. Without the SLO you would not know *whether* or *when* to bother.

## Step 2 in practice: budget and burn

Compare two numbers, not one:

| Number | Question | Typical use |
|---|---|---|
| **Budget remaining** | how much of the window's allowance is left? | weekly review, release decisions |
| **Burn rate** | how fast am I spending it right now? | alerting; 1 = on track to use exactly the whole budget by the end of the window |

A burn rate of 6 on a 28-day SLO means the budget would be gone in about 4.7 days. That is a ticket-or-page decision, and the SLI itself (say, 99.4% right now) would not tell you that. The full alert design is in [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}); the Workbook's multi-window multi-burn-rate method is what Sloth, Pyrra and Grafana SLO generate for you, see [SLOs as code]({{ site.baseurl }}{% link _obs/02-09-slos-as-code.md %}).

A minimal rule set for the loop, for a 99.9% availability SLO (tested with `promtool test rules`):

{% raw %}
```yaml
groups:
  - name: checkout-slo-loop
    rules:
      - record: checkout:sli_error:ratio_rate1h
        expr: |
          sum(rate(http_requests_total{job="checkout", code=~"5.."}[1h]))
          /
          sum(rate(http_requests_total{job="checkout"}[1h]))
      - record: checkout:error_budget_burn:rate1h
        expr: checkout:sli_error:ratio_rate1h / (1 - 0.999)
      - record: checkout:error_budget_remaining:ratio28d
        expr: |
          1 - (
            sum(increase(http_requests_total{job="checkout", code=~"5.."}[28d]))
            /
            sum(increase(http_requests_total{job="checkout"}[28d]))
          ) / (1 - 0.999)
      - alert: CheckoutBudgetBurningFast
        expr: checkout:error_budget_burn:rate1h > 6
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "Checkout burns its error budget {{ $value | humanize }} times too fast"
```
{% endraw %}

`error_budget_remaining` is 1 when nothing has failed, 0 when the budget is spent, and negative when you are over. Run a 28-day `increase()` as a recording rule, not in a dashboard panel, so it is computed once.

> **Note:** A single-window alert like the one above is a teaching sketch. It either pages late or pages on short blips. Use the two-window pair from the Workbook for real alerts.

## What the loop decides

The loop is also how the budget drives priorities. Agree on the policy before you need it:

| Budget state | Decision |
|---|---|
| plenty left | ship features, run risky changes, try the migration |
| low or falling fast | slow down releases, add tests, finish the reliability work already in the backlog |
| spent | freeze risky changes until the window recovers; the next work item is reliability |
| unused for months | the target may be too low: tighten it, or take more risk |

Write this as an error budget policy that product and engineering both signed. A freeze that only one side believes in is never applied.

## SLOs set expectations

Publishing an SLO tells users and dependent teams what to build on. A photo app can accept a store that is cheap and slightly less available; a billing system cannot. For that to work:

- Publish the **SLO**, not the measured number. The measured number may drift higher for a while.
- Keep an internal target tighter than the published one, so you see a chronic problem before users do. The details are in [agreements]({{ site.baseurl }}{% link _obs/02-08-agreements.md %}).
- If you far exceed the target for a long time, users will quietly depend on the better number. The choices are in [choosing targets]({{ site.baseurl }}{% link _obs/02-06-choosing-targets.md %}).

Today most of the loop is automated: recording rules do steps 1 and 2, alerts start step 3, and a dashboard shows the budget. People remain for diagnosis and action.

> **Key idea:** An SLO turns monitoring into a loop of measure, compare, decide, act; the budget remaining and the burn rate are the two numbers that tell you when the loop needs a human.
