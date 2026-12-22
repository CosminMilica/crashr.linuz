---
title: "China and Russia"
order: 3
level: opponents
summary: "Two big state opponents with different goals: China's patient espionage and pre-positioning, Russia's disruption and deniable attacks."
topics: ["APT", "pre-positioning", "NotPetya", "SolarWinds"]
takeaways:
  - "China mostly spies, patiently and at scale; Russia mostly disrupts, deniably, and mixes hacking with propaganda and war."
  - "Spear phishing is a lure aimed at one person; the 2008 Tibetan office hack spread by infecting every PDF its own mail server sent."
  - "A lawful-intercept interface is a backdoor someone else may use: Aurora and Salt Typhoon went straight for it."
  - "Volt Typhoon pre-positions in critical infrastructure to disrupt it in a crisis, not to steal data."
  - "NotPetya came through a trusted update server, spread with EternalBlue and Mimikatz, and could not decrypt; only backups helped."
---

## Two postures

Neither country has America's home advantage of owning the platforms and the cables, so both rely on hacking teams. They use them very differently:

| | China | Russia |
|---|---|---|
| Strategic aim | build national strength; collect intelligence and technology; avoid open conflict with big powers | act as a spoiler: weaken the USA and EU, dominate neighbours, push authoritarian models |
| Home Internet | walled garden under total control, hard to attack | still fairly open and tied to the West; a home base for cybercrime |
| Style | diligent, large-scale espionage, often through contractors | disruption and deniability, mixed with propaganda and military action |
| Signature moves | spear-phishing, software supply chains, managed service providers, telcos, edge devices | DDoS, destructive "ransomware" that is really a wiper, hack-and-leak, troll farms |
| Landmark cases | OPM breach (2015), Equifax (2017), Volt Typhoon, Salt Typhoon | Estonia (2007), Ukraine's grid (2015), NotPetya (2017), SolarWinds (2020) |

Threat intelligence firms track state hacking teams as **APTs** (advanced persistent threats): groups with a mission, funding and patience, which come back after you evict them.

## China: from crude to patient

In the 2000s, Chinese attacks used smart people with simple tools and poor operational security, so it was clear where they came from:

- **The Tibetan office (2008).** A monk opened a PDF that seemed to come from a colleague; it exploited Adobe Reader. The attackers then took over the office mail server so every PDF sent between colleagues arrived infected. About 35 of 50 PCs were compromised; the same spy network was later found on 1,295 computers in 103 countries. This is **spear phishing**: a lure aimed at one person.
- **Operation Aurora (2009).** Chinese agents broke into the Google systems used to serve US wiretap orders, to learn which of their own spies the FBI was watching.
- **OPM (2015).** The theft of security clearance files on about 22 million US federal staff and applicants, the details people must declare precisely because they could be used for blackmail. The book calls it a "database of ruin": never put all of that in one place.

By 2020 the work had become more advanced: exploit chains against Uighurs' iPhones delivered through compromised websites; **supply-chain attacks** that pushed spyware through software updates (Asus and several games); and hacks of at least ten Western mobile operators to steal call records.

The **Huawei** debate shows a second lesson. UK analysts who studied its code found no backdoor but such poor engineering (70 full copies of four OpenSSL versions, many unpatched) that anyone could attack it, not just China. Several countries banned the equipment; the UK must remove it from its 5G networks by 2027.

> **Note:** a lawful-intercept interface is a backdoor that someone else may use. Aurora in 2009 and Salt Typhoon in 2024 both went straight for the systems built to serve wiretap orders.

### Since 2020

- **Mass exploitation of mail servers.** In March 2021 a Chinese group exploited zero-days in on-premises Microsoft Exchange; tens of thousands of servers were hit before patches were applied. Western governments formally blamed China's Ministry of State Security in July 2021.
- **Stolen cloud signing key (2023).** A group Microsoft calls Storm-0558 used a stolen Microsoft signing key to forge login tokens and read email at US government agencies. Identity providers' keys are crown jewels.
- **Contractors.** A 2024 leak from i-Soon, a Shanghai firm, showed a market of private contractors hacking to order for Chinese state agencies.
- **Volt Typhoon.** US agencies warned in 2024 that this group was quietly **pre-positioning** inside US critical infrastructure (energy, water, transport, communications) to be able to disrupt it in a crisis, not to steal data.
- **Salt Typhoon.** Revealed in 2024: deep access to several major US telecom carriers and others abroad, including call records and the lawful-intercept systems.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="Pre-positioning: the attacker routes through hijacked home and office routers, exploits an edge device such as a VPN or firewall, then uses valid accounts and built-in tools, and waits quietly inside.">
    <defs><marker id="volt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 32H213" marker-end="url(#volt-head)" />
    <path class="edge" d="M365 32H403" marker-end="url(#volt-head)" />
    <path class="edge" d="M585 32H623" marker-end="url(#volt-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="174" height="44" rx="8" /><text x="88" y="32">home routers</text></g>
    <g class="node node--proc"><rect x="215" y="10" width="150" height="44" rx="8" /><text x="290" y="32">edge device</text></g>
    <g class="node node--proc"><rect x="405" y="10" width="180" height="44" rx="8" /><text x="495" y="32">valid accounts</text></g>
    <g class="node node--call"><rect x="625" y="10" width="134" height="44" rx="8" /><text x="692" y="32">wait</text></g>
    <text class="edge-label" x="88" y="78">proxy, hides origin</text>
    <text class="edge-label" x="290" y="78">VPN, firewall</text>
    <text class="edge-label" x="495" y="78">built-in admin tools</text>
    <text class="edge-label" x="692" y="78">ready to disrupt</text>
  </svg>
  <figcaption>Living off the land: no custom malware, so there is little for antivirus to find</figcaption>
