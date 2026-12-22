---
title: "Postmortem"
order: 7
level: recovery-aftermath
summary: "Closing the incident properly: a blameless review with security-specific questions, action items sorted into quick wins and long-term bets, and the quiet period before the next incident."
topics: ["postmortem", "action items", "short vs long term", "lessons learned"]
takeaways:
  - "The end of recovery is only half the incident: write the review while details are fresh."
  - "Keep it blameless and add security questions about causes, prevention, detection, shortcuts and debt."
  - "Cover both halves: the technical flaw the attacker used and how you handled the incident."
  - "Every action item has an owner, a size and a date, split into quick wins and long-term items in the normal tracker."
  - "Use the quiet period to update playbooks, rehearse what went badly and fix the failed tooling."
---

## Why the end of the recovery is not the end

When the attacker is out and the systems are clean, the incident is only half over. The incident left you with knowledge you paid for. If you do not write it down and act on it, you will pay again. Start the review right away, while details are fresh, building on the notes the responders kept all along.

A big incident can reshape a whole security programme. Some changes are made overnight, others (a new access architecture, company-wide security keys) take years. Your review should separate the two.

## A blameless postmortem

The method is the same blameless postmortem used for reliability outages: describe what happened and why the system allowed it, not who to blame. Fear makes people hide facts, and you need all of them. For security, add questions like these:

| Theme | Questions |
|---|---|
| causes | what were the main contributing factors? Are there variants or similar weaknesses elsewhere? |
| prevention | which test, scan or audit should have caught it? Can we build that check? |
| detection | did an expected control (alert, intrusion detection, audit) catch it? If not, why? How long did detection take, and is that acceptable? |
| data | was valuable data protected enough to discourage the attacker? What new controls does it need? |
| response | how fast was the response? Did the team have working tools for versioning, deploy, test, backup and restore? |
| shortcuts | which normal processes (testing, review, release) did we bypass? What must we put right now? |
| debt | which temporary mitigations must be refactored or removed? Which bugs did we file in the middle of it? |
| outside view | what do peers and industry standards recommend that would have helped at any stage? |

Cover both halves: the technical flaw the attacker used, and the way you handled the incident.

## Action items: short and long

Every action item needs an **owner**, a **size** and a **date**. Sort them in two lists:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 244" role="img" aria-label="Two columns of action items. Left, quick wins in weeks: enable multi-factor authentication, cut patch time, start a vulnerability program, remove the temporary mitigations. Right, long-term bets in quarters: dedicated security team, rebuild identity and access architecture, change the build and release chain, encrypt internal traffic. Both feed the security roadmap.">
    <defs><marker id="pm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M179 152V200" marker-end="url(#pm-head)" />
    <path class="edge" d="M561 152V200" marker-end="url(#pm-head)" />
    <text class="edge-label" x="179" y="22">quick wins: weeks</text>
    <text class="edge-label" x="561" y="22">long-term bets: quarters</text>
    <g class="node node--ok"><rect x="1" y="35" width="356" height="34" rx="8" /><text x="179" y="52">turn on MFA, then passkeys</text></g>
    <g class="node node--ok"><rect x="1" y="75" width="356" height="34" rx="8" /><text x="179" y="92">shorten time to patch</text></g>
    <g class="node node--ok"><rect x="1" y="115" width="356" height="34" rx="8" /><text x="179" y="132">remove temporary mitigations</text></g>
    <g class="node node--proc"><rect x="383" y="35" width="356" height="34" rx="8" /><text x="561" y="52">dedicated security team</text></g>
    <g class="node node--proc"><rect x="383" y="75" width="356" height="34" rx="8" /><text x="561" y="92">rework identity and access</text></g>
    <g class="node node--proc"><rect x="383" y="115" width="356" height="34" rx="8" /><text x="561" y="132">harden build and release</text></g>
    <g class="node node--call"><rect x="1" y="202" width="738" height="34" rx="8" /><text x="370" y="219">security roadmap, reviewed on a schedule</text></g>
  </svg>
  <figcaption>Quick wins land fast and build trust; long-term bets fold into the roadmap with funding and owners</figcaption>
</figure>

- **Quick wins** are small, clear and local: enabling multi-factor authentication, patching faster, starting a vulnerability intake process, deleting the temporary mitigations from the recovery.
- **Long-term items** change how systems and processes work: a dedicated security function, a new access architecture, a changed build and release path, encryption of internal traffic.

Track both in the normal work tracker, not a document nobody opens again. Review them on a schedule until they are closed.

## The quiet period

The calm after an incident is also the calm before the next. Use it. Update the playbooks with what you learned, rehearse the parts that went badly, refresh your threat picture, and make sure the tooling that failed the recovery team (backups, rebuild scripts, access to logs) gets fixed. The Disaster planning section covers the exercises that keep a plan alive.

> **Note:** whatever the post-incident review concludes, publish the outcome at the right level: a full account for responders and owners, a shorter one for the company, and, where law or contract requires, an accurate one for customers and regulators. The Crisis management section covers the communication side.

> **Key idea:** a blameless postmortem asks security-specific questions, ends in owned and dated action items split into quick wins and long-term bets, and uses the quiet time afterwards to get ready for the next incident.
