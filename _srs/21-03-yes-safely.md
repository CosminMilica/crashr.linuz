---
title: "Yes, safely"
order: 3
level: culture
summary: "Avoid the culture of no: measure risk, bound it with layers and error budgets, and accept that failure will happen, so rehearse it and learn from it."
topics: ["culture of yes", "error budget", "inevitability", "postmortems"]
takeaways:
  - "A culture of no comes from fear of blame; layers like least privilege, staged rollout and rollback mean no one is the last line."
  - "An error budget turns is it too risky into arithmetic: budget left means ship freely, spent means pause and fix reliability."
  - "The same budget idea works for security, for example a ceiling on overdue critical vulnerabilities."
  - "100% is never the right target, because each extra nine costs more."
  - "Treat failure as inevitable: rehearse it, run blameless postmortems and study other companies incident reports."
---

## The culture of no

After a breach or a costly outage, an organization drifts toward refusing anything risky. Each "no" feels responsible, but a company that never takes risk stops building. The healthy alternative is **a culture of yes**: say yes when the opportunity is worth it, and take the risk deliberately, which means you can assess and measure it.

The usual cause of a reflexive "no" is fear of personal blame. A reviewer who believes they are the last line of defense will refuse anything they cannot fully check. No human review finds every flaw. So take the weight off individuals and put it on the design:

| Layer | What it does when a reviewer misses something |
|---|---|
| least privilege | a mistake touches a small part of the system |
| resilience and isolation | one failure does not spread |
| testing and staged rollout | the problem shows up on 1% of traffic, not all of it |
| monitoring and fast rollback | the damage window is short |

The book's example: a cloud platform wanted to run customers' untrusted code. The security team could have called that too dangerous. Instead product and security built a hardened, layered design together, shipped it, and gained trust that made the next improvement easier.

## Error budgets

An **error budget** is a number that turns the argument "is it too risky?" into arithmetic. Pick a reliability target, for example 99.9% of requests succeed over 30 days. The remaining 0.1% is the budget you may spend on change, experiments and surprises.

- Budget left: teams ship risky changes freely.
- Budget spent: risky launches pause and the team works on reliability until it recovers.

Nobody argues about feelings, and innovation gets a safe space. The same idea works for security: a ceiling on the number of overdue critical vulnerabilities, or on the age of the oldest unpatched one, is a budget you can track.

> **Note:** 100% is never the right target. Each extra nine costs more, and users usually cannot tell the difference between 99.99% and 99.999% on their side of the internet.

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 184" role="img" aria-label="A risky request goes to a risk assessment. Then comes the question whether the error budget has room. If yes, ship with guardrails such as canary and review. If the budget is spent, pause risky launches and fix reliability first.">
    <defs><marker id="cul3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 32H199" marker-end="url(#cul3-head)" />
    <path class="edge" d="M361 32H399" marker-end="url(#cul3-head)" />
    <path class="edge" d="M561 32H599" marker-end="url(#cul3-head)" />
    <path class="edge" d="M481 54V116" marker-end="url(#cul3-head)" />
    <path class="edge" d="M681 54V116" marker-end="url(#cul3-head)" />
    <text class="edge-label" x="580" y="20">yes</text>
    <text class="edge-label" x="520" y="88">spent</text>
    <text class="edge-label" x="730" y="88">with</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="44" rx="8" /><text x="81" y="32">request</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="160" height="44" rx="8" /><text x="281" y="32">assess risk</text></g>
    <g class="node node--call"><rect x="401" y="10" width="160" height="44" rx="8" /><text x="481" y="32">budget left?</text></g>
    <g class="node node--ok"><rect x="601" y="10" width="160" height="44" rx="8" /><text x="681" y="32">ship, guarded</text></g>
    <g class="node node--muted"><rect x="401" y="118" width="160" height="44" rx="8" /><text x="481" y="140">fix first</text></g>
    <g class="node node--muted"><rect x="601" y="118" width="160" height="44" rx="8" /><text x="681" y="140">canary + review</text></g>
  </svg>
  <figcaption>Yes with guardrails when the budget has room, a pause for reliability work when it does not</figcaption>
</figure>

## The culture of inevitability

Every system eventually fails and every organization eventually has an incident. Teams that accept this are calm when it happens. They:

- **talk openly** about how things could break, and set aside time to rehearse: tabletop exercises, red-team attacks, hands-on restore tests, role-played disasters (the Disaster planning section covers how);
- run **blameless postmortems**: ask which conditions let the failure happen and fix them, instead of asking who did it (the Recovery & aftermath section covers the format);
- **study other people's failures**: public incident reports from other companies are free lessons in scenarios you have not met yet;
- keep skills fresh by using them. Incident response learned once and never practiced is gone when needed.

The book points to the official investigation into the 2003 Space Shuttle Columbia loss. Its finding is that the organization's habits, not just a technical fault, let the problem go unheard. The report is public, and leaders can read it as a case study of how culture causes failure.

> **Key idea:** say yes to risk you can bound: layer your protections so no single reviewer is the last line, spend an error budget on purpose, and treat failure as certain, so rehearse it and learn from it without blame.
