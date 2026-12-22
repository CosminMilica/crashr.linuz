---
title: "Agreements"
order: 8
level: slos
summary: "An SLA is an SLO with consequences written into a contract. How it differs in practice, and why the internal target must sit above it."
topics: ["SLA", "contract", "credits", "margin"]
takeaways:
  - "An SLA is an SLO with a price on missing it; the difference is the consequence, not the number."
  - "Give lawyers facts: how often you met it, what one more nine costs, what you do not control, how it is measured."
  - "An SLA must define metric, measurement point, exclusions, remedy, claim process and reporting."
  - "Nest the targets: an internal SLO tighter than the SLA gives chronic problems room before they cost money."
  - "Build the SLA dashboard from the contract text, with the same window and exclusions."
---

## SLO or SLA?

The difference is not the number. It is what happens when you miss it.

| | SLO | SLA |
|---|---|---|
| Who it is for | your own teams, sometimes published to users | a paying customer or partner |
| Miss it and... | you slow down changes and fix reliability | you owe something: credits, a refund, sometimes the right to leave |
| Who writes it | engineering and product | business and legal, with engineering input |
| Easy to change? | yes, in a review | no: it is a contract, and the wider the audience, the harder to amend |

Most services need SLOs. Only some need an SLA. A free internal tool has no SLA; a paid API usually has one.

## The SRE job in an agreement

Lawyers pick the consequences. Your part is to give them facts:

- How often did you meet this number over the last year, per window?
- What would it cost to move one nine higher? See [cost of nines]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}).
- Which parts of the number are not in your hands (a third-party provider, the customer's own network)?
- Can the number be **measured** in a way both sides accept?

Much of the advice for SLOs applies here too: simple, few, tied to what users feel. The extra advice is to be conservative. You cannot quietly delete a number from a contract the way you retire an SLO.

## What an SLA must define

| Clause | Example for a paid checkout API |
|---|---|
| Metric | share of valid requests answered without a 5xx in the billing month |
| Measurement point | at the provider edge, from the provider's own metrics |
| Exclusions | announced maintenance windows, customer-caused errors, force majeure |
| Remedy | service credit, as a share of the monthly fee, by band |
| Claim process | customer files within 30 days, with request IDs |
| Reporting | a public status page and a monthly report |

An illustrative credit table (not from any real contract):

| Monthly availability | Credit |
|---|---|
| below 99.5% | 10% of the fee |
| below 99.0% | 25% of the fee |
| below 95.0% | 100% of the fee |

Typical remedies are credits, not damages. If your customers can leave after repeated misses, say so explicitly: that clause is what makes the SLA matter.

> **Note:** If you never measure the SLA metric the way the contract states it (same window, same exclusions), you cannot tell whether you owe credits. Build the dashboard from the contract text.

## Nested targets: the margin

Put the targets in a ladder, each tighter than the one outside it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 118" role="img" aria-label="Three targets from tightest to loosest. An internal alert target of 99.95 percent, an SLO of 99.9 percent that the team works to, and an SLA of 99.5 percent written in the contract. Missing the internal target is a warning, missing the SLO freezes risky changes, missing the SLA costs credits.">
    <defs><marker id="o0208-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 40H271" marker-end="url(#o0208-arrow)" />
    <path class="edge" d="M511 40H541" marker-end="url(#o0208-arrow)" />
    <g class="node node--ok"><rect x="1" y="10" width="240" height="60" rx="8" /><text x="121" y="30">internal target 99.95%</text><text x="121" y="52">miss: look early</text></g>
    <g class="node node--proc"><rect x="271" y="10" width="240" height="60" rx="8" /><text x="391" y="30">SLO 99.9%</text><text x="391" y="52">miss: freeze risk</text></g>
    <g class="node node--call"><rect x="541" y="10" width="220" height="60" rx="8" /><text x="651" y="30">SLA 99.5%</text><text x="651" y="52">miss: pay credits</text></g>
    <g class="node node--muted"><rect x="1" y="84" width="760" height="30" rx="8" /><text x="381" y="99">each step outward is looser and costs more to miss</text></g>
  </svg>
  <figcaption>Each ring of margin gives you time to react before the next, more expensive, one is breached</figcaption>
</figure>

The gap between the SLO and the SLA is room for the **chronic** problems that never cause a headline outage but eat budget slowly. A tighter internal number also lets you trade performance for cost or simplicity (a cheaper database, a refactor) without disappointing anyone outside.

## Tooling today

- One definition, two views: keep the SLO as code (see [SLOs as code]({{ site.baseurl }}{% link _obs/02-09-slos-as-code.md %})) and derive the SLA report from the same SLI, with the contract's exclusions as a filter.
- Keep the evidence: keep raw request counters long enough for a billing-period dispute.
- Link the SLA to the [error budget loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %}): the SLO budget runs out well before the SLA is at risk.

> **Key idea:** An SLA is an SLO with a price on missing it; promise less than your SLO, measure it exactly as the contract says, and keep a tighter internal target so you react before it costs money.
