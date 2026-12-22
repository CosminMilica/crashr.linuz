---
title: "One triad, two views"
order: 3
level: intersection
summary: "Confidentiality, integrity and availability fail by accident as well as by attack, and a traffic spike can look the same either way."
topics: ["CIA triad", "DoS", "data integrity", "bit flips"]
takeaways:
  - "Confidentiality, integrity and availability fail by accident as well as by attack, so design against both."
  - "End-to-end checksums and hashes catch accidents and attackers; add them early so you can repair data, not just notice damage."
  - "A traffic spike can be a crowd, a bug or an attack, and from the victim side they look alike."
  - "Make the first response safe in all three cases: per-client rate limits, critical-traffic priority, backoff with jitter."
---

## The triad, with and without an enemy

Security people describe a system by three properties, the **CIA triad**: **confidentiality** (only the right people see data), **integrity** (data and behaviour are not changed wrongly) and **availability** (it works when needed). Nothing to do with the intelligence agency. Reliability engineers care about the same three. They differ in what they blame.

| Property | Reliability failure (no enemy) | Security failure (an adversary) |
|---|---|---|
| Confidentiality | a chat bug delivers a message to the wrong person; a stuck radio microphone broadcasts a cockpit conversation | an attacker reads data they should not |
| Integrity | a memory fault flips one bit in stored data | an attacker edits records or code |
| Availability | an overload, a bad rollout, a power failure | a flood of traffic, an exploit that crashes the service |

You need the system to survive both columns. Fixing only the right-hand one leaves it exposed to ordinary bad luck.

## A security tool rescues a reliability incident

Several of a team's end-to-end integrity checks began failing on a few stored blocks of data. Some of the machines had uncorrectable memory errors. The engineers guessed single-bit flips and wrote a tool that tried every one-bit change of each block until the checksum matched. All the damaged blocks were repaired.

The point is that **end-to-end checksums and cryptographic hashes catch accidents as well as attackers**. Add them early: they cost little, and they decide whether you can repair data, or only notice it is damaged.

## Same spike, three causes

Availability is where the two worlds blur. From the victim's side a malicious flood, a design flaw and a happy crowd all look like too many requests.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Three different causes lead to the same traffic spike graph. A real-world event such as an earthquake or breaking news makes many people query at once. A client bug, such as a bad update that makes devices retry in sync, floods the service. A DDoS attack floods it deliberately. The spike then calls for three different responses: scale up or shed low-priority work, roll back or fix the client, and filter or block the attack traffic.">
    <defs><marker id="triad-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 38L298 95" marker-end="url(#triad-head)" />
    <path class="edge" d="M211 105H298" marker-end="url(#triad-head)" />
    <path class="edge" d="M211 172L298 115" marker-end="url(#triad-head)" />
    <path class="edge" d="M461 95L548 38" marker-end="url(#triad-head)" />
    <path class="edge" d="M461 105H548" marker-end="url(#triad-head)" />
    <path class="edge" d="M461 115L548 172" marker-end="url(#triad-head)" />
    <g class="node node--muted"><rect x="1" y="18" width="210" height="40" rx="8" /><text x="106" y="38">crowd or news</text></g>
    <g class="node node--muted"><rect x="1" y="85" width="210" height="40" rx="8" /><text x="106" y="105">client bug</text></g>
    <g class="node node--call"><rect x="1" y="152" width="210" height="40" rx="8" /><text x="106" y="172">DDoS attack</text></g>
    <g class="node node--proc"><rect x="300" y="85" width="160" height="40" rx="8" /><text x="380" y="105">traffic spike</text></g>
    <g class="node node--ok"><rect x="550" y="18" width="210" height="40" rx="8" /><text x="655" y="38">scale, shed load</text></g>
    <g class="node node--ok"><rect x="550" y="85" width="210" height="40" rx="8" /><text x="655" y="105">fix or roll back</text></g>
    <g class="node node--ok"><rect x="550" y="152" width="210" height="40" rx="8" /><text x="655" y="172">filter, block</text></g>
  </svg>
  <figcaption>The graph is the same; the right response depends on which cause is behind it</figcaption>
</figure>

Real examples exist for each. A magnitude 4.5 earthquake at night produced a wave of queries that resembled an application-level attack. A software update in 2018 made many smart devices adjust their clocks at the same moment and hit a central time service. A defender has to tell these apart quickly, because scaling up for a bug wastes money and scaling up for an attack can be what the attacker wants.

> **Note:** you cannot always tell. Design so the right first move is safe in all three cases: rate limits per client, priorities that protect critical traffic, and retries with backoff and jitter. The Denial of service section builds this out; the network attack side is in [Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %}).

> **Key idea:** confidentiality, integrity and availability fail by accident as well as by attack, so protect them against both. A traffic spike may be a crowd, a bug or an attack, and your design should give a safe first response without knowing which.
