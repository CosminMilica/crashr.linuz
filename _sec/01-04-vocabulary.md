---
title: "The vocabulary"
order: 4
level: introduction
summary: "System, principal, identity, trusted vs trustworthy, privacy vs confidentiality, integrity vs authenticity, and the path from vulnerability to failure."
topics: ["principal", "trust", "privacy", "vulnerability"]
takeaways:
  - "A principal is anything that takes part in security: a person, role, phone, card or key; identity links two names for one."
  - "Trusted means it can break the policy if it fails; trustworthy means it will not; keep the trusted computing base small."
  - "Secrecy is a mechanism, confidentiality a duty, privacy a right; metadata leaks even when content is encrypted."
  - "A vulnerability becomes a security failure only when a threat attacks it with an exploit."
  - "A hack is something the rules allow but the designers did not expect or want."
---

Many security words sound obvious but are used loosely, and the confusion causes real bugs. This module pins down the ones the rest of the course relies on.

## What "system" means

"The system" can mean six different things, each one wrapping the one before:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 330" role="img" aria-label="Six nested boxes. Innermost: 1, a product such as a chip, protocol or phone. Then 2, plus operating system, network and infrastructure. 3, plus applications, client and cloud. 4, plus IT staff. 5, plus internal users and managers. 6, plus customers and other outside users.">
    <g class="node node--muted"><rect x="10" y="5" width="740" height="320" rx="10" /><text x="380" y="22">6: + customers and other outside users</text></g>
    <g class="node node--muted"><rect x="30" y="40" width="700" height="275" rx="10" /><text x="380" y="57">5: + internal users and managers</text></g>
    <g class="node node--muted"><rect x="50" y="75" width="660" height="230" rx="10" /><text x="380" y="92">4: + IT staff</text></g>
    <g class="node node--proc"><rect x="70" y="110" width="620" height="185" rx="10" /><text x="380" y="127">3: + applications, client and cloud</text></g>
    <g class="node node--proc"><rect x="90" y="145" width="580" height="140" rx="10" /><text x="380" y="162">2: + operating system, network</text></g>
    <g class="node node--call"><rect x="110" y="180" width="540" height="95" rx="10" /><text x="380" y="217">1: a product or component</text><text x="380" y="241">chip, protocol, phone, server</text></g>
  </svg>
  <figcaption>Vendors and evaluators look at the inner rings; a business lives in the outer ones</figcaption>
</figure>

Mixing these up is a rich source of vulnerabilities. Products certified "secure" because their hardware was have broken badly once a particular application ran on them, or once people used them in ways nobody planned. Ignoring the people, and so ignoring usability, is one of the biggest causes of failure. This course means **ring 6** unless it says otherwise.

## The players

Papers name the parties Alice, Bob, Carol and so on. That reads well but hides questions. When "Alice authenticates to Bob", does she prove her **name** or that she holds a **credential**? Is it Alice herself, or her phone acting for her? Or Carol who borrowed her card, David who stole her phone, Eve who hacked her laptop?

| Term | Meaning | Example |
|---|---|---|
| **subject** | a physical person, in any role: operator, principal or victim | Alice the human |
| **person** | a physical person or a **legal** person | Alice, or her employer |
| **principal** | any entity that takes part in a security system | a person, a role, a phone, a smartcard, a port number, a crypto key |
| **group** | a set of principals | "Alice or Bob" |
| **role** | a set of functions that different people hold in turn | "the officer of the watch" |
| compound principals | principals built from others | "Alice and Bob together", "Alice as Bob's manager", "Bob acting for Alice" (delegation) |
| **identity** | a link between two names saying they refer to the **same** principal | the Bob who manages Alice is the Bob who signs with David |

> **Note:** "identity" is often misused to mean just "name" ("user identity", "identity card"). Keep the stricter meaning when it matters: identity is a claim that two names are the same entity.

