---
title: "Meters gone wrong"
order: 3
level: metering
summary: "Lightning, brown-outs and buggy firmware broke prepayment meters; the STS clock ran out in 2024; and smart meters brought privacy, kill-switch and incentive problems."
topics: ["service denial", "TID rollover", "smart meters", "incentives"]
takeaways:
  - "A failure that pays is an attack: refunds on the customer's word taught people to fake lightning."
  - "Fail safe, not open, and test for your own environment, such as brown-outs, not a rich country's standard."
  - "Limit what a token can say and make every state change one-way, with no refunds that still work."
  - "STS's 24-bit minute counter ran out on 24 November 2024, so every meter needed key change tokens."
  - "Smart meters bring privacy loss, a national off switch and incentive conflicts, so cost-benefit studies decided their fate."
---

## The environment attacks first

A meter in the field must survive the weather and its owner. In South Africa it also had to survive lightning: think of it as a microprocessor at the end of a three-kilometre lightning rod.

| What happened | What it exploited | Lesson |
|---|---|---|
| customers whose meters died in storms got credit for what they *said* was left, so they started pushing mains wires into meters to fake lightning | refunds based on the customer's word | a failure that pays is an attack |
| one meter gave unlimited credit when the circuit under the token slot burned out | failing open | make devices fail safe |
| one meter jumped to maximum credit when the voltage sagged from 220 to 180 V; kids threw chains over 11 kV lines to credit whole streets | brown-outs were never in the test plan | test for *your* environment, not a rich country's standard; the maker nearly went bust re-flashing 100,000 meters |
| a meter sold "money's worth at a tariff" instead of a quantity; vending staff set a tiny tariff | a dangerous parameter in the token | limit what a token can say |
| refunded tokens still worked | no revocation | make every state change one-way |
| a meter remembered only the last token number, so two tokens entered in turn worked forever | weak freshness check | see the ABAB attack in [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}) |

As in most fields, the real losses came from bugs and blunders found by accident and then exploited opportunistically. A few scaled up and cost millions.

## Lessons from the rollout

The book's list, from the people who built the system:

- Prepayment is cheap while you control the sales channel; selling through shops, banks and supermarkets makes it costly and risky.
- Get the security infrastructure right first: changing it later (to let commuters buy far from home) is expensive.
- Reuse proven technology: much of STS was borrowed from cash machines.
- Use several experts: no single one covers everything.
- Field-test for a long time: that is where the bugs and the impractical bits show up.

The big lesson came later: **design out scalable fraud**, which meant centralising. Procedural fraud remains. Anyone can buy meters and a vending station, so crooked firms have installed rogue meters in housing estates and made tenants buy from them. Audit, energy balancing and inspection are still needed, and no meter fixes local corruption.

## The 2024 rollover

The TID counts minutes in 24 bits from a base date in 1993, so it runs out after about 32 years. In the early 1990s that seemed far away. The designers considered a coarser two-minute tick to gain decades, but that would have made selling several tokens for one meter at the same moment awkward. They did let a key change reset the counter.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="Token identifiers count minutes from a 1993 base date in 24 bits. The count ran out on 24 November 2024. Each meter had to receive key change tokens that load a new key and a later base date before then, or it would stop accepting new credit tokens.">
    <defs><marker id="tid-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M167 40H206" marker-end="url(#tid-head)" />
    <path class="edge" d="M358 40H397" marker-end="url(#tid-head)" />
    <path class="edge" d="M549 40H587" marker-end="url(#tid-head)" />
    <path class="edge" d="M474 62V80" />
    <g class="node node--muted"><rect x="1" y="18" width="166" height="44" rx="8" /><text x="84" y="40">base date 1993</text></g>
    <g class="node node--proc"><rect x="208" y="18" width="150" height="44" rx="8" /><text x="283" y="40">2<tspan baseline-shift="super" font-size="11">24</tspan> minutes</text></g>
    <g class="node node--call"><rect x="399" y="18" width="150" height="44" rx="8" /><text x="474" y="40">24 Nov 2024</text></g>
    <g class="node node--ok"><rect x="589" y="18" width="170" height="44" rx="8" /><text x="674" y="40">new key + date</text></g>
    <text class="edge-label" x="474" y="100">un-rekeyed meters refuse new tokens</text>
  </svg>
  <figcaption>About 32 years of minutes, then every meter needs key change tokens</figcaption>
</figure>

> **Note:** update (since the book). The rollover arrived on 24 November 2024. Utilities in dozens of countries had to get every customer to enter **key change tokens**, which load a new key and a later base date; a meter that missed them stops accepting new credit tokens. Many utilities, South Africa's municipalities among them, ran long re-keying campaigns. The bright side the book points out: re-keying also cut off the last ghost vendors, whose stolen machines hold only the old keys.

