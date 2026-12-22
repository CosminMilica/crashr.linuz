---
title: "Ship, then patch"
order: 5
level: economics
summary: "Why platforms ship insecure, how security economics was born, and who pays at each stage of a vulnerability's life."
topics: ["security economics", "patching", "coordinated disclosure", "bug bounties"]
takeaways:
  - "Ask who decides on security and who pays when it fails; they are often different people."
  - "Platform vendors race for the market, so speed beats quality and security is bolted on later, often for the vendor."
  - "Coordinated disclosure: report privately, the vendor gets a fixed time to patch, then details go public with credit."
  - "Most exploitation happens in the n-day window after a patch ships, so patch by evidence of attack (KEV, EPSS) first."
  - "Laws like the EU Cyber Resilience Act try to make the party that decides also pay."
---

## Incentives, not bad weather

Around 2000, security researchers kept meeting failures that looked irrational: banks investing in the wrong controls, people refusing to buy antivirus, hospital systems that ignored patient privacy. They made sense once you asked **who decides and who pays**. Security economics became a field of its own at the first Workshop on the Economics of Information Security (WEIS) in 2002, and it still meets every year.

The core finding is simple: **systems fail when the people who guard them are not the people who suffer when they fail.** Security mechanisms are often used to push risk onto someone else. The book puts it bluntly: security is often a power relationship, and whoever defines it in a system uses it to serve their own interests.

| System | Who decides on security | Who pays when it fails |
|---|---|---|
| hospital records system | administrators who buy it | patients whose privacy leaks |
| online banking | the bank | customers told "it must have been you" |
| commodity operating system | the vendor | users, and everyone their hijacked machines attack |

## Why platforms ship insecure

Platform markets (operating systems, phones, cloud) have high fixed costs, tiny marginal costs, **network effects** and lock-in, as earlier in this section showed. So one vendor usually wins most of the market, and the race to win it is everything. In that race:

- **Speed beats quality.** Microsoft's 1990s motto "ship it Tuesday and get it right by version 3" was rational.
- **Complementers matter more than users.** The vendor must attract app developers, and security gets in their way. So early platforms let every app do anything, even run as root.
- **Buyers can't judge security anyway.** It is a market for lemons, so it earns no price premium.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 70" role="img" aria-label="The platform cycle: a vendor races for the market, ships with every app allowed to do anything, wins the market, and only then adds security, much of it serving lock-in.">
    <defs><marker id="ship-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 35H195" marker-end="url(#ship-head)" />
    <path class="edge" d="M367 35H391" marker-end="url(#ship-head)" />
    <path class="edge" d="M563 35H587" marker-end="url(#ship-head)" />
    <g class="node node--proc"><rect x="1" y="15" width="170" height="40" rx="8" /><text x="86" y="35">race for market</text></g>
    <g class="node node--call"><rect x="197" y="15" width="170" height="40" rx="8" /><text x="282" y="35">apps run as root</text></g>
    <g class="node node--proc"><rect x="393" y="15" width="170" height="40" rx="8" /><text x="478" y="35">market won</text></g>
    <g class="node node--muted"><rect x="589" y="15" width="170" height="40" rx="8" /><text x="674" y="35">security added</text></g>
  </svg>
  <figcaption>Insecure first; security arrives once the market is won, and often serves the vendor</figcaption>
</figure>

The same pattern shows up in IBM mainframes, phone exchanges, Symbian and Windows. DOS had no protection at all; Windows only got serious in the early 2000s, when Microsoft paused development to train its engineers in secure coding, then added better testing, static analysis and a monthly patch day ("Patch Tuesday", since 2003). But security added after winning is often **for the vendor**: the book notes that far more effort went into protecting premium video than users' card numbers.

From the customer's side, lock-in markets are "bargains, then rip-offs" (a cheap printer, then costly cartridges). From the security side they are **"poor security, then security for someone else."**

Two more effects:

| Effect | Example | Lesson |
|---|---|---|
| **cost dumping** | TLS left it to each user to judge a site's certificate; the rival SET protocol would have made banks issue a certificate to every customer, which was too costly | the party racing for the market pushes security management onto users |
| **network effects for bads** | malware targeted Windows, then Android, because that is where most machines are | people who pay more (Mac, iPhone) get better security and less choice |

### Since 2020: shifting the bill back

Governments now try to put the cost back on the party that decides:

- The **US National Cybersecurity Strategy** (March 2023) says responsibility should move to the vendors and operators best placed to reduce risk, including software liability. CISA's **Secure by Design** campaign asks vendors to ship safe defaults and memory-safe code.
- The **EU Cyber Resilience Act** entered into force in December 2024. Products with digital elements sold in the EU must be secure by design and get security updates for their support period (normally at least five years). Manufacturers must report actively exploited vulnerabilities from September 2026; the main obligations apply from December 2027.
- The revised **EU Product Liability Directive** (2024) treats software as a product, for products placed on the market from December 2026.

## The patching cycle

If you find a vulnerability, what should you do? Publish it at once (**full disclosure**), which forces a fix but exposes users until it ships? Or tell only the vendor, who may threaten you with lawyers and never fix it? The Victorians had the same debate about books on lock-picking.

