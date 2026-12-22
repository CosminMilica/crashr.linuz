---
title: "The crime economy"
order: 5
level: opponents
summary: "How cybercrime became an industry with specialised roles: botnets, malware, stolen accounts, cashout and ransomware."
topics: ["botnets", "ransomware", "credential stuffing", "malware-as-a-service"]
takeaways:
  - "Cybercrime is a supply chain of specialists who sell to each other: botnets, malware, account cracking, pay-per-install, cashout."
  - "Credential stuffing tries logins leaked from one site on all others; unique passwords and MFA stop it."
  - "Botnet command and control evolved from a fixed server to P2P, domain generation algorithms and IoT scanning (Mirai)."
  - "Double extortion steals the data before encrypting, so backups beat encryption but not the threat to leak."
  - "Keep offline or immutable backups that you have actually restored from."
---

## Crime went online

The book reports that, in developed countries, online crime now makes up roughly **half of all crime**, counted both by number of offences and by money lost. Police forces long spent under one percent of their budgets on it, and for years they did not even count it, so crime statistics seemed to fall as crime simply moved online.

Early card fraud was a cottage industry: one person stole card numbers, bought goods and sold them. From about 2003–05, **underground markets** changed that. Criminals could buy and sell services, so they **specialised**, got good at one job and scaled up, much as manufacturing did in the Industrial Revolution. Today most cybercrime "jobs" are as dull as legitimate ones: customer support, system administration, keeping servers one step ahead of takedowns.

Two lessons follow:

- A few thousand people with revenues in the hundreds of millions impose costs of many billions. The damage to victims, and the cost of defences, is often a hundred times what the criminals take home.
- Each specialist market has only a handful of serious suppliers. Arresting one of them makes a real difference, for a while.

## The supply chain

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 264" role="img" aria-label="The ransomware supply chain: infostealers and phishing kits supply logins to an access broker, who sells access to an affiliate. A ransomware developer rents tools to the affiliate for a cut. The affiliate encrypts and steals the victim's data; the victim pays into a crypto wallet, and the money is laundered and cashed out.">
    <defs><marker id="crime-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 132H264" marker-end="url(#crime-head)" />
    <path class="edge" d="M416 132H508" marker-end="url(#crime-head)" />
    <path class="edge" d="M575 54V108" marker-end="url(#crime-head)" />
    <path class="edge" d="M575 154V208" marker-end="url(#crime-head)" />
    <path class="edge" d="M510 232H418" marker-end="url(#crime-head)" />
    <path class="edge" d="M266 232H173" marker-end="url(#crime-head)" />
    <text class="edge-label" x="218" y="124">logins</text>
    <text class="edge-label" x="462" y="124">access</text>
    <text class="edge-label" x="655" y="86">tools for a cut</text>
    <text class="edge-label" x="665" y="186">encrypt + steal</text>
    <text class="edge-label" x="463" y="224">pays</text>
    <text class="edge-label" x="219" y="224">launder</text>
    <g class="node node--muted"><rect x="1" y="110" width="170" height="44" rx="8" /><text x="86" y="132">stealers, phish</text></g>
    <g class="node node--proc"><rect x="266" y="110" width="150" height="44" rx="8" /><text x="341" y="132">access broker</text></g>
    <g class="node node--proc"><rect x="490" y="10" width="170" height="44" rx="8" /><text x="575" y="32">RaaS developer</text></g>
    <g class="node node--call"><rect x="510" y="110" width="130" height="44" rx="8" /><text x="575" y="132">affiliate</text></g>
    <g class="node node--call"><rect x="510" y="210" width="130" height="44" rx="8" /><text x="575" y="232">victim</text></g>
    <g class="node node--proc"><rect x="266" y="210" width="150" height="44" rx="8" /><text x="341" y="232">crypto wallet</text></g>
    <g class="node node--muted"><rect x="1" y="210" width="170" height="44" rx="8" /><text x="86" y="232">cash out</text></g>
  </svg>
  <figcaption>Today's ransomware attack is a chain of specialists, each selling to the next</figcaption>
</figure>

