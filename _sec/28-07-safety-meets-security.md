---
title: "Safety meets security"
order: 7
level: assurance
summary: "Why safety and security regulation are merging: random faults versus engineered ones, cars as the test case from crash tests to driver assistance and Dieselgate, and what the EU study recommended and later enacted."
topics: ["safety vs security", "connected cars", "Dieselgate", "CE mark"]
takeaways:
  - "Safety assumes random faults and tests before sale; security adds an opponent who can engineer the one-in-a-million input."
  - "A product now lives for years, patched and exposed, so safety and security have become entangled."
  - "Regulators react more strongly to hostile intent, as with the infusion pump hackable over wifi."
  - "Dieselgate made the vendor itself part of the threat model."
  - "The CRA, the revised Product Liability Directive and UN R155/R156 add security duties, software liability and update obligations."
---

## Two disciplines, one product

Governments regulate **safety** for cars, railway signals, medical devices and toys. Traditionally the test is simple: check a design before it is sold. Software and connectivity change that. A product now has a service life of years, during which it is patched, and anyone on the network may attack it. Security and safety become entangled. The book describes smart grids, smart meters and building alarms as earlier examples.

| | Safety | Security |
|---|---|---|
| Cause of harm | random faults, human error | an opponent who chooses the harm |
| Statistics | one-in-a-million chance is fine | an attacker can engineer the one input that triggers it |
| Main model | analyse how weak or erratic people degrade a good design | add malice: the widow tricked into installing an "upgrade" |
| Regulator's focus | injury and death, then property | markets, incentives, attacker cost and defender cost |
| Check | mostly before sale | a lifetime of monitoring and patching |

Safety is also a much more fragmented field than security: separate disciplines for aircraft, road vehicles, ships, medical devices and railways, each with its own standards. The book's authors now teach the two together to first-year students.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Safety engineering, which deals with random faults and tests products before sale, and security engineering, which deals with malicious opponents and keeps fixing after sale, merge into one lifetime process: monitor the product in the field, find faults and attacks, patch, and feed what was learned back into design and regulation.">
    <defs><marker id="ss-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 50H270" marker-end="url(#ss-head)" />
    <path class="edge" d="M190 130L270 96" marker-end="url(#ss-head)" />
    <path class="edge" d="M440 70H500" marker-end="url(#ss-head)" />
    <path class="edge" d="M590 96V150" marker-end="url(#ss-head)" />
    <path class="edge" d="M500 176H370" marker-end="url(#ss-head)" />
    <path class="edge" d="M300 150V100" marker-end="url(#ss-head)" />
    <g class="node node--muted"><rect x="20" y="26" width="170" height="48" rx="8" /><text x="105" y="50">safety: faults</text></g>
    <g class="node node--muted"><rect x="20" y="106" width="170" height="48" rx="8" /><text x="105" y="130">security: malice</text></g>
    <g class="node node--proc"><rect x="270" y="40" width="170" height="60" rx="8" /><text x="355" y="70">monitor in field</text></g>
    <g class="node node--call"><rect x="500" y="40" width="170" height="56" rx="8" /><text x="585" y="68">find flaws</text></g>
    <g class="node node--ok"><rect x="500" y="150" width="170" height="52" rx="8" /><text x="585" y="176">patch devices</text></g>
    <g class="node node--ok"><rect x="200" y="150" width="170" height="52" rx="8" /><text x="285" y="176">update design</text></g>
  </svg>
  <figcaption>The shift: from one test before sale to a learning loop that lasts as long as the product does</figcaption>
</figure>

## Warning signs from medical devices

Regulators react to security and safety differently. When researchers showed that the dose of several models of one infusion pump could be changed over wifi to a fatal level, the US FDA told hospitals to stop using it. It had issued no such advisory about hundreds of models whose ordinary safety flaws were harming patients. A year later, firmware for a pacemaker brand was recalled for a hospital visit after a hacking report. Perhaps people sense that a chance accident at one in a million gives little comfort when an opponent can engineer it. The EU then wrote security into its medical device rules: software must be developed with risk management including information security, and protected against unauthorised access. Those rules apply from 2021.

