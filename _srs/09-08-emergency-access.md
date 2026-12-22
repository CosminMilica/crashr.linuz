---
title: "Emergency access"
order: 8
level: recovery
summary: "When normal access is down, responders still need a way in and a way to talk: minimal dependencies, offline credentials, a fallback channel, and regular practice."
topics: ["emergency access", "break glass", "out-of-band", "on-call"]
takeaways:
  - "Emergency access is the last layer, so it must be both reliable and secure, with the fewest dependencies possible."
  - "Do not derive emergency credentials from systems that may be down, such as the SSO service."
  - "Issue emergency credentials on demand or keep them sealed offline; short fixed-schedule ones expire mid-outage."
  - "The fallback can have fewer features but its policy must be as strong as the normal path."
  - "Responders also need a low-dependency channel, scheduled practice, and paper docs that load without the broken systems."
---

## The last layer

Everything so far assumed responders can reach the system. Emergency access is for when they cannot: SSO is down, the VPN is gone, the chat service is unreachable. There are no more layers under it, so it must be both **reliable and secure**: if it is weak, an attacker uses it, and if it is fragile, it fails when needed.

Aim for the absolute minimum of technology needed to reach the core admin interfaces (root on network devices, machine consoles, the cloud account's owner role, the admin console of your identity system) and to talk to other responders.

In October 2021 a large social network's outage showed the trap: a configuration change took down its network, and the internal tools and physical access that people needed to fix it depended on that same network. Fixing it took on-site work.

## Two paths with different dependencies

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 279" role="img" aria-label="A responder can reach production by two paths. The normal path goes through single sign-on with MFA and a corporate VPN, and both can fail in the same outage. The emergency path uses a sealed offline credential and a minimal static network link, which have few dependencies and are practised regularly.">
    <defs><marker id="ea-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 120C160 120 150 50 178 50" marker-end="url(#ea-head)" />
    <path class="edge" d="M331 50H388" marker-end="url(#ea-head)" />
    <path class="edge" d="M562 50C600 50 590 108 608 108" marker-end="url(#ea-head)" />
    <path class="edge" d="M131 130C160 130 150 200 178 200" marker-end="url(#ea-head)" />
    <path class="edge" d="M361 200H388" marker-end="url(#ea-head)" />
    <path class="edge" d="M562 200C600 200 590 132 608 132" marker-end="url(#ea-head)" />
    <text class="edge-label" x="370" y="14">normal path: breaks with the outage</text>
    <text class="edge-label" x="370" y="262">emergency path: few dependencies, practised</text>
    <g class="node node--muted"><rect x="1" y="95" width="130" height="50" rx="8" /><text x="66" y="120">responder</text></g>
    <g class="node node--proc"><rect x="180" y="25" width="150" height="50" rx="8" /><text x="255" y="50">SSO + MFA</text></g>
    <g class="node node--proc"><rect x="390" y="25" width="170" height="50" rx="8" /><text x="475" y="50">corporate VPN</text></g>
    <g class="node node--call"><rect x="180" y="175" width="180" height="50" rx="8" /><text x="270" y="200">sealed credential</text></g>
    <g class="node node--call"><rect x="390" y="175" width="170" height="50" rx="8" /><text x="475" y="200">static network</text></g>
    <g class="node node--ok"><rect x="610" y="95" width="128" height="50" rx="8" /><text x="674" y="120">admin API</text></g>
  </svg>
  <figcaption>Same destination, separate dependencies. If both paths share a dependency, you have one path</figcaption>
</figure>

## Credentials

- **Do not derive them from the systems that may be down.** If emergency credentials come from the SSO service, they disappear with it, unless you replace that part with a low-dependency alternative.
- **The lifetime dilemma.** Short-lived credentials are good practice, but they become a time bomb if the outage outlasts them. Issuing them on a fixed schedule is also bad: the outage may start just before they expire. Prefer credentials that are issued **on demand** when the incident starts, or stored sealed and offline, with strict controls and alarms whenever one is used.
- **Equal strength, fewer features.** The fallback may be less convenient and have fewer features, but its policy must be as strong. In practice this is often a hardware security key (FIDO2) or a small offline-verified credential, limited to the few people who need it right away while the rest of the company waits.
- **Static network options.** If the network is software-defined and dynamic, keep a more static alternative, and make sure its own periodic updates cannot break routing or authorisation. Monitor where inside the network access fails, so you can tell a network problem from a problem in the layer above.

## Communications

Responders also need somewhere to talk. Choose a channel with as few dependencies as possible:

- If the usual chat is hosted by your own system, it dies with it. If it is a hosted service, ask whether responders can still reach it when your own network layers are broken.
- Phone bridges work but are increasingly just internet telephony. A self-hosted chat is self-contained, but you must keep it reachable in a network outage, and must secure it.
- Decide what happens if the channel itself is compromised and watched. A short out-of-band list of phone numbers, kept offline, is a reasonable base.

## People, not only tools

Breakglass tools often fail because of humans: a rarely used tool plus stress equals confusion. So:

- **Make emergency work resemble normal work.** If responders use the same browser, extensions or client every day, with an "emergency mode", there is little new to learn under pressure.
- **Practise on a schedule.** Set a minimum interval between exercises, send reminders, and let the team lead waive a drill if the person does equivalent work regularly. Make credential refresh and training part of on-call duty.
- **Keep the paper ready.** Policies, how-to guides and architecture diagrams that load without the broken systems (an offline copy, a printout, a static page on another provider) calm people down and let a newcomer join without waiting for the one expert.

The Least privilege section covers the policy side, who may use breakglass and how it is audited. Third-party layers outside your control are not actionable: you can only reduce the damage with redundancy where it is cheap, because you are no more available than your dependencies.

## A side benefit

A machine built so that its firmware can be authenticated, rolled back under control, locked and attested can be cleaned automatically after a compromise. The same trick lets a hosting provider wipe and resell hardware, and it lowers supply-chain worries, because your first-touch step is simply "run the recovery procedure". It also means you exercise recovery regularly, so the skill is there when an incident comes. The payoff is largest when a system is out of its intended state, and a system run with an error budget is out of it some of the time.

> **Key idea:** build a second, low-dependency way in and a second way to talk, keep it as strong as the first, and make people use it often enough that stress does not turn it into the problem.
