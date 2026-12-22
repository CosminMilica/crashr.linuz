---
title: "Why it matters"
order: 1
level: understandability
summary: "What understandable means for a system, why it pays back in security and reliability, and what an invariant is."
topics: ["understandability", "invariants", "reasoning"]
takeaways:
  - "Understandable means you can predict behaviour in operation and the invariants that must always hold, not just readable code."
  - "An invariant holds whatever the environment does; \"true when everyone behaves\" is a hope, not an invariant."
  - "Examples: only authorized callers reach the store, load grows in proportion, an overloaded component returns errors, not a crash."
  - "A missing access check and an instant retry without backoff both break an invariant, one as a vulnerability, one as overload."
  - "Understanding pays back in fewer outages, faster incident response and security claims you can trust."
---

## Understandable means you can predict it

A system is **understandable** when a person with the right background can reason about it with both accuracy and confidence. Two things must be predictable:

- **how it behaves in operation**: what it does under normal load, under failure, under attack;
- **its invariants**: the properties that must always hold, such as "only authorized users read this data" or "an overloaded server sheds load instead of crashing".

Understandability is not "easy to read code". It is always about a specific property. You may understand perfectly how a service behaves under heavy load and still have no idea what it does with a crafted input.

## Why it pays back

Keeping a system understandable costs effort every month. In return:

| Benefit | Why |
|---|---|
| fewer vulnerabilities and outages | every change (feature, fix, config edit) risks breaking a hidden rule; the less you understand, the more likely you break one |
| faster incident response | responders must find the damage, contain it and find the root cause; a tangled system slows every step |
| trustworthy security claims | "no attacker can read this" is a claim about all behaviours; tests only sample a few of them |

It is also the base of long-term speed: teams that cannot predict the effect of a change slow down, which is the sustained-velocity argument from the Design trade-offs section.

## What is an invariant

An **invariant** is a property that is true whatever the environment does. The environment is everything you do not control: hostile users, slow networks, crashing disks, a neighbouring service gone wild. The system itself is fully responsible for the invariant. "True when everyone behaves" is a hope, not an invariant.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 214" role="img" aria-label="Three kinds of bad environment, a crafted request, a hardware failure and a traffic overload, all arrive at the system. The system sits on the right of an arrow labelled 'whatever happens' and its output is the statement 'invariant still holds'.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 30L268 82" marker-end="url(#why-head)" />
    <path class="edge" d="M181 100H268" marker-end="url(#why-head)" />
    <path class="edge" d="M181 170L268 118" marker-end="url(#why-head)" />
    <path class="edge" d="M470 100H538" marker-end="url(#why-head)" />
    <text class="edge-label" x="504" y="86">always</text>
    <g class="node node--call"><rect x="1" y="10" width="180" height="40" rx="8" /><text x="91" y="30">crafted request</text></g>
    <g class="node node--call"><rect x="1" y="80" width="180" height="40" rx="8" /><text x="91" y="100">disk dies</text></g>
    <g class="node node--call"><rect x="1" y="150" width="180" height="40" rx="8" /><text x="91" y="170">traffic spike</text></g>
    <g class="node node--proc"><rect x="270" y="70" width="200" height="60" rx="8" /><text x="370" y="100">the system</text></g>
    <g class="node node--ok"><rect x="540" y="70" width="178" height="60" rx="8" /><text x="629" y="100">invariant holds</text></g>
  </svg>
  <figcaption>An invariant is the system's own promise: it holds however the environment misbehaves</figcaption>
</figure>

Examples of invariants, security first and reliability second:

| Kind | Invariant |
|---|---|
| security | only authenticated and authorized callers reach the data store |
| security | every operation on sensitive data is written to the audit log |
| security | values from outside the trust boundary are validated or encoded before they reach SQL or HTML APIs |
| reliability | backend load grows in proportion to frontend load, not faster |
| reliability | a component given more work than it can take returns overload errors instead of crashing |
| reliability | when a backend is too slow, the frontend degrades (an approximate answer) instead of hanging |
| both | a service accepts calls only from designated callers and calls only designated services |

When a stated property is not really an invariant, you have found a weakness, and it can be of either kind. A handler that misses an access check breaks the first row: a vulnerability. A frontend that retries instantly without backoff breaks the fourth: one slow backend now triggers a self-inflicted overload. The second case is not an attack, but the effect on users is the same.

> **Note:** the same invariant often serves both goals. "Shed load instead of crashing" is a reliability rule and also what stops a cheap flood from taking you down. See [Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %}) for the attacker's side.

> **Key idea:** an understandable system lets you state its invariants and reason about them, for security and availability alike. That makes changes safer, incidents shorter and security claims believable.
