---
title: "Compartments"
order: 2
level: boundaries
summary: "Codewords split secrets into compartments; levels plus codewords form a lattice. Why MAC separates compartments well but shares badly, and how insiders keep getting through."
topics: ["compartments", "lattice model", "codewords", "insiders"]
takeaways:
  - "A label is a level plus a set of codewords; A dominates B if its level is at least B's and it holds all B's codewords."
  - "Labels form a lattice, and Bell-LaPadula carries over: read only what you dominate, and nothing flows between incomparable labels."
  - "Insiders like Ames and Mitrokhin show that access accumulates with time unless someone prunes it."
  - "MAC separates compartments well but cannot help with combining or downgrading data, the analysts' real need."
  - "Whoever runs the system sees across the walls, as with Snowden and Vault 7, so monitor what administrators read."
---

## Codewords

Governments mark secrets with a **classification** (Secret, Top Secret) and also with **codewords**, which name a group of people allowed to know. The model case is **Ultra** in the Second World War: Allied decrypts of German Enigma traffic. The fact that Enigma was broken was worth almost any price, so the list was tiny, nobody on it could be put at risk of capture, and Ultra intelligence was only ever used with a cover story, such as sending a plane to "spot" a convoy before attacking it.

Today material that could expose sources or methods is marked **TS/SCI** (Top Secret, Sensitive Compartmented Information) plus one or more codewords. A classification plus a set of codewords is a **compartment**, or **security context**. With N codewords you can form 2<sup>N</sup> sets; some agencies have had over a million compartments active.

## Why: insiders with too much access

| Insider | What they had | Lesson |
|---|---|---|
| **Aldrich Ames**, CIA | access to many compartments, gathered through seniority and a counterintelligence job | betrayed almost the whole US agent network in Russia; access accumulates with time unless someone prunes it |
| **Vasili Mitrokhin**, KGB | parked in the archives until his pension | copied files that exposed the KGB's overseas operations; the archive is the crown jewels |
| **the Walker spy ring**, US Navy | the cipher keys used by every ship | compartments failed because any ship could be sent anywhere, so all ships carried the same keys |

## The lattice

Labels can be ordered. Label A **dominates** label B if A's level is at least B's and A's codewords include all of B's. Some pairs are **incomparable**: neither dominates. Ordered like this, labels form a **lattice**: any two labels have a least upper bound (the lowest label that dominates both) and a greatest lower bound.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 340" role="img" aria-label="A lattice of five labels. Unclassified at the bottom is dominated by Secret with no codewords, which is dominated by both Top Secret with no codewords and Secret with the Crypto codeword. Those two are incomparable. Both are dominated by Top Secret with Crypto at the top, their least upper bound. Secret with no codewords is their greatest lower bound.">
    <defs><marker id="compart-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M380 290V242" marker-end="url(#compart-head)" />
    <path class="edge" d="M330 200L200 152" marker-end="url(#compart-head)" />
    <path class="edge" d="M430 200L560 152" marker-end="url(#compart-head)" />
    <path class="edge" d="M200 110L320 52" marker-end="url(#compart-head)" />
    <path class="edge" d="M560 110L440 52" marker-end="url(#compart-head)" />
    <path class="edge" d="M252 130H508" stroke-dasharray="4 6" opacity="0.7" />
    <text class="edge-label" x="380" y="122">incomparable</text>
    <text class="edge-label" x="380" y="76">least upper bound</text>
    <text class="edge-label" x="545" y="225">greatest lower bound</text>
    <g class="node node--ok"><rect x="265" y="10" width="230" height="40" rx="8" /><text x="380" y="30">(TOP SECRET, {CRYPTO})</text></g>
    <g class="node node--call"><rect x="60" y="110" width="190" height="40" rx="8" /><text x="155" y="130">(TOP SECRET, {})</text></g>
    <g class="node node--call"><rect x="510" y="110" width="190" height="40" rx="8" /><text x="605" y="130">(SECRET, {CRYPTO})</text></g>
    <g class="node node--proc"><rect x="305" y="200" width="150" height="40" rx="8" /><text x="380" y="220">(SECRET, {})</text></g>
    <g class="node node--muted"><rect x="285" y="290" width="190" height="40" rx="8" /><text x="380" y="310">(UNCLASSIFIED, {})</text></g>
  </svg>
  <figcaption>Arrows point to the dominating label. Top Secret without Crypto may not read Secret Crypto</figcaption>
</figure>

