---
title: "Mitigation system"
order: 5
level: denial-of-service
summary: "Automate detection and response, challenge instead of block, keep the controller independent and fail static, and answer the attacker strategically."
topics: ["detection", "challenge", "fail static", "strategic response"]
takeaways:
  - "An automatic detection and response system acts in seconds and buys the team time to decide on a custom answer."
  - "False positives are certain, so prefer challenges and throttles over blocks, especially by address."
  - "A signed exemption cookie lets a user who solved a challenge go on without being challenged every request."
  - "The mitigation system must not depend on what is under attack, and should fail static by keeping the last policy."
  - "Respond by addresses, not the one string you saw, so the attacker cannot tell what you matched on."
---

## Automate the first response

Humans take minutes to understand an attack. An automatic system can act in seconds and buys the team time to decide whether a custom response is needed. It has two parts:

| Part | Job | Needs |
|---|---|---|
| **detection** | see the traffic and spot anomalies | sampled request data from every edge, with detail (client, path, user agent, cost), aggregated centrally and compared with the capacity the balancers know |
| **response** | apply a defense | a way to push a policy to the edges: throttle the top clients, serve a challenge, block a list of addresses |

<figure class="flow" style="--w: 745px">
  <svg viewBox="-2 -2 745 236" role="img" aria-label="Edges send sampled traffic to a detector, which tells a controller about anomalies. The controller pushes a policy, first to a small canary set of edges and then to all edges. If the controller fails, the last policy stays in place, which is failing static.">
    <defs><marker id="dos5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 30H269" marker-end="url(#dos5-head)" />
    <path class="edge" d="M471 30H539" marker-end="url(#dos5-head)" />
    <path class="edge" d="M641 52V128H471" marker-end="url(#dos5-head)" />
    <path class="edge" d="M271 128H101V52" marker-end="url(#dos5-head)" />
    <text class="edge-label" x="235" y="20">samples</text>
    <text class="edge-label" x="505" y="20">alerts</text>
    <text class="edge-label" x="560" y="116">policy</text>
    <text class="edge-label" x="186" y="116">canary, then all</text>
    <g class="node node--proc"><rect x="1" y="10" width="200" height="40" rx="8" /><text x="101" y="30">edges / LBs</text></g>
    <g class="node node--proc"><rect x="271" y="10" width="200" height="40" rx="8" /><text x="371" y="30">detector</text></g>
    <g class="node node--call"><rect x="541" y="10" width="200" height="40" rx="8" /><text x="641" y="30">controller</text></g>
    <g class="node node--ok"><rect x="271" y="108" width="200" height="40" rx="8" /><text x="371" y="128">policy push</text></g>
    <g class="node node--muted"><rect x="171" y="180" width="400" height="40" rx="8" /><text x="371" y="200">controller down: last policy stays</text></g>
  </svg>
  <figcaption>The control loop, and what happens when its brain is lost</figcaption>
</figure>

## False positives are certain

Any rule will hit some real users. Blocking by address is the worst offender, because **many people share one address** (office, school, mobile carrier with carrier-grade NAT). Soften the blow:

- **Challenge instead of block.** Serve a proof-of-work or CAPTCHA-style challenge so a real user gets through. Today many providers offer invisible, privacy-preserving challenges as well as picture puzzles.
- **Make a solved challenge last.** Users must not be challenged on every request. A common stateless design is a signed exemption cookie carrying: an anonymous identifier (to detect and revoke abuse), the kind of challenge solved (to demand harder ones for riskier behaviour), a timestamp (to expire it), the client address (so a botnet cannot share one cookie) and a signature (so it cannot be forged).
- **Throttle, then block.** Start with limits, escalate to blocks only for what stays clearly bad.

## The mitigation system must survive the attack

It runs while you are being attacked, so it must not need the thing under attack.

| Risk | Rule |
|---|---|
| depends on production services that the attack can hit | give it its own, small dependency set |
| your team's chat, docs and runbooks sit on the same platform | keep backup communications and an offline or separately hosted copy of the playbook |
| slow, careful rollouts | the response must start in seconds, so **canary** it briefly (even a second on a few edges) and then widen; see [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}) |
| the controller crashes mid-attack | **fail static**: keep the last policy |

Why fail static? If the controller fails **closed** (block everything) you cause the outage; if it fails **open** (allow everything) the attack gets through. Keeping the current policy does neither, and it also means the controller does not need to be as highly available as your frontends, which saves money.

## Answer strategically

The quick fix is to filter exactly what the current attack looks like. An attacker can try again and again, and every blocked attempt teaches them something.

> **Example:** an attack is tagged with an obviously fake User-Agent string. Dropping that string teaches the attacker to change it. Better: list the **addresses** that sent it and challenge every request from them for a while. The attacker cannot easily tell what you matched on, and the botnet stays handicapped even after the string changes.

Other points of a strategic response:

- Read the attacker's **capability** from the traffic: a small spoofed-source amplification attack suggests one machine; thousands of real-looking HTTP clients fetching one page suggests a botnet.
- Sometimes the "attacker" is a scraper hitting you too hard (since 2023 many sites have seen heavy load from AI-training crawlers). Then the fix is to make scraping less attractive or restrict it, not to build more defense.
- You are not alone. DoS protection providers can scrub traffic, upstream network providers can filter, and operators share information about abusive sources.
- Allow yourself the unpopular options: blocking a hosting provider that sends only attack traffic (and a few real users), or a short planned outage with a clear message to your users.

> **Key idea:** automate detection and response so the first reaction takes seconds, prefer challenges and throttles over blocks, keep the system independent of what it protects, and make it fail static. Respond so the attacker learns as little as possible about how you told them apart.
