---
title: "Compartments"
order: 4
level: resilience
summary: "Controlling the blast radius: small compartments with checked identities, one role per job, and how fine to cut them."
topics: ["blast radius", "compartmentalization", "service identity", "tenancy"]
takeaways:
  - "Compartments limit the blast radius of attackers and accidents, and let responders quarantine one part while repairing the rest."
  - "A boundary is only as strong as your ability to name the caller: mutual TLS with short-lived certificates or workload identities."
  - "Give each job its own role; one shared database user, cloud role or API key means owning one job owns them all."
  - "One compartment per API method is a reasonable middle; per parameter value costs too much to manage."
  - "Even a leaky compartment slows the attacker and may trip an alert, so rehearse sealing one in proportion."
---

## Ship compartments

A ship has watertight compartments so that one hole does not sink the whole ship. Your system needs the same for two kinds of event: an attacker who gets in, and an accident such as a bad config or a traffic spike. Dividing a system into compartments limits the **blast radius** of both.

Compartments help in other ways too:

- Responders can **quarantine** one compartment for study while the others are repaired, so they are not forced to choose between defending and keeping evidence.
- A compartment is a natural unit to rebuild, or to throw away to save the rest.
- Your responses can be proportional: seal one compartment instead of switching everything off.

A flat network where every host can reach every other, with access decided by each target, is the opposite. VLANs with network ACLs were the first easy fix; today the same idea is cloud accounts and projects, VPC subnets and security groups, Kubernetes namespaces with network policies (see the container course on [Container networking]({{ site.baseurl }}{% link _ctr/04-03-container-networking.md %})), and separate identities per workload.

## You must be able to name who is calling

A compartment boundary is only as strong as your ability to recognise who is on the other side. That means **authenticated, encrypted calls** where both ends prove their identity, normally mutual TLS with short-lived certificates. In practice that is a service mesh, SPIFFE-style workload identities, or cloud IAM roles for each workload; the container course covers one version in [Workload identity]({{ site.baseurl }}{% link _ctr/09-05-workload-identity.md %}).

Identities can also carry facts besides a name: where the job runs, which environment it belongs to. The receiving side can then refuse requests from the wrong place.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Two compartments. The photo service runs as the photos role and reaches the photo store. The chat service runs as the chat role and reaches the chat store. A request from the photo service to the chat store is denied because the photos role is not allowed there. Compromising one service does not expose the other's data.">
    <defs><marker id="comp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M241 40H438" marker-end="url(#comp-head)" />
    <path class="edge" d="M241 170H438" marker-end="url(#comp-head)" />
    <path class="edge" d="M200 62L460 148" stroke-dasharray="6 5" />
    <text class="edge-label" x="340" y="30">role: photos</text>
    <text class="edge-label" x="340" y="160">role: chat</text>
    <text class="edge-label" x="285" y="128">denied</text>
    <g class="node node--proc"><rect x="1" y="18" width="240" height="44" rx="8" /><text x="121" y="40">photo service</text></g>
    <g class="node node--proc"><rect x="1" y="148" width="240" height="44" rx="8" /><text x="121" y="170">chat service</text></g>
    <g class="node node--ok"><rect x="440" y="18" width="240" height="44" rx="8" /><text x="560" y="40">photo store</text></g>
    <g class="node node--ok"><rect x="440" y="148" width="240" height="44" rx="8" /><text x="560" y="170">chat store</text></g>
  </svg>
  <figcaption>Two roles, two compartments: a break-in to the photo service cannot read chat data, even if the same team runs both</figcaption>
</figure>

## Role separation

If every job in your fleet runs under one shared account, owning one job means owning them all. So give **each job its own role** (service account, IAM role, database user), with access only to the data that job needs. Two services that handle two kinds of data should have two roles even when one team owns both. This is least privilege applied at the level of the compartment.

Typical slips: one "app" database user reused by every service, one shared cloud role for the whole CI system, one shared API key in an environment file.

## How big should a compartment be?

Compartments that are too coarse give little protection; too fine, and the cost of managing them grows faster than the benefit.

| Compartment | Count | Protection | Cost |
|---|---|---|---|
| a whole server or service | small | weak | low |
| each API method | grows with the features | good: roughly one rule per capability | moderate |
| each method and each allowed parameter value | grows with features times clients | strongest | high; every client change needs a policy change |

A reasonable middle is **one compartment per method** of an API. Ask the incident and operations teams which cuts they could actually use at 3 a.m.

Two reminders:

- **A leaky compartment is still useful.** It slows the attacker, and each try to find the leak is a chance to trip an alert. Time to escape is time for your responders.
- **Practise sealing.** Turning off part of production is a drastic step. Incident teams must rehearse closing a compartment so they can do it quickly and in proportion.

### Shared or separate instances?

The same trade-off applies to customers. One shared instance of a service is cheapest and easiest to run; one instance per customer isolates them better and costs more. For the most hostile case, two tenants that distrust each other, even virtual machines on the same host share a hypervisor and hardware, so clouds offer dedicated hosts (for example "sole-tenant" nodes) at a premium. Choose based on how bad a leak between tenants would be.

> **Key idea:** cut the system into compartments whose callers must prove who they are, give every job its own role, and cut to the size you can manage and rehearse sealing. Even an imperfect compartment buys detection time.
