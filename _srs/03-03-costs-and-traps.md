---
title: "Costs & traps"
order: 3
level: safe-proxies
summary: "What a safe proxy costs: single point of failure, policy mistakes, a juicy target, and people walking around it. Plus breakglass."
topics: ["single point of failure", "breakglass", "bypass", "transparency"]
takeaways:
  - "One door is also a single point of failure: run several instances in separate zones and give every dependency an owner."
  - "Enforce the door on the target: no direct SSH for humans, and a cloud policy that denies actions outside the proxy role."
  - "Speak the target's own protocol so tools and habits keep working; a transparent proxy is cheaper to adopt."
  - "Audit side doors like old keys, a second bastion and console access as carefully as the main path."
  - "Breakglass must be hard to get by accident, loud, reviewed after every use and tested on a schedule."
---

## The price of one door

A single chokepoint is the strength of the pattern and also its weakness. Each downside has a known answer:

| Downside | What goes wrong | Mitigation |
|---|---|---|
| Cost | someone must build, run and patch it | start with an existing access proxy or session manager; build only the missing command layer |
| Single point of failure | proxy or one of its dependencies is down, nobody can fix production | several instances in separate failure zones; list its dependencies and give each an owner and an emergency contact; a tested breakglass path |
| Policy mistakes | a wrong rule locks out responders or lets everyone in | generated defaults and templates, unit tests, code review of policy changes |
| Attractive target | an attacker who owns it sees every command and may relay requests | no standing power of its own, short-lived credentials, tight network exposure, logs shipped off the host |
| Friction and resistance | engineers dislike the extra step and try to avoid it | make it fast, keep the same tool interface, and give a real emergency path |

## Make it the only door

A proxy that can be bypassed gives false comfort. Enforce the rule on the **target**, not on the engineers' good manners:

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 234" role="img" aria-label="Normal path: engineer to safe proxy to target, accepted. Direct path: engineer straight to target, refused by the target's network and authentication rules. Emergency path: engineer to a breakglass credential, which reaches the target, raises an alert and is reviewed afterwards.">
    <defs><marker id="trap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H281" marker-end="url(#trap-head)" />
    <path class="edge" d="M471 40H561" marker-end="url(#trap-head)" />
    <path class="edge" d="M141 115H561" marker-end="url(#trap-head)" />
    <path class="edge" d="M141 190H281" marker-end="url(#trap-head)" />
    <path class="edge" d="M471 190H561" marker-end="url(#trap-head)" />
    <text class="edge-label" x="211" y="28">normal</text>
    <text class="edge-label" x="351" y="103">direct: refused</text>
    <text class="edge-label" x="211" y="178">emergency</text>
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">engineer</text></g>
    <g class="node node--ok"><rect x="281" y="20" width="190" height="40" rx="8" /><text x="376" y="40">safe proxy</text></g>
    <g class="node node--call"><rect x="561" y="95" width="158" height="40" rx="8" /><text x="640" y="115">target</text></g>
    <g class="node node--muted"><rect x="1" y="95" width="140" height="40" rx="8" /><text x="71" y="115">engineer</text></g>
    <g class="node node--muted"><rect x="1" y="170" width="140" height="40" rx="8" /><text x="71" y="190">engineer</text></g>
    <g class="node node--call"><rect x="281" y="170" width="190" height="40" rx="8" /><text x="376" y="190">breakglass</text></g>
    <g class="node node--muted"><rect x="561" y="20" width="158" height="40" rx="8" /><text x="640" y="40">target</text></g>
    <g class="node node--muted"><rect x="561" y="170" width="158" height="40" rx="8" /><text x="640" y="190">target</text></g>
  </svg>
  <figcaption>The target accepts calls from the proxy and from a loud, audited emergency path, and from nobody else</figcaption>
</figure>

- **On the target**: accept administrative calls only from the proxy's identity and network address. With SSH, that means no direct logins for humans; with a cloud API, a policy that denies the action unless it comes through the proxy's role.
- **Same API as the target**: the proxy speaks the target's own protocol, so tools and habits keep working. A transparent proxy is cheaper to adopt and harder to resent.
- **Watch for the side doors**: old keys, a second bastion, console access, a cloud role that skips the proxy. Audit them with the same care as the main path.

## Breakglass, honestly

The proxy will sometimes be the thing that is broken. Plan a **breakglass** path, a credential or procedure that works without the proxy, before the day you need it:

- Hard to get by accident: stored offline or behind a strong second factor, such as a hardware security key.
- Loud: using it pages a person and writes to a log the proxy cannot edit.
- Reviewed afterwards: every use gets a short write-up. If it is used often, the normal path is too painful; fix that.
- Tested on a schedule, so the first use is not during a real outage.

Breakglass is also how you win over skeptics: engineers accept a door when they know there is an emergency exit.

## When to prefer something else

A proxy repairs systems that already exist. For a new system, build access control and logging into the application framework itself, so every call is checked by design and there is no separate path to guard. The Design trade-offs section returns to this choice, and the Least privilege section covers the policies a proxy enforces.

> **Key idea:** a safe proxy is only as good as its enforcement and its failure plan. Make the target refuse everyone else, run the proxy redundantly with owned dependencies, and keep a loud, tested breakglass path for the day it is down.
