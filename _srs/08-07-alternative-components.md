---
title: "Backup components"
order: 7
level: resilience
summary: "High-capacity, high-availability and low-dependency copies of a critical component, and the failover mistakes that turn a backup into an outage."
topics: ["high availability", "low dependency", "failover", "redundancy"]
takeaways:
  - "Keep three kinds for critical parts: high capacity (main fleet), high availability (fewer dependencies), low dependency (simple)."
  - "Redundancy works only to the degree that the same root cause cannot hit both, so the backup must not share a failure domain."
  - "Fail over to a separate backend set, decide in the caller, and disable automatic failback to avoid flapping."
  - "Pitfalls: the backup becomes the normal path, is never used, grows dependencies or drifts behind the main fleet."
  - "Failing over must not weaken security, so settle trade-offs like old code versus unproven patches in design review."
---

## Three kinds of component

Failure domains only help if their critical parts work. For parts whose failure hurts everyone, you can build alternatives with different reliability, and use the cheaper ones only as needed.

| Kind | What it is | Cost | Gives you |
|---|---|---|---|
| **high capacity** | your normal main fleet, full features and full scale | what you already pay | absorbs spikes and new features; it also soaks up attack traffic until protection works |
| **high availability** | copies of a critical component run with **fewer dependencies and fewer changes**: cached local data, older code and config | adds a roughly proportional share of the fleet | provably lower chance of outage; small operating overhead; easy to abandon |
| **low dependency** | a separate, deliberately simple implementation whose few dependencies are themselves low dependency | high, and rarely used | a severely degraded but working service when everything else is down; used for recovery |

Why does low dependency work? Every layer under a normal service (virtualisation, containers, scheduler, frameworks) allows scale and speed but adds its own outages, and their error budgets add up. A low-dependency version strips the stack until the total is acceptable, and gives up features to get there. The alternative must not share a failure domain with the main one: redundancy works only to the degree that the same root cause cannot hit both.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 224" role="img" aria-label="A client library or proxy chooses between three backends. The high capacity fleet is the default. The high availability copy has fewer dependencies and older code. The low dependency copy is a separate simple implementation. The caller moves down the list as trouble grows and moves back up only deliberately.">
    <defs><marker id="alt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 110L258 38" marker-end="url(#alt-head)" />
    <path class="edge" d="M171 110H258" marker-end="url(#alt-head)" />
    <path class="edge" d="M171 110L258 182" marker-end="url(#alt-head)" />
    <g class="node node--muted"><rect x="1" y="88" width="170" height="44" rx="8" /><text x="86" y="110">caller logic</text></g>
    <g class="node node--proc"><rect x="260" y="16" width="270" height="44" rx="8" /><text x="395" y="38">1 default: high capacity</text></g>
    <g class="node node--ok"><rect x="260" y="88" width="270" height="44" rx="8" /><text x="395" y="110">2 trouble: high avail.</text></g>
    <g class="node node--call"><rect x="260" y="160" width="270" height="44" rx="8" /><text x="395" y="182">3 last: low dependency</text></g>
    <g class="node node--muted"><rect x="570" y="16" width="189" height="44" rx="8" /><text x="664" y="38">full features</text></g>
    <g class="node node--muted"><rect x="570" y="88" width="189" height="44" rx="8" /><text x="664" y="110">fewer deps</text></g>
    <g class="node node--muted"><rect x="570" y="160" width="189" height="44" rx="8" /><text x="664" y="182">bare minimum</text></g>
  </svg>
  <figcaption>The caller, not the failing backend, decides which set of behaviours to use</figcaption>
</figure>

Examples of the idea in small and large: a home alarm that writes events to a local box, answers emergency-number lookups from a cache and has a hidden landline as a second path when someone cuts the broadband; or a small **out-of-band** network, with its own links and routers and software, that carries only the critical management traffic and only a fraction of the bandwidth. In your stack: an offline-capable cached copy of a secret or config, a read-only mode, a break-glass bastion that does not depend on your SSO, a status page hosted outside your main cloud.

## Failover without surprises

- **Use a separate backend set, not a flag on the same one.** Asking a backend "please skip your database" does not help if the database is also a start-up dependency: one restart away from disaster.
- **Put the decision in the caller.** Callers need a clear rule for when to switch, and a way to hold the failover and *disable the automatic failback*, to avoid flapping.
- **Re-tune degradation for the smaller backend.** After failover, load shedding and throttling must follow policies set for the alternative's lower capacity (see Shed & automate).

## Common pitfalls

| Pitfall | What happens | Prevention |
|---|---|---|
| the backup becomes the normal path | callers lean on it, then it is overloaded in the outage and causes the DoS | cap usage, alert when backup traffic is non-zero in normal times |
| the backup is never used | it rots and fails on the day | exercise it routinely (next module) |
| dependencies and resource needs creep up | the "low dependency" service now needs five systems | monitor and test its dependency list |
| the backup falls behind the main fleet | different features, stale data, old bugs | track versions and drift |
| an auto-recovery at the wrong moment | automation puts a quarantined or drained system back | automation never reverts a manual drain |

### Security versus availability on the backup path

Failing over must not weaken the system. Think the choices through before an incident:

- A high-availability tier runs six-week-old code to dodge fresh bugs, and an urgent security fix arrives. Which risk is worse: the old hole or the unproven patch?
- Making a key service low dependency by keeping private keys on local disk removes a start-up dependency, but exposes the keys. Can faster rotation pay for that?
- Refreshing ACLs, revocation lists or user metadata less often saves load, but gives an attacker more time for changes to stay unnoticed.

There is no universal answer; the right one depends on your threat model, so settle it in a design review, not mid-incident. Where the backup path has *stronger* security than the main one, there is a bonus: attacking the main path gets the attacker nothing.

> **Key idea:** give your most critical components a cheaper, simpler, more stable sibling that shares as few causes of failure as possible; control failover from the caller, keep the backup honest and used, and check that falling back never opens a security hole.
