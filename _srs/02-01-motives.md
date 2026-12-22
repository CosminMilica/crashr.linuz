---
title: "Motives"
order: 1
level: adversaries
summary: "Why people attack systems: eight motives, how each one shapes the attack you will see, and why one attacker often has several."
topics: ["motive", "attacker", "adversary mindset"]
takeaways:
  - "Attackers are people with reasons: fun, fame, activism, money, coercion, manipulation, espionage or destruction."
  - "One actor can hold several motives at once, so never file an attacker under a single label."
  - "Ask of any system: who would want what is here, and why?"
  - "A wiper and a failed disk both leave you restoring data, so capacity, backups and least privilege pay on both sides."
---

## Two kinds of adversary

A reliability engineer fights things without a will: a failing disk, a bad config push, a viral launch that drowns the servers, a ship's anchor that cuts a sea cable. A security engineer fights a **person** who picks the moment and the method to hurt you. The causes differ, yet studying both teaches the same lesson: a system that has not met its adversary on paper will meet it in production.

Pictures of the lone hooded hacker mislead. Anyone with time, skill or a small amount of money can attack: spyware for a phone costs little, and governments buy or build tools as a routine job. Keep an open mind about who is on the other side.

> **Note:** in this section "hacker" and "attacker" are not the same word. A hacker is a curious technologist; an attacker is someone who acts to harm. Many hackers never attack.

## Eight motives

Every attack starts with a human reason. Knowing it tells you what to protect, what the attacker will do next and how they will react when blocked.

| Motive | What the attacker wants | What it tends to look like |
|---|---|---|
| fun | the joy of knowing it can be done | probing, odd but harmless changes |
| fame | credit for skill | public write-ups, defacement, a proof of concept posted online |
| activism | a message heard widely | defaced pages, leaks, floods of traffic |
| financial gain | money | fraud, stolen cards, ransomware, resold access |
| coercion | a victim who acts against their will | extortion, threats to leak or destroy |
| manipulation | a changed outcome or behaviour | false data, fake accounts, tampered records |
| espionage | information of value | quiet, long-lived access that avoids attention |
| destruction | a system offline or its data gone | wipers, sabotage, outages |

The same person or group can carry several motives at once. In 2018 the US Justice Department charged a North Korean programmer for work that reportedly included the 2017 WannaCry ransomware (money), the 2014 attack on Sony Pictures (coercion and damage) and intrusions into power utilities (espionage or sabotage), plus attempts to take millions from banks through the SWIFT payment network. Do not file an attacker under one label.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 294" role="img" aria-label="Four rows read left to right: motive, typical action, what you would notice. Fun and fame lead to probing and showing off, which you notice as public posts or defaced pages. Money and coercion lead to stealing, encrypting and extorting, which you notice as fraud or a ransom note. Espionage and manipulation lead to quiet long access and altered data, which you may not notice at all. Activism and destruction lead to taking systems offline, leaking or wiping, which you notice as an outage or a loud message.">
    <defs><marker id="mot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="110" y="14">motive</text>
    <text class="edge-label" x="380" y="14">typical action</text>
    <text class="edge-label" x="650" y="14">you notice</text>
    <path class="edge" d="M221 52H268" marker-end="url(#mot-head)" />
    <path class="edge" d="M491 52H538" marker-end="url(#mot-head)" />
    <path class="edge" d="M221 121H268" marker-end="url(#mot-head)" />
    <path class="edge" d="M491 121H538" marker-end="url(#mot-head)" />
    <path class="edge" d="M221 190H268" marker-end="url(#mot-head)" />
    <path class="edge" d="M491 190H538" marker-end="url(#mot-head)" />
    <path class="edge" d="M221 259H268" marker-end="url(#mot-head)" />
    <path class="edge" d="M491 259H538" marker-end="url(#mot-head)" />
    <g class="node node--muted"><rect x="1" y="34" width="218" height="36" rx="8" /><text x="110" y="52">fun, fame</text></g>
    <g class="node node--proc"><rect x="270" y="34" width="220" height="36" rx="8" /><text x="380" y="52">probe, show off</text></g>
    <g class="node node--ok"><rect x="540" y="34" width="218" height="36" rx="8" /><text x="649" y="52">a public post</text></g>
    <g class="node node--muted"><rect x="1" y="103" width="218" height="36" rx="8" /><text x="110" y="121">money, coercion</text></g>
    <g class="node node--proc"><rect x="270" y="103" width="220" height="36" rx="8" /><text x="380" y="121">steal, encrypt</text></g>
    <g class="node node--call"><rect x="540" y="103" width="218" height="36" rx="8" /><text x="649" y="121">fraud, ransom note</text></g>
    <g class="node node--muted"><rect x="1" y="172" width="218" height="36" rx="8" /><text x="110" y="190">espionage, spin</text></g>
    <g class="node node--proc"><rect x="270" y="172" width="220" height="36" rx="8" /><text x="380" y="190">stay quiet, alter</text></g>
    <g class="node node--call"><rect x="540" y="172" width="218" height="36" rx="8" /><text x="649" y="190">maybe nothing</text></g>
    <g class="node node--muted"><rect x="1" y="241" width="218" height="36" rx="8" /><text x="110" y="259">activism, ruin</text></g>
    <g class="node node--proc"><rect x="270" y="241" width="220" height="36" rx="8" /><text x="380" y="259">flood, leak, wipe</text></g>
    <g class="node node--call"><rect x="540" y="241" width="218" height="36" rx="8" /><text x="649" y="259">outage, loud message</text></g>
  </svg>
  <figcaption>The motive shapes the action, and the action decides how soon (or whether) you notice</figcaption>
</figure>

## Using motives in design

Ask of any system: **who would want what is here, and why?** A payment service attracts people after money, so it needs fraud controls and strong approval on transfers. A service holding private messages attracts spies and stalkers. A site that hosts user content attracts activists and abusers.

Many motive outcomes look exactly like a reliability event. A wiper and a failed disk both leave you restoring data; a flood and a success disaster both end in an overloaded front end. That overlap is why one set of habits (capacity, backups, least privilege) pays on both sides. The Security Engineering course gives a fuller catalogue of attackers in [Four opponents]({{ site.baseurl }}{% link _sec/02-01-four-opponents.md %}); this section stays on how to profile them and reason about their methods.

> **Key idea:** attackers are people with reasons. Name the motive for your system's assets, and you can predict the shape of the attack, how loud it will be and what to protect first.
