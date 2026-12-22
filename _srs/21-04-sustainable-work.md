---
title: "Sustainable work"
order: 4
level: culture
summary: "Keep security and reliability work going for years: balance reactive and proactive time, rotate the load, avoid heroics, and exit emergency mode cleanly."
topics: ["sustainability", "toil", "burnout", "emergency mode"]
takeaways:
  - "Heroics do not last: measure operations load against improvement time, and spread on-call load so no single hero holds it up."
  - "Make emergencies repeatable with runbooks, roles and handovers, and treat burnout and morale as planning inputs."
  - "Spend part of every week removing the causes of repeated incidents, so the freed time pays for the next fix."
  - "Say when an all-hands emergency ends, flag every bypass of normal practice, and keep a small standby group for fast exceptions."
  - "An emergency every quarter is the normal state, so fix the incentives or the staffing."
---

## Heroics do not last

Security and reliability are never finished. An organization that treats them as a sprint runs out of people. A culture of sustainability gives the work enough staff and time, and plans for the long haul. Four signs of it:

- **Measured workload**: you know how much time goes to operations (incidents, on-call, patching) and how much to improvement.
- **Spread load**: no one person carries the weight alone, and emergency duty rotates. If a single hero holds the system together, that is a risk to fix.
- **Repeatable emergencies**: runbooks, roles and handovers mean a crisis is a process, not an adventure.
- **People health in the plan**: stress, burnout and morale are planning inputs. When capacity is short you add people or defer work on purpose, instead of letting quality slide silently.

Large organizations can run "follow the sun" shifts, so nobody works nights routinely, and keep operational staff on a split: part of their time on operations, the rest on improvements. Smaller teams get the same effect with a rotation, limits on how much on-call load one person carries, and a protected block of time each week for fixing the causes of pages.

## The virtuous cycle

Operational pain is also the best list of what to fix. If part of every week goes to removing the causes of repeated incidents, the toil shrinks and the time it frees pays for the next fix.

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 184" role="img" aria-label="A cycle: incidents and toil lead to automation, automation frees time, free time goes to improving systems, and the improved systems cause fewer incidents, which closes the loop back to incidents and toil.">
    <defs><marker id="cul4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 32H199" marker-end="url(#cul4-head)" />
    <path class="edge" d="M361 32H399" marker-end="url(#cul4-head)" />
    <path class="edge" d="M561 32H599" marker-end="url(#cul4-head)" />
    <path class="edge" d="M681 54V130H81V56" marker-end="url(#cul4-head)" />
    <text class="edge-label" x="381" y="118">fewer incidents</text>
    <g class="node node--call"><rect x="1" y="10" width="160" height="44" rx="8" /><text x="81" y="32">incidents, toil</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="160" height="44" rx="8" /><text x="281" y="32">automate</text></g>
    <g class="node node--proc"><rect x="401" y="10" width="160" height="44" rx="8" /><text x="481" y="32">time freed</text></g>
    <g class="node node--ok"><rect x="601" y="10" width="160" height="44" rx="8" /><text x="681" y="32">improve systems</text></g>
  </svg>
  <figcaption>Pay toil down with automation, spend the freed time on the causes, and the load shrinks again</figcaption>
</figure>

## When you must go all hands

Sometimes a serious breach, or several systems missing their reliability targets for too long, forces an emergency effort. Teams may drop everything else and bend normal practice. That can be right, but it can also leave damage behind. These rules keep the exit clean:

| Rule | Why |
|---|---|
| say clearly that it is temporary, and when it should end | an emergency rule that becomes permanent, such as manual checks on every deploy, turns into toil and resentment |
| keep a small standby group that knows the risks and may approve exceptions fast | speed without losing the safety net |
| flag every bypass of normal practice | one-off exceptions are fixed later, not forgotten |
| in the postmortem, ask which incentives led here | for example, features valued over reliability and security work builds the debt that causes the next emergency |

> **Note:** an emergency that happens every quarter is not an emergency, it is the normal state and your plan is wrong. Fix the incentives or the staffing.

> **Key idea:** sustainable security and reliability need steady staffing, spread load and automation of toil; treat emergency mode as temporary, labelled and followed by a look at what pushed you there.
