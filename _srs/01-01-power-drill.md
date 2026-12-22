---
title: "The power drill"
order: 1
level: intersection
summary: "A reliability bug and a pile of security measures combine into an outage that ends with a drill: the case that shows why the two goals cannot be designed apart."
topics: ["cascading failure", "recovery dependencies", "break-glass"]
takeaways:
  - "A backup with the same weakness as the primary fails the same way, so load shedding matters more than a second copy."
  - "\"It has never failed\" is not \"it is easy to recover\"; recovery steps are part of the design and need testing."
  - "Emergency access must not depend on the system it recovers; the safe code lived in the dead service."
  - "Under stress an ambiguous signal, like a green light on a card reader, can cost hours."
  - "Write down how you would start each critical system from nothing with chat, VPN and password manager all down."
---

## One announcement, one drill

In 2012 a large company ran an internal password manager. It held shared secrets for outside services that had no better login, such as the guest WiFi password on the company's commuter buses. It was built years earlier for a few administrators, and it had never failed, so it was supported on a best-effort basis.

Then the bus team emailed thousands of employees: the WiFi password had changed. Everyone opened the manager at once. The spike was far bigger than the service could take, and the whole outage unrolled from there:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="Eight steps in two rows. Row one, left to right: a mass email causes a traffic spike, the primary replica overloads, the load balancer moves traffic and the secondary replica overloads, and the on-call engineer is paged. Row two, right to left: the restart needs a hardware smart card, the safe that holds the cards has its combination stored in the dead manager, the team uses a power drill on the safe, and the card finally works when turned over.">
    <defs><marker id="drill-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 42H195" marker-end="url(#drill-head)" />
    <path class="edge" d="M367 42H391" marker-end="url(#drill-head)" />
    <path class="edge" d="M563 42H587" marker-end="url(#drill-head)" />
    <path class="edge" d="M674 64V118" marker-end="url(#drill-head)" />
    <path class="edge" d="M587 142H565" marker-end="url(#drill-head)" />
    <path class="edge" d="M391 142H369" marker-end="url(#drill-head)" />
    <path class="edge" d="M195 142H173" marker-end="url(#drill-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="170" height="44" rx="8" /><text x="86" y="42">mass email</text></g>
    <g class="node node--proc"><rect x="197" y="20" width="170" height="44" rx="8" /><text x="282" y="42">primary overload</text></g>
    <g class="node node--proc"><rect x="393" y="20" width="170" height="44" rx="8" /><text x="478" y="42">backup overload</text></g>
    <g class="node node--call"><rect x="589" y="20" width="170" height="44" rx="8" /><text x="674" y="42">on-call paged</text></g>
    <g class="node node--call"><rect x="589" y="120" width="170" height="44" rx="8" /><text x="674" y="142">restart needs card</text></g>
    <g class="node node--call"><rect x="393" y="120" width="170" height="44" rx="8" /><text x="478" y="142">safe code in tool</text></g>
    <g class="node node--muted"><rect x="197" y="120" width="170" height="44" rx="8" /><text x="282" y="142">power drill</text></g>
    <g class="node node--ok"><rect x="1" y="120" width="170" height="44" rx="8" /><text x="86" y="142">card upside down</text></g>
  </svg>
  <figcaption>The top row is a reliability failure; the bottom row is security measures making the recovery slower</figcaption>
</figure>

Read the bottom row again. The restart needed a hardware security module (HSM) smart card, a security control. The cards sat in safes in other cities, also a security control, and none were near the on-call engineer. The safe combination was stored in the very service that was down. A colleague who had memorised a combination found a card, but the service still refused to start. A green light on the reader suggested the card was seated, and it was not. The team lost two hours: one to drilling a safe, one to the card.

## What went wrong, by cause

| Layer | Failure | The lesson |
|---|---|---|
| Load | no load shedding: one spike overloaded the primary, then the backup | a backup with the same weakness fails the same way |
| Ownership | best-effort service, on-call with no experience of it | "never failed" is not "easy to recover" |
| Recovery path | restart needed a physical card in another time zone | recovery steps are part of the design, and need testing |
| Circular dependency | the safe's code lived in the dead service | emergency access must not depend on the thing it recovers |
| Usability | an indicator light that lied | under stress, ambiguous feedback costs hours |

The trigger was a plain reliability bug. The long outage came from security design that nobody had tried under pressure.

## It keeps happening

The pattern is common. In October 2021 a large social network pushed a network configuration change that cut its data centres off from the internet. Its internal tools depended on the same network, and engineers had trouble even getting into the buildings, because badge access was affected too. The recovery path was tied to the thing that was broken.

> **Note:** a good habit is to write down, for every critical system, how you would start it from nothing while it, your chat tool, your password manager and your VPN are all down. Then run that exercise. Later sections go deep on emergency access (the Recovery section) and on testing recovery in advance (the Disaster planning section).

> **Key idea:** most serious outages combine a reliability fault with security or process measures that block the fix. Design the recovery path together with the protection, make sure it does not depend on the failed system, and rehearse it before you need it.
