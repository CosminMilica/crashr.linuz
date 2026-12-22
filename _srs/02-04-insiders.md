---
title: "Insiders"
order: 4
level: adversaries
summary: "Employees, contractors, open-source contributors and household members: why insider risk is where security and reliability meet, and a quick model to brainstorm it."
topics: ["insider risk", "threat model", "least privilege"]
takeaways:
  - "An insider's mistake and a takeover of their account have the same blast radius, so design for both together."
  - "Insiders come in three circles: first-party staff, third-party vendors and contributors, and related people at home."
  - "Mistakes matter as much as malice: a stray `/` marked every search result as harmful for about 40 minutes."
  - "Least privilege, no standing production access, multi-party authorization and recorded justification cut harm from both causes."
  - "Audit and tested backups or rollbacks cover what prevention misses."
---

## One account, three causes of damage

An **insider** is someone you trust with access or knowledge: current or former staff, partners, even people at home. **Insider risk** is the harm they can cause, whether by malice, carelessness or accident. Of all adversaries, insiders are where security and reliability overlap the most, because the privilege is the same and only the cause differs.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 238" role="img" aria-label="Three causes lead into one privileged account: a mistake by a well-meaning person, malice by a disgruntled or paid person, and takeover of the account by an outside attacker. The account's access leads to harm such as an outage, a leak or deleted data. Four controls sit between the access and the harm: least privilege, two-person approval, audit and detection, and tested recovery.">
    <defs><marker id="ins-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 60H250" marker-end="url(#ins-head)" />
    <path class="edge" d="M161 106H250" marker-end="url(#ins-head)" />
    <path class="edge" d="M161 152H250" marker-end="url(#ins-head)" />
    <path class="edge" d="M431 100H550" marker-end="url(#ins-head)" />
    <path class="edge" d="M341 190V162" marker-end="url(#ins-head)" />
    <g class="node node--muted"><rect x="1" y="42" width="160" height="36" rx="8" /><text x="81" y="60">a mistake</text></g>
    <g class="node node--muted"><rect x="1" y="88" width="160" height="36" rx="8" /><text x="81" y="106">bad intent</text></g>
    <g class="node node--muted"><rect x="1" y="134" width="160" height="36" rx="8" /><text x="81" y="152">account takeover</text></g>
    <g class="node node--call"><rect x="252" y="40" width="178" height="120" rx="8" /><text x="341" y="90">trusted account</text><text x="341" y="112">same access</text></g>
    <g class="node node--proc"><rect x="552" y="40" width="206" height="120" rx="8" /><text x="655" y="90">outage, leak,</text><text x="655" y="112">deleted data</text></g>
    <g class="node node--ok"><rect x="252" y="190" width="506" height="40" rx="8" /><text x="505" y="210">least privilege, two people, audit, recovery</text></g>
  </svg>
  <figcaption>The cause varies, the access is the same: the controls cap what any one account can do</figcaption>
</figure>

Most outages begin with a well-meaning insider's mistake: bad code, a wrong flag, a typo. On the security side, an attacker who takes over an employee's account inherits everything that employee can do. So give every account only what it needs, and design for the mistake and the takeover together. You cannot always tell which one you are looking at, so plan for both.

## Three circles of insiders

| Circle | Who | Typical risks |
|---|---|---|
| **first-party** | employees, interns, executives, board members | theft of designs or data, snooping on user records, sabotage by someone leaving, plain mistakes |
| **third-party** | contractors, vendors, auditors, app developers on your API, open-source contributors | an unknown contributor adds a backdoor; a vendor's update breaks everything; a partner's key is stolen |
| **related** | family, housemates, friends | a child installs a game on the laptop used for on-call; someone shoulder-surfs at the kitchen table |

Examples worth remembering: staff at a hospital were fired in 2008 for reading celebrities' files; a fired administrator was convicted in 2019 for deleting 23 of his former employer's virtual servers; an engineer was charged in 2019 with hiding stolen turbine designs in image files. In July 2020 attackers phoned staff of a large social network, took over internal tools and used them to hijack well-known accounts. Since the book was written, state-sponsored IT workers posing as freelancers or new hires have been reported at many firms, and the 2024 XZ Utils backdoor showed how a patient attacker can become a trusted maintainer of an open-source project. In July 2024 a security vendor's faulty content update crashed millions of Windows machines: a **vendor insider mistake** with global effect.

> **Note:** your threat model of a workplace should include the home. Remote work and late pager duty put production access in kitchens.

## A card-game model

A simple way to start is to put four lists side by side and draw one from each:

| Role | Motive | Action | Target |
|---|---|---|---|
| engineering | accidental | read data | user data |
| operations | negligent | copy it out | source code |
| sales, legal, marketing | compromised | delete | documents |
| executives | financial, ideological, retaliation | modify, inject | logs, infrastructure |

Examples to turn into scenarios:

- An engineer passed over for promotion hides a backdoor in a release.
- An operator with access to TLS private keys is blackmailed by a stranger.
- An analyst working late changes a revenue figure by a factor of ten.
- A relative installs a game with malware on the SRE's laptop, and the SRE cannot respond to an outage.

Mistakes deserve as much attention as malice. In January 2009 a stray `/` in a list of dangerous sites made a large search engine mark every result as harmful for about 40 minutes. A simple automated check on that list would have stopped it.

## Controls that work for both causes

| Control | Cuts the harm of |
|---|---|
| **least privilege** (scope and duration) | mistakes and takeover alike |
| **zero trust** style access: no broad standing access to production, work goes through a controlled path | a stolen laptop or session |
| **multi-party authorization** for risky actions | one bad actor or one mistake |
| **justification** recorded with each access | snooping |
| **audit and detection** of access and changes | all of the above, after the fact |
| **recoverability**: backups and rollbacks that you tested | a deleted or tampered system |

The Least privilege section and the Recovery section develop these. For access-control models in general see [Access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}), and for the organizational view of fraud and insiders see [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}).

> **Key idea:** plan for the well-meaning mistake and the stolen account in the same design. Whatever you grant an insider, an attacker gets too, so shrink it and make it recoverable.