A person's clearance is also a label. They may read anything their clearance dominates:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="A grid with levels as rows (Top Secret, Secret, Unclassified) and codeword sets as columns (none, Crypto, Humint, Crypto plus Humint). A user cleared Top Secret with Crypto can read Top Secret and Secret with no codewords or with Crypto, and Unclassified. Every cell with Humint is blocked.">
    <text class="edge-label" x="225" y="16">{}</text>
    <text class="edge-label" x="377" y="16">{CRYPTO}</text>
    <text class="edge-label" x="529" y="16">{HUMINT}</text>
    <text class="edge-label" x="681" y="16">{CRYPTO,HUMINT}</text>
    <g class="node node--muted"><rect x="1" y="30" width="135" height="40" rx="8" /><text x="68" y="50">TOP SECRET</text></g>
    <g class="node node--muted"><rect x="1" y="82" width="135" height="40" rx="8" /><text x="68" y="102">SECRET</text></g>
    <g class="node node--muted"><rect x="1" y="134" width="135" height="40" rx="8" /><text x="68" y="154">UNCLASSIFIED</text></g>
    <g class="node node--ok"><rect x="152" y="30" width="146" height="40" rx="8" /><text x="225" y="50">can read</text></g>
    <g class="node node--ok"><rect x="304" y="30" width="146" height="40" rx="8" /><text x="377" y="50">can read</text></g>
    <g class="node node--call"><rect x="456" y="30" width="146" height="40" rx="8" /><text x="529" y="50">blocked</text></g>
    <g class="node node--call"><rect x="608" y="30" width="146" height="40" rx="8" /><text x="681" y="50">blocked</text></g>
    <g class="node node--ok"><rect x="152" y="82" width="146" height="40" rx="8" /><text x="225" y="102">can read</text></g>
    <g class="node node--ok"><rect x="304" y="82" width="146" height="40" rx="8" /><text x="377" y="102">can read</text></g>
    <g class="node node--call"><rect x="456" y="82" width="146" height="40" rx="8" /><text x="529" y="102">blocked</text></g>
    <g class="node node--call"><rect x="608" y="82" width="146" height="40" rx="8" /><text x="681" y="102">blocked</text></g>
    <g class="node node--ok"><rect x="152" y="134" width="146" height="40" rx="8" /><text x="225" y="154">can read</text></g>
  </svg>
  <figcaption>What a (TOP SECRET, {CRYPTO}) clearance can read: every label it dominates</figcaption>
</figure>

Bell-LaPadula carries over almost unchanged: replace "higher than" with "dominates". Read only what you dominate, write only to labels that dominate you, and between incomparable labels nothing flows at all. The lattice and Bell-LaPadula models grew up together and are essentially the same thing; most 20th-century multilevel products could run in "compartmented mode".

## Good at separating, bad at sharing

Mandatory access control turned out to be a weak tool for compartments. Separating is easy: give each project an incomparable label (Secret Tulip, Secret Daffodil). But the operating system then becomes an isolation mechanism, and analysts' real problems are the opposite: **combining** data from several compartments, and **downgrading** it after sanitising. Lattices don't help with either.

After 9/11, US leaders blamed compartments for blocking information sharing and pushed the other way: collect everything, make it searchable. Today MAC mostly keeps whole networks apart (unclassified, Secret and Top Secret systems, linked by data diodes as in the Multilevel security section), while material above Top Secret is largely managed with **discretionary** controls. A search that returns results carrying many codewords would need all of them to read, so local labels get in the way, and the system administrators who run the search engines see everything.

| Leak | What failed |
|---|---|
| **Snowden** (2013), NSA | a system administrator could bypass the discretionary controls and reach a huge number of compartments (see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})) |
| **Vault 7** (2017), CIA | the internal report found the most sensitive hacking tools weren't compartmented, admins shared passwords, nobody monitored user activity and old data was kept forever; the loss was noticed only when WikiLeaks published, about a year later. A former CIA engineer was convicted in 2022 |
| **Discord leaks** (2023), US Air National Guard | a junior IT airman with a Top Secret clearance read and photographed intelligence briefings far outside his job and posted them in a gaming chat group; convicted in 2024 |

The pattern is the one in [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %}): whoever runs the system sees across the walls, so monitor what administrators actually read.

Some secrets still sit outside the shared systems: the NSA's "extremely compartmented information" (ECI) about which crypto it can break was not in the Snowden haul, and firms prepare unpublished results, or universities exam papers, on machines not connected to any network. That is less a compartment than a new level above the top.

> **Key idea:** a label is a level plus a set of codewords, and labels form a lattice ordered by "dominates". MAC can keep compartments apart, but the real work is combining and sanitising data, so modern systems share widely and lean on discretionary control, which makes system administrators the weak point.
