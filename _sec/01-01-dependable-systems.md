---
title: "Dependable under attack"
order: 1
level: introduction
summary: "What security engineering is, why an opponent changes everything, and what is at stake when it fails."
topics: ["security engineering", "adversarial thinking", "dependability"]
takeaways:
  - "Security engineering aims at dependability against malice, error and mischance, not just random faults."
  - "An opponent is not random: they hunt the one weak spot and change tactics when you block them."
  - "Software engineering makes things happen; security must make sure certain things never happen, which is far harder."
  - "Most failures protect the wrong things, or the right things in the wrong way."
---

## What it is

**Security engineering** is building systems that stay **dependable** when things go wrong on purpose (**malice**), by accident (**error**) or by bad luck (**mischance**). It covers the tools, processes and methods to design, build and test whole systems, and to keep adapting them as the world around them changes.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="Malice, error and mischance all hit the system. Security engineering aims to keep it dependable against all three, including an opponent who adapts.">
    <defs><marker id="dep-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40L288 90" marker-end="url(#dep-head)" />
    <path class="edge" d="M161 100H288" marker-end="url(#dep-head)" />
    <path class="edge" d="M161 160L288 110" marker-end="url(#dep-head)" />
    <path class="edge" d="M451 100H538" marker-end="url(#dep-head)" />
    <g class="node node--call"><rect x="1" y="20" width="160" height="40" rx="8" /><text x="81" y="40">malice</text></g>
    <g class="node node--muted"><rect x="1" y="80" width="160" height="40" rx="8" /><text x="81" y="100">error</text></g>
    <g class="node node--muted"><rect x="1" y="140" width="160" height="40" rx="8" /><text x="81" y="160">mischance</text></g>
    <g class="node node--proc"><rect x="290" y="80" width="160" height="40" rx="8" /><text x="370" y="100">your system</text></g>
    <g class="node node--ok"><rect x="540" y="80" width="178" height="40" rx="8" /><text x="629" y="100">still dependable</text></g>
  </svg>
  <figcaption>Ordinary engineering handles error and mischance; security engineering also has to beat an opponent</figcaption>
</figure>

## Why an opponent changes everything

Systems engineering (business analysis, software engineering, testing) is necessary but not enough: it deals with faults that happen at random. An opponent is not random. They look for the one weak spot, wait for the worst moment, and change tactics when you block them.

So a security engineer needs **adversarial thinking**, like a chess player: you study many attacks that worked in the past, how they started, how they developed and how they ended.

| | Error and mischance | Malice |
|---|---|---|
| Behaves like | random faults, accidents | a clever player who adapts |
| Rare cases | stay rare | get found and used on purpose |
| Main tools | redundancy, testing, backups | all of those, plus thinking like the attacker |

## Many skills, one job

The field is cross-disciplinary. Expect to need some of each:

- **technical:** cryptography, computer and network security, hardware tamper-resistance
- **human:** applied psychology, usability, how organisations really behave
- **economic and legal:** incentives, who pays for failures, regulation

## What is at stake

| When it fails, it can... | Example |
|---|---|
| endanger life and the environment | nuclear plant controls, medical devices, cars |
| damage economic infrastructure | cash machines, card and online payments |
| expose private lives | medical record systems |
| ruin a whole business sector | prepayment utility meters that get cloned |
| help crime | burglar alarms, car keys |

Even the *belief* that a system is weaker than it really is has a cost: people stop using it.

Safety and security are merging as software goes into everything. Law has followed: since the book appeared, the EU **Cyber Resilience Act** (in force since late 2024, fully applying from December 2027) makes makers of connected products handle vulnerabilities and ship security updates.

## Making things not happen

A common way to put it: software engineering makes sure certain things **happen** ("Alice can read this file", which is what [Linux permissions]({{ site.baseurl }}{% link _modules/02-17-permissions.md %}) do). Security makes sure certain things **don't** ("a foreign spy agency can't read this file"). Proving that something never happens, whatever anyone tries, is much harder.

Real requirements are a mix that differs per system: authenticating users, keeping transactions intact and accountable, tolerating faults, keeping messages secret, sometimes covertness (hiding that you communicate at all). Most failures come from two mistakes:

1. protecting the **wrong things**, or
2. protecting the right things in the **wrong way**.

Getting it right means deciding what to protect, how, and making sure the people who run and guard the system are motivated to do it. The next module gives a framework for that; then come four example settings and the vocabulary of the field.

> **Key idea:** security engineering keeps systems dependable against malice as well as error and mischance. The opponent adapts, so you must think like one and learn from attacks that worked.
