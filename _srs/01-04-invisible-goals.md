---
title: "Invisible goals"
order: 4
level: intersection
summary: "Reliability and security are emergent, easy to cut when things are quiet, and measured differently. Simplicity helps with both."
topics: ["emergent properties", "error budget", "adversarial testing", "simplicity"]
takeaways:
  - "Reliability and security belong to the whole system, so think about them from the first design and keep re-checking every release."
  - "When they work nothing happens, which is why they get deferred until after launch."
  - "Reliability has SLOs and error budgets; security has no budget number and relies on design review and adversarial testing."
  - "Reliability asks how often it fails; security asks what the attacker can reach and whether you would notice."
  - "A smaller design has fewer entry points and fits in a responder's head at 3 a.m."
---

## Emergent and hard to bolt on

Speed or a button label belongs to one component. Reliability and security belong to the **whole**: they come from how many parts interact, and a harmless-looking change to one part can alter the result. Two consequences:

- Think about both from the first design, because adding them at the end means redesign.
- Keep checking forever. Each release, dependency bump and config change can break a property that held yesterday.

## Quiet is the sign of success

When both work, nothing happens, and so they look like a cost with no benefit. That is why they get deferred "until after launch".

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="A cycle: all quiet, seen as a cost, cut or deferred, then an outage or breach makes the cost visible. A countermeasure under the second step: report concrete results on good days, such as availability against targets, patch times and test findings.">
    <defs><marker id="inv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 42H195" marker-end="url(#inv-head)" />
    <path class="edge" d="M367 42H391" marker-end="url(#inv-head)" />
    <path class="edge" d="M563 42H587" marker-end="url(#inv-head)" />
    <path class="edge" d="M282 128V66" marker-end="url(#inv-head)" />
    <text class="edge-label" x="340" y="98">counter</text>
    <g class="node node--muted"><rect x="1" y="20" width="170" height="44" rx="8" /><text x="86" y="42">all quiet</text></g>
    <g class="node node--proc"><rect x="197" y="20" width="170" height="44" rx="8" /><text x="282" y="42">seen as cost</text></g>
    <g class="node node--call"><rect x="393" y="20" width="170" height="44" rx="8" /><text x="478" y="42">cut or defer</text></g>
    <g class="node node--call"><rect x="589" y="20" width="170" height="44" rx="8" /><text x="674" y="42">outage, breach</text></g>
    <g class="node node--ok"><rect x="1" y="130" width="560" height="44" rx="8" /><text x="281" y="152">report on good days: targets, patch times, test results</text></g>
  </svg>
  <figcaption>Concrete reporting on quiet days breaks the cycle before an incident does</figcaption>
</figure>

The cost of neglect can be huge: a reported price cut of 350 million dollars on a company acquisition after breaches, or an airline losing about 60% of a day's flights after one power failure. Good communication on quiet days builds trust: honest, concrete numbers, with no jargon and no empty reassurance.

## Assessing risk: two methods

Perfect is not achievable, so you weigh the cost of an event against the cost of preventing it. The measurement differs.

| | Reliability | Security |
|---|---|---|
| Model | failures are roughly independent, so you can compose probabilities | the adversary picks the weakest part, so parts are not independent |
| Planning tool | SLOs and **error budgets**: how much unreliability you may spend | there is no equivalent budget number |
| Evidence | load tests, failure injection, production data | design review, **adversarial testing** (red teams, simulated attacks from a defined attacker's view) |
| Question | how often will it fail, for how long | what can the attacker reach, and would we notice |

## Simple wins twice

A smaller design has fewer entry points, fewer surprising interactions, and fits in a responder's head at 3 a.m. That shortens time to repair and makes the system easier to audit. Put each security or reliability rule in one small component that you can reason about alone, instead of scattering it. The Understandability section develops this.

> **Note:** simplicity is not the same as few features. A simple design has clear boundaries and a few ways to do each thing, and you can still build a lot with it.

> **Key idea:** reliability and security are emergent, invisible when they work, and easy to defer. Keep them in from the first design, report on them on quiet days, and use simplicity to make both easier to assess.
