---
title: "Risk tolerance"
order: 4
level: risk-budgets
summary: "How to decide how reliable a service should be: ask what users need, group services into tiers, and respect your dependencies' limits."
topics: ["risk", "tiers", "dependencies", "targets"]
takeaways:
  - "A reliability target is a business decision: ask about user expectations, revenue, contracts, competitors and failure type."
  - "Hard dependencies multiply: two 99.95% parts give at best 99.90%, so make them soft with a cache or fallback."
  - "Group services into a few tiers (critical, important, standard, best effort) rather than a unique target for each."
  - "Infrastructure can offer its own service tiers, such as a strict low-latency queue and a cheaper bulk one."
---

## Start from the user

A reliability target is a business decision. You find it by asking, not by measuring what the system happens to do today. Five questions:

| Question | Why it matters |
|---|---|
| What do users expect? | Paying customers in a checkout flow expect more than a nightly report reader |
| Is the service tied to revenue or to a contract? | Money loss and penalties raise the target |
| Free or paid? | Free users tolerate more |
| Who are the competitors, and how reliable are they? | Users compare |
| Which hurts more: a short total outage or a constant slow trickle of errors? | Decides what to measure |

Also look at the **type** of failure. For an ad-serving system, a missed ad costs a little. For a payment service, a lost order is a customer you will not get back. For a photo backup, one lost photo is worse than an hour of downtime.

## Consumer services

For a product with direct users, translate need into numbers:

- **Availability:** how many nines? See [cost of nines]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}).
- **Latency:** the share of requests faster than a limit that users feel. Averages hide the slow tail: see [averages and percentiles]({{ site.baseurl }}{% link _perf/02-11-averages-and-percentiles.md %}).
- **Failure shape:** brief and rare, or frequent and tiny? Same budget, different user pain.
- **Cost:** each extra nine takes money from other work.

## Infrastructure services

Infrastructure (databases, queues, storage, the platform itself) has other teams as its customers. Their needs differ per team, so a single number rarely fits.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 104" role="img" aria-label="A chain of four services: user, web app, checkout API and database. Each depends on the next. The web app cannot be more available than the checkout API and the database it relies on.">
    <defs><marker id="o0104-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H201" marker-end="url(#o0104-arrow)" />
    <path class="edge" d="M341 50H401" marker-end="url(#o0104-arrow)" />
    <path class="edge" d="M541 50H601" marker-end="url(#o0104-arrow)" />
    <text class="edge-label" x="171" y="38">calls</text>
    <text class="edge-label" x="371" y="38">calls</text>
    <text class="edge-label" x="571" y="38">calls</text>
    <g class="node node--muted"><rect x="1" y="20" width="140" height="60" rx="8" /><text x="71" y="40">User</text><text x="71" y="62">expects 99.9%</text></g>
    <g class="node node--proc"><rect x="201" y="20" width="140" height="60" rx="8" /><text x="271" y="40">Web app</text><text x="271" y="62">target 99.9%</text></g>
    <g class="node node--proc"><rect x="401" y="20" width="140" height="60" rx="8" /><text x="471" y="40">Checkout API</text><text x="471" y="62">target 99.95%</text></g>
    <g class="node node--call"><rect x="601" y="20" width="138" height="60" rx="8" /><text x="670" y="40">Database</text><text x="670" y="62">offers 99.95%</text></g>
  </svg>
  <figcaption>A service cannot be more reliable than the hard dependencies on its critical path</figcaption>
</figure>

Hard dependencies multiply. A path of two parts, 99.95% and 99.95%, gives `0.9995 x 0.9995 = 99.90%` at best. If your target is 99.95% you must either improve the dependencies or make them soft (cache, fallback, degrade).

## Tiers

Instead of a unique target per service, many teams define a few tiers and place each service in one:

| Tier | Example services | Availability | Typical response |
|---|---|---|---|
| 0, critical | Login, checkout, payments | 99.95% to 99.99% | 24/7 on-call, page on budget burn |
| 1, important | Search, product pages | 99.9% | On-call in business plus evenings |
| 2, standard | Internal tools, admin UI | 99.5% | Ticket, next business day |
| 3, best effort | Batch reports, dev environments | no target | None |

Infrastructure can also offer **tiers of service** to its users: for example a "low latency" queue class with strict limits and a "bulk" class that is cheaper and may be delayed. Users choose, and pay in cost or in priority, for what they need.

> **Note:** The numbers in the table are an illustration. Take your own from users, contracts and cost, and revisit them each year.

> **Key idea:** A target comes from user needs and the limits of your dependencies, so group services into a few tiers and never promise more than your critical path can deliver.
