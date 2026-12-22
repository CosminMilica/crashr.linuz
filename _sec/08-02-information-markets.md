---
title: "Information markets"
order: 2
level: economics
summary: "Why information industries tip to one winner, how lock-in sets a vendor's value, why bad security products drive out good ones, and why security is often a public good."
topics: ["network effects", "lock-in", "market for lemons", "public goods"]
takeaways:
  - "Zero marginal cost, network effects, supply-side scale and lock-in together push information markets towards one winner."
  - "A software firm is worth its customers' total lock-in; they stay while switching costs exceed what the vendor charges."
  - "Many security mechanisms (cartridge chips, single-store signing, paired parts) protect against the device owner or a rival."
  - "In a market for lemons buyers cannot judge quality, so cheap insecure products drive out good ones."
  - "Adverse selection is hidden type, moral hazard is hidden action; public goods like open-source libraries are underfunded."
---

## Why one firm wins

Information industries have been concentrated for generations: newspapers, railways and telephones before computers; then IBM, Microsoft and Intel; now Google and Meta in advertising, Apple and Google in phone operating systems, AWS, Microsoft and Google in cloud. Four forces push them that way:

| Force | What it means | Examples |
|---|---|---|
| **near-zero marginal cost** | copying software or data costs almost nothing, so competition drives the price to zero; the money must come from elsewhere | the $1,600 Britannica, undercut by $50 Encarta, then by free Wikipedia; search, mail and maps paid for by ads |
| **network effects** | each new user makes the network worth more to everyone else, so growth feeds on itself | telephone, email, Facebook, WhatsApp |
| **supply-side scale** | the leader has more data, more A/B tests, more compute | search ranking; training frontier AI models |
| **lock-in** | switching means new tools, converted files and retrained people | Windows, Oracle, a cloud provider's managed services |

Each force alone can create a dominant firm; together they almost guarantee one. Customers who want to be compatible with other customers rationally buy from whoever they expect to win, which makes the expected winner win.

### Two-sided markets

Network effects are strongest when a platform joins two kinds of user. Newspapers joined readers and advertisers; IBM and then Windows joined users and software houses. Today the same loop drives the iPhone and Android app stores, ride-hailing, Airbnb and Amazon's marketplace:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 170" role="img" aria-label="A two-sided market loop: more users make the platform worth building for, which brings more apps; more apps make the platform worth buying, which brings more users. The loop ends with one or two winners.">
    <defs><marker id="infomarkets-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 32H438" marker-end="url(#infomarkets-head)" />
    <path class="edge" d="M440 56H202" marker-end="url(#infomarkets-head)" />
    <path class="edge" d="M320 92V122" marker-end="url(#infomarkets-head)" />
    <text class="edge-label" x="320" y="24">worth building for</text>
    <text class="edge-label" x="320" y="78">worth buying</text>
    <g class="node node--proc"><rect x="20" y="22" width="180" height="44" rx="8" /><text x="110" y="44">more users</text></g>
    <g class="node node--proc"><rect x="440" y="22" width="180" height="44" rx="8" /><text x="530" y="44">more apps</text></g>
    <g class="node node--call"><rect x="200" y="124" width="240" height="40" rx="8" /><text x="320" y="144">one or two winners</text></g>
  </svg>
  <figcaption>Each side attracts the other, so the biggest platform keeps getting bigger</figcaption>
</figure>

The loop also runs backwards: once users start leaving (Myspace in the late 2000s), the decline turns into a rout.

> **Note:** a dominant platform's security choices become everyone's. When an app store decides what code may run on a billion phones, its review process and its commission are part of the security landscape, and "security" becomes an argument in the fight over who controls the platform.

## The value of lock-in

Carl Shapiro and Hal Varian showed that **a software company is worth the total lock-in of its customers**: technical switching costs plus network effects.

The book's example: a firm with 100 staff pays $150 a seat for Office, $15,000 in total. A free suite would save that money, so:

| If switching costs are | The customer | The vendor |
|---|---|---|
| below $15,000 | switches | loses the sale, or must cut the price |
| above $15,000 | stays | can raise the price, up to the switching cost |

Prices follow lock-in. When Google Docs made switching cheaper, Office prices fell; Microsoft then moved customers to a subscription (Microsoft 365), where a modest yearly fee beats a one-off sale and the vendor now holds the customer's data. Holding the data is itself lock-in.

### Cloud lock-in

The same logic now runs the cloud. Moving away from a provider means rewriting code built on its managed services, re-creating identity and access rules, retraining staff, and moving data out, which used to carry heavy **egress fees**. Two recent changes push back: in 2024 AWS, Google Cloud and Azure began waiving egress fees for customers who leave, and the EU **Data Act** (applying since September 2025) obliges providers to support switching and to phase out switching charges by 2027. See [Cloud basics]({{ site.baseurl }}{% link _perf/11-01-cloud-basics.md %}) for how the cloud itself works.

### Security mechanisms as lock-in tools

Lock-in explains standards wars and antitrust suits, and why so many security mechanisms are really about **controlling compatibility**:

| Mechanism | Who it is "secure" against |
|---|---|
| printer cartridges with authentication chips | refill makers |
| app signing that allows one store only | rival stores and sideloading |
| phone parts paired to the device | independent repairers |
| encrypted file formats and cloud-only services | competitors' compatible products |

Here the attacker in the threat model is not a criminal but **the owner of the device or a rival firm**. Many countries give firms a legal right to reverse-engineer for compatibility, so incumbents use cryptography and cloud services to make that right hard to exercise in practice. Regulators are pushing back: under the EU Digital Markets Act, Apple has had to allow alternative app marketplaces in the EU since 2024, and right-to-repair laws target parts pairing. The book also warns that locking down too hard hurts the platform itself: the IBM PC succeeded because it was open enough for others to find uses IBM never planned.

