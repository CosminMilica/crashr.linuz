---
title: "Open & process"
order: 6
level: assurance
summary: "Does opening the source help attackers or defenders, what the evidence says, how open-source security is funded today, and why process and team quality matter more than certificates."
topics: ["open source", "many eyes", "process assurance", "senescence"]
takeaways:
  - "Security must rest on the key, not on secrecy of the method, which is Kerckhoffs' rule."
  - "Open code helps attack and defence equally, so what counts is how much capable effort is spent checking and who funds it."
  - "Many eyes only help if the eyes exist: Heartbleed and the xz backdoor show under-resourced projects."
  - "Assurance moved from checking the product to checking the process and the team behind it."
  - "ISO 9001 and ISO 27001 are mostly box-ticking, so measure whether a product improves or decays with age."
---

## Open design: an old argument

Should security mechanisms be open to scrutiny? The long consensus says yes. A cipher should stay safe even when the enemy knows the method: **security must rest on the key** (Kerckhoffs, 1883; see [Old ciphers]({{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %})). The locksmith debate of Victorian times ended in the same place: burglars already knew how locks were picked, and only customers were ignorant.

**Free and open-source software** (FOSS) extends this from the algorithms to the code. Linux, FreeBSD and Apache are open source and carry much of the internet; Android runs on Linux. For licences and the culture around them, see [Free software]({{ site.baseurl }}{% link _sec/24-02-free-software-free-culture.md %}).

## Arguments for and against

| For | Against |
|---|---|
| Bugs are often in the operating system or compiler under your code; open code lets you find and fix them yourself | Openness also helps attackers find bugs |
| "To many eyes, all bugs are shallow": more reviewers, more finds | Volunteers like writing code more than hunting bugs; there may be few defenders |
| Backdoors are harder to insert unseen | Volunteers read the cool parts (crypto); bug hunters read the boring parts (drivers); major bugs can lurk for years |
| Good for confidence: you can check | Governments, and firms with trade secrets, have reasons not to disclose |

The book's analysis: under the standard reliability-growth model, openness helps **attack and defence equally**. So whether it is a net gain depends on how real systems depart from the model's assumptions. A study of security bugs in OpenBSD found them strongly correlated, which suggests that openness helped there. You have to collect the data.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 260" role="img" aria-label="Opening the source lets both attackers and defenders find bugs. The standard model says the gains are equal. Whether defenders win depends on three things: how much capable effort is spent checking, whether the finders report everything, and whether bugs are correlated. Funding and tooling for maintainers raise the first two.">
    <defs><marker id="foss-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 90L228 54" marker-end="url(#foss-head)" />
    <path class="edge" d="M170 90L228 124" marker-end="url(#foss-head)" />
    <path class="edge" d="M410 124L468 36" marker-end="url(#foss-head)" />
    <path class="edge" d="M410 124L468 96" marker-end="url(#foss-head)" />
    <path class="edge" d="M410 124L468 156" marker-end="url(#foss-head)" />
    <g class="node node--proc"><rect x="20" y="64" width="150" height="52" rx="8" /><text x="95" y="90">open source</text></g>
    <g class="node node--call"><rect x="230" y="30" width="180" height="48" rx="8" /><text x="320" y="54">attackers look</text></g>
    <g class="node node--ok"><rect x="230" y="100" width="180" height="48" rx="8" /><text x="320" y="124">defenders look</text></g>
    <g class="node node--muted"><rect x="470" y="14" width="210" height="44" rx="8" /><text x="575" y="36">capable effort?</text></g>
    <g class="node node--muted"><rect x="470" y="74" width="210" height="44" rx="8" /><text x="575" y="96">full disclosure?</text></g>
    <g class="node node--muted"><rect x="470" y="134" width="210" height="44" rx="8" /><text x="575" y="156">correlated bugs?</text></g>
    <g class="node node--ok"><rect x="150" y="204" width="400" height="44" rx="8" /><text x="350" y="226">funding + tooling tip the balance</text></g>
  </svg>
  <figcaption>No free lunch: openness gives both sides the code, and the outcome depends on who spends more effort</figcaption>
</figure>

Raymond's economic analysis names five conditions where open source pays: the product rests on common engineering knowledge rather than trade secrets, is sensitive to failure, needs peer review to be trusted, is business-critical enough that users cooperate on bugs, and has strong network effects. The book says security passes all five.

The conclusion: open design is neither necessary nor sufficient, but often helpful. The first-order question is **how much effort capable people spent checking, and whether they tell you everything they find**. A generous bug bounty helps. And if your business depends on Linux, some of your engineers should take part in its community.

## What has changed since 2020

"Many eyes" only works if the eyes exist. The best-known lesson is Heartbleed (2014): a bug sat for years in OpenSSL, used by much of the web, which had very few paid maintainers. More recently, the xz backdoor of 2024 (see [Free software]({{ site.baseurl }}{% link _sec/24-02-free-software-free-culture.md %}) for the story and the unpaid-maintainer problem) showed that an attacker can target the people instead of the code.

The response is partly money and tooling:

- The **Open Source Security Foundation (OpenSSF)**, formed in 2020 under the Linux Foundation, coordinates security work across projects.
- **OSS-Fuzz** runs continuous fuzzing for many open-source projects.
- Germany's **Sovereign Tech Fund** (from 2022) pays for maintenance and security work on open-source infrastructure.
- The EU Cyber Resilience Act applies to commercial products, so a company that ships open-source parts must take responsibility for them. It also creates a lighter role for foundations that steward open-source projects, to keep volunteer work out of the full regime.

## Process assurance

Over the years, assurance moved from checking the **product** (testing) to checking the **process**: who built it and how. Programmers differ by an order of magnitude in bug rate, and firms differ too. Good people prefer firms that value them, and culture matters as much as talent. Leadership matters: the book argues that replacing engineering leaders with finance people helped cause the Boeing 737 Max disaster, and describes IT departments whose morale collapsed under a bureaucratic boss.

Quality also drifts down: the brightest graduates go to startups, the founders cash out, promotion slows when growth stops. Forced ranking that fires the bottom tenth each year destroys morale.

| Tool | What it is | How the book rates it |
|---|---|---|
| **Capability maturity model** | five levels of process maturity, from ad hoc to continuously improving | helps good managers keep good teams; not enough alone |
| **ISO 9001** | document your design, test and audit processes | decorative; often box-ticking that swaps chaos for bureaucratic chaos |
| **ISO 27001** | the same idea for information security management | same verdict |
| **Trusted suppliers** | choose firms known for quality | right, but hard to certify: government certifiers can't discriminate, private schemes slide into cartels or a race to the bottom |

Small firms that do high-quality work do best by selling to the few discerning customers. You usually have to be an expert yourself to see who the quality providers are.

## Milk or wine?

Does a product get better or worse with age? The answer must be measured, not assumed. The usual pattern:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A product's reliability over its life in four stages. Growth: energetic bugs are found and fixed, so reliability improves. Equilibrium: new bugs from enhancements match bugs fixed, for some years. Senescence: the code gets complex and hard to maintain, so reliability declines. Refactoring: if the maintainer is still paid and cares, rewriting messy parts restores it.">
    <defs><marker id="proc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 40H190" marker-end="url(#proc-head)" />
    <path class="edge" d="M352 40H380" marker-end="url(#proc-head)" />
    <path class="edge" d="M542 40H570" marker-end="url(#proc-head)" />
    <g class="node node--proc"><rect x="10" y="14" width="152" height="52" rx="8" /><text x="86" y="40">growth</text></g>
    <g class="node node--ok"><rect x="190" y="14" width="162" height="52" rx="8" /><text x="271" y="40">equilibrium</text></g>
    <g class="node node--call"><rect x="380" y="14" width="162" height="52" rx="8" /><text x="461" y="40">senescence</text></g>
    <g class="node node--muted"><rect x="570" y="14" width="120" height="52" rx="8" /><text x="630" y="40">rewrite</text></g>
    <text class="edge-label" x="86" y="100">bugs found</text>
    <text class="edge-label" x="271" y="100">found = added</text>
    <text class="edge-label" x="461" y="100">code rots</text>
    <text class="edge-label" x="630" y="100">refactoring</text>
    <text class="edge-label" x="350" y="136">needs a vendor still paid to care</text>
  </svg>
  <figcaption>Reliability typically rises, plateaus, then declines unless someone is paid to clean the code</figcaption>
</figure>

Measurement itself is uneven. Platform firms collect masses of failure data but share selected parts, so tech press, academics and rating firms fill the gap. Medical-device vendors are cagey about harm, so regulators step in: the EU's medical-device rules, applied since 2021, force vendors to monitor devices after sale. As most software now lives in devices, the next module turns to safety regulation.

> **Key idea:** openness gives attackers and defenders the same code, so what counts is how much capable effort goes into checking, and who funds it; and a good process and team beat any certificate.
