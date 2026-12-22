---
title: "Crime & machines"
order: 3
level: adversaries
summary: "Criminal actors and their division of labour, the economics that drive them, and what automation and AI change for attackers and defenders."
topics: ["ransomware", "social engineering", "automation", "AI"]
takeaways:
  - "Criminals take the cheapest route to money, so make the attack cost more than it pays."
  - "Crime is an industry of infostealers, access brokers and ransomware crews; break the chain at its cheapest link."
  - "Phishing-resistant sign-in (FIDO2 passkeys or keys) beats phishing; tested offline backups remove half of double extortion."
  - "Automation makes low-yield attacks worth running at scale; never trust a voice or video alone, call back on a known number."
  - "Design for automation: safe defaults, changes through pipelines, and detection that reacts in minutes."
---

## Crime is a business

Criminal actors copy old crimes: fraud, theft, blackmail, now with a keyboard. The entry cost is a computer, some time and a little money, because tools and services can be bought. Skill varies widely. At the low end, **social engineering** (tricking a person into helping) works so well that it stays the most common way in.

Criminals pick the easiest route to money at the lowest cost. A target that is expensive to attack drops down their list, and they move on to a softer one. That is the design goal: make the attack cost more than the gain.

Crime also works as an **industry** with specialists:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 160" role="img" aria-label="A chain of specialists. Phishing kits and infostealer malware gather stolen logins. An access broker sells a foothold in a company. A ransomware crew rents a platform from an operator, uses the access, steals data and encrypts systems. The victim is pressed to pay for both a decryption key and silence. Defences at the break points are phishing-resistant sign-in, monitoring for new logins and sessions, offline backups and egress control.">
    <defs><marker id="crime-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H178" marker-end="url(#crime-head)" />
    <path class="edge" d="M331 40H358" marker-end="url(#crime-head)" />
    <path class="edge" d="M511 40H538" marker-end="url(#crime-head)" />
    <path class="edge" d="M679 62V98" stroke-dasharray="6 5" marker-end="url(#crime-head)" />
    <path class="edge" d="M449 62V98" stroke-dasharray="6 5" marker-end="url(#crime-head)" />
    <path class="edge" d="M72 62V98" stroke-dasharray="6 5" marker-end="url(#crime-head)" />
    <path class="edge" d="M269 62V98" stroke-dasharray="6 5" marker-end="url(#crime-head)" />
    <g class="node node--muted"><rect x="1" y="20" width="150" height="42" rx="8" /><text x="76" y="41">phish, stealer</text></g>
    <g class="node node--proc"><rect x="180" y="20" width="150" height="42" rx="8" /><text x="255" y="41">access broker</text></g>
    <g class="node node--proc"><rect x="360" y="20" width="150" height="42" rx="8" /><text x="435" y="41">ransom crew</text></g>
    <g class="node node--call"><rect x="540" y="20" width="218" height="42" rx="8" /><text x="649" y="41">victim pays twice</text></g>
    <g class="node node--ok"><rect x="1" y="100" width="150" height="42" rx="8" /><text x="76" y="121">passkeys</text></g>
    <g class="node node--ok"><rect x="180" y="100" width="150" height="42" rx="8" /><text x="255" y="121">session alerts</text></g>
    <g class="node node--ok"><rect x="360" y="100" width="150" height="42" rx="8" /><text x="435" y="121">egress limits</text></g>
    <g class="node node--ok"><rect x="540" y="100" width="218" height="42" rx="8" /><text x="649" y="121">offline backups</text></g>
  </svg>
  <figcaption>Each specialist sells to the next; each hand-off is a place to break the chain</figcaption>
</figure>

| Stage | What it does | Break it with |
|---|---|---|
| logins and malware | phishing kits and **infostealers** collect passwords, cookies and tokens | phishing-resistant sign-in (FIDO2 passkeys or security keys), device checks, short sessions |
| **access brokers** | sell a ready foothold (VPN login, remote desktop, a webshell) | alerts on new logins, devices and unusual sessions |
| **ransomware crews** | rent a ransomware-as-a-service platform, spread, steal data, then encrypt | least privilege, segmentation, limits on outbound data |
| the victim | pressed to pay for the key and for silence ("double extortion") | tested offline backups remove one of the two threats; only good detection and control of outbound data limit the other |

Newer cases show the pattern. In 2021 a ransomware group shut a US fuel pipeline for days through one compromised remote-access account, and the operator stopped the flow as a precaution while it assessed the damage. In 2020 an attack on a network-management vendor's software build reached thousands of customers. In the same years help-desk social engineering (calling to reset someone's sign-in factor) became a routine entry. Stalkerware, sold cheaply to people close to the victim, shows that crime can be very personal.

> **Note:** hired attackers are common too: firms, campaigns and gangs pay someone to steal or to sabotage a rival.

## Automation and AI

Attackers have automated for decades: scanners probe the whole IPv4 space within hours, and a new public vulnerability is often exploited within days. Automation changes the arithmetic: it makes a low-yield attack worth running against everyone.

In 2016 the US research agency DARPA ran a contest in which machines found bugs, exploited them and patched them with no human in the loop. Since then, machine learning has made several shifts real:

| Where | What AI changes | Your response |
|---|---|---|
| phishing and scams | fluent text in any language, personalised messages, cloned voices and faces on calls | do not trust a voice or a video on its own: call back on a known number, require a second approver for payments |
| reconnaissance and tooling | faster reading of leaked data and public code, help writing scripts and malware variants | assume lower attacker skill is needed; fix the basics faster |
| bug finding | models help locate flaws and write fixes, for both sides | patch fast, shorten the window from advisory to fixed |
| bot defences | classic image CAPTCHAs are now solved by machine learning | rate limits, behaviour and device signals, passkeys instead of passwords |

Vendors of AI assistants have published reports of criminal and state-backed groups using their tools for such tasks, so the trend is real. How far it goes is still moving, and big claims need checking. The practical advice does not depend on the exact numbers: **design for automation**, with defaults that are safe, changes that roll out through pipelines and detection that reacts in minutes. The Security Engineering course covers [humans and bots]({{ site.baseurl }}{% link _sec/03-12-humans-or-bots.md %}) in more depth.

> **Key idea:** crime is a supply chain of specialists chasing the cheapest path to money, and automation makes cheap paths cheaper. Break the chain at the cheapest point, make attacks cost more than they pay, and expect more scale, not new magic.
