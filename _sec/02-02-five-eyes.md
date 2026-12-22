---
title: "The Five Eyes"
order: 2
level: opponents
summary: "What the Snowden leaks showed about state capability: bulk collection, implants, supply chains and weakened crypto."
topics: ["bulk collection", "implants", "supply chain", "crypto subversion"]
takeaways:
  - "A well-funded state collects almost everything, searches it with selectors to find targets, then focuses expensive tools on them."
  - "Metadata is data, providers can be compelled, and every unencrypted internal link is a tap point (Muscular)."
  - "Crypto is rarely broken head on: attackers go through supply chains, weak standards, short keys, stolen keys and endpoints."
  - "In the Belgacom hack the entry ticket was a compromised key technician, so defend your admins, not just your servers."
  - "Stuxnet crossed an air gap, spun the centrifuges and showed operators that all was normal."
---

## Spies, and why you should care

Governments have tools for **passive surveillance** of networks and **active attacks** on computers and phones, and hundreds of firms sell them more. Countries differ a lot in scale, aims and skill. This module looks at the best documented group, the **Five Eyes**: the signals intelligence alliance of the USA, the UK, Canada, Australia and New Zealand (the NSA, GCHQ and their partners).

We know a lot about them because in June 2013 **Edward Snowden**, an NSA systems administrator, gave journalists tens of thousands of classified documents. Later leaks of actual NSA and CIA tools (the Shadow Brokers in 2016–17, Vault 7 in 2017) filled in more. The code names will date; the patterns below will not.

> **Note:** even if spies are not in your threat model, their methods and tools spread to criminals and to smaller states, usually within a few years.

## Hunt, then gather

The strategy is simple to state: **collect almost everything**, keep it briefly, search it to find targets, then focus expensive tools on those targets.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 175" role="img" aria-label="Collection pipeline: tap links, filter with bulk rules, buffer with selectors, search with queries. A hit produces a target. The analyst then reads the target's accounts through a legal order to the provider, and if needed implants the device through an exploit.">
    <defs><marker id="eyes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 42H212" marker-end="url(#eyes-head)" />
    <path class="edge" d="M334 42H425" marker-end="url(#eyes-head)" />
    <path class="edge" d="M547 42H637" marker-end="url(#eyes-head)" />
    <path class="edge" d="M699 64V118" marker-end="url(#eyes-head)" />
    <path class="edge" d="M637 142H452" marker-end="url(#eyes-head)" />
    <path class="edge" d="M288 142H173" marker-end="url(#eyes-head)" />
    <text class="edge-label" x="167" y="34">bulk</text>
    <text class="edge-label" x="380" y="34">selectors</text>
    <text class="edge-label" x="592" y="34">queries</text>
    <text class="edge-label" x="726" y="96">hit</text>
    <text class="edge-label" x="544" y="134">legal order</text>
    <text class="edge-label" x="230" y="134">exploit</text>
    <g class="node node--proc"><rect x="1" y="20" width="120" height="44" rx="8" /><text x="61" y="42">tap links</text></g>
    <g class="node node--proc"><rect x="214" y="20" width="120" height="44" rx="8" /><text x="274" y="42">filter</text></g>
    <g class="node node--proc"><rect x="427" y="20" width="120" height="44" rx="8" /><text x="487" y="42">buffer</text></g>
    <g class="node node--proc"><rect x="639" y="20" width="120" height="44" rx="8" /><text x="699" y="42">search</text></g>
    <g class="node node--call"><rect x="639" y="120" width="120" height="44" rx="8" /><text x="699" y="142">target</text></g>
    <g class="node node--proc"><rect x="290" y="120" width="160" height="44" rx="8" /><text x="370" y="142">read accounts</text></g>
    <g class="node node--call"><rect x="1" y="120" width="170" height="44" rx="8" /><text x="86" y="142">implant device</text></g>
  </svg>
  <figcaption>Bulk data finds the targets; targeted tools then collect on them</figcaption>
</figure>

| Pattern | How it works | Example from the leaks |
|---|---|---|
| **Compelled access** | a court order makes a service firm hand over a user's data; foreigners get far weaker legal protection than citizens | Prism: access to accounts at large US providers under FISA section 702; a court order for all of Verizon's call records |
| **Cable tapping** | tap undersea fibres where they land, throw away bulky traffic such as video, keep what matches **selectors** (phone numbers, emails, IP addresses) | Tempora: GCHQ taps on transatlantic cables; content kept for days, metadata for about a month |
| **Tapping inside the cloud** | read data where the provider forgot to encrypt it, such as links between its own data centres | Muscular: Google and Yahoo traffic between data centres was in clear |
| **Close access** | antennas on embassy roofs, bugs, recruited insiders, reading screens from their radio emissions (Tempest) | the Special Collection Service; a drug lord caught after US agents turned his sysadmin |
| **Federated search** | analysts query buffers at hundreds of collection sites at once, including for anomalies like "all PGP use in country X" | Xkeyscore, which also answered "show me all exploitable machines in country X" |
| **Contact mapping** | metadata shows who talks to whom, which phones travel together, what devices a home uses | traffic analysis works even when content is encrypted |

Lessons for defenders: **metadata is data**, providers can be compelled, and every unencrypted internal link is a tap point. After Muscular, the big firms rushed to encrypt the links between their data centres.

## Scaling an attack

