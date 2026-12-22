---
title: "Cybercrime economics"
order: 9
level: economics
summary: "Why people turn to cybercrime, where to intervene, how to measure its cost, and how ransom payments, insurance and sanctions shape the market."
topics: ["crime economics", "chokepoints", "cyber insurance", "ransomware"]
takeaways:
  - "Offenders weigh expected gain against expected cost; online the chance of capture is near zero, so the other levers matter."
  - "Situational prevention designs systems so abuse is hard and visible, using defaults, friction and logging."
  - "Go after chokepoints like cashout, bulletproof hosting and scarce malware skills, not replaceable foot soldiers."
  - "Intervene early: UK search ads warning booter seekers stopped DDoS growth in the UK while it kept growing in the US."
  - "Insurance conditions, sanctions and payment bans try to put the cost of paying ransoms back on the payer."
---

## Crime as a choice

To defend a system you need to know who attacks it, how many they are, how they learn and what drives them. The book's own group, the Cambridge Cybercrime Centre, collects data on this and shares it with researchers. The Opponents section covers who the criminals are; this lesson covers why the business works.

The economist's starting point is Gary Becker (1968): a person offends when the expected gain beats the expected cost.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--3"><code>gain</code><small>money, status, fun</small></span>
    <span class="part part--plain"><code>−</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>P(caught) × penalty</code><small>expected punishment</small></span>
    <span class="part part--plain"><code>−</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>moral cost</code><small>guilt, shame</small></span>
    <span class="part part--plain"><code>&gt; 0 ?</code><small>then offend</small></span>
  </div>
  <figcaption>Crime as a rational choice: defenders can cut the gain, raise the chance of being caught, or raise the moral cost</figcaption>
</figure>

Online, the chance of being caught is tiny and criminals often sit in countries that won't extradite them, so the middle term is close to zero. That leaves the other two levers. But the model is not the whole story. Criminologists add three things.

## Three lessons from criminology

| Lens | Finding | Online version |
|---|---|---|
| **environment** | crime clusters in places that make it easy; design can suppress it (courtyards beat open parks because residents spot strangers): **situational crime prevention** | design systems so abuse is hard and visible: defaults, friction, logging |
| **psychology** | normal people don't like harming others; offenders use **minimisation** stories ("the bank is the real thief", "they disrespected me") | hacktivists see a cause; some Russian crooks see payback against the West; bankers talk of an "avalanche" of risk if they admitted security holes |
| **pathways** | serious offenders usually start young and drift in step by step; the earlier they start, the longer they persist | many cybercriminals start as gamers, then cheat, then trade cheats, then write them, then write malware |

The pathway view gives two policy ideas.

**Target chokepoints, not replaceable people.** Steve Levitt found that street-level drug dealers in Chicago earned less than the minimum wage, hoping to rise to boss. Arrest a boss and dozens compete to replace him. Go instead for the scarce skill, such as the importer's system administrator. Online, the scarce links are cashout, bulletproof hosting and skilled malware developers.

**Intervene early.** Stop young people crossing the line from legal to illegal game cheating, and they may never reach malware.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="A common pathway into cybercrime: gamer, then cheats, then sells cheats, then codes cheats, then malware developer. The best place to intervene is early, before selling cheats, with warnings and diversion.">
    <defs><marker id="crimeecon-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 30H156" marker-end="url(#crimeecon-head)" />
    <path class="edge" d="M288 30H313" marker-end="url(#crimeecon-head)" />
    <path class="edge" d="M445 30H470" marker-end="url(#crimeecon-head)" />
    <path class="edge" d="M602 30H627" marker-end="url(#crimeecon-head)" />
    <path class="edge" d="M301 108V40" marker-end="url(#crimeecon-head)" />
    <text class="edge-label" x="311" y="80" style="text-anchor: start">intervene here</text>
    <g class="node node--muted"><rect x="1" y="10" width="130" height="40" rx="8" /><text x="66" y="30">gamer</text></g>
    <g class="node node--muted"><rect x="158" y="10" width="130" height="40" rx="8" /><text x="223" y="30">cheats</text></g>
    <g class="node node--call"><rect x="315" y="10" width="130" height="40" rx="8" /><text x="380" y="30">sells cheats</text></g>
    <g class="node node--call"><rect x="472" y="10" width="130" height="40" rx="8" /><text x="537" y="30">codes cheats</text></g>
    <g class="node node--call"><rect x="629" y="10" width="130" height="40" rx="8" /><text x="694" y="30">malware dev</text></g>
    <g class="node node--ok"><rect x="181" y="110" width="240" height="40" rx="8" /><text x="301" y="130">warn, divert, mentor</text></g>
  </svg>
  <figcaption>Most cybercriminals drift in step by step; the cheapest intervention is near the start</figcaption>
