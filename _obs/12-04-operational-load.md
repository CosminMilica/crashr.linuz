---
title: "Operational load"
order: 4
level: on-call
summary: "Too much load burns people out, too little makes them rusty. How to measure both and what to do, including giving the pager back."
topics: ["overload", "underload", "toil", "pager back"]
takeaways:
  - "Overload shows as pages above budget, many alerts per incident and tickets piling up."
  - "Fix it in order: tune, group, automate, fix the cause, lend a hand."
  - "Do not relax a good symptom alert just because it fires; that hides a real problem."
  - "As a last step, a team can hand paging back to the developers until the service meets the bar."
  - "Underload is a danger too: keep rotations small enough for a shift every few months, and run game days."
---

Two opposite problems hurt on-call. One is easy to see. The other hides.

## Overload

Symptoms you can measure, as goals the team agrees on:

- Pages per shift above budget (for example over two incidents per 12 hours).
- More than one alert per incident (fan-out).
- Tickets piling up faster than they close.
- Low-urgency alerts that interrupt the same person every hour.

Common causes: monitoring that does not match the SLO, bugs in production, slow or manual fixes, and changes shipped without the team's input. Walk the list in this order.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 145" role="img" aria-label="Order of fixes for overload: tune alerts, group duplicates, automate repeats, fix the root cause with the developers, and as a last step give the pager back.">
    <defs><marker id="o1204-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="132" height="40" rx="8" /><text x="67" y="22">tune alerts</text></g>
    <g class="node node--proc"><rect x="173" y="1" width="132" height="40" rx="8" /><text x="239" y="22">group them</text></g>
    <g class="node node--proc"><rect x="345" y="1" width="132" height="40" rx="8" /><text x="411" y="22">automate</text></g>
    <g class="node node--ok"><rect x="517" y="1" width="180" height="40" rx="8" /><text x="607" y="22">fix root cause</text></g>
    <g class="node node--call"><rect x="517" y="101" width="180" height="40" rx="8" /><text x="607" y="122">pager back</text></g>
    <path class="edge" d="M133 21H173" marker-end="url(#o1204-arrow)" />
    <path class="edge" d="M305 21H345" marker-end="url(#o1204-arrow)" />
    <path class="edge" d="M477 21H517" marker-end="url(#o1204-arrow)" />
    <path class="edge" d="M607 41V101" marker-end="url(#o1204-arrow)" />
    <text class="edge-label" x="599" y="76" style="text-anchor:end">no progress</text>
  </svg>
  <figcaption>From cheap fixes to the last resort</figcaption>
</figure>

1. **Tune.** Page only on symptoms that threaten the SLO ([burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %})) and demote the rest to tickets. Do not relax a good symptom alert just because it fires; that hides a real problem.
2. **Group.** Aim for one page per incident. Group by service, inhibit downstream alerts, silence known duplicates during an incident ([inhibit and silence]({{ site.baseurl }}{% link _obs/09-04-inhibit-and-silence.md %})).
3. **Automate.** If the answer to a page is always the same script, run the script and page only when it fails.
4. **Fix the cause.** Reserve time each quarter for the top paging causes. Ask the owning developers to join, with shared goals. Pages are evidence for that conversation.
5. **Lend a hand.** Temporarily moving an experienced engineer to an overloaded team gives it room to work.

## Giving the pager back

If a service is not ready for the team's standards and the fix needs months, the team that carries the pager can hand paging back to the developers who build it, until the service meets the bar. This is rare because it is nearly always possible to agree on reduction goals first. It works as a negotiation, and it only works if the team that owns the code can really be paged.

Not every organisation has a separate operations team. If "you build it, you run it" is already your model, the same logic applies inside the team: when a service eats all the sleep, the roadmap changes to fix it.

## The quiet danger: underload

A system that never pages is not safe by itself. Engineers who are never on-call lose confidence or become over-confident, and the gaps show up in the first big incident. Counter it:

- Keep rotations small enough that everyone takes a shift every few months. The book suggests at least once or twice per quarter.
- Run game days and tabletop exercises on real past incidents.
- Rehearse restores and failovers ([testing live]({{ site.baseurl }}{% link _srs/16-07-testing-live.md %})) so that the rare event is not the first time.
- Rotate people through the on-call of services they do not own, as shadows.

> **Note:** Underload is a balance, not a goal. A rotation with ten times too many people is as wrong as one with too few.

> **Key idea:** watch load in both directions: fix noisy pages in order (tune, group, automate, root cause), give the pager back only as a last step, and keep quiet rotations in practice.