The book's advice for long-lived infrastructure: don't ask "will this last 30 years?", ask "will it last 100?"

## Smart meters

A **smart meter** talks to the utility. The first wave, **automatic meter reading (AMR)**, only reported readings. **Advanced metering infrastructure (AMI)** added two-way links, so the utility can send commands: change tariffs, switch to prepayment, cut the supply.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Readings flow from the smart meter through a home hub and a wide area network to the central system and then to suppliers and the grid. Commands flow back the other way, including switching the meter to prepayment or turning the supply off.">
    <defs><marker id="sm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 55H197" marker-end="url(#sm-head)" />
    <path class="edge" d="M351 55H397" marker-end="url(#sm-head)" />
    <path class="edge" d="M551 55H597" marker-end="url(#sm-head)" />
    <path class="edge" d="M680 77V120H76V79" marker-end="url(#sm-head)" />
    <text class="edge-label" x="374" y="20">readings, every few minutes</text>
    <text class="edge-label" x="380" y="140">commands: tariff, prepay mode, OFF</text>
    <g class="node node--proc"><rect x="1" y="35" width="150" height="42" rx="8" /><text x="76" y="56">smart meter</text></g>
    <g class="node node--muted"><rect x="199" y="35" width="152" height="42" rx="8" /><text x="275" y="56">home hub</text></g>
    <g class="node node--muted"><rect x="399" y="35" width="152" height="42" rx="8" /><text x="475" y="56">radio / WAN</text></g>
    <g class="node node--call"><rect x="599" y="35" width="160" height="42" rx="8" /><text x="679" y="56">central system</text></g>
  </svg>
  <figcaption>The return path is what makes a smart meter a national security issue</figcaption>
</figure>

Three bundles of problems:

| Problem | What goes wrong |
|---|---|
| privacy | readings by the minute reveal how many people live there and when they eat, shower and sleep; then come marketers, warrants, insider abuse and advertisers |
| a national off switch | a remotely commandable switch in every home lets an enemy cut power to a whole country, or hold it to ransom; security agencies scrambled to retrofit protection |
| incentives | retailers profit by selling more energy, governments want less of it used; whoever controls the meter decides who wins (see [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})) |

The off-switch fear is not theoretical: attacks on Ukraine's grid in 2015 and 2016 cut power by remotely switching substations.

How it went, by country:

| Country | Outcome | Why |
|---|---|---|
| Italy (2001) | worked | aimed at power theft: defaulters switched to prepayment remotely instead of sending staff into dangerous areas |
| Spain | worked | the distributor owns the meters, so contractors did whole streets; utilities insisted on interoperable meters and paid under €50 each |
| Germany | stopped | an honest cost-benefit study said it wouldn't pay |
| New Zealand | optional | only worth it for large houses |
| Ontario | expensive failure | benefits overestimated about sevenfold, costs near $2bn, peak demand unchanged |
| UK | the book calls it perhaps the largest civilian IT project disaster | retailer-owned meters, up to four devices per home, a central server, and a first generation that lost its smart functions when you switched supplier |

> **Note:** update on Britain. The first-generation meters (SMETS1) were since largely migrated onto the central network, and second-generation SMETS2 meters became the norm. By 2025 roughly two thirds of meters were smart, but millions still ran in "dumb" mode. Older units that talk over 2G or 3G mobile lose service as networks switch off (UK operators shut 3G and plan to end 2G by 2033), and homes on the old longwave Radio Teleswitch tariff signal needed replacements as it was phased out. In 2023 a scandal over suppliers forcing prepayment meters on struggling customers, including switching smart meters to prepay mode remotely, led the regulator to pause forced installations and tighten the rules: the remote prepay switch is a social risk as well as a technical one.

## Smart grids

The marketing promised meters that would stabilise the grid and cut peak demand. Neither came from the meter:

- **Grids grew more fragile** as generation moved from big spinning machines to millions of rooftop panels and wind turbines. The South Australia outage of 2016 and the UK outage of August 2019 were cascades: a local fault changed frequency too fast, protection shed load, and shedding worked worse because so much generation sat behind it. The fix is **inertia** (batteries, synchronous condensers) and equipment that tolerates outages; in 2019, 60 London commuter trains tripped at the wrong frequency and half needed a technician with a laptop to restart. The Iberian blackout of April 2025 was another grid-wide cascade.
- **Demand response** happens through separate systems: capacity markets that pay data centres to start their standby generators, or air conditioners that accept being switched off for half an hour. Nobody building such a business wants to touch regulated metering.

> **Key idea:** meters fail in ways the designers never tested, and failures that pay become attacks. Plan for the environment, for a century of life, and for the incentives of whoever controls a remote off switch.