Computer scientists ask how algorithms scale; you should ask the same of attacks. Each step up costs more to build but less per target:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 122" role="img" aria-label="Four steps of scale: one phone with an IMSI catcher, one city with an embassy antenna, one country by hacking the telco, the world by tapping the cables. Capital cost rises while the cost per target falls.">
    <defs><marker id="scale-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M155 32H203" marker-end="url(#scale-head)" />
    <path class="edge" d="M355 32H403" marker-end="url(#scale-head)" />
    <path class="edge" d="M555 32H603" marker-end="url(#scale-head)" />
    <g class="node node--muted"><rect x="5" y="10" width="150" height="44" rx="8" /><text x="80" y="32">one phone</text></g>
    <g class="node node--proc"><rect x="205" y="10" width="150" height="44" rx="8" /><text x="280" y="32">one city</text></g>
    <g class="node node--proc"><rect x="405" y="10" width="150" height="44" rx="8" /><text x="480" y="32">one country</text></g>
    <g class="node node--call"><rect x="605" y="10" width="150" height="44" rx="8" /><text x="680" y="32">the world</text></g>
    <text class="edge-label" x="80" y="78">IMSI catcher</text>
    <text class="edge-label" x="280" y="78">embassy antenna</text>
    <text class="edge-label" x="480" y="78">hack the telco</text>
    <text class="edge-label" x="680" y="78">tap the cables</text>
    <text class="edge-label" x="380" y="114">capital cost goes up, cost per target goes down</text>
  </svg>
  <figcaption>Why the Five Eyes collect everything: once built, each extra target is nearly free</figcaption>
</figure>

Offence scales the same way. The NSA keeps an index of which software version runs on which machines across the Internet, so an operator can see at once which targets each exploit fits. Many scanners you see in your logs come from states, arms vendors or mercenaries trying to build the same thing. If you run old software on the Internet, assume someone already has you on a list.

## Breaking crypto without breaking the maths

Strong algorithms are rarely broken head on. The leaks show many ways around them:

| Technique | What it does | Example |
|---|---|---|
| **Supply-chain interdiction** | intercept hardware in transit, add an implant, reseal the box | routers exported from the USA |
| **Own the vendor** | control the firm that sells the crypto | Crypto AG, a Swiss cipher-machine maker secretly owned by US and German intelligence |
| **Weaken standards** | steer committees and standards bodies toward weak or backdoored designs | Bullrun / Edgehill; the Dual_EC_DRBG random number generator, which had a backdoor. Juniper later shipped it in VPN gear and another party exploited it |
| **Limit key length** | export controls force products to use short keys | weak crypto that lingered for decades in car locks, hotel locks and VPNs |
| **Steal keys in bulk** | phish the admins of a key supplier | GCHQ and NSA stole SIM card keys from Gemalto, the largest SIM maker |
| **Shared weak parameters** | when many servers use the same 1024-bit Diffie-Hellman prime, one huge precomputation breaks them all | the Logjam research suggested this for VPN and TLS traffic |
| **Attack the endpoint** | race a forged packet to the browser to redirect it to an exploit server, or read messages on the phone after decryption | Quantum Insert |

The book's main point: most real damage came less from clever cryptanalysis than from policy, through export rules and pressure on vendors that left weak crypto in everyday products.

## Hacking: CNE

**Computer Network Exploitation** is the agencies' term for hacking. GCHQ's attack on the Belgian telco Belgacom (2010–11) is the template:

1. Search collected data to find the telco's key engineers.
2. Take over their PCs with Quantum Insert when they visit LinkedIn.
3. Use their admin rights to implant authentication servers, billing servers (to hide tracks) and core routers.
4. Read roaming traffic, including calls of the European institutions.

A GCHQ deck put it plainly: a compromised key technician is the entry ticket to the network. Telcos and ISPs whose suppliers did remote maintenance with a password were easy. Defend your admins, not just your servers: hardened admin workstations, phishing-resistant MFA, and logging on management systems (see [System logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %})).

The NSA's Tailored Access Operations and the CIA built full kits: remote access Trojans, tools that infect firmware, cross air gaps on USB sticks, attack Wi-Fi routers and smart TVs. Police use the same kind of tools: in 2020 French and Dutch police revealed they had planted malware on EncroChat phones, which led to hundreds of arrests.

## Offensive operations

**Stuxnet** (USA and Israel, found in 2010) is the classic cyber weapon. It used four zero-days and two stolen code-signing certificates, likely crossed the air gap on USB drives, and reached the Siemens controllers at Iran's Natanz enrichment plant. There it spun centrifuges too fast and too slow while showing operators that all was normal. It woke up other governments: they rushed to build offensive units, and the price of zero-day exploits rose sharply.

## Since 2020

- **Encryption spread.** Most web traffic now uses HTTPS and end-to-end encrypted messaging is common, so agencies lean more on endpoints and on legal pressure. In 2025 Apple withdrew its end-to-end encrypted iCloud backup option (Advanced Data Protection) for new UK users after a secret UK government order under the Investigatory Powers Act.
- **Compelled access continues.** The US Congress reauthorised FISA section 702, the legal basis of Prism, in April 2024.
- **Harvest now, decrypt later.** Agencies can store encrypted traffic today and decrypt it if quantum computers arrive. This drives the move to post-quantum cryptography: NIST published its first post-quantum standards in August 2024, and major browsers now use hybrid post-quantum key exchange.
- **Wiretap systems are targets.** China's attacks on telcos' lawful-intercept systems (next module) show that any access built for "the good guys" can be used by others.

> **Key idea:** a well-funded state collects in bulk, searches for targets, then hacks the people who run the networks. It defeats crypto mostly by going around it: supply chains, weak standards, stolen keys and endpoints.
