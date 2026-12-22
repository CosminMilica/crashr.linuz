---
title: "Others & attribution"
order: 4
level: opponents
summary: "Smaller state opponents, the market for mercenary spyware, and how attacks get traced back to who ordered them."
topics: ["spyware", "dissidents", "North Korea", "attribution"]
takeaways:
  - "Smaller states mostly hunt their own critics, often with spyware bought from firms that sell to governments."
  - "North Korea steals for money, so a crypto firm or bank should put it in the threat model."
  - "Zero-click exploits need no action from the victim; high-risk people should update fast, reboot often and use Lockdown Mode."
  - "Attribution is usually possible with enough data: reused infrastructure, code habits and operator mistakes link attacks."
  - "Attackers plant false flags, and each step from this IP to this state needs more evidence."
---

## The rest of the world

Most other governments have smaller but real capabilities. Their tools often come from the same few sources, and their favourite targets are their own critics, at home and abroad:

| State | Main aims | Typical techniques | Cases |
|---|---|---|---|
| **Gulf states** | watch dissidents, rivals and critics abroad | spear-phishing, phone exploits, troll farms, ex-Western spies hired as mercenaries | the UAE hired former NSA staff and hacked iPhones of dissidents and foreign officials; two Twitter employees were charged with passing critics' account data to Saudi Arabia |
| **Syria** | crush the opposition in a civil war | coercion: detainees forced to give up passwords, then their contacts phished | the book calls this scaling attacks through brutality; it compromised machines in Europe and America too |
| **Iran** | watch dissidents; strike back at rivals | home-grown skills from local hacker forums; wipers; attacks on control systems | DigiNotar (2011): a hacked Dutch certificate authority issued a fake Google certificate to spy on Iranians' Gmail; Shamoon wiped thousands of PCs at Saudi Aramco |
| **North Korea** | money for a sanctioned state, and revenge | bank and crypto theft, destructive worms | Sony Pictures (2014); $81 million stolen from Bangladesh's central bank through SWIFT (2016); WannaCry (2017) |

**WannaCry** used the same leaked NSA exploit (EternalBlue) as NotPetya. It hit over 200,000 computers, closed some UK hospital emergency departments and stopped car plants, until a researcher found and registered its kill-switch domain. Like NotPetya, it could not really decrypt what it encrypted.

### Since 2020

- **North Korea as a crypto thief.** Stealing cryptocurrency has become a main source of state revenue: the Ronin bridge (about $620 million, 2022) and the Bybit exchange (about $1.5 billion in February 2025, the largest crypto theft so far), both attributed by the FBI to North Korean groups. North Korean IT workers also take remote jobs at Western firms under false identities, sending wages home and sometimes stealing data.
- **Iran and exposed controllers.** In late 2023 an Iranian-linked group took over Israeli-made industrial controllers at several US water utilities. The devices were on the Internet with default passwords.
- **Iran and elections.** In 2024 US agencies blamed Iran for hacking a presidential campaign and offering the stolen documents to the press.

> **Note:** a state that steals for money behaves like a crime gang with a government behind it. For a crypto firm or a bank, North Korea belongs in the threat model.

## Mercenary spyware

The book's real worry is the **ecosystem of firms**, mostly in the USA, Europe and Israel, that sell hacking tools to governments with poor human rights records. The tools range from phone malware to mass surveillance kit for national networks and services that track phones abroad by abusing the signalling between mobile networks.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="The spyware market: exploit sellers sell zero-days to a spyware vendor, which licenses its product with support to a client state, which chooses targets such as journalists and exiles abroad.">
    <defs><marker id="spy-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 32H199" marker-end="url(#spy-head)" />
    <path class="edge" d="M371 32H399" marker-end="url(#spy-head)" />
    <path class="edge" d="M571 32H599" marker-end="url(#spy-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="170" height="44" rx="8" /><text x="86" y="32">exploit sellers</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="170" height="44" rx="8" /><text x="286" y="32">spyware vendor</text></g>
    <g class="node node--proc"><rect x="401" y="10" width="170" height="44" rx="8" /><text x="486" y="32">client state</text></g>
    <g class="node node--call"><rect x="601" y="10" width="158" height="44" rx="8" /><text x="680" y="32">targets</text></g>
    <text class="edge-label" x="86" y="78">zero-days</text>
    <text class="edge-label" x="286" y="78">licence, support</text>
    <text class="edge-label" x="486" y="78">chooses targets</text>
    <text class="edge-label" x="680" y="78">journalists, exiles</text>
  </svg>
  <figcaption>A market that turns one exploit into a product any paying state can use</figcaption>
