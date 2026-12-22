---
title: "Red & blue"
order: 5
level: roles
summary: "Blue, red and purple teams, how a red team differs from vulnerability scanning and penetration testing, how to set it up safely, and what its limits are."
topics: ["red team", "blue team", "purple team", "penetration test"]
takeaways:
  - "Blue defends and detects, red imitates realistic attackers, and purple shares plans and findings in real time."
  - "A scan finds known weaknesses, a pen test exploits a narrow scope, and a red team pursues a goal across boundaries."
  - "Set boundaries first: no real customer data or outages, and agree what happens when blue detects red."
  - "Use red team results blamelessly; they show where trust boundaries and hidden couplings are."
  - "An insider red team knows too much, and you cannot run it often enough for real-time statistics."
---

## Colors

Security teams are labelled by color. All of them serve one goal, a stronger organization.

| Team | Job |
|---|---|
| **Blue** | assess and harden systems, **detect**, contain and recover from real attacks. Anyone who defends or builds secure systems is part of it |
| **Red** | run end-to-end offensive exercises that imitate realistic attackers, to test whether you can detect and stop them |
| **Purple** | a bridge: red and blue share plans and findings in real time so detections get tuned quickly |

## Scan, pen test, red team

These are different things, and mixing them up leads to the wrong purchase.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="Three rows comparing duration and scope. A vulnerability scan is a very short bar: hours, known flaws found automatically. A penetration test is a longer bar: days, one product, many bugs. A red team engagement is the longest bar: weeks, one goal, any path within agreed limits.">
    <g class="node node--muted"><rect x="1" y="10" width="150" height="50" rx="8" /><text x="76" y="35">scan</text></g>
    <g class="node node--proc"><rect x="161" y="10" width="70" height="50" rx="8" /><text x="196" y="35">hours</text></g>
    <g class="node node--muted"><rect x="451" y="10" width="308" height="50" rx="8" /><text x="605" y="35">known flaws, automated</text></g>
    <g class="node node--muted"><rect x="1" y="80" width="150" height="50" rx="8" /><text x="76" y="105">pen test</text></g>
    <g class="node node--proc"><rect x="161" y="80" width="140" height="50" rx="8" /><text x="231" y="105">days</text></g>
    <g class="node node--muted"><rect x="451" y="80" width="308" height="50" rx="8" /><text x="605" y="105">one product, many bugs</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="150" height="50" rx="8" /><text x="76" y="175">red team</text></g>
    <g class="node node--call"><rect x="161" y="150" width="280" height="50" rx="8" /><text x="301" y="175">weeks</text></g>
    <g class="node node--muted"><rect x="451" y="150" width="308" height="50" rx="8" /><text x="605" y="175">one goal, any path, safe limits</text></g>
  </svg>
  <figcaption>Bar length is the engagement time; the right column is the scope</figcaption>
</figure>

- **Vulnerability scanning** finds predictable, known weaknesses in software and configuration with tools.
- **Penetration testing** looks for many vulnerabilities in a narrower scope (one product or component) and tries to exploit them. It mainly tests prevention.
- **Red teaming** is goal-driven: for example "reach and copy customer data". It crosses product, infrastructure and organizational boundaries, tests detection and response as well as prevention, and given enough time a good red team usually succeeds.

Typical red team engagement types: a **specific goal** (steal the test customer's data and exfiltrate it to a safe place), **surveillance** (does anyone notice reconnaissance?), and **targeted attacks** that prove a "theoretical" weakness is exploitable, so you know what is worth fixing.

Frameworks now help here: adversary-emulation plans built on the MITRE ATT&CK catalogue, and sector schemes for threat-intelligence-led testing, such as TIBER-EU for European finance. Automated "breach and attack simulation" products can run the repeatable part between human exercises.

## Setting up a red team

1. **Get buy-in** from legal and executives, and from the teams that may be touched.
2. **Define boundaries**: no real customer data, no real outages. Use approximations such as test accounts and staged data theft.
3. **Decide the relationship with blue**: either blue is not told and you agree **what happens when they detect red** (otherwise a "successful detection" can trigger a full real incident, with executives, lawyers and regulators notified), or red shares plans with blue, formalized as a purple team.
4. **Use the result blamelessly.** A red team win shows where trust boundaries and hidden couplings are; it is not a verdict on the team that owned the system.

Your adversaries ignore your boundaries, so give extra attention to areas the exercise was not allowed to reach.

## Limits

- A red team made of insiders knows too much, so it is not a perfect imitation of an outsider.
- You cannot run one often enough for real-time statistics about your detection.
- Its value is finding the rare edge case that normal tests miss, and **teaching** builders the attacker's mindset: put an engineer from a product team on a small red team project, and they bring that view back.

> **Key idea:** blue defends, red attacks toward a goal for weeks within agreed limits, purple connects them; a red team is not a scanner or a pen test, and its results are for learning how your systems really connect, not for blame.
