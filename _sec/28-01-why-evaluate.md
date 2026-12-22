---
title: "Why evaluate"
order: 1
level: assurance
summary: "What assurance, compliance and sustainability mean, why evaluation exists (the lemons market), who orders a test and who pays, how insurance labs age, and how safety regimes emerge after disasters."
topics: ["assurance", "evaluation", "lemons market", "safety regimes"]
takeaways:
  - "Assurance asks will it work, compliance asks can you show it, sustainability asks how long it keeps working."
  - "Security is a lemons market: buyers cannot see quality, so evaluation tries to let an independent party look."
  - "Who orders and pays decides how hard the test is: loss-bearing parties test harder, vendors drift to rubber stamps."
  - "Standards go stale as attacks improve, so a ten-minute lock rating means little against bump keys or an angle grinder."
  - "Safety regimes arrive after a disaster, one industry at a time; the CE mark is the vendor's own claim for less dangerous goods."
---

## Three words

The last section of the book deals with the hardest questions, because they have no neat answers:

| Word | The question | Who asks |
|---|---|---|
| **assurance** | will the system work, and how sure are you? | you, your boss, a jury |
| **compliance** | can you show other people that it works? | regulators, auditors, insurers, customers |
| **sustainability** | how long will it keep working? | everyone who bought it |

In the 2008 edition of the book this chapter was about **evaluation**: pay a lab to test a product, then trust the certificate. The 2020 edition argues that this world is fading. A device is not secure because someone tested it five years ago. The vendor's **future commitment** (how long, and how diligently, will it be patched?) matters more. This module and the next three cover the classic, static side: evaluating a product built in one project. The dynamic side (reliability growth, open source, patching for a product's whole life) comes later in this section.

Back in [The framework]({{ site.baseurl }}{% link _sec/01-02-framework.md %}) the book framed security engineering as incentives, policy, mechanism and assurance. Assurance is your estimate of how likely the system is **not** to fail in a particular way. You build it from the process, the people, specific tests and field statistics: failure rates, bug reports, breach reports, insurance claims.

> **Note:** usability is part of assurance, not an extra. Most failures have a human component: a medical pump with a confusing keypad, a developer who runs everything as administrator because permissions were fiddly, a crypto library whose default is ECB mode. A system that only experts can use correctly has not been assured.

## Why evaluation exists

Security is a **lemons market** (see [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %})): buyers can't judge quality, so bad products drive out good ones. A locksmithing book from 1853 already argued for publishing the trade's "secrets", because burglars knew them and only customers did not. Today few buyers can assess an antivirus tool or an app, and even banks rarely have the staff to test a payment product. If customers only see the brand, the vendor may as well spend on adverts instead of engineers.

Evaluation tries to fix that by letting an independent party look and say so. Two questions decide how well it works:

1. **Who orders the test?** The relying party (the one who loses if it fails), or the vendor?
2. **Is the standard static or dynamic?** Does it keep up with attackers, or freeze on the day it was written?

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="A spectrum of evaluation schemes from buyer control on the left to vendor control on the right. The Orange Book: the NSA picks the evaluator and the taxpayer pays. Insurer labs: insurers set the standard and the vendor pays a fee. Type approval: a regulator sets the standard and an approved lab tests. CC and ITSEC: the vendor picks the lab and pays. CE self-marking: the vendor declares compliance itself.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M2 30H758" marker-end="url(#why-head)" />
    <text class="edge-label" x="380" y="14">control passes to the vendor</text>
    <g class="node node--ok"><rect x="0" y="62" width="140" height="44" rx="8" /><text x="70" y="84">Orange Book</text></g>
    <g class="node node--ok"><rect x="155" y="62" width="140" height="44" rx="8" /><text x="225" y="84">insurer lab</text></g>
    <g class="node node--proc"><rect x="310" y="62" width="140" height="44" rx="8" /><text x="380" y="84">type approval</text></g>
    <g class="node node--call"><rect x="465" y="62" width="140" height="44" rx="8" /><text x="535" y="84">CC / ITSEC</text></g>
    <g class="node node--call"><rect x="620" y="62" width="140" height="44" rx="8" /><text x="690" y="84">CE self-mark</text></g>
    <text class="edge-label" x="70" y="140">NSA picks,</text><text class="edge-label" x="70" y="160">taxpayer pays</text>
    <text class="edge-label" x="225" y="140">insurers set,</text><text class="edge-label" x="225" y="160">vendor pays fee</text>
    <text class="edge-label" x="380" y="140">regulator sets,</text><text class="edge-label" x="380" y="160">approved lab tests</text>
    <text class="edge-label" x="535" y="140">vendor picks lab,</text><text class="edge-label" x="535" y="160">vendor pays</text>
    <text class="edge-label" x="690" y="140">vendor declares</text><text class="edge-label" x="690" y="160">compliance</text>
    <text class="edge-label" x="64" y="206">buyer in charge</text>
    <text class="edge-label" x="690" y="206">vendor in charge</text>
  </svg>
  <figcaption>The closer the buyer of the test is to the vendor, the easier the ride</figcaption>
