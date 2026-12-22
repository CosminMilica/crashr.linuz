---
title: "Con tricks"
order: 5
level: psychology
summary: "The persuasion principles scams exploit, dark patterns, and social engineering by phone and help desk."
topics: ["persuasion", "scams", "pretexting", "social engineering"]
takeaways:
  - "Scammers use the same levers as sales: Cialdini reciprocity, commitment, social proof, liking, authority and scarcity."
  - "Stajano and Wilson scam principles include distraction, herd, kindness, need and greed, and time pressure."
  - "Defend with procedures that never depend on judging the caller in the moment, such as a callback to a number you already have."
  - "Social engineering builds credibility with small requests, then spends it on the big one; 62 of 102 IRS staff obeyed."
  - "Cheap trust signals like seals and badges prove nothing, and paid search ads were worse than top results."
---

## From nudge to sludge

Deception borrows the tools of **compliance professionals**, the people whose job is getting others to do things: salespeople, police, park rangers, lawyers. Richard Thaler calls the selfish use of nudges **sludge**, and selfish use was always going to be the common case. Screens made two casino techniques mainstream: **variable rewards** (we check our phones over and over in case someone noticed us) and **endless feeds** that keep us consuming.

## Six levers of influence

Psychologist Robert Cialdini worked undercover in sales jobs and found six principles that close a deal:

| Principle | The pull |
|---|---|
| **Reciprocity** | we feel we must return a favour |
| **Commitment and consistency** | once we've said yes, we keep saying yes to stay consistent |
| **Social proof** | we follow what people like us do, more so in small groups |
| **Liking** | we say yes to attractive, friendly people |
| **Authority** | we defer to people who look like they are in charge |
| **Scarcity** | we fear missing out on what might run out |

Cialdini later added a seventh, **unity**: we say yes to people we see as "one of us". All of these trace back to survival pressures, and all appear in everyday advertising.

## Seven principles of scams

Frank Stajano and Paul Wilson studied hundreds of scams staged on the TV series *The Real Hustle* and distilled the principles that make people fall for them:

| Principle | How scammers use it | Defence |
|---|---|---|
| **Distraction** | keep your attention on the wrong thing, as magicians do | slow down when a situation demands your full attention elsewhere |
| **Social compliance** | pose as the bank, the police, IT or the boss | verify through a channel you choose; real authority accepts a callback |
| **Herd** | surround you with people (or fake reviews) who seem to take the same risk | ask who the "others" really are; check independently |
| **Dishonesty** | offer a deal that's slightly illegal, so you won't complain | if it's too good because it's shady, it's a trap |
| **Kindness** | rely on your helpfulness: a sob story, a held door, a password reset | procedures that let staff help without bypassing checks |
| **Need and greed** | find what you want and sell you the dream | be most careful exactly when the offer matches your wish |
| **Time pressure** | "act now or lose it", so you react instead of think | a firm rule: no urgent money or credential requests without a pause and a check |

Fraud and marketing blur together. A study of online rental scams found the crooks used Cialdini's techniques, plus appeals to sympathy, proof of credibility and ways to handle objections, all of them found in ordinary sales training too.

## Where marketing meets fraud

| Pattern | Lesson |
|---|---|
| **Potentially unwanted programs** (PUPs) sit just inside the law; malware just outside | the line is blurry; one tell is that PUPs come from a few large distribution networks, malware from many small botnets |
| in 2006, about 4.4% of firms in search **ads** were bad, against 2.7% of top search results | paid placement is no proof of trust |
| bad firms show more **cheap trust signals** (seals, certificates); fake landlords send copies of "their" ID | badges anyone can paste prove nothing |
| a 2019 crawl of about 11,000 shopping sites found 1,818 **dark patterns** (hidden costs, sneak-into-basket, fake urgency) | constant near-fraud wears down trust, so people also ignore real security warnings |

> **Note:** dark patterns are now regulated in places. The EU Digital Services Act (fully applicable since February 2024) bans online platforms from interfaces that deceive or manipulate users, and the US FTC has brought cases over subscription traps.

## Social engineering

Hacking a system through its people is old. Intelligence agencies have always targeted each other's staff. In the 20th century, private detectives, journalists and fraudsters turned the **pretext call** into an industry.

| Scam | How it works | What fixed it |
|---|---|---|
| health-record pretexting | call a health-service office, pose as a colleague, ask where someone lives; one trained office caught about 30 such calls a week | staff stopped answering such questions on the phone |
| "your card was stolen" | the crook steals a card, then calls as the bank and asks for the PIN "to cancel it" | banks never ask for a PIN |
| authorised push payment (APP) fraud | the crook poses as the bank and talks the customer into "moving money to a safe account" | in the UK, banks must reimburse most victims (up to £85,000) since October 2024 |
| help-desk reset | pose as staff or an executive's assistant and ask for a password reset | verify identity before any reset |

Kevin Mitnick, jailed for breaking into US phone systems, later said almost all his exploits were social engineering. His typical pattern: build credibility with small requests, then use it for the big one.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="The attacker makes small requests repeatedly until accepted as a trusted caller, then escalates to an urgent big request. If the staff member complies without checking, the password is reset and the attacker gets in. If the staff member calls back through a known number, the caller is exposed.">
    <defs><marker id="con-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 32H278" marker-end="url(#con-head)" />
    <path class="edge" d="M481 32H557" marker-end="url(#con-head)" />
    <path class="edge" d="M620 56L470 158" marker-end="url(#con-head)" />
    <path class="edge" d="M680 56V158" marker-end="url(#con-head)" />
    <path class="edge" d="M288 182H203" marker-end="url(#con-head)" />
    <text class="edge-label" x="240" y="24">repeat</text>
    <text class="edge-label" x="519" y="24">escalate</text>
    <text class="edge-label" x="508" y="100">no check</text>
    <text class="edge-label" x="722" y="112">call back</text>
    <g class="node node--muted"><rect x="1" y="10" width="200" height="44" rx="8" /><text x="101" y="32">small requests</text></g>
    <g class="node node--proc"><rect x="280" y="10" width="200" height="44" rx="8" /><text x="380" y="32">trusted caller</text></g>
    <g class="node node--call"><rect x="559" y="10" width="200" height="44" rx="8" /><text x="659" y="32">urgent big ask</text></g>
    <g class="node node--call"><rect x="290" y="160" width="210" height="44" rx="8" /><text x="395" y="182">password reset</text></g>
    <g class="node node--call"><rect x="1" y="160" width="200" height="44" rx="8" /><text x="101" y="182">attacker in</text></g>
    <g class="node node--ok"><rect x="559" y="160" width="200" height="44" rx="8" /><text x="659" y="182">caller exposed</text></g>
  </svg>
  <figcaption>The pretext ladder: credibility built on small requests is spent on a big one</figcaption>
</figure>

Pretexting is still a top attack. In 2006 Hewlett-Packard's chair had to resign after investigators she hired used pretext calls to get board members' and journalists' phone records. In a 2007 audit, testers phoned 102 US tax agency (IRS) employees, and 62 changed their password to a value the caller gave them. In 2023, attackers got into MGM Resorts after a phone call to the IT help desk, using details about an employee found online.

Not all social engineering targets secrets. A fake press release claiming a CEO had resigned made a company's stock fall 61% before the hoax came out. Fake news is the public version of the same trick.

> **Note:** hiring auditors to phish your own staff as a "test" was popular, but opinion has turned against it: it upsets staff and changes behaviour little.

> **Key idea:** scams pull the same levers as sales: authority, the herd, kindness, greed and time pressure. Defend with procedures that never depend on judging the caller in the moment, such as a callback to a number you already have.
