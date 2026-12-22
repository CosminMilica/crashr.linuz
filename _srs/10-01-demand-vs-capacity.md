---
title: "Demand vs capacity"
order: 1
level: denial-of-service
summary: "A denial of service is an economic fight: demand above supply. How attackers pick the weakest link, and why defenders cannot just buy more capacity."
topics: ["DoS", "DDoS", "threat model", "capacity"]
takeaways:
  - "A DoS is any event that leaves real users without capacity; an attacker just chooses where to push."
  - "Attackers look for requests that cost you far more than the sender, like wide searches, exports or slow password hashes."
  - "DoS is usually defended in the application; DDoS needs infrastructure defense at the edge or a large provider."
  - "Autoscaling alone just turns a flood into a bigger bill; put hard limits on it and filter before you scale."
  - "Rank links by how few machines an attacker needs to cause damage, and fix the weakest first."
---

## An outage with a will behind it

A **denial of service (DoS)** is any event that leaves your service without enough capacity for its real users. A cut fibre or a request that crashes a server does the same damage as an attacker, and it often arrives as a sudden jump in load. What changes with an attacker is that someone is **choosing** where to push.

The useful way to think about it is economics. The attacker wants **demand** to exceed your **supply**. You must decide how much to spend: absorb the attack with extra capacity, or accept downtime until it stops. Every defense in this section is a way to make that choice cheaper.

> **Note:** DoS extortion ("pay or we flood you") is sent to many targets at once. Some senders run a small demonstration attack and have nothing bigger behind it. Check what the attacker can really do before reacting to the threat. How the floods themselves work (SYN floods, reflection, botnets) is in [Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %}); this section is about how you build and run so they hurt less.

## The attacker's view: the weakest link

A normal request depends on a chain. Break any link and the user sees an outage:

<figure class="flow" style="--w: 742px">
  <svg viewBox="-2 -2 742 172" role="img" aria-label="A request passes four links: DNS, the network, the frontends and the backends. Under each link is the cheapest attack on it: a flood of name queries, a bandwidth flood, a TLS or HTTP request flood, and expensive queries such as search. The weakest link decides how much the attacker needs.">
    <defs><marker id="dos1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M167 30H189" marker-end="url(#dos1-head)" />
    <path class="edge" d="M357 30H379" marker-end="url(#dos1-head)" />
    <path class="edge" d="M547 30H569" marker-end="url(#dos1-head)" />
    <path class="edge" d="M84 52V108" marker-end="url(#dos1-head)" />
    <path class="edge" d="M274 52V108" marker-end="url(#dos1-head)" />
    <path class="edge" d="M464 52V108" marker-end="url(#dos1-head)" />
    <path class="edge" d="M654 52V108" marker-end="url(#dos1-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="166" height="40" rx="8" /><text x="84" y="30">DNS</text></g>
    <g class="node node--proc"><rect x="191" y="10" width="166" height="40" rx="8" /><text x="274" y="30">network</text></g>
    <g class="node node--proc"><rect x="381" y="10" width="166" height="40" rx="8" /><text x="464" y="30">frontends</text></g>
    <g class="node node--proc"><rect x="571" y="10" width="166" height="40" rx="8" /><text x="654" y="30">backends</text></g>
    <g class="node node--call"><rect x="1" y="110" width="166" height="40" rx="8" /><text x="84" y="130">name flood</text></g>
    <g class="node node--call"><rect x="191" y="110" width="166" height="40" rx="8" /><text x="274" y="130">bandwidth</text></g>
    <g class="node node--call"><rect x="381" y="110" width="166" height="40" rx="8" /><text x="464" y="130">HTTP flood</text></g>
    <g class="node node--call"><rect x="571" y="110" width="166" height="40" rx="8" /><text x="654" y="130">costly query</text></g>
  </svg>
  <figcaption>One flooded link is enough: attackers look for the cheapest one</figcaption>
</figure>

A beginner floods with traffic. A better attacker looks for **requests that cost you much more than they cost the sender**: a search with a wide filter, a report export, a login that runs a slow password hash. One machine can sometimes do that, so the defense belongs in the application. When one machine is not enough the attacker uses many (a **botnet** of hijacked devices, or **reflection** through third-party servers), and the defense moves into the infrastructure.

| Term | Meaning | Where you defend |
|---|---|---|
| DoS | the attack could come from a single host | usually the application: limits, caching, cheap rejection |
| DDoS | only works because it is distributed (botnet or amplification) | the infrastructure: network edge, filtering, a large provider |

## The defender's view: you cannot buy your way out

Overprovisioning every layer for the largest possible attack is far too expensive: you pay for idle machines all year. Two modern wrinkles:

- **Autoscaling is not a defense by itself.** It turns a flood into a bigger cloud bill (sometimes called denial of wallet), and a flood can arrive faster than new capacity starts. Put hard limits on scaling, and filter before you scale.
- **Someone else's capacity is cheaper than yours.** Content delivery networks and DDoS-protection services (for example Cloudflare, Akamai, AWS Shield with CloudFront, Google Cloud Armor, Azure DDoS Protection) spread the cost of huge capacity over many customers. The next lesson shows why.

Spend your engineering time where it counts. Write a small threat model for denial of service, and rank the threats by one question: **how many machines would an attacker need to cause user-visible damage?** Fix the weakest link first. Do not let the last outage decide your priorities: yesterday's attack was only one point on the map.

> **Key idea:** a DoS is demand beating supply, and the attacker picks the cheapest link in your request chain. Rank your links by how little the attacker needs, harden the weakest first, and treat raw capacity as the expensive last resort, not the plan.