Economics turned this into data:

| Finding | What it says |
|---|---|
| ideal model (2002) | if bugs are independent and found at random, reliability depends only on initial quality and total testing time |
| Rescorla | removing one bug barely changes the odds of finding the next, so disclosure costs more than it saves unless bugs get rediscovered |
| Arora and others | public disclosure makes vendors fix faster; attacks rise at first, then fall |
| Ozment and Schechter (2006) | OpenBSD's rate of new vulnerabilities fell over six years: code can be **like wine, not milk** |

The debate settled on **coordinated disclosure** (once called responsible disclosure): you report privately, the vendor gets a fixed time to patch, then details are published and you get credit. Three things made it stick: governments joined through CERTs, vulnerability brokers bought bugs and disclosed them to vendors, and vendors started their own **bug bounties**.

Today this is the norm. Large vendors run bounty programs, many through platforms such as HackerOne and Bugcrowd. Google's Project Zero popularised a **90-day deadline**. Many organisations publish a security contact and disclosure policy (`security.txt`, RFC 9116), and the EU Cyber Resilience Act requires manufacturers to have a disclosure policy.

There is also a **grey market**. After Stuxnet, governments began to stockpile exploits, and brokers buy zero-days to sell to states and their contractors; a full iPhone chain can fetch a million dollars or more. Apple's own top bounty reached $1 million in 2019. Money attracts saboteurs too: in 2012 someone deliberately contributed a vulnerability to WebKit, and in 2024 a long-running fake maintainer planted a backdoor in the `xz` compression library that targeted SSH servers, caught by chance before it reached the major distributions' stable releases.

> **Note:** open-source volunteers now face motivated, well-funded opponents. Keeping researchers on side (credit, a clear reporting channel, quick fixes) is cheap insurance.

## A vulnerability's life

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 172" role="img" aria-label="Timeline of a vulnerability: it is found, reported to the vendor, patched, and finally the patch is installed. From discovery to patch is the zero-day window, when attackers may exploit it and no fix exists. From patch release to installation is the n-day window, when a fix exists but is not applied. Under coordinated disclosure the vendor gets an embargo, often 90 days, between report and patch.">
    <path class="edge" d="M76 50V80" style="stroke-dasharray: 4 4" />
    <path class="edge" d="M279 50V126" style="stroke-dasharray: 4 4" />
    <path class="edge" d="M482 50V126" style="stroke-dasharray: 4 4" />
    <path class="edge" d="M685 50V80" style="stroke-dasharray: 4 4" />
    <g class="node node--muted"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">found</text></g>
    <g class="node node--proc"><rect x="204" y="10" width="150" height="40" rx="8" /><text x="279" y="30">reported</text></g>
    <g class="node node--proc"><rect x="407" y="10" width="150" height="40" rx="8" /><text x="482" y="30">patch released</text></g>
    <g class="node node--ok"><rect x="610" y="10" width="149" height="40" rx="8" /><text x="685" y="30">installed</text></g>
    <g class="node node--call"><rect x="76" y="80" width="406" height="36" rx="6" /><text x="279" y="98">zero-day: no fix exists</text></g>
    <g class="node node--call"><rect x="482" y="80" width="203" height="36" rx="6" /><text x="583" y="98">n-day: not applied</text></g>
    <g class="node node--muted"><rect x="279" y="126" width="203" height="36" rx="6" /><text x="380" y="144">embargo (~90 days)</text></g>
  </svg>
  <figcaption>Attackers win in two windows: before a fix exists, and after it ships but before you install it</figcaption>
</figure>

A real lifecycle is messier. A bug may be used quietly by an intelligence agency or a gang, rediscovered by others, and only later reported by a white hat. Once a patch ships, attackers compare it with the old code to find the bug, so **the n-day window is when most exploitation happens**. Linux sits in TVs, cars and air conditioners, so one fix may need hundreds of downstream vendors to act, and some never do.

Who bears what:

| Party | Wants | Cost they push on others |
|---|---|---|
| vendor | few, predictable patches | users stay exposed while it waits |
| researcher | credit, money | publishing early exposes users |
| user or admin | no breakage | delays installing, extends the n-day window |
| device maker | low cost | stops shipping updates, leaving devices exposed for good |

### Since 2020: patch what is exploited

There are now about 40,000 new CVEs a year, far more than anyone can patch at once, and only a small share is ever exploited. So priority comes from evidence of attack, not just severity scores:

- CISA's **Known Exploited Vulnerabilities (KEV) catalogue** (since 2021) lists vulnerabilities exploited in the wild; US federal agencies must fix them by set deadlines, and many companies use it as their first patch list.
- FIRST's **EPSS** estimates how likely a vulnerability is to be exploited soon.
- Internet-facing **edge devices** (VPNs, firewalls, file-transfer servers) are now a favourite target, often hit within days of a patch or before one exists.

On your own machines, turn on automatic security updates (see [Staying safe]({{ site.baseurl }}{% link _modules/10-07-staying-safe.md %})).

> **Key idea:** platforms ship insecure because the race to dominate rewards speed and the costs fall on users. Coordinated disclosure, bounties and new liability laws all try to make the party who decides also pay.