## Cars: the test case

Road safety is one of regulation's success stories: crash tests, recalls, seat belts, airbags and crumple zones mean that an old and a modern car in the same crash give very different results. Note the lesson: safety is not only about making mistakes less likely but about reducing their effects.

Then cars gained software. Driver-assist features arrived in steps, each harder to test than the last:

| Feature | What it does | Why testing gets harder |
|---|---|---|
| **ABS** | stops wheels locking | physics of skidding is well known, long accident history |
| **Emergency brake assist** | brakes fully if you hit the pedal fast and hard | must infer the driver's intent |
| **Automatic emergency braking** | stops for a child or a dog | must understand the whole street, with machine vision |
| **Lane keeping + adaptive cruise** | drives itself on the motorway | you need a test for "drives itself", and for misuse by tired drivers |
| **Full autonomy** | no driver | threat model includes the bad things that happen in human societies |

Assist systems also invite security questions: hacked driver assistance, fooled sensors, abduction by remote control (for the attacks, the SAE levels and the new UN rules on car cybersecurity and software updates, see [Levels & hacking]({{ site.baseurl }}{% link _sec/25-02-levels-and-hacking.md %})). Safety statistics are contested: a vendor's claims about fewer crashes with its assist feature were challenged after a lawsuit forced release of the raw data. The book's lesson is that cars need independent data to build a learning system. Insurers, who see claims across all makers, were an early reliable source.

### The vendor can be the opponent

In 2015 **Dieselgate** showed that Volkswagen had put software in its cars to detect emissions tests and cheat them. Executives lost their jobs and the companies paid billions. For regulators this was a shock: the threat model was no longer only the external hacker but the **vendor itself**. They no longer trusted industry assurances and wanted back in control.

## Modernising regulation

The EU commissioned a study (Anderson, Leverett and Clayton, 2016) of three industries: medical devices, cars and electricity distribution. It found about twenty agencies involved in vehicle safety alone, some with only lawyers and economists. Test engineers who check carefully whether a standard test finger can be poked into an appliance now have to think in terms of creative malice. Recommendations:

| Recommendation | What happened |
|---|---|
| A security engineering agency to advise policymakers | The **Cybersecurity Act 2019** made ENISA the EU's central cybersecurity agency and created EU certification schemes |
| Vendors must self-certify for the CE mark that products can be patched | Partly met by the standard **ETSI EN 303 645**; the Cyber Resilience Act (below) now ties updates to CE marking |
| Extend product liability to software and services | Judged "too hard" in 2016; the 2024 directive below now covers software |
| Report breaches and vulnerabilities to more than agencies and privacy regulators | The Cyber Resilience Act requires reporting of actively exploited vulnerabilities to national response teams and ENISA (see below) |
| Laws on car data for accident investigation | Still being argued; vendors hold the data |
| Move from testing products to assuring whole systems | The long-term goal |

Three EU laws have since closed much of this gap:

- The **Cyber Resilience Act** (in force December 2024) puts security requirements on products with digital elements sold in the EU: secure by design, handling and reporting vulnerabilities, and security updates for a support period. Reporting duties start in September 2026, and the main duties apply from December 2027. Cars are covered by their own type-approval rules, not by this Act.
- The revised **Product Liability Directive** (2024) treats software as a product, so a defective or unpatched program can create liability for the maker.
- For cars, **UN Regulations 155 and 156** (cyber security management and software updates) already apply to new vehicle types.

> **Note:** ETSI EN 303 645 and similar standards do not by themselves let a customs officer turn back a container of toys. That needs the force of law, which is what the new Acts add.

> **Key idea:** safety covered random faults and tested before sale; security adds an opponent and never ends, so regulation has moved towards security duties, post-sale monitoring and updates, and a vendor that may be the opponent.
