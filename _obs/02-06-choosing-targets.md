---
title: "Choosing targets"
order: 6
level: slos
summary: "How to pick the number: from user needs, not from today's graph; few SLOs, a safety margin, and a check against your dependencies."
topics: ["targets", "dependencies", "margin", "iteration"]
takeaways:
  - "The target is a product decision that product, developers and on-call must all accept."
  - "Start from user need and leave a margin: if last month showed 99.93%, commit to 99.9%, not 99.93%."
  - "Serial hard dependencies multiply availability, so raise the weak link, make it soft, or lower the promise."
  - "Beating the target by a lot for a long time makes users depend on the higher number; raise the SLO or spend the budget."
  - "Never meet a target by quietly excluding bad days from the SLI; review each SLO on a schedule."
---

## The number is a product decision

Engineers can measure; they cannot decide alone how reliable a service must be. The target answers "how unhappy are users at this level?", so it needs the product owner, the developers and the people on call to agree. If all three cannot accept it, it is the wrong number.

## Rules for the first number

| Rule | Why |
|---|---|
| Start from what users need, then check history | a target copied from today's graph freezes today's accidents into a promise |
| Today's performance is still a fine **starting point** | the Workbook softens the book here: with no other data, start from last month's measurement, round it down and review it |
| Keep it simple | one ratio, one window, no exceptions list |
| Few SLOs | 1 to 3 per journey; every extra one dilutes attention |
| Leave a margin | aim below what you usually achieve; the gap is room for deploys and accidents |
| Be ready to change it | the first target is a draft; review it every quarter |

Rounding example: last month showed 99.93% of requests good. Start with 99.9%, not 99.93%. A typical month then uses about 70 percent of the budget and leaves 30 percent as room for change. Do not write 99.99% because "more nines is better": see [cost of nines]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}).

## Check the ceiling set by dependencies

If your request needs several services in series and each can fail, the availabilities multiply.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="A checkout request passes through the checkout service at 99.9 percent, then a payment provider at 99.95 percent, then a database at 99.9 percent. In series these multiply to about 99.75 percent, which is the most the whole chain can offer unless failures are retried or degraded gracefully.">
    <defs><marker id="o0206-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H236" marker-end="url(#o0206-arrow)" />
    <path class="edge" d="M386 40H471" marker-end="url(#o0206-arrow)" />
    <path class="edge" d="M621 40H651" marker-end="url(#o0206-arrow)" />
    <g class="node node--proc"><rect x="1" y="10" width="150" height="60" rx="8" /><text x="76" y="30">checkout</text><text x="76" y="52">99.9%</text></g>
    <g class="node node--proc"><rect x="236" y="10" width="150" height="60" rx="8" /><text x="311" y="30">payment API</text><text x="311" y="52">99.95%</text></g>
    <g class="node node--proc"><rect x="471" y="10" width="150" height="60" rx="8" /><text x="546" y="30">database</text><text x="546" y="52">99.9%</text></g>
    <g class="node node--call"><rect x="651" y="10" width="110" height="60" rx="8" /><text x="706" y="30">ceiling</text><text x="706" y="52">99.75%</text></g>
    <g class="node node--muted"><rect x="1" y="86" width="760" height="34" rx="8" /><text x="381" y="103">0.999 x 0.9995 x 0.999 = 0.9975</text></g>
  </svg>
  <figcaption>A chain is weaker than its weakest link: three good services in series cannot honestly promise 99.9% to the caller</figcaption>
</figure>

Three ways out: raise the weak link, remove the hard dependency (cache, queue, fallback), or lower the promise. Retries and graceful degradation can beat the arithmetic for transient failures, but measure that; do not assume it. Note that the "99.9%" of a dependency is its SLO or SLA, not a measured fact; check the real numbers before you rely on them.

## Do not overachieve either

A service that beats its SLO by a wide margin for a long time teaches its users that the higher number is the contract. They stop handling failure, and the day you fail they are hurt. The book's answer was to cause planned outages to use up the budget. That works for a shared platform, but it is not the first thing to try. Today you have more choices:

| If you are far above the target | Do |
|---|---|
| for a quarter or more | raise the SLO, or spend the budget on faster releases and riskier changes |
| a platform others depend on | publish the real SLO and test dependents with fault injection in game days |
| the SLO was never needed | retire it: fewer SLOs is a feature |

> **Note:** If you cannot meet the target without heroics, the target is too high, or the service needs investment. Never meet it by quietly excluding the bad days from the SLI.

## Iterate

Review each SLO against reality at fixed intervals. A target that never alerts, or alerts all the time, or disagrees with user reports, is wrong in one direction or the other. Adjust the target if the SLI is right; adjust the SLI if the target is right.

> **Key idea:** Choose the target from user need with a margin below demonstrated performance, keep SLOs few, check the ceiling set by your dependencies, and revise it on a schedule.
