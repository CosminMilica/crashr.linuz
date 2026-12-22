---
title: "Three recoveries"
order: 8
level: recovery-aftermath
summary: "Three worked examples: a scanned-and-exploited cloud fleet, a phished workforce and a month-long deep intrusion, showing how the checklist, trade-offs and long-term fixes differ."
topics: ["worked examples", "phishing recovery", "parallel recovery", "ejection trade-offs"]
takeaways:
  - "The method is constant: scope, order the steps, name the trade-off and record the long-term lesson."
  - "For a known shallow flaw, patch the image, quarantine, redeploy fresh instances, rotate credentials and hunt variants."
  - "In mass phishing the order matters: cutting off email first may send the attacker to the VPN or cloud with reused passwords."
  - "A deep intrusion needs parallel teams (email, source, keys, data, money), each with a checklist and tied to the investigators."
  - "When the cause is unknown, recovery is a fight and the investigation is your most valuable partner."
---

The same method fits very different incidents. In each case: scope, order the steps, name the trade-off, and record the long-term lesson.

## 1. Exploited cloud servers

**Scenario.** A web package that serves your traffic from cloud VMs has a known flaw. An opportunist scans the internet, finds your servers, takes them over and uses them to attack others.

**Plan.** The cause is known and shallow, so the response is quick:

1. Patch (or upgrade) the package in the base image and the deployment code.
2. Quarantine the compromised instances: snapshot disks for the investigation, then isolate them.
3. Redeploy fresh instances from the patched image. Do not patch in place.
4. Rotate any credentials those instances held (cloud keys, database passwords, API tokens).
5. Look for variants: other servers running the same package, related flaws, other exposed services.
6. Delete the old instances and images once evidence is saved.

**Lesson.** The compromise was a missing process, not bad luck. The postmortem recommends a vulnerability management programme: inventory, scanning, patch deadlines. It joins the long-term roadmap.

## 2. Mass phishing

**Scenario.** Over a week, an attacker phishes passwords from 70% of employees (no second factor). They read email and leak material to the press, and threaten more. Staff reuse passwords between email and other systems. The VPN and cloud console use separate sign-in, and the investigation has seen no use of them yet.

**The trade-off.** Cutting the attacker out of email quickly stops the leaks. But the attacker can see changes there, and if they react, they may jump to the VPN or the cloud with reused passwords first. The order matters:

<figure class="flow" style="--w: 726px">
  <svg viewBox="-2 -2 726 174" role="img" aria-label="Order of actions in the phishing recovery. First protect the other systems: turn on multi-factor authentication for VPN and cloud, rotate admin passwords, watch for logins. Then cut email: force a password reset, revoke sessions, require multi-factor. Last, clean up: search for mail rules and forwarding set by the attacker, and warn staff.">
    <defs><marker id="ex1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 45H259" marker-end="url(#ex1-head)" />
    <path class="edge" d="M461 45H519" marker-end="url(#ex1-head)" />
    <g class="node node--call"><rect x="1" y="15" width="200" height="60" rx="8" /><text x="101" y="35">1 shield others</text><text x="101" y="57">MFA, admin reset</text></g>
    <g class="node node--proc"><rect x="261" y="15" width="200" height="60" rx="8" /><text x="361" y="35">2 cut email</text><text x="361" y="57">reset + revoke</text></g>
    <g class="node node--ok"><rect x="521" y="15" width="200" height="60" rx="8" /><text x="621" y="35">3 clean up</text><text x="621" y="57">rules, forwards</text></g>
    <text class="edge-label" x="101" y="105">before the alert</text>
    <text class="edge-label" x="361" y="105">revoke tokens too</text>
    <text class="edge-label" x="621" y="105">mail rules, apps</text>
    <text class="edge-label" x="361" y="145">then: SSO, phishing-resistant keys, training</text>
  </svg>
  <figcaption>Protect the neighbours of the compromised system first, because ejecting the attacker will alert them</figcaption>
</figure>

**Lesson.** The long-term list: widespread multi-factor authentication on communication and infrastructure systems, single sign-on, user education, and a security specialist to advise. Today the first item should say phishing-resistant sign-in (passkeys or hardware keys), because a code typed into a convincing fake page is also stolen.

## 3. A month-long deep intrusion

**Scenario.** For over a month the attacker has: stolen the TLS keys, put a backdoor into the source that skims a few cents from each transaction, and read the executives' email. You do not know how they got in or how they still get in. They can modify and deploy code, and they can watch your response.

This is too big for one checklist. The key move is to **parallelise**: one recovery team, one checklist, per problem, all in contact with the investigation:

| Team | Job |
|---|---|
| email | cut the attacker out of mail; reset passwords, add MFA, check rules and tokens |
| source code | cut access, find when code changed, restore clean versions, check history was not rewritten, redeploy |
| TLS keys | replace keys on the serving fleet safely, find how they were reached and stop it |
| customer data | work out what the attacker could read; decide on password resets and session invalidation; coordinate with support and legal |
| reconciliation | handle the money skimmed: correct the ledgers, involve finance and legal |

Each team may also need an off-the-record channel, because the attacker watches the usual ones.

**Trade-offs.** The email team could shut the email system, lock all accounts, or build a new system in parallel. Each hurts the business, each warns the attacker, and none shows how they got in. The teams must agree a path with the investigators, often accepting a less-than-ideal choice, and keep checking that the attacker is not slipping around each step.

> **Note:** the three cases span a spectrum. When the cause is known and simple, recovery is mostly mechanical. When the cause is unknown, recovery is a fight and the investigation is your most valuable partner.

> **Key idea:** the method is constant (scope, order, name the trade-off, record the lesson), but the shape changes: a known flaw gives a short checklist, a phished workforce hinges on ordering, and a deep intrusion needs parallel teams working with the investigators.
