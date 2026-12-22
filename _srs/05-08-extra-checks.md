---
title: "Extra checks"
order: 8
level: least-privilege
summary: "Beyond yes and no: a 'maybe' that triggers a second person, a second device, a business reason, an expiry time or a monitored proxy."
topics: ["multi-party approval", "just-in-time access", "justification", "bastion"]
takeaways:
  - "Add a third answer to allow and deny: \"maybe, once this extra check passes\", so standing access stays small."
  - "Multi-party authorization suits a small call: approving \"restart service X\" is judgeable, \"full production access\" is not."
  - "Approvers must see who does what to what; if saying no is impossible, the control is theatre."
  - "A second device approves one request (authorization); 2FA strengthens authentication, and a bare \"Approve?\" push invites fatigue."
  - "Tie access to a verifiable reason and an expiry time, and put a monitored proxy in front of backends lacking fine controls."
---

## Yes, no, and "maybe, if..."

Many decisions are not simply allow or deny. A third answer, **"maybe, once this extra check passes"**, relieves a lot of pressure: you can keep standing access small and still let people do rare, risky things. The checks below can be used alone or together; choose by the sensitivity of the data and the risk of the action.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="A request goes to policy, which can answer allow, deny, or maybe. A maybe answer leads to one or more extra checks: a second person approves, a second device confirms, or a valid ticket and an expiry time are checked. When they pass, access is granted for a limited time.">
    <defs><marker id="xtra-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 100H148" marker-end="url(#xtra-head)" />
    <path class="edge" d="M280 100L328 40" marker-end="url(#xtra-head)" />
    <path class="edge" d="M280 100H328" marker-end="url(#xtra-head)" />
    <path class="edge" d="M280 100L328 170" marker-end="url(#xtra-head)" />
    <path class="edge" d="M478 100L548 50" marker-end="url(#xtra-head)" />
    <path class="edge" d="M478 100L548 100" marker-end="url(#xtra-head)" />
    <path class="edge" d="M478 100L548 150" marker-end="url(#xtra-head)" />
    <g class="node node--muted"><rect x="1" y="80" width="110" height="40" rx="8" /><text x="56" y="100">request</text></g>
    <g class="node node--call"><rect x="150" y="80" width="130" height="40" rx="8" /><text x="215" y="100">policy</text></g>
    <g class="node node--ok"><rect x="330" y="20" width="148" height="40" rx="8" /><text x="404" y="40">allow</text></g>
    <g class="node node--proc"><rect x="330" y="80" width="148" height="40" rx="8" /><text x="404" y="100">maybe</text></g>
    <g class="node node--muted"><rect x="330" y="150" width="148" height="40" rx="8" /><text x="404" y="170">deny</text></g>
    <g class="node node--proc"><rect x="550" y="30" width="208" height="40" rx="8" /><text x="654" y="50">second person</text></g>
    <g class="node node--proc"><rect x="550" y="80" width="208" height="40" rx="8" /><text x="654" y="100">second device</text></g>
    <g class="node node--proc"><rect x="550" y="130" width="208" height="40" rx="8" /><text x="654" y="150">reason + expiry</text></g>
  </svg>
  <figcaption>A "maybe" turns a rare, risky action into one that needs one more proof</figcaption>
</figure>

## The controls

| Control | Protects against | Watch out for |
|---|---|---|
| **Multi-party authorization** (a second person approves) | mistakes, one person acting alone, a single stolen account | rubber-stamping, approvers who cannot see what they approve |
| **Approval on a second device** | one compromised workstation approving its own requests | the second device must be harder to compromise than the first |
| **Business justification** | access with no reason | free-text excuses; checks must be machine-verifiable |
| **Temporary access** | standing privilege, forgotten grants | the wait; build self-service where you can |
| **Monitored proxy** | the lack of fine-grained controls on a backend | the proxy becomes a high-value target |

### Multi-party authorization

Ask a second person to approve. It catches typos, deters bad actors (insiders risk discipline; outsiders risk being seen), raises the cost of an attack to "compromise two people", and leaves a record. It also reassures customers that nobody can act alone on their data.

Aim it at a **small API call**, not a broad group join: approving "restart service X" is something a reviewer can judge; approving "full production access" is a blank cheque. Broad approval still has its place as a breakglass path for the unforeseen.

Pitfalls:

- show approvers **who is doing what, to what**, including on a small phone screen;
- social pressure makes it hard to refuse a senior colleague, so allow after-the-fact escalation to security, and sample-audit approvals;
- if the culture or the tool makes saying no impossible, the control is theatre.

### A second device for the approval

If all approvers use identical, centrally managed laptops, malware on one can often reach the rest. The book's answer was "three-factor authorization": the sensitive request is approved on a separate, hardened mobile device that shows exactly what is being authorised. It guards against broad workstation compromise but not against an insider, so combine it with approval by another person.

> **Note:** do not confuse this with 2FA. 2FA strengthens **authentication** of the user. A second-device approval strengthens **authorization** of one specific request. Today, build the approval on phishing-resistant credentials (passkeys or FIDO2 keys), and require the user to see the request details; a bare "Approve?" push is exactly what push-fatigue attacks exploit.

### Business justification

Tie access to a verifiable reason: a ticket, an incident, an assigned customer. A support tool might start by allowing only customers on tickets assigned to you, and later narrow to the specific data fields, for a limited time, with the customer's consent. This beats the common immature pattern of "support can read every customer record".

### Temporary access

Grant access for a **time window** and let it expire: on-call rotations, expiring group membership, on-demand requests with approval. Cloud providers call this just-in-time or privileged access management. It reduces ambient authority (just as `sudo` beats working as root) and creates a natural place to log and review who held access when. The pattern of requests also tells you which small APIs to build next.

### Proxies

When a backend has no fine-grained controls, put a **hardened, monitored proxy** (bastion or session manager) in front and allow sensitive services to be reached only from it. The proxy can limit the dangerous actions, rate-limit, require per-command approval, restrict which machines an admin may reach and log more. It is a fallback for flexible emergency work, not a goal.

> **Key idea:** add a "maybe" tier to authorization: a second person, a second device, a verifiable reason or an expiry time. Aim each check at the specific action it protects, and make it easy enough to use that people do not work around it.
