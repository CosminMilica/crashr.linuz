---
title: "Defaults & review"
order: 1
level: culture
summary: "Treat culture as something you design: make security and reliability the default from the first design doc, and make review a habit nobody is exempt from."
topics: ["secure by default", "review culture", "lightweight review", "culture"]
takeaways:
  - "A healthy culture makes it safe to report an intruder at once, even if a deal slips, and fixes the process, not the culprit."
  - "Raise security in the design doc and put the safe path in the tools, so good defaults add no steps for developers."
  - "Review access, code and configuration changes alike, with the rules written down and no exemptions for seniority."
  - "Teach reviewers and give them the right to decline, since context-free approval is worse than none."
  - "Keep review light for trivial changes; it only works when it is mandatory."
---

## Culture is designed too

You design systems on purpose. A team's culture can be designed, built and maintained the same way. Picture a new hire on day one. Do they know how much security and reliability matter next to deadlines? Do they know what they are expected to do when something breaks?

The test of a culture is what it supports under pressure. Say a big deal is due next week and you find an intruder today. A healthy culture makes it safe to report at once, even if the deal slips. Say a staging change reaches production by mistake. A healthy culture fixes the process that allowed the mistake instead of hunting for a culprit. Hiding an incident, or blaming a person, teaches everyone to hide the next one.

This section covers seven cultural habits and then how to change a culture you do not control. Each habit has a failure mode, and the table is a quick map.

| Habit | What it looks like | What you get when it is missing |
|---|---|---|
| by default | risks discussed at design time, safe choices built into tools | retrofits, inconsistent protection |
| review | every change is looked at, owners included | one person's mistake reaches production |
| awareness | people know their own risks and how to act | phishing success, silent bugs |
| yes | risk is measured and taken on purpose | a culture of "no" that stalls the business |
| inevitability | failure is rehearsed, not denied | panic in the first real incident |
| sustainability | steady workload, no heroes | burnout, then turnover |

## By default

The book compares this to buying a car. You do not shop separately for the seat belts, the windscreen check and the airbags. Safety comes built in, so every car has it and nobody has to be an expert to benefit.

Do the same for your systems:

- Raise security and reliability in the **design doc**, not in a late audit. Late fixes cost more and get applied unevenly.
- Put the safe path in the **tools**: a web framework that escapes output, a database library that does not accept raw strings, a build that runs tests, scanners and sanitizers without being asked, languages that remove whole classes of memory bugs (see the Writing code section).
- Keep it **transparent**. Good defaults add no steps for the developer, so they cost no friction and trust grows.

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 184" role="img" aria-label="Four stages of a change: design, build, review and rollout. Under each stage is the built-in protection: risks written in the design doc, safe frameworks and CI checks, review that includes code owners, and a canary rollout before wide release.">
    <defs><marker id="cul1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 30H199" marker-end="url(#cul1-head)" />
    <path class="edge" d="M361 30H399" marker-end="url(#cul1-head)" />
    <path class="edge" d="M561 30H599" marker-end="url(#cul1-head)" />
    <path class="edge" d="M81 50V108" marker-end="url(#cul1-head)" />
    <path class="edge" d="M281 50V108" marker-end="url(#cul1-head)" />
    <path class="edge" d="M481 50V108" marker-end="url(#cul1-head)" />
    <path class="edge" d="M681 50V108" marker-end="url(#cul1-head)" />
    <text class="edge-label" x="124" y="84">built in</text>
    <g class="node node--proc"><rect x="1" y="10" width="160" height="40" rx="8" /><text x="81" y="30">design</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="160" height="40" rx="8" /><text x="281" y="30">build</text></g>
    <g class="node node--proc"><rect x="401" y="10" width="160" height="40" rx="8" /><text x="481" y="30">review</text></g>
    <g class="node node--proc"><rect x="601" y="10" width="160" height="40" rx="8" /><text x="681" y="30">rollout</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="160" height="58" rx="8" /><text x="81" y="128">risks in the</text><text x="81" y="150">design doc</text></g>
    <g class="node node--ok"><rect x="201" y="110" width="160" height="58" rx="8" /><text x="281" y="128">safe framework</text><text x="281" y="150">CI checks</text></g>
    <g class="node node--ok"><rect x="401" y="110" width="160" height="58" rx="8" /><text x="481" y="128">owners are</text><text x="481" y="150">reviewed too</text></g>
    <g class="node node--ok"><rect x="601" y="110" width="160" height="58" rx="8" /><text x="681" y="128">canary first,</text><text x="681" y="150">then wider</text></g>
  </svg>
  <figcaption>A secure-and-reliable-by-default change path: each stage carries its own protection, so nobody has to remember it</figcaption>
</figure>

## A culture of review

A review culture means everyone expects their work to be looked at, and expects to look at others'. Reviews cover three kinds of change:

- **access**: a second person approves someone's elevated access (the Least privilege section covers multi-party authorization);
- **code**: peers check quality, security and reliability;
- **configuration**: config is reviewed before it reaches production, as code (the Deploying code section covers this).

What makes it work:

| Rule | Why |
|---|---|
| write the review rules down, including when access is granted or refused | a refusal then reads as policy, not as "us versus them" |
| teach reviewers, for example with an apprentice scheme where a calibrated reviewer double-checks | a reviewer who does not know the pitfalls is not a control |
| give reviewers the right to decline or redirect | context-free approval is worse than none |
| no exemptions for seniority | owners of a code tree get reviewed; system owners take part in access approvals |
| use automation to add context | a presubmit check that flags a risky API call tells the reviewer what to look for |

### Keep review light where it can be

Review is only effective when it is mandatory, but it need not be heavy. Agree up front which changes get a quick look (a typo in a config comment, temporary access to a harmless resource) and which get a deep one. Tools that make it easy to start a change, show a clear diff and auto-handle trivial edits cut friction. For the mechanics of pull requests and review loops, see [Why review]({{ site.baseurl }}{% link _cicd/03-01-why-review.md %}).

> **Note:** a reviewer who thinks they are the only safeguard becomes slow and afraid to approve. The Yes, safely module shows how layered protection takes that weight off individuals.

> **Key idea:** a healthy culture is designed: put security and reliability in the first design doc and in the default tools, and make review a rule with no exemptions but a light touch for small changes.