</figure>

The book's pattern: evaluations ordered by the party that bears the loss tend to be tougher; evaluations ordered by the vendor drift towards "make it pass". Later modules in this section show how that played out for the Common Criteria. The economics of standards and lobbying also appear in [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %}) and [Moats and guards]({{ site.baseurl }}{% link _sec/08-07-moats-and-guards.md %}), and the idea of "dependable" as more than "secure" in [Dependable under attack]({{ site.baseurl }}{% link _sec/01-01-dependable-systems.md %}).

## Alarms and locks: the oldest lab

The oldest scheme in the chapter is the insurers' lab. US fire insurers set up a joint testing lab in 1894, alarmed by electric lightbulbs; it became **Underwriters' Laboratories** (1901) and started approving security products in 1913. An evaluator gets a fixed budget of effort, looks for flaws, and writes a report. The lab then approves the device, rejects it or asks for changes.

The incentives are decent, because insurers pay for the fires and burglaries, but two problems remain:

- **The lab lives on fees**, paid by the vendors it tests.
- **Inertia.** Standards fall behind attacks. A lab in 2000 might demand ten minutes of resistance to picking and say nothing about bumping; by 2010 bump keys were a mass threat, and a vault rated for ten minutes of attack falls much faster to an angle grinder or a burning bar (see [Metal keys]({{ site.baseurl }}{% link _sec/13-03-metal-keys.md %}) and the timing rule in [Deter and delay]({{ site.baseurl }}{% link _sec/13-02-deter-and-delay.md %})).

Whether the lab fixes this depends on its nerve. German insurance labs have been willing to withdraw certificates as attacks improved; US labs seem reluctant, perhaps fearing lawsuits. The book adds that a mature industry with a few big players can drag its feet far longer than a young, competitive one.

## How safety regimes appear

Safety standards usually arrive one industry at a time, **after** a disaster or a scandal:

| Industry | Trigger | Body |
|---|---|---|
| drugs and medical devices (US) | journalists exposed fraudulent patent medicines | FDA (1906) |
| air travel (US) | a 1931 crash that killed a famous football coach, later a 1956 mid-air collision over the Grand Canyon | NTSB, FAA |
| cars (US) | decades of chrome over seat belts, then Ralph Nader's *Unsafe at Any Speed* | NHTSA (1970) |
| products in Europe | harmonised national laws | Product Liability Directive (1985), then agencies per sector |

The European Union has become the world's main safety regulator, a "regulatory superpower": US firms often test to European standards anyway, because those set the norm US courts use when judging negligence. Its method is to agree standards with industry working groups and revise them every seven to ten years. It then splits goods in two:

- **Dangerous goods** (cars, medical devices) need explicit approval, usually after testing in an independent lab. In the car case, member states appoint type approval authorities that delegate testing to labs such as TÜV in Germany.
- **Less dangerous goods** (toys) use **self-certification**: the vendor itself fixes a **CE mark** to the product, claiming conformity with every standard that applies. This removes the excuses if something goes wrong, and is used for parts from car brakes to pressure valves.

> **Note:** the pattern to remember is "reactive and sectoral". Each regime grew from its own accident, has its own bodies and vocabulary, and was never designed with security in mind. The later module on safety and security in this section shows what happens when they collide.

> **Key idea:** evaluation exists because buyers can't see quality, but who orders and pays for the test decides how hard it is. The older relying-party schemes bite, vendor-chosen ones drift towards a rubber stamp, and every fixed standard slowly goes stale.