</figure>

Defences against this style: replace end-of-life routers and VPN boxes, patch internet-facing devices first, require MFA on remote access, and watch for unusual use of normal admin tools. Most home and small-office routers run Linux; see [Router firmware]({{ site.baseurl }}{% link _modules/09-24-router-firmware.md %}).

## Russia: the spoiler

Russia's cyber operations go hand in hand with its politics and wars:

| Year | Operation | What it showed |
|---|---|---|
| 2007 | DDoS on Estonia's government, banks and media after a statue was moved | led NATO experts to write the Tallinn Manual on the law of cyber conflict |
| 2008 | a website listing Georgian targets for "patriots" to attack during the war | crowdsourced, deniable attacks |
| 2014 | Ukraine's election commission hacked to show a false winner | cyber as part of a propaganda campaign |
| 2015 | 30 substations switched off; about 230,000 people lost power for hours | the first cyber attack known to cut mains electricity; implants placed months earlier |
| 2016 | GRU hacks and leaks Democratic Party emails; a troll farm runs fake social media accounts | "hacking voters' minds", not just machines |

The book's view: this is a playbook for information war against a democracy. It aims to undermine trust in institutions and even in facts, and uses an opponent's own openness against it, like a judo throw.

### NotPetya

The most damaging cyber attack to date, in June 2017, attributed to Russian military intelligence (the GRU):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="NotPetya: a trojanised update of the MeDoc accounting software spread inside networks with EternalBlue and Mimikatz, encrypted disks with no way to decrypt, and spread to global firms with offices in Ukraine.">
    <defs><marker id="notpetya-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M165 32H203" marker-end="url(#notpetya-head)" />
    <path class="edge" d="M375 32H413" marker-end="url(#notpetya-head)" />
    <path class="edge" d="M565 32H603" marker-end="url(#notpetya-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="164" height="44" rx="8" /><text x="83" y="32">MeDoc update</text></g>
    <g class="node node--call"><rect x="205" y="10" width="170" height="44" rx="8" /><text x="290" y="32">spread inside</text></g>
    <g class="node node--call"><rect x="415" y="10" width="150" height="44" rx="8" /><text x="490" y="32">wipe disks</text></g>
    <g class="node node--muted"><rect x="605" y="10" width="154" height="44" rx="8" /><text x="682" y="32">go global</text></g>
    <text class="edge-label" x="83" y="78">trusted supplier</text>
    <text class="edge-label" x="290" y="78">EternalBlue, Mimikatz</text>
    <text class="edge-label" x="490" y="78">fake ransom note</text>
    <text class="edge-label" x="682" y="78">Maersk, FedEx</text>
  </svg>
  <figcaption>A supply-chain entry, a worm inside, and a wiper dressed as ransomware</figcaption>
</figure>

- Entry came through the update server of MeDoc, accounting software used by most Ukrainian firms.
- It spread over Windows file shares with **EternalBlue**, a leaked NSA exploit, and **Mimikatz**, which pulls passwords out of Windows memory.
- It asked for a ransom but had no way to decrypt. The only fix was to reinstall and restore from backup.
- It hit firms with offices in Ukraine worldwide. Maersk and FedEx each lost about $300 million. One insurer refused to pay, calling it an act of war.

### Since 2020

- **SolarWinds (found December 2020).** Russia's foreign intelligence service (SVR) hid a backdoor in updates of the SolarWinds Orion network monitoring software. About 18,000 customers installed it; the attackers then picked a small number, including US government agencies, for deeper access. A trusted update channel was again the way in.
- **The 2022 invasion of Ukraine.** Wipers hit Ukrainian government and company networks before and during the invasion. About an hour before troops crossed the border, an attack on the Viasat KA-SAT satellite network knocked out thousands of modems in Ukraine and across Europe, including the remote monitoring of thousands of German wind turbines. An attempt to cut power again in April 2022 (Industroyer2) was stopped. In December 2023 an attack knocked out Kyivstar, Ukraine's largest mobile operator, for days.
- **Lessons from the war.** Cyber attacks went along with the fighting but did not decide it. Ukraine's defence was helped by years of practice, by moving government data to cloud servers abroad, and by help from tech firms and allied agencies.

> **Key idea:** China mostly spies, patiently and at scale, and now pre-positions in infrastructure for a future crisis. Russia mostly disrupts, deniably, and mixes hacking with propaganda and war. Both love trusted supply chains and the admin tools you already run.