*(Update)* Today many principals are not people: service accounts, workloads, API keys, and AI agents acting for a user. Most of these are **delegations**, and should get only the rights the task needs. On Linux, a UID is a principal (see [Users]({{ site.baseurl }}{% link _modules/01-05-users.md %})), and `sudo` or a setuid program is a delegation (see [Identity & access]({{ site.baseurl }}{% link _modules/07-09-identity-and-access.md %})).

## Trusted is not trustworthy

The book uses the NSA's definitions:

- a **trusted** component is one that, if it fails, **can break** the security policy;
- a **trustworthy** component is one that **won't fail**.

An insider caught selling key material to a foreign diplomat was trusted but not trustworthy.

| | Trustworthy | Not trustworthy |
|---|---|---|
| **Trusted** | the goal: small, well-checked, depended on | the danger: a failure here breaks the policy |
| **Not trusted** | fine, but the policy doesn't need it | harmless: the design doesn't rely on it |

The set of all trusted parts is the **trusted computing base** (TCB). Keep it as small as you can, because every part of it must be trustworthy. On Linux the kernel and root are in the TCB (see [Levels and layers]({{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %})), and [Secure Boot]({{ site.baseurl }}{% link _modules/05-06-secure-boot.md %}) tries to make sure the kernel you trust is the one that runs.

*(Update)* **Zero trust** (NIST SP 800-207, 2020) means no trust just for being on the inside network. It doesn't remove trust: it moves it to the identity provider, device checks and policy engine, which become the new TCB.

In business, "trusted" often means something else: a system that won't get you fired, or one you can insure. Say "approved" or "insured" when you mean that.

## Secrecy, confidentiality, privacy

The three overlap but aren't the same:

| Word | Kind of thing | Meaning |
|---|---|---|
| **secrecy** | an engineering effect | mechanisms limit which principals can reach the information (crypto, access control) |
| **confidentiality** | an obligation | a duty to protect someone else's secrets that you know |
| **privacy** | a right or ability | to protect your personal information and personal space. It covers people and families, not companies |

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 110" role="img" aria-label="A patient has a right to privacy and entrusts data to doctors and nurses, who have a duty of confidentiality and keep it in a records system, whose mechanisms provide secrecy.">
    <defs><marker id="voc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 70H248" marker-end="url(#voc-head)" />
    <path class="edge" d="M487 70H547" marker-end="url(#voc-head)" />
    <text class="edge-label" x="215" y="26">entrusts data</text>
    <text class="edge-label" x="517" y="26">stores it in</text>
    <g class="node node--proc"><rect x="1" y="40" width="180" height="60" rx="8" /><text x="91" y="60">patient</text><text x="91" y="80">privacy: right</text></g>
    <g class="node node--call"><rect x="250" y="40" width="236" height="60" rx="8" /><text x="368" y="60">doctors, nurses</text><text x="368" y="80">confidentiality: duty</text></g>
    <g class="node node--ok"><rect x="549" y="40" width="210" height="60" rx="8" /><text x="654" y="60">records system</text><text x="654" y="80">secrecy: mechanism</text></g>
  </svg>
  <figcaption>Privacy is secrecy for the individual; confidentiality is secrecy for the organisation</figcaption>
</figure>

A hospital has no privacy right over its business, but staff who know its affairs owe it confidentiality (unless they blow the whistle on wrongdoing). *(Update: in Europe, GDPR (2018) gives the legal frame: it defines personal data and treats health data as a special category.)*

Two more points:

- **Metadata** leaks too. Encrypted messages to a sexual-health clinic still reveal that you talk to the clinic. Police get call records (who called whom) far more easily than a wiretap, and often find them more useful.
- **Anonymity** needs a crowd to hide in, and the law is not built to support it.

## Integrity and authenticity

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>authenticity</code><small>genuine, now</small></span>
    <span class="part part--plain"><code> = </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>integrity</code><small>not altered</small></span>
    <span class="part part--plain"><code> + </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>freshness</code><small>not a replay</small></span>
  </div>
  <figcaption>In protocol papers, authenticity means you talk to the real principal, not to a recording</figcaption>
</figure>

A cheque from seven months ago, where cheques expire after six, still has integrity (nobody changed it) but is no longer valid. Context can shift the meaning: a crime-scene officer preserves the integrity of a *forged* cheque by bagging it, and now integrity includes the fingerprints on it.

## Hacks

Following Bruce Schneier, a **hack** is something a system's rules allow, but its designers didn't expect or want. Tax lawyers hack the tax code; attackers hack software. *(Schneier's 2023 book A Hacker's Mind develops this idea.)* Hacks work at many layers. For a cryptosystem:

| Layer | Hack |
|---|---|
| below | measure the device's power use to recover the key (a side channel) |
| same level | find a mathematical weakness in the algorithm |
| above | trick the person in charge into using the device when they shouldn't |

A popular hack gets banned, or becomes normal: search engines and social media both started as hacks of older rules.

## From vulnerability to failure

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="A vulnerability and a threat together lead to an attack, often using an exploit, which breaches the policy and causes a security failure.">
    <defs><marker id="vuln-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 35L278 66" marker-end="url(#vuln-head)" />
    <path class="edge" d="M161 115L278 84" marker-end="url(#vuln-head)" />
    <path class="edge" d="M410 75H537" marker-end="url(#vuln-head)" />
    <text class="edge-label" x="474" y="62">breaches policy</text>
    <g class="node node--proc"><rect x="1" y="15" width="160" height="40" rx="8" /><text x="81" y="35">vulnerability</text></g>
    <g class="node node--call"><rect x="1" y="95" width="160" height="40" rx="8" /><text x="81" y="115">threat</text></g>
    <g class="node node--call"><rect x="280" y="55" width="130" height="40" rx="8" /><text x="345" y="75">attack</text></g>
    <g class="node node--call"><rect x="539" y="55" width="180" height="40" rx="8" /><text x="629" y="75">security failure</text></g>
  </svg>
  <figcaption>A weakness does no harm until a threat meets it</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **vulnerability** | a property of the system or its environment that, with a threat, can lead to a security failure |
| **threat** | an internal or external source of harm: someone or something able and willing to act |
| **attack** | an attempt to use a vulnerability |
| **exploit** | the code or technique an attack uses; a hack turned into a tool |
| **security failure** | a breach of the system's security policy |

## Policy, target, protection

From short and abstract to detailed and product-specific:

| Level | What it is | Example |
|---|---|---|
| **security policy** | a short statement of the protection strategy | "credits and debits always balance; transfers over a million need two managers" |
| **protection profile** | like a target, but device-independent, so products can be compared | requirements for any firewall of a given class |
| **security target** | how one product implements the policy: crypto, access control, audit logs. The yardstick for evaluating it | the evaluation document of a specific product |

A **protection** is a property such as confidentiality or integrity, defined abstractly enough to reason about any system. Policies, targets and profiles come back in the later sections on assurance.

## Safety words, side by side

Safety engineering has its own terms, and security and safety increasingly have to be built together:

| Safety term | Meaning | Closest security idea |
|---|---|---|
| **critical** component | its failure could lead to an accident | trusted component |
| **hazard** | conditions or circumstances that could lead to an accident | vulnerability plus threat |
| **danger** | probability that a hazard leads to an accident | likelihood of a successful attack |
| **risk** | overall probability of an accident: hazard level with danger and **latency** (exposure and its duration) | overall risk |
| **uncertainty** | risk you can't put a number on | most real threats |
| **safety** | freedom from accidents | security |
| **safety policy** | how risks are kept below an acceptable level ("no explosives and detonators in the same truck") | security policy |
| **safety case** | the argument that one component (an aircraft engine, its software) is safe | security target |

> **Key idea:** pin the words down: a principal is anything that acts, trusted means "can break the policy", privacy is a right while secrecy is a mechanism, authenticity is integrity plus freshness, and a vulnerability causes a failure only when a threat meets it.
