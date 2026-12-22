---
title: "Detect & degrade"
order: 4
level: denial-of-service
summary: "Alert on demand above capacity, not on every spike, and shed load gracefully in a planned order instead of failing all at once."
topics: ["alerting", "graceful degradation", "load shedding", "QoS"]
takeaways:
  - "Put request rate on the dashboard beside CPU; high CPU alone cannot tell a bug from a deploy from a flood."
  - "Page only when demand exceeds capacity and the automatic defenses have already engaged."
  - "Decide in advance what you give up first, or the system fails everywhere at once."
  - "Throttle instead of blocking forever, so you keep visibility and avoid catching real users."
  - "Shed load fast with `429` or `503` and `Retry-After` rather than letting queues grow until everything times out."
---

## Alert when a human is needed

Time to detect and time to repair decide how long an outage lasts. For a DoS you need **request rate** on your dashboards next to CPU and memory: high CPU alone does not tell you whether it is a bug, a deploy or a flood.

But do not page for every flood. An attack that users never notice is best absorbed quietly. Page when **demand is above capacity and the automatic defenses have already engaged**. The same goes for the network layer: a SYN flood that is handled by SYN cookies is a graph, a saturated link is a page. See [CI is alerting]({{ site.baseurl }}{% link _cicd/01-05-ci-is-alerting.md %}) for the general rule that every page should be actionable.

| Signal | Page? |
|---|---|
| request rate far above normal, latency fine | no, record it |
| automatic limits engaged, error rate low | notify in chat or a ticket |
| demand above capacity, users see errors or slowness | yes |
| link saturated, or the defense system itself is failing | yes |

## Degrade in a planned order

When you cannot absorb the load, decide **in advance** what you give up first. Systems that have no plan fail everywhere at once.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="Four degradation stages as load rises: normal service with all features, shedding low-priority and batch traffic with 429 answers, read-only mode where writes are refused, and a static or cached page. Below each stage is what the user sees.">
    <defs><marker id="dos4-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 30H191" marker-end="url(#dos4-head)" />
    <path class="edge" d="M351 30H381" marker-end="url(#dos4-head)" />
    <path class="edge" d="M541 30H571" marker-end="url(#dos4-head)" />
    <text class="edge-label" x="370" y="150">load and attack traffic grow, left to right</text>
    <g class="node node--ok"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">normal</text></g>
    <g class="node node--proc"><rect x="191" y="10" width="160" height="40" rx="8" /><text x="271" y="30">shed batch</text></g>
    <g class="node node--call"><rect x="381" y="10" width="160" height="40" rx="8" /><text x="461" y="30">read-only</text></g>
    <g class="node node--call"><rect x="571" y="10" width="168" height="40" rx="8" /><text x="655" y="30">static page</text></g>
    <g class="node node--muted"><rect x="1" y="70" width="160" height="40" rx="8" /><text x="81" y="90">all features</text></g>
    <g class="node node--muted"><rect x="191" y="70" width="160" height="40" rx="8" /><text x="271" y="90">429 low prio</text></g>
    <g class="node node--muted"><rect x="381" y="70" width="160" height="40" rx="8" /><text x="461" y="90">no writes</text></g>
    <g class="node node--muted"><rect x="571" y="70" width="168" height="40" rx="8" /><text x="655" y="90">cached copy</text></g>
  </svg>
  <figcaption>A planned ladder: each step keeps the core of the service alive</figcaption>
</figure>

Tools for each step:

- **Throttle, don't block forever.** Network ACLs or proxy rules that limit suspicious traffic give you an instant switch. Keep them as limits, not permanent blocks: permanent blocks hide what is happening and catch real users who look like the attack.
- **Prioritise.** Use QoS or priority queues so bulk copies, analytics and background jobs give way to user traffic. A clever attacker can copy normal traffic, so a throttle alone is sometimes not enough.
- **Shed load explicitly.** Answer with `429 Too Many Requests` or `503 Service Unavailable` plus a `Retry-After` header, fast and cheaply, instead of letting a queue grow until everything times out. Drop the requests that are least valuable or that the client already gave up on.
- **Switch to a reduced mode.** Typical examples: a read-only site with comments off, a search with fewer features, a DNS server that answers as many queries as it can and is built never to crash under any load.

The general overload patterns (limits, shedding, graceful degradation under any cause) also appear in the Resilience section.

> **Key idea:** page on "demand above capacity with defenses engaged", not on every spike. Decide your degradation order before the attack, shed load explicitly and cheaply, and throttle rather than block so you keep visibility and spare real users.
