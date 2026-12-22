---
title: "Cost of nines"
order: 2
level: risk-budgets
summary: "Why 100% is the wrong target: what each extra nine allows in downtime, what it costs, and how reliability trades against speed."
topics: ["availability", "nines", "downtime", "trade-offs"]
takeaways:
  - "Allowed downtime is `(1 - target) x period`; 99.9% over 30 days is 43.2 minutes."
  - "Each extra nine cuts allowed downtime tenfold and costs far more: zones, then regions, then no manual recovery steps."
  - "Never aim for 100%: users cannot tell, it stops releases, and your dependencies cannot reach it."
  - "Two zones do not multiply nines if they share a deploy pipeline, DNS provider or control plane."
---

## What a target allows

Availability targets are written as "nines". Turn each one into time you can actually be down:

| Target | Per 30 days | Per year |
|---|---|---|
| 99% | 7.2 hours | 3.65 days |
| 99.9% | 43.2 minutes | 8.76 hours |
| 99.95% | 21.6 minutes | 4.38 hours |
| 99.99% | 4.3 minutes | 52.6 minutes |
| 99.999% | 26 seconds | 5.3 minutes |

The arithmetic: allowed downtime = `(1 - target) x period`. For 99.9% over 30 days: `0.001 x 43,200 min = 43.2 min`.

At 99.99% a single slow rollback or a 5-minute DNS mistake can use the whole month.

## Each nine is a step up in cost

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 104" role="img" aria-label="Three availability targets in a row: 99 percent allows 7.2 hours a month, 99.9 percent allows 43 minutes, 99.99 percent allows 4.3 minutes. Between each pair, downtime shrinks tenfold while cost and delivery effort grow.">
    <defs><marker id="o0102-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M191 50H281" marker-end="url(#o0102-arrow)" />
    <path class="edge" d="M471 50H561" marker-end="url(#o0102-arrow)" />
    <text class="edge-label" x="236" y="38">10x less</text>
    <text class="edge-label" x="516" y="38">10x less</text>
    <text class="edge-label" x="236" y="72">more cost</text>
    <text class="edge-label" x="516" y="72">more cost</text>
    <g class="node node--ok"><rect x="1" y="20" width="190" height="60" rx="8" /><text x="96" y="40">99%</text><text x="96" y="62">7.2 h a month</text></g>
    <g class="node node--proc"><rect x="281" y="20" width="190" height="60" rx="8" /><text x="376" y="40">99.9%</text><text x="376" y="62">43 min a month</text></g>
    <g class="node node--call"><rect x="561" y="20" width="190" height="60" rx="8" /><text x="656" y="40">99.99%</text><text x="656" y="62">4.3 min a month</text></g>
  </svg>
  <figcaption>Downtime drops by a factor of ten per nine, but redundancy, testing and on-call effort rise steeply</figcaption>
</figure>

What typically changes as you climb:

| Step | What you must add |
|---|---|
| 99% to 99.9% | Health checks, automatic restarts, rollbacks, a real on-call rota |
| 99.9% to 99.99% | Multiple zones, gradual rollouts, automated failover, tested restores |
| 99.99% and up | Multiple regions, no manual steps in recovery, years of discipline |

## Why 100% is wrong

- **Users cannot tell.** Their phone, Wi-Fi, ISP and browser fail far more often than 99.99%. Extra service nines vanish in that noise.
- **It stops shipping.** Every release is a risk. A 100% target means no releases.
- **It is not reachable.** You depend on other systems with their own limits.

Pick the **lowest** target that keeps users happy, then spend the difference on features and experiments.

> **Note:** Redundancy maths can lie. Two zones that each give 99.9% do not give 99.9999%: they share a deploy pipeline, a DNS provider and a control plane. Count shared failure points before you multiply.

## Reliability versus velocity

Both cost the same scarce things: engineer time and attention. A team that spends everything on a fifth nine ships nothing; a team that never invests ships an unreliable product. The next modules give you a number (the error budget) to balance the two without arguing.

Where does the reliability go wrong most? In most services, **changes**. See [canary and promote]({{ site.baseurl }}{% link _cicd/14-05-canary-and-promote.md %}) for limiting the blast radius of each release.

> **Key idea:** Every extra nine cuts allowed downtime tenfold and raises cost sharply, so choose the lowest target your users will not notice, never 100%.