</figure>

It works. The UK National Crime Agency bought search ads warning people who looked for DDoS-for-hire ("booter") services that using them is illegal. Using the Cambridge data, researchers showed this stopped the growth of DDoS attacks in the UK while they kept growing in the US. Since then police have kept taking down booter sites in the international Operation PowerOFF, and in 2023 the NCA revealed it had run fake booter sites to identify would-be customers.

## Counting the cost

The book notes that the cybercrime ecosystem has been surprisingly stable for a decade, even as people moved to phones, social networks and the cloud. Most crime for gain is now online: in 2019 about a million UK households suffered a burglary or car theft, but over two million suffered a fraud or scam, almost always online. Fraud is now the most common crime in the Crime Survey for England and Wales. Policy still lags.

| Measure | What it tells you | Catch |
|---|---|---|
| stock price after a breach | one breach: a small dip that fades within about a week; a second breach can hurt investor confidence for longer | markets punish repeat offenders, not one-off bad luck |
| breach notification costs | disclosure laws turned breaches into **insurable events** (notifying millions of customers costs real money) | insurance changes behaviour, for better or worse |
| industry loss reports | headline totals | most come from police and vendors who gain from big numbers |

The book's preferred method: count losses by **modus operandi** (how the crime is done) and by **sector**, so you can compare like with like.

> **Note:** be sceptical of any single "cost of cybercrime" figure. Ask who produced it, what they sell, and whether they counted losses, defence spending or both.

## Ransom, insurance and sanctions

The book's mention of cyber insurance has become a central issue, because ransomware is the crime whose economics changed most since 2020 (the Opponents section covers how the ransomware supply chain works).

| Force | Effect on the market |
|---|---|
| **victims paying** | every payment funds the next attack and marks the payer as a good target |
| **cyber insurance** | at first it often covered ransoms, which critics said fed the market; after heavy losses around 2020–21, insurers raised premiums and now demand controls such as MFA, endpoint detection and tested backups before they give cover |
| **sanctions** | the US Treasury's OFAC warns that paying a ransom to a sanctioned person or group (for example Evil Corp, or LockBit's leader, sanctioned in 2024) can breach sanctions even if you didn't know who was behind it; reporting promptly to law enforcement counts in your favour |
| **payment bans** | the UK said in 2025 it will ban ransom payments by public bodies and operators of critical national infrastructure |
| **refusing to pay** | blockchain analysts (Chainalysis) estimate that ransom payments fell to about $0.8 billion in 2024, down roughly a third on 2023, as more victims refused and police disrupted big gangs |

The economic lesson is the book's own theme: a ransom paid by one victim, or covered by one insurer, makes every other organisation a more attractive target. Insurance conditions, sanctions and payment bans all try to put that external cost back on the payer, and to make prevention (backups, MFA, patching) cheaper than payment.

> **Key idea:** cybercrime is a business that responds to incentives. Raise the cost at the chokepoints (cashout, scarce skills), steer people away early, measure losses honestly, and make paying ransoms costlier than preventing attacks.
