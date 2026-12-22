---
title: "Failure domains"
order: 6
level: resilience
summary: "Split a system into independent full copies, each with its own data, so that one bad change or event takes out only part of it."
topics: ["failure domain", "data isolation", "canary", "last known good"]
takeaways:
  - "A failure domain is a complete, independent copy that serves clients alone at a fraction of capacity, like a zone, region or cell."
  - "Give each domain its own copy of the data, or one bad update breaks them all."
  - "Receivers validate before accepting, changes are rate-limited across domains, each keeps the last known good config locally."
  - "Even two domains give you a canary, geographic spread, different versions and parallel incident fixes."
  - "A shared dependency like DNS or an identity provider quietly links the domains; list them and partition or admit the risk."
---

## Copies, not parts

Compartments (the last two modules) split a system by *who* and *where*. A **failure domain** goes further: it splits the system into several complete, equivalent and independent **copies**, each able to serve the clients on its own, at a fraction of the capacity. Clients see one system. Examples: availability zones and regions, shards of a fleet (called "cells" in many cloud designs), or the disks in a storage array, where one dead disk is rebuilt from replicas on others.

Keeping copies apart takes ongoing work, unlike a one-time role or time rule. In return a single event usually hits only one domain, which no other control gives you.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 224" role="img" aria-label="Clients reach a balancer, which spreads traffic over two failure domains, A and B. Each domain has its own servers and its own copy of the data. A change pipeline updates domain A first as a canary, and domain B only after A looks healthy.">
    <defs><marker id="fd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 110H148" marker-end="url(#fd-head)" />
    <path class="edge" d="M291 110H308" />
    <path class="edge" d="M308 45V175" />
    <path class="edge" d="M308 45H338" marker-end="url(#fd-head)" />
    <path class="edge" d="M308 175H338" marker-end="url(#fd-head)" />
    <path class="edge" d="M699 88V45H580" marker-end="url(#fd-head)" stroke-dasharray="6 5" />
    <path class="edge" d="M699 132V175H580" marker-end="url(#fd-head)" stroke-dasharray="6 5" />
    <text class="edge-label" x="640" y="32">1st</text>
    <text class="edge-label" x="640" y="162">2nd</text>
    <g class="node node--muted"><rect x="1" y="88" width="110" height="44" rx="8" /><text x="56" y="110">clients</text></g>
    <g class="node node--proc"><rect x="150" y="88" width="140" height="44" rx="8" /><text x="220" y="110">balancer</text></g>
    <g class="node node--call"><rect x="340" y="10" width="238" height="70" rx="8" /><text x="459" y="34">domain A (canary)</text><text x="459" y="58">servers + own data</text></g>
    <g class="node node--ok"><rect x="340" y="140" width="238" height="70" rx="8" /><text x="459" y="164">domain B</text><text x="459" y="188">servers + own data</text></g>
    <g class="node node--muted"><rect x="640" y="88" width="119" height="44" rx="8" /><text x="699" y="110">pipeline</text></g>
  </svg>
  <figcaption>Each domain serves alone if the other fails; a change reaches B only after A has proved healthy</figcaption>
</figure>

## Data isolation

Copies of the code are not enough: if all domains read the same data, one bad update breaks them all. Give each domain **its own copy of the data** and control how changes enter it.

| Control | What it prevents |
|---|---|
| **validate before accepting**: new data enters a domain only if it passes checks for typical, safe changes; exceptions need a justification or a breakglass path | a bug or an attacker pushing an empty or allow-everything ACL, an empty config, or a truncated file |
| **rate-limit changes** across domains: a quota on how many domains, services and how much capacity one push can touch | automation turning a bad change into a global outage |
| **keep the last known good** copy on local disk (and some older versions for a while) | a domain that cannot reach the config service, or that was just given corrupt data, still starts and serves |

An example of a check: suppose an ACL generator emits an empty list. If the system fails closed, everyone is locked out; a validator that refuses a list that removes all admins, or one that adds "allow all", stops it at the door. Frameworks and config systems for GitOps and feature flags can supply the validation and versioned snapshots; the point is that the receiving side checks, not only the sender.

## Even two domains help

You do not need dozens of domains. With two you already get:

- **A/B regression checks**: one domain is the canary and a policy forbids updating both at the same moment. The CI/CD course covers this rollout side in [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}).
- **Geographic spread**: put them in different regions to survive a regional disaster.
- **Different software versions** (within reason), so one bug cannot break or corrupt everything.
- **Parallel incident fixes**: try two candidate fixes in two domains at once, see which works, and avoid pushing a hasty wrong fix everywhere.

## The price

| Cost | What to do |
|---|---|
| several copies of config, keyed by domain | make them consistent; template, do not hand-edit |
| one slip can corrupt all copies at once | protect configuration against simultaneous change, with separate approval and push per domain |
| clients start to depend on one domain | hide the split; clients see one address and one behaviour |
| a shared dependency (DNS, identity provider, a database, a registry) quietly links the domains | list shared dependencies, and partition them or admit the risk |

A domain still fails completely if one critical component inside it fails. Failure domains move the problem down a level: the next module deals with that, by giving the critical components alternatives.

> **Key idea:** make independent, full copies with their own data, change them one at a time, and let each accept only validated data and keep its last known good config. Even two domains give you a canary and a place to survive in.
