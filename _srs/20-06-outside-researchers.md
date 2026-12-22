---
title: "Outside researchers"
order: 6
level: roles
summary: "Working with people outside your company who find bugs: vulnerability disclosure policies, bug bounty programs, how to launch one, and the usual problems."
topics: ["bug bounty", "disclosure policy", "security.txt", "triage"]
takeaways:
  - "Researchers will look at your systems anyway, so give them a way to tell you: a disclosure policy is the low-cost minimum."
  - "Publish `/.well-known/security.txt` with a contact, a policy link and an expiry date."
  - "Run your own reviews and scans before paying for reports, or you pay outsiders for cheap findings."
  - "Plan the intake-to-fix path, as well as payments with legal and finance, before launching a bounty."
  - "Pay the first valid report on duplicates, require proof of impact, and publish a disclosure timeline such as 90 days."
---

## Two programs, one door

Researchers will probably look at your systems whether you invite them or not. Give them a way to tell you.

| Program | What it is | Cost |
|---|---|---|
| **Vulnerability disclosure policy (VDP)** | a public page: where to report, what is in scope, what you promise (no legal action for good-faith research, a reply, a fix timeline) | low: you need someone to read the mailbox |
| **Bug bounty (a vulnerability reward program)** | a VDP plus rewards, in money, swag or only thanks | high: money and a lot of staff time |

Every organization that runs internet-facing services should have at least a VDP. A one-file way to publish it: `/.well-known/security.txt` (RFC 9116, 2022) with a contact, a policy link and an expiry date:

```
Contact: mailto:security@example.com
Policy: https://example.com/security/policy
Expires: 2027-12-31T23:59:59Z
Preferred-Languages: en
```

Public bodies have started to require this: US federal civilian agencies were ordered to publish a VDP in 2020.

## Before you pay anyone

Cover the basics first: reviews, scanning, your own testing. Otherwise you pay outsiders to find what your team could have found cheaply, and several researchers may report the same bug.

## Launch steps

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="Report handling in five steps: a report arrives, is triaged, is validated, is fixed, and the researcher is rewarded and credited. Below the flow a bar notes that a clock runs from first report to the agreed disclosure date.">
    <defs><marker id="roles6-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 35H156" marker-end="url(#roles6-head)" />
    <path class="edge" d="M293 35H312" marker-end="url(#roles6-head)" />
    <path class="edge" d="M449 35H468" marker-end="url(#roles6-head)" />
    <path class="edge" d="M605 35H624" marker-end="url(#roles6-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="136" height="50" rx="8" /><text x="69" y="35">report</text></g>
    <g class="node node--proc"><rect x="157" y="10" width="136" height="50" rx="8" /><text x="225" y="35">triage</text></g>
    <g class="node node--proc"><rect x="313" y="10" width="136" height="50" rx="8" /><text x="381" y="35">validate</text></g>
    <g class="node node--call"><rect x="469" y="10" width="136" height="50" rx="8" /><text x="537" y="35">fix</text></g>
    <g class="node node--ok"><rect x="625" y="10" width="134" height="50" rx="8" /><text x="692" y="35">reward</text></g>
    <g class="node node--muted"><rect x="1" y="90" width="758" height="50" rx="8" /><text x="380" y="115">clock: acknowledge, fix, disclose by agreed dates</text></g>
  </svg>
  <figcaption>Every report walks the same path, and the researcher is watching the clock</figcaption>
</figure>

1. **Check readiness**: scope which systems are in (corporate systems are often out) and set payout levels and a budget.
2. **Run it yourself or use a platform**: managed services (HackerOne, Bugcrowd, Intigriti and similar) provide intake, triage help and payments; you still do the fixing.
3. **If in-house**, build the intake, triage, investigation, validation, follow-up and fix path. Google estimates about 40 hours of work per serious issue, excluding the fix itself (the book's figure, from 2020).
4. **Plan payments** with legal and finance: reporters live all over the world, and sanctions and tax rules apply.
5. **Launch, learn, iterate.**

## Usual problems

| Problem | What to do |
|---|---|
| too many reports | decide up front how much volume you can answer; tighten scope and rules |
| poor quality: non-bugs, misconfigured browsers, scanner output pasted in, and increasingly machine-written reports | clear rules, a required proof of impact, triage by someone experienced |
| duplicates | pay the first valid report, say so in the rules |
| other languages | translation tools or a speaker on the team |
| disagreement on disclosure | publish your own timeline: common practice is a fixed window (90 days is a widely used default) and coordinated disclosure; standards exist (ISO/IEC 29147 and 30111) |

> **Note:** a researcher may report a bug that attackers have already used for months. Be ready to treat a report as a possible breach, and answer fast.

> **Key idea:** publish how to report a bug before you pay for reports, handle every report with a defined process and deadlines, and start a bounty only after your own reviews and scans have cleared the easy findings.
