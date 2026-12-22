---
title: "Combine & insert"
order: 2
level: inference-control
summary: "When classical controls work, why two safe releases can be unsafe together, and how inserting a record of your own unmasks a pseudonym."
topics: ["threat model", "composition", "active attack", "pseudonym"]
takeaways:
  - "A control can work for a narrow, stable application: publish shares not counts, drop doctors at random, shift timing."
  - "A holiday in week 3 unmasked \"doctor B\"; ask what outside facts line up with your published data."
  - "Privacy mechanisms do not compose: someone seeing two noisy releases of the same data can cancel the noise."
  - "Active attacks: insert a record under a stable pseudonym and watch where it appears."
  - "Iceland's family trees made patients identifiable by structure alone, and its Supreme Court ended the national database in 2003."
---

## Judge it in context

Statistical security, like any protection, only means something for one application and one threat model. Ask who queries the data, what they already know, and whether the queries stay the same over time.

## A case that worked

In the mid-1990s a firm built a system to show drug companies how well their sales reps were doing, by tracking prescriptions per district. The goals: nothing about identifiable patients, and nothing about any one doctor's prescribing. Patient names were removed at the pharmacy, and each group of four or five practices was relabelled "doctor A", "doctor B" and so on. The book's author evaluated it.

| Week | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Doctor A | 21 | 24 | 22 | 20 |
| Doctor B | 28 | 27 | **3** | 26 |
| Doctor C | 30 | 31 | **52** | 29 |

A rep who knows that Dr Novak was on holiday in week 3 sees that B must be Novak, and that C, who covered for her, is probably her partner. The fix was three small changes:

1. publish each doctor's **share** of prescriptions per drug, not absolute counts;
2. **drop some doctors at random**;
3. **shift the timing** randomly by a few weeks.

It worked because the application was narrow, the data not too rich, and the queries simple and stable. The UK health department went to court to stop the system, mainly to keep its own monopoly on selling such data, and lost. That set the British precedent that statistics protected by robust inference controls can fall outside "personal data".

## Safe plus safe can be unsafe

Privacy mechanisms **don't compose**. Two services can each release perturbed versions of the same data safely on their own, while someone who sees both can cancel the noise out:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="Release 1 perturbs the data one way and release 2 perturbs the same data another way. Each is safe alone. A customer of both compares them, and the noise cancels, revealing an individual doctor's figures.">
    <defs><marker id="active-comp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M251 38L328 70" marker-end="url(#active-comp-head)" />
    <path class="edge" d="M251 132L328 100" marker-end="url(#active-comp-head)" />
    <path class="edge" d="M490 85H538" marker-end="url(#active-comp-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="250" height="56" rx="8" /><text x="126" y="28">release 1</text><text x="126" y="50">noise method X</text></g>
    <g class="node node--proc"><rect x="1" y="104" width="250" height="56" rx="8" /><text x="126" y="122">release 2</text><text x="126" y="144">noise method Y</text></g>
    <g class="node node--muted"><rect x="330" y="57" width="160" height="56" rx="8" /><text x="410" y="75">customer</text><text x="410" y="97">of both</text></g>
    <g class="node node--call"><rect x="540" y="57" width="158" height="56" rx="8" /><text x="619" y="75">one doctor's</text><text x="619" y="97">real figures</text></g>
  </svg>
  <figcaption>Each release passes review on its own; together they leak</figcaption>
</figure>

This happened to the prescribing system: by 2015 a competitor sold similar data protected differently, and a drug company with both could sometimes deduce individual doctors' habits. Differential privacy was built to handle exactly this: its guarantees add up across releases, so you can count the total leakage.

## Active attacks: insert, then watch

Things get worse when users can **add** records. In the late 1990s Iceland agreed a deal with a startup backed by a Swiss drug company: a national health records system in exchange for research access. Each new medical record would pass through the privacy commissioner, who replaced the name with an encrypted national ID number before it reached the research database. The commissioner held the key. That stops a passive reader, but not someone who can write:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 216" role="img" aria-label="Step 1: the attacker enters a fake prescription for the target into the clinical system. The pseudonymiser replaces the name with an encrypted ID and passes the record on. Step 2: the attacker watches the record appear in the research database seconds later, which reveals the target's pseudonym. Step 3: the attacker uses that pseudonym to read the target's whole history.">
    <defs><marker id="active-insert-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 38H278" marker-end="url(#active-insert-head)" />
    <path class="edge" d="M480 38H558" marker-end="url(#active-insert-head)" />
    <path class="edge" d="M101 150V70" marker-end="url(#active-insert-head)" />
    <path class="edge" d="M659 68V148" marker-end="url(#active-insert-head)" />
    <path class="edge" d="M201 178H558" marker-end="url(#active-insert-head)" />
    <text class="edge-label" x="240" y="28">record</text>
    <text class="edge-label" x="519" y="28">E(ID)</text>
    <text class="edge-label" x="210" y="114">1. fake prescription</text>
    <text class="edge-label" x="560" y="114">2. it shows up</text>
    <text class="edge-label" x="380" y="168">3. read everything</text>
    <g class="node node--proc"><rect x="1" y="10" width="200" height="56" rx="8" /><text x="101" y="28">clinical</text><text x="101" y="50">system</text></g>
    <g class="node node--muted"><rect x="280" y="10" width="200" height="56" rx="8" /><text x="380" y="28">pseudonymiser</text><text x="380" y="50">name → E(ID)</text></g>
    <g class="node node--proc"><rect x="560" y="10" width="198" height="56" rx="8" /><text x="659" y="28">research</text><text x="659" y="50">database</text></g>
    <g class="node node--call"><rect x="1" y="150" width="200" height="56" rx="8" /><text x="101" y="178">attacker</text></g>
    <g class="node node--call"><rect x="560" y="150" width="198" height="56" rx="8" /><text x="659" y="168">target's whole</text><text x="659" y="190">history</text></g>
  </svg>
  <figcaption>An active attack: a record you created tells you which pseudonym belongs to your target</figcaption>
</figure>

Iceland made it worse in a second way. Its population descends from a few settlers and its genealogies are public, so a patient can be picked out by the **shape of their family tree**: how many uncles, aunts and great-aunts they have. The government went ahead with an opt-out; many doctors advised patients to leave and about 11% did. In 2003 Iceland's Supreme Court ruled that the scheme did not protect privacy well enough, which ended the national database, and the company moved to recruiting volunteers instead.

| Pattern | What it exploits | Defence |
|---|---|---|
| holiday or event in public view | timing matches outside knowledge | coarsen and shift time, use proportions |
| two releases of the same data | noise that differs between them | one privacy budget across all releases |
| insert and watch | stable pseudonym plus write access | no fast or traceable path from writes to the research copy; access control on who can add records |
| family tree, household shape | structure is itself an identifier | treat linked records as one rich record, not many small ones |

Defenders now use the insertion trick on purpose: researchers plant unique **canary** records in a model's training data and test whether the trained model gives them back, to measure how much it memorises (see [the anonymity gap]({{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %})).

> **Key idea:** classical controls can work for a narrow, stable application, but releases combine and attackers who can write data can tag a target. Always ask what else the attacker sees and what they can insert.
