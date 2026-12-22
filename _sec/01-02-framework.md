---
title: "The framework"
order: 2
level: introduction
summary: "Policy, mechanism, assurance and incentives: the four things that must come together, and why security theatre happens."
topics: ["policy", "mechanism", "assurance", "incentives"]
takeaways:
  - "Four parts must fit: policy (what), mechanism (how), assurance (how far to rely on it) and incentives (who does the job)."
  - "At the airport, the policy allowed short knives and screening got billions while cheap cockpit doors got little."
  - "Security theatre means visible controls that make people feel safe without making them safer."
  - "Ask which corner of the framework a control serves; one with no policy or assurance behind it is often theatre."
---

## Four things that must come together

A dependable system needs four things at once. Each one affects the others:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 280" role="img" aria-label="Four boxes at the corners: policy, what to achieve; mechanism, how to enforce it; assurance, how far to rely on it; incentives, who is motivated to act. They are linked to each other and to a dependable system in the middle.">
    <path class="edge" d="M241 40H479" />
    <path class="edge" d="M241 240H479" />
    <path class="edge" d="M125 71V209" />
    <path class="edge" d="M595 71V209" />
    <path class="edge" d="M241 71L290 119" />
    <path class="edge" d="M479 71L430 119" />
    <path class="edge" d="M241 209L290 161" />
    <path class="edge" d="M479 209L430 161" />
    <g class="node node--proc"><rect x="10" y="10" width="230" height="60" rx="8" /><text x="125" y="30">Policy</text><text x="125" y="50">what to achieve</text></g>
    <g class="node node--call"><rect x="480" y="10" width="230" height="60" rx="8" /><text x="595" y="30">Incentives</text><text x="595" y="50">who is motivated</text></g>
    <g class="node node--proc"><rect x="10" y="210" width="230" height="60" rx="8" /><text x="125" y="230">Mechanism</text><text x="125" y="250">how to enforce it</text></g>
    <g class="node node--proc"><rect x="480" y="210" width="230" height="60" rx="8" /><text x="595" y="230">Assurance</text><text x="595" y="250">how far to rely</text></g>
    <g class="node node--ok"><rect x="260" y="120" width="200" height="40" rx="8" /><text x="360" y="140">dependable system</text></g>
  </svg>
  <figcaption>A weak corner breaks the whole: incentives, the one most often forgotten, shape all the others</figcaption>
</figure>

| Part | The question it answers | Examples |
|---|---|---|
| **Policy** | what are you supposed to achieve? | "only staff can read patient records" |
| **Mechanism** | what machinery enforces the policy? | ciphers, access controls, passkeys, tamper-resistant hardware |
| **Assurance** | how much can you rely on each mechanism, and on them working together? | testing, audits, certification, red-team exercises |
| **Incentives** | who is motivated to do what? | defenders who guard and maintain the system; attackers who want to beat it |

## One example, four failures

Airport screening around the 9/11 attacks (2001) shows each part failing in its own way:

| Part | What happened |
|---|---|
| Policy | the hijackers' short knives were **allowed** at the time. Screeners did their job (no guns, no bombs); the policy was wrong, not the mechanism |
| Mechanism | weak by nature: composite knives and some explosives are hard to detect |
| Assurance | poor: covert tests have repeatedly found that most test weapons got through, while tons of harmless items were thrown away |
| Incentives | visible screening got billions; reinforced cockpit doors, cheap and far more effective, got much less attention. Ground staff and parked aircraft stayed loosely guarded |

## The same frame for an IT system

Take remote access to a company's internal apps:

| Part | Example answer |
|---|---|
| Policy | only employees, on company-managed devices, reach internal apps |
| Mechanism | passkeys (phishing-resistant login), device checks, access control per app |
| Assurance | penetration tests, reviewed logs, restore and incident drills |
| Incentives | is the IT team rewarded for uptime only? Who pays when it fails? Attackers earn ransom, so they keep trying |

## Security theatre

Why do decision makers pick visible controls over effective ones? Their **incentives** reward being *seen* to act. Bruce Schneier calls the result **security theatre**: measures that make people feel safe without making them safer.

The book argues that almost everyone gains from exaggerating a threat: politicians win votes, media sell stories, vendors sell kit, officials grow budgets, researchers win grants. With terrorism, much of the damage to democracies came from the overreaction. Meanwhile the real top risk on Britain's risk register, a pandemic, got far less money than terrorism, and COVID-19 showed the cost.

> **Note:** when you see a control, ask which corner of the framework it serves. A measure with no clear policy behind it and no assurance that it works is often theatre.

## Why history matters

Good advice means putting risks in context: what has gone wrong before, which attacks worked, what they cost, and how they were stopped (if stopping them was worth it). History also explains **complexity**: systems carry layers of old decisions, and complexity causes many failures. That is why this course, like the book, leans on real cases.

> **Key idea:** policy says what, mechanism says how, assurance says how far you can rely on it, and incentives decide whether anyone does the job. Most failures come from a missing corner, often incentives.
