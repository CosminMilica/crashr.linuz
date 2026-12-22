---
title: "Debug access"
order: 8
level: investigating
summary: "Debugging needs access to production, and that access is itself a risk. Keep the logging and debug path reliable, and give just-enough, justified, audited access to the data."
topics: ["debug access", "impersonation", "emergency credentials", "metadata"]
takeaways:
  - "The debugging path must work when everything else fails and must not become the easiest way to attack."
  - "Choose per event whether logging fails open or closed: security audit events closed or queued, debug noise open."
  - "Keep emergency credentials offline and loud when used, and practise the break-glass path in drills."
  - "Prefer the least data that works; some work needs real data, given through time-boxed, approved and recorded access."
  - "Use ephemeral debug containers, encrypt and expire core dumps, and keep debug endpoints off the public listener."
---

## Two risks in one tool

To debug you need to see the system, and often the data inside it. That creates two worries. **Reliability:** will your debug and security tooling still work when everything else is failing? **Security:** can a curious, careless or compromised debugger see or change things they should not? The design goal is access that is *there when needed* and *small and visible* otherwise.

## Reliability of the debugging path

| Failure | Effect | Mitigation |
|---|---|---|
| disk full, pipeline backed up | logging stops or the application stalls | buffer with limits, drop low-value logs first, never let logging block the request path without a decision |
| logging fails *open* or *closed*? | open keeps the service up but an attacker can disrupt the logs; closed protects the audit trail but turns a log outage into a service outage | choose per event: for security-critical audit events fail closed or queue; for debug noise fail open |
| the crashed container takes its logs with it | no evidence of the final seconds | write to stdout and ship off the node; keep a ring buffer outside the process; capture crash dumps to safe storage |
| the auth system you need to fix is itself down | you are locked out | **emergency credentials**: kept offline, rarely used, protected by several people, and tripping a loud alarm whenever used |
| debugging needs the thing that is broken (VPN, SSO, DNS) | circular dependency | a tested out-of-band path that does not depend on the main identity and network stack |

> **Note:** practise the emergency path. A break-glass account never used in a drill often fails when needed (expired, wrong group, stale phone). The Least privilege section has the full breakglass pattern; here the point is that debugging is the most common reason to need it.

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 224" role="img" aria-label="An engineer requests debug access through a gateway that checks identity, a justification and a time limit and records the session. The gateway grants one of three levels: metadata and metrics, redacted data, or raw data through breakglass with a second approval and an alarm.">
    <defs><marker id="da-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 108H201" marker-end="url(#da-head)" />
    <path class="edge" d="M381 90L461 38" marker-end="url(#da-head)" />
    <path class="edge" d="M381 108H461" marker-end="url(#da-head)" />
    <path class="edge" d="M381 126L461 178" marker-end="url(#da-head)" />
    <path class="edge" d="M291 138V180" stroke-dasharray="6 5" marker-end="url(#da-head)" />
    <g class="node node--proc"><rect x="1" y="86" width="140" height="44" rx="8" /><text x="71" y="108">engineer</text></g>
    <g class="node node--call"><rect x="201" y="70" width="180" height="68" rx="8" /><text x="291" y="92">debug gateway</text><text x="291" y="114">who, why, how long</text></g>
    <g class="node node--muted"><rect x="201" y="182" width="180" height="38" rx="8" /><text x="291" y="201">session audit log</text></g>
    <g class="node node--ok"><rect x="461" y="14" width="290" height="48" rx="8" /><text x="606" y="38">metrics, traces, metadata</text></g>
    <g class="node node--proc"><rect x="461" y="84" width="290" height="48" rx="8" /><text x="606" y="108">redacted records</text></g>
    <g class="node node--call"><rect x="461" y="154" width="290" height="48" rx="8" /><text x="606" y="178">raw data: 2nd approver, alarm</text></g>
  </svg>
  <figcaption>The higher the sensitivity of what you see, the more approval, the shorter the time, and the louder the alarm</figcaption>
</figure>

## Security of the debugging path

- **Prefer the least data that works.** Most network and performance faults need counters, timings, headers and sizes, not user content. Encrypting traffic in transit (mTLS between services) also means that packet captures expose less, so more engineers may take them.
- **Treat metadata as sensitive.** Who accessed what, how often and in which order reveals private facts. Do not call it harmless because the content is hidden.
- **Some work does need real data**, for example finding the hot record that overloads a database. Give that through time-boxed, justified, approved access, with the session recorded, not through a standing role.
- **Watch the special tools.** Impersonation ("view the app as this user"), raw database consoles, support back doors and feature flags are fantastic for reproduction and perfect for abuse. Require a ticket or reason, log every use, show the user or customer that support viewed their account when policy allows, and alert on unusual use.
- **Ephemeral beats permanent.** In containers prefer a short-lived debug container or session attached to one workload (for example Kubernetes ephemeral debug containers) over a standing shell and long-lived admin credentials. Remove it when done.
- **Core dumps and heap dumps** contain keys and user data: store them encrypted, with the same access as the data itself, and delete them on a timer.
- **Debug endpoints** (pprof, admin ports, metrics) belong on an internal interface behind authentication, not on the public listener.

The command-level version of this is the pattern from the Safe proxies section: one guarded door with identity, policy and audit instead of many direct logins. For container sessions, see [Auditing & detection]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}).

> **Key idea:** make the debugging path both dependable and tight: logs and emergency access that survive failure, and data access that is minimal, justified, time-limited and recorded, so debugging cannot become the easiest attack.
