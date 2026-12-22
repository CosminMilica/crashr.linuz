---
title: "Breakglass & costs"
order: 9
level: least-privilege
summary: "The emergency path around your own access controls, how to keep it rare and trustworthy, and the honest costs of least privilege."
topics: ["breakglass", "emergency access", "trade-offs", "usability"]
takeaways:
  - "Breakglass bypasses your authorization system because that system can itself fail and deny the people who must fix it."
  - "Keep it to few people from few places, independent of the broken identity provider or policy service, loud, rotated and exercised."
  - "A breakglass nobody has used in two years probably does not work."
  - "Needing breakglass for a task is a missing safe API; build the endpoint and the emergency path gets used less."
  - "Least privilege costs complexity, culture, data quality, productivity and effort, so give it an owner and an easy safe path."
---

## Breakglass

The name comes from the fire alarm behind glass. A **breakglass** mechanism gives access in an emergency by **bypassing** your authorization system entirely. You need one, because the authorization system itself can fail: a bad update, a broken policy or a down identity provider can deny everybody, including the people who must fix it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 254" role="img" aria-label="An engineer reaches production by one of two routes. The normal route goes through the authorization system, which decides. The breakglass route bypasses it using a sealed credential. Every use of the breakglass route triggers an alert, a review, and a credential rotation.">
    <defs><marker id="bg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 95L168 45" marker-end="url(#bg-head)" />
    <path class="edge" d="M111 115L168 155" marker-end="url(#bg-head)" />
    <path class="edge" d="M400 40L498 90" marker-end="url(#bg-head)" />
    <path class="edge" d="M400 150L498 120" marker-end="url(#bg-head)" />
    <path class="edge" d="M285 172V208" marker-end="url(#bg-head)" />
    <g class="node node--muted"><rect x="1" y="85" width="110" height="40" rx="8" /><text x="56" y="105">engineer</text></g>
    <g class="node node--ok"><rect x="170" y="20" width="230" height="40" rx="8" /><text x="285" y="40">normal: policy decides</text></g>
    <g class="node node--call"><rect x="170" y="130" width="230" height="40" rx="8" /><text x="285" y="150">breakglass: bypass</text></g>
    <g class="node node--proc"><rect x="500" y="85" width="130" height="40" rx="8" /><text x="565" y="105">production</text></g>
    <g class="node node--muted"><rect x="110" y="210" width="350" height="36" rx="8" /><text x="285" y="228">alert, review, rotate the credential</text></g>
  </svg>
  <figcaption>The emergency route exists, is rare, and leaves a loud trail</figcaption>
</figure>

Rules for a breakglass path:

| Rule | In practice |
|---|---|
| **Few people** | only the team that owns the service's availability (for example on-call SREs) |
| **From few places** | usable only from specific, physically controlled locations or hardened devices |
| **No dependency on the thing that is broken** | do not require the identity provider or policy service that has failed; keep credentials sealed, offline copies, or hardware keys with separate roots |
| **Loud** | every use alerts and is reviewed (see [Audit trail]({{ site.baseurl }}{% link _srs/05-05-audit-trail.md %})) |
| **Rotated** | secrets used are replaced afterwards |
| **Exercised** | test it regularly; a breakglass nobody has used in two years probably does not work |

Note the irony: zero trust says "distrust the network location", and the breakglass for it says "trust these rooms". That is acceptable when the room has extra physical controls to make up for it.

After access is restored, SREs and the security team diagnose the root cause; the Resilience and Recovery sections go deeper. A bigger lesson: when people need breakglass for a task, that is a missing safe API. Build the missing endpoint, and the emergency path gets used less.

> **Note:** a "safe proxy" is the normal-path version of a bastion for admin work; the Safe proxies section covers it as a single guarded door.

## What it costs

Least privilege is worth it, but not free. Plan for each cost:

| Cost | Why | What to do |
|---|---|---|
| **Complexity** | fine-grained policy is hard to manage | build tooling to define, test, push and debug policy; always be able to answer "what can this user reach?" and "who can reach this resource?" |
| **Culture and collaboration** | strict controls everywhere cut curiosity and cross-team help | be strict on sensitive data, relaxed elsewhere; broad read access to source code can improve learning and make hidden bad code harder |
| **Data quality** | every decision depends on group membership, device and risk data | review the systems that produce that data; stale or wrong inputs make wrong decisions |
| **User productivity** | waiting for approval frustrates people | make requests easy to find, quick to approve, and denials easy to understand |
| **Developer effort** | developers must follow the model | provide training, clear documentation, fast access to security engineers, and wrappers for third-party software that cannot enforce your policy |

None of this works without an owner. Someone has to own the security posture: define the policy, consult with teams, watch for threats, and help users when they are blocked. And make the safe path the easy path, or people will find the unsafe one.

> **Key idea:** build an emergency path that bypasses your access controls, then keep it rare, restricted, independent of what might be broken, monitored and tested. Count the costs of least privilege honestly and invest in tooling, support and ownership so the secure way is also the convenient way.
