---
title: "Disasters"
order: 1
level: disaster-planning
summary: "What counts as a disaster for a system, why it rarely announces itself, the four phases of a response and why you set exit criteria early."
topics: ["disaster", "response phases", "exit criteria"]
takeaways:
  - "Disasters rarely arrive as a flash; the first sign is a small, ambiguous signal like an odd alert or ticket."
  - "Split every response into four phases: immediate response, short-term recovery, long-term recovery, resumption."
  - "Write the exit criteria early, or incidents drag on for weeks or end by tiredness instead of evidence."
  - "A critical, actively exploited vulnerability is a disaster: give it an owner, a deadline and a way to verify every fix."
---

## Plan for the failure you will have

You can build a system with care and still lose it. Hardware dies, a configuration goes wrong, an attacker gets in, a vendor ships a bad update. Disaster planning is the work you do **before** that day so that people and systems already know what to do. It sits near the end of the development cycle: first you build the thing, then you decide how to survive its worst day.

Hoping is not a plan. The goal is a plan you keep practising, so your ability to recover gets better every quarter.

## What counts as a disaster

In this section "disaster" and "crisis" mean the same: any situation that could justify declaring an incident and starting a response. Reliability failures and security incidents are both included, because the response machinery is the same.

| Kind | Example | How it shows up |
|---|---|---|
| natural | flood, fire, earthquake, a heat wave in a data centre | obvious, but the damage to your systems is not |
| infrastructure | a failed component, a bad configuration push | unclear at first, small or huge in effect |
| outage | customers cannot use the product | visible from outside |
| slow degradation | a service running close to its limit | easy to miss until it tips over |
| intrusion | an attacker with access for weeks | often silent |
| data exposure | records leaked or sent to the wrong party | found by an outsider |
| urgent vulnerability | a critical flaw with a public exploit | treated like an attack that is about to happen |
| bad update from a supplier | in July 2024 a faulty security-vendor update crashed millions of Windows machines | self-inflicted, wide and fast |

Real disasters rarely arrive as a flash. You first smell smoke: a strange alert, an odd customer ticket, an accounting number that does not add up. By the time it is obviously a fire you are already in it. So the plan must say what to do with **small, ambiguous signals**, not only with the clear ones.

> **Note:** an urgent vulnerability counts. Treat a critical, actively exploited flaw like an incoming attack: it needs an owner, a deadline and a way to check that every system is fixed.

## Four phases

Split every response plan into phases, so each phase can have its own goal, people and tools:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="Four phases of a disaster response from left to right: immediate response, short-term recovery, long-term recovery and resumption of operations. Under each phase is its goal: stop the harm, get the service back, fix the root cause, normal operations. The exit criteria for the incident are agreed during the short-term recovery phase.">
    <defs><marker id="disaster-phase-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M159 40H200" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M359 40H400" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M559 40H600" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M80 62V100" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M280 62V100" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M480 62V100" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M680 62V100" marker-end="url(#disaster-phase-head)" />
    <path class="edge" d="M280 144V186" marker-end="url(#disaster-phase-head)" />
    <text class="edge-label" x="370" y="166">defined here</text>
    <g class="node node--call"><rect x="1" y="18" width="158" height="44" rx="8" /><text x="80" y="40">immediate</text></g>
    <g class="node node--proc"><rect x="201" y="18" width="158" height="44" rx="8" /><text x="280" y="40">short-term</text></g>
    <g class="node node--proc"><rect x="401" y="18" width="158" height="44" rx="8" /><text x="480" y="40">long-term</text></g>
    <g class="node node--ok"><rect x="601" y="18" width="158" height="44" rx="8" /><text x="680" y="40">resumption</text></g>
    <g class="node node--muted"><rect x="1" y="102" width="158" height="44" rx="8" /><text x="80" y="124">stop harm</text></g>
    <g class="node node--muted"><rect x="201" y="102" width="158" height="44" rx="8" /><text x="280" y="124">service back</text></g>
    <g class="node node--muted"><rect x="401" y="102" width="158" height="44" rx="8" /><text x="480" y="124">fix the cause</text></g>
    <g class="node node--muted"><rect x="601" y="102" width="158" height="44" rx="8" /><text x="680" y="124">normal ops</text></g>
    <g class="node node--call"><rect x="175" y="188" width="210" height="44" rx="8" /><text x="280" y="210">exit criteria</text></g>
  </svg>
  <figcaption>Each phase has its own goal. The exit criteria say when the incident is over</figcaption>
</figure>

| Phase | Typical work |
|---|---|
| immediate response | contain the damage, raise the alarm, start the record |
| short-term recovery | restore a working service, possibly in a reduced form |
| long-term recovery | remove the root cause, rebuild what was patched in a hurry |
| resumption | hand back to normal operations, close the incident |

### Exit criteria

Write down early **what "done" means**. For an outage it may be "error rate under the SLO for 24 hours". For an intrusion it may be "every known access path closed, every exposed credential rotated, and no new attacker activity seen for a set time". The system may come back with a different design than before; that is fine if it gives the same service and the risk found in your analysis is dealt with.

Without exit criteria incidents drag on for weeks, or end by tiredness instead of by evidence.

## What you prepare

The rest of this section follows one list:

1. analyse which disasters matter (risk analysis);
2. set up a response team;
3. write response plans and playbooks;
4. configure systems and train people ahead of time (prestaging);
5. test the plans and the systems;
6. feed the results back into the plans.

Running a live incident is the Crisis management section. Rebuilding after one is the Recovery & aftermath section.

> **Key idea:** a disaster usually shows up as small ambiguous signals, not as a flash. Plan in phases, agree the exit criteria early, and keep practising, because response skill fades without use.