</figure>

Selling weapons to a distant dictator used to keep your own residents out of harm's way. Cyber weapons don't: they are used against people living in London or Washington who happen to be in a dissident's contact list. Export controls have done little to stop it.

### Since 2020

- **Pegasus (NSO Group, Israel).** Investigations in 2021 found it on the phones of journalists, activists and politicians in many countries. It used **zero-click** exploits that need no action from the victim, such as FORCEDENTRY, which reached iPhones through iMessage. The US government blacklisted NSO in 2021, and a US court later found it liable for hacking WhatsApp users.
- **Predator (Intellexa).** Used in a 2022 Greek scandal over the surveillance of a journalist and an opposition leader. The US sanctioned Intellexa and people linked to it in 2024.
- **Defences.** Apple added Lockdown Mode (2022), which turns off features exploits often use, and sends threat notifications to users it thinks were targeted. For high-risk people: update fast, reboot often (some implants don't survive a reboot), and use Lockdown Mode or its Android equivalents.

## Attribution

People often say attribution is hard online. The book argues that, in general, this is false: staying anonymous is much harder than it looks, attackers make operational mistakes, and threat intelligence firms hold years of data that link new attacks to old ones, even false-flag ones.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>  IP  </code><small>what you see</small></span>
    <span class="part part--1"><code> tools </code><small>code &amp; servers</small></span>
    <span class="part part--2"><code> APT28 </code><small>tracked group</small></span>
    <span class="part part--3"><code>  GRU  </code><small>agency</small></span>
    <span class="part part--4"><code> Russia </code><small>who ordered it</small></span>
  </div>
  <figcaption>Each step from what you observe to who ordered it needs stronger evidence</figcaption>
</figure>

| Evidence | What it tells you |
|---|---|
| infrastructure | servers, domains and certificates reused across campaigns |
| code | shared libraries, coding habits, build paths and timestamps in malware |
| behaviour | working hours, targets chosen, tools used after the break-in |
| mistakes | an operator logging in from home without a VPN, a reused handle or email |
| intelligence and leaks | intercepts, informers, leaked documents; usually not public |
| what happens to the data | stolen data never sold or used for fraud points to a state, not a gang |

Two cases from the book:

- **Equifax (2017).** Attackers got in through an unpatched Apache Struts flaw, found a file of plaintext passwords to 51 databases, and spent 76 days taking data on about 145 million Americans. None of it showed up in criminal markets, which suggested a state; in 2020 the US charged four members of China's military.
- **Climategate (2009).** Leaked emails of climate scientists were spun into a conspiracy theory weeks before a climate summit. Whether a state was behind it is still unknown; it may have been an insider or an accident. Sometimes attribution really is hard.

Attackers also plant **false flags**. The attack on the 2018 Winter Olympics opening ceremony was built to look North Korean; analysts traced it to the GRU. Since 2020, governments name the culprits more often and jointly: the USA and UK publicly blamed Russia's SVR for SolarWinds within months, and sanctions or indictments often follow.

> **Key idea:** smaller states mostly hunt their own critics, often with spyware bought on an open market; North Korea steals for money. Attribution is usually possible with enough data and patience, but climbing from "this IP" to "this state" needs much more evidence at each step.