## The market for lemons

George Akerlof's 1970 paper (later a Nobel prize) shows how **asymmetric information** breaks a market. A town has 100 used cars for sale: 50 good ones worth $2,000 and 50 "lemons" worth $1,000. Sellers know which is which; buyers don't.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 110" role="img" aria-label="The lemons market unravels in four steps: buyers who cannot tell good cars from bad offer the average price of 1500 dollars; owners of good cars worth 2000 dollars withdraw; only lemons remain; the price falls to 1000 dollars.">
    <defs><marker id="lemons-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M166 40H194" marker-end="url(#lemons-head)" />
    <path class="edge" d="M361 40H389" marker-end="url(#lemons-head)" />
    <path class="edge" d="M556 40H584" marker-end="url(#lemons-head)" />
    <g class="node node--proc"><rect x="1" y="18" width="165" height="44" rx="8" /><text x="83" y="40">offer $1500</text></g>
    <g class="node node--muted"><rect x="196" y="18" width="165" height="44" rx="8" /><text x="278" y="40">good cars go</text></g>
    <g class="node node--call"><rect x="391" y="18" width="165" height="44" rx="8" /><text x="473" y="40">lemons stay</text></g>
    <g class="node node--call"><rect x="586" y="18" width="165" height="44" rx="8" /><text x="668" y="40">price → $1000</text></g>
    <text class="edge-label" x="83" y="88">pay the average</text>
    <text class="edge-label" x="278" y="88">worth $2000 to owner</text>
    <text class="edge-label" x="473" y="88">buyers learn this</text>
    <text class="edge-label" x="668" y="88">market of lemons</text>
  </svg>
  <figcaption>When buyers can't tell quality apart, the good products leave the market</figcaption>
</figure>

The same thing happens to security products. If customers cannot tell good from bad, they buy the cheapest, and the vendor who spent money on real security loses. In the 1990s people bought the $10 antivirus over the $20 one. The book adds that antivirus is a weak defence anyway, since malware authors test against every product before release, and that patching matters more; that people still buy it is itself a sign of asymmetric information. Today Windows ships with Microsoft Defender, and the lemons problem has moved to enterprise tools such as EDR, where buyers still struggle to compare products and lean on independent tests and evaluations.

### Hidden information and hidden action

| | Hidden information | Hidden action |
|---|---|---|
| Economists call it | **adverse selection** | **moral hazard** |
| What is hidden | what kind of party you are dealing with | what the other party does after the deal |
| Car example | bad drivers buy Volvos to survive their crashes | Volvo drivers feel safe and drive faster |
| Security example | firms that cut corners buy more cyber insurance, raising premiums for careful ones | once insured, or once a provider runs the SOC, nobody watches the effort |

Both often act together. Since the ransomware wave, cyber insurers fight back by requiring controls such as MFA, endpoint detection and offline backups before they give cover, which tells them more about the customer and keeps the customer's effort up.

> **Note:** in security, most parties have a reason to shade the truth. Police, intelligence agencies and security vendors talk threats up; software vendors, shops and banks talk them down. Mandatory breach reporting (72 hours to the regulator under GDPR, four business days for material incidents at US-listed companies under SEC rules since 2023) reduces this asymmetry a little.

## Public goods

Some goods everyone receives whether they want them or not. A **public good** is:

- **non-rival**: my use does not leave less for you, and
- **non-excludable**: there is no practical way to stop anyone using it.

Clean air, national defence and published research are the classic cases. Markets on their own supply too little of them, because each person hopes others will pay. Governments provide them directly (defence), create temporary monopolies so private firms will (patents, copyright), or mix public and private money (university research).

Much of security is a public good, or at least full of externalities:

| Good | Kind | Who usually pays |
|---|---|---|
| air defence | public | government |
| a clean, botnet-free Internet | public, with strong negative externalities from insecure devices | nobody enough |
| widely used open-source libraries | public | often unpaid volunteers |
| a firm's own firewall, backups | mostly private | the firm |
| cyber insurance | private | the insured |

Open source shows the problem clearly: Log4Shell (2021) and the xz utils backdoor (2024) both hit critical code maintained by a handful of people, and programmes such as OpenSSF's Alpha-Omega and Germany's Sovereign Tech Fund now fund such projects for that reason.

### Concentrated or dispersed attackers

Whether to treat Internet security like air pollution (many small sources, regulate everyone) or air defence (a few big enemies, a central response) depends on the attackers. Cybercrime has consolidated: by 2007 serious spam came from a handful of gangs, and by 2020 the book saw one dominant DDoS-for-hire service. That favours the central answer: find the few big players and jail them. Coordinated police takedowns since then, such as Emotet (2021), Qakbot (2023), LockBit (2024) and repeated sweeps of DDoS-for-hire sites, follow this logic.

A gentler idea is to pay researchers who find bugs, funded by fines on the vendors. Bug bounties and vulnerability markets do part of this already. The cynic's view: many bugs are sold to exploit brokers, who sell them to governments that stockpile them, and industry pays for the collateral damage, as with NotPetya in 2017, which spread with a leaked NSA exploit. Whether security behaves like a shared good that everyone protects or a battlefield is a question for [game theory]({{ site.baseurl }}{% link _sec/08-03-games.md %}).

> **Key idea:** information markets tip to one winner through zero marginal cost, network effects, scale and lock-in, and vendors use security mechanisms to deepen lock-in. Where buyers can't judge quality, bad security drives out good; where protection benefits everyone, nobody pays enough for it.
