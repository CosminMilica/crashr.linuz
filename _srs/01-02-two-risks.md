---
title: "Two kinds of risk"
order: 2
level: intersection
summary: "Reliability plans for things that go wrong by chance, security for someone who makes them go wrong on purpose. Where the two goals pull in opposite directions."
topics: ["fail open", "fail secure", "attack surface", "need to know"]
takeaways:
  - "Reliability spreads risk against chance failures; security shrinks the surface against someone aiming at the weak spot."
  - "Fail open or fail closed is a per-component choice: most security checks fail closed, health checks and flags usually do not."
  - "Every redundant path (spare key, backup login, standby) is another thing to attack, so protect it like the main one."
  - "Reliability incidents want many eyes; security incidents want the smallest group that can fix it."
---

## Chance versus intent

Reliability and security protect the same system, but they start from different assumptions.

| | Reliability | Security |
|---|---|---|
| Source of trouble | bad update, broken disk, traffic spike, human slip | an adversary who looks for the weakest point |
| Assumption | some things will go wrong at some point | someone may be trying to make things go wrong at the worst moment |
| Failures are | random and mostly independent | chosen, correlated and timed |
| Typical response | spread the risk: replicas, retries, quick fixes | shrink the surface: fewer paths, fewer people, less detail |

If you want the full threat-model vocabulary, see [Dependable under attack]({{ site.baseurl }}{% link _sec/01-01-dependable-systems.md %}) and the failure models in [Stale state and failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %}). This section keeps the focus on where the two goals meet.

## Fail open or fail secure

When a system loses power or a dependency, it has to end in some state. Safety and security pick different ones.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="A power cut leads to three door designs. Fail open: the door unlocks, people can leave but a thief can enter. Fail secure: the door stays locked, thieves are kept out but people may be trapped. Fail secure with a physical key override: both needs are met, but the key path is a second way in that an attacker can target.">
    <defs><marker id="risk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 105L228 38" marker-end="url(#risk-head)" />
    <path class="edge" d="M131 105H228" marker-end="url(#risk-head)" />
    <path class="edge" d="M131 105L228 172" marker-end="url(#risk-head)" />
    <path class="edge" d="M401 38H468" marker-end="url(#risk-head)" />
    <path class="edge" d="M401 105H468" marker-end="url(#risk-head)" />
    <path class="edge" d="M401 172H468" marker-end="url(#risk-head)" />
    <g class="node node--muted"><rect x="1" y="85" width="130" height="40" rx="8" /><text x="66" y="105">power cut</text></g>
    <g class="node node--proc"><rect x="230" y="18" width="170" height="40" rx="8" /><text x="315" y="38">fail open</text></g>
    <g class="node node--proc"><rect x="230" y="85" width="170" height="40" rx="8" /><text x="315" y="105">fail secure</text></g>
    <g class="node node--proc"><rect x="230" y="152" width="170" height="40" rx="8" /><text x="315" y="172">secure + key</text></g>
    <g class="node node--call"><rect x="470" y="18" width="290" height="40" rx="8" /><text x="615" y="38">safe exit, open to thieves</text></g>
    <g class="node node--call"><rect x="470" y="85" width="290" height="40" rx="8" /><text x="615" y="105">thieves out, people trapped</text></g>
    <g class="node node--ok"><rect x="470" y="152" width="290" height="40" rx="8" /><text x="615" y="172">both met, one more way in</text></g>
  </svg>
  <figcaption>Each door design answers a different risk; the third buys safety with extra attack surface</figcaption>
</figure>

Software has the same choice. A service that cannot reach its authorisation server can allow the request (available, unsafe) or deny it (safe, down). Most security checks should fail closed. A health check or a feature flag usually should not. Decide per component and write it down.

## Redundancy cuts both ways

Reliability asks for a second path: a spare key, a backup login, a standby region, a break-glass account. Every extra path is also one more thing to attack, and the attacker needs only the weakest one. So each redundant path needs the same protection as the main one: logging, authentication, review, and a periodic check that it is still needed.

## Incident response pulls apart

| | Reliability incident | Security incident |
|---|---|---|
| Who joins | as many perspectives as help | the smallest group that can fix it, so the intruder is not tipped off |
| Information | shared openly in a channel | need to know, often under legal limits |
| Logs | more is better | useful for response, but a rich target for an attacker |
| Speed | fix as soon as possible | sometimes watch first, then evict in one move |

A team that runs both kinds of incident should rehearse both. The Crisis management section covers the details of running them.

## Privacy is a close cousin

A system that is not secure cannot protect privacy, and a secure system that ignores privacy can still fail its users. Most of the practices in this course help with privacy goals too.

> **Key idea:** reliability assumes things break by chance and spreads risk with redundancy; security assumes someone is aiming at the weak spot and shrinks the surface. Make fail-open or fail-secure a deliberate choice, and protect every backup path as well as the main one.