| Role | What they sell | What it means for defenders |
|---|---|---|
| **Botnet herders** | networks of hijacked machines for spam, DDoS, click fraud, proxies | clean up infected machines; a botnet is only as big as the pool of unpatched devices |
| **Malware developers** | exploits, remote access Trojans, resilient command and control, banking payloads; kept updated against antivirus | expect professionally maintained tools, not one-off scripts |
| **Spam senders** | delivery past modern filters, as a service | big mail providers filter better because of scale |
| **Account crackers** | logins from **credential stuffing**: passwords leaked from one site, tried on all others | the biggest source of account takeover attempts; unique passwords and MFA stop it |
| **Pay-per-install** | malware installed on thousands of machines to order, priced per country | one infection is often resold to several gangs |
| **Hack-for-hire** | break into one named person's account; the book cites about $750 | the old private eye, now anonymous and online |
| **Cashout gangs** | turn stolen credentials into money, using **money mules** and whatever payment channel is not yet blocked | a constant game of finding gaps in anti-money-laundering rules |

Prices show where the value lies: the book notes a card number with expiry date sells for under a dollar. The hard, valuable part is cashing out, not stealing data.

### Since 2020

- **Initial access brokers** sell a foothold in a company network to whoever pays, often a ransomware crew.
- **Infostealers** (malware that grabs saved passwords and browser session cookies) feed this market. Stolen session cookies skip MFA entirely. In 2024 attackers used credentials from infostealer logs to log in to customer accounts at the data platform Snowflake that had no MFA, and stole data from many large firms.
- **Phishing-as-a-service** kits now proxy the real login page in real time ("adversary in the middle"), so they relay one-time codes as you type them. Only phishing-resistant authentication such as passkeys and FIDO2 keys stops this; the People section covers why.
- **Takedowns** work for a while: police took down the Emotet botnet in 2021, Qakbot in 2023, and many malware loaders in Operation Endgame in 2024.

## Botnets

**Botnets**, networks of hijacked machines, are the shared infrastructure of crime. Their history is an arms race over **command and control (C2)**, the channel the bots use to get orders:

| Design | How bots find their master | Defender response |
|---|---|---|
| central server | a fixed address | take the server down, or take it over as a **sinkhole** to list infected machines |
| peer-to-peer (Storm, 2007) | ask other bots | join the network and list its members |
| **domain generation algorithm** (Conficker, 2008) | try hundreds or thousands of new domain names every day; the master registers one | register or block the domains in advance with the registrars |
| layered (2020) | P2P at the bottom, a few control nodes using a DGA above | many small botnets, too small for most defenders to bother with |
| IoT (Mirai, 2016) | scans the whole IPv4 space for devices with default passwords | its attack on the DNS provider Dyn knocked major websites offline for hours |

The universal fix is to **clean infected machines**, which runs into incentives: if your PC still works, why bother? Some ISPs used to put infected customers in a "walled garden" until they cleaned up; that is harder now that most home devices have no screen. Change default passwords and keep router firmware current (see [Staying safe]({{ site.baseurl }}{% link _modules/10-07-staying-safe.md %})).

## Ransomware

Ransomware is the crime model that grew most since the book:

| Stage | How it works |
|---|---|
| scareware | claims your files are locked, often without encrypting anything; paid in gift cards |
| ransomware-as-a-service (from about 2017) | a developer rents the malware to **affiliates**, often amateurs who may not be able to decrypt |
| big game hunting (2019–20) | professional crews break in, wait until backups are encrypted too, then demand large sums from firms, councils and hospitals |
| **double extortion** (now standard) | steal the data first, then threaten to publish it on a leak site as well as keeping it encrypted |
| extortion without encryption | skip the encryption: in 2023 the Cl0p gang used a zero-day in the MOVEit file transfer product to steal data from over a thousand organisations at once |

Since 2020 ransomware has hit critical services directly. An attack on Colonial Pipeline in 2021 led it to shut the largest fuel pipeline on the US East Coast for days; the Change Healthcare attack in 2024 stopped claims and payments across much of US healthcare for weeks. Police have infiltrated or seized big operations (Hive in 2023, LockBit in 2024), but new brands appear quickly.

> **Note:** good backups defeat encryption but not the threat to leak. You need offline or immutable backups that you have actually restored from, plus measures that stop data theft in the first place: MFA, patched internet-facing systems, separated networks and logging.

> **Key idea:** cybercrime is a supply chain of specialists who sell to each other: access, malware, infrastructure, cashout. Break any link (stolen logins, unpatched edges, missing backups, easy cashout) and the business gets harder.
