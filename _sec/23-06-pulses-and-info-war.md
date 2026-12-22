---
title: "Pulses & info war"
order: 6
level: info-warfare
summary: "Electromagnetic pulse from bombs and the Sun, high-power microwaves and lasers, why EMP is mostly a threat to rich societies, and how 'information warfare' grew from blinding air defences to a term that covers propaganda."
topics: ["EMP", "solar storms", "directed energy", "information warfare"]
takeaways:
  - "Judge a threat against the technology of the day and re-judge it as the technology changes."
  - "Nuclear EMP, solar storms, microwave pulses and lasers each have a different reach and hit mainly the most connected societies."
  - "Directed energy found a real job against cheap drones, where a costly missile is bad economics."
  - "Claims of exotic weapons need physics and evidence; the Havana syndrome claims did not survive review."
  - "The Tallinn Manual applies armed-conflict law to cyber: no indiscriminate attacks, protected targets, ruses yes, perfidy no."
---

## Death rays, then and now

In the late 1930s Britain and the US panicked over rumours of a German radio beam that could stop car engines. British scientists checked and found it impossible with the transmitters and the simple, robust electrics of the day. They were right, for the 1930s. The lesson is to judge a threat against the technology of the time and to re-judge it when the technology changes, because it did:

| Threat | Source | Reach | Who is hurt |
|---|---|---|---|
| **nuclear EMP** | a nuclear burst high in or above the atmosphere | a continent | every unhardened electronic device |
| **solar storm** | a huge flare and the geomagnetic storm after it | the whole planet | long power lines, transformers, satellites, radio |
| **high-power microwave** | a radar-like transmitter or a single-use pulse device | hundreds of metres | nearby unprotected electronics, drones |
| **laser** | a focused beam | line of sight, a few km | one target at a time: drones, rockets, sensors |

## The pulse

A nuclear explosion releases a burst of gamma rays. They knock electrons out of air molecules, and those moving electrons make an **electromagnetic pulse** (EMP): a huge radio pulse that rises in nanoseconds.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="A nuclear burst high above the atmosphere sends gamma rays down; they knock electrons out of the upper atmosphere, which then acts as a giant antenna and radiates a very fast radio pulse; long wires and circuits on the ground pick up damaging currents across a whole region.">
    <defs><marker id="pulse-emp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 50H197" marker-end="url(#pulse-emp-head)" />
    <path class="edge" d="M359 50H395" marker-end="url(#pulse-emp-head)" />
    <path class="edge" d="M557 50H593" marker-end="url(#pulse-emp-head)" />
    <g class="node node--call"><rect x="1" y="28" width="160" height="44" rx="8" /><text x="81" y="50">burst in space</text></g>
    <g class="node node--proc"><rect x="199" y="28" width="160" height="44" rx="8" /><text x="279" y="50">gamma rays</text></g>
    <g class="node node--proc"><rect x="397" y="28" width="160" height="44" rx="8" /><text x="477" y="50">sky antenna</text></g>
    <g class="node node--call"><rect x="595" y="28" width="144" height="44" rx="8" /><text x="667" y="50">fried chips</text></g>
    <text class="edge-label" x="81" y="100">no blast or heat</text>
    <text class="edge-label" x="81" y="118">reaches the ground</text>
    <text class="edge-label" x="279" y="100">travel far</text>
    <text class="edge-label" x="279" y="118">before absorbed</text>
    <text class="edge-label" x="477" y="100">electrons knocked</text>
    <text class="edge-label" x="477" y="118">loose, ionised air</text>
    <text class="edge-label" x="667" y="100">long wires collect</text>
    <text class="edge-label" x="667" y="118">big currents</text>
  </svg>
  <figcaption>A high-altitude burst kills nobody directly but can reach electronics across a whole region</figcaption>
</figure>

- **Low bursts** damage unhardened electronics within a few tens of miles.
- **High-altitude bursts**, never tested in full, are thought to be far worse: the book cites estimates that one burst about 250 miles up could burn out most electronics across Northern Europe, or along the whole US west coast. It would kill nobody directly but cause economic damage on a pandemic scale.
- **The Sun does it too.** The **Carrington event** of 1859, a huge solar flare, put auroras over the Caribbean and knocked out telegraphs across Europe and North America. Lloyd's of London estimated a repeat could cost the US alone trillions of dollars, and expects one every generation or two. Smaller storms hit regularly: the 1989 storm blacked out Quebec.

Defences are known and dull: shield critical military kit, spread data centres around the world, watch the Sun with warning satellites, and protect or stock spares for the large transformers that can take a year or more to replace.

*Update:* the May 2024 geomagnetic storm was the strongest since 2003. Grids coped, but GPS precision dropped enough to stall satellite-guided farm machinery in the US at planting time. In February 2022 even a minor storm caused SpaceX to lose about 38 freshly launched Starlink satellites, because heated air raised drag at their low orbit. Large satellite constellations are a new thing at risk.

## Microwaves and non-nuclear pulses

The cavity magnetron, invented in the Second World War, made radars strong enough to damage electronics a few hundred metres away, and the move to transistors and chips made ordinary equipment more fragile. In theory a truck-mounted transmitter driven around a financial district would wreck laptops and phones, though hardened server rooms would survive.

On the battlefield such weapons have disappointed. Bomb-sized pulse devices must unfold antennas before firing and still only reach a few hundred metres; military systems hardened against nuclear EMP shrug them off. A US device meant to fry roadside bombs in Iraq did not work well.

*Update:* directed energy has found a real job since 2020: shooting down **cheap drones and rockets**, where a missile that costs far more than its target is bad economics.

- **Lasers.** Britain's DragonFire hit aerial targets in tests in 2024, at a quoted cost of about £10 a shot, and is planned for Royal Navy destroyers from 2027. Israel reported that lasers shot down drones in combat in 2024–25, and its larger Iron Beam system finished testing in 2025 for handover to its air defence forces. Limits: clouds, rain and dust weaken the beam, and it must dwell on one target at a time.
- **High-power microwaves.** The US and UK have tested systems that knock out several small drones at once with one pulse, a natural answer to swarms.

The same cost-exchange logic runs through the drone war in the module before this one: the cheaper the attack, the cheaper the defence per shot must be.

> **Note:** the "anomalous health incidents" reported by US diplomats and officials from 2016 (the "Havana syndrome") were widely blamed on a secret microwave or sound weapon. In March 2023 the US intelligence community said that most of its agencies judged it **very unlikely** that a foreign adversary was responsible, and US government medical studies published in 2024 found no evidence of brain injury in those examined. A 2025 review kept the majority view, though two agencies became less certain. Treat claims about exotic weapons like any other threat report: ask for the physics and the evidence.

## Who EMP threatens

The book's point is strategic rather than technical. EMP is a blackmail weapon for states with crude nuclear technology, such as North Korea: a missile test near Japan sends the message "we could switch off your economy without killing anyone". A mass attack on electronics hurts the most connected societies most, and hardly touches the least connected. The same asymmetry carries over to attacks on the Internet.

## From e-war to information warfare

The phrase **information warfare** took off around 1995, inspired by the 1991 Gulf War. On the first night of the air campaign the allies wanted to hit an alert, intact Iraqi air defence with no losses. They combined jamming and anti-radiation missiles, cruise missiles on command centres, special forces digging up communication cables in the desert and, reportedly, hacking of computers and telephone exchanges. No allied aircraft were lost that night, and planners wanted more.

In 2007 the denial-of-service attacks on **Estonia** put the topic back on the agenda (see [China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})). Russia kept deniability: the floods came from Russian botnet herders egging each other on, and the only person convicted was a local teenager. NATO answered by setting up a cyber defence centre in Tallinn, whose experts wrote the **Tallinn Manual** on how international law applies to cyber operations between states. Its main rules restate the law of armed conflict:

| Rule | In cyberspace |
|---|---|
| lawful reason | a state needs self-defence or another legal justification |
| what counts as an **attack** | an operation reasonably expected to injure people or damage property |
| distinction | target combatants and their logistics, never civilians |
| no indiscriminate attacks | effects must be limited, not spread wildly like a worm |
| protected targets | hospitals, places of worship, and installations such as nuclear power stations, whose damage would release dangerous forces |
| dual use | infrastructure that serves both military and civilians can be a lawful target |
| ruses vs treachery | tricks and decoys are allowed; feigning protected status to kill (perfidy) is not |

> **Note:** these rules forbid war crimes, not spying. Nothing in them stops states from hacking each other's citizens and violating their privacy, and that continues at scale.

Estonia proved a warm-up. Russia later turned off power in Ukraine and released NotPetya, whose damage spread to multinational firms far beyond the target.

## What the term means

People have defined information warfare in very different ways:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="Three views of information warfare. The narrow military view: a precursor weapon to blind the enemy before an attack. The cynical view: old agency work renamed to keep budgets. Denning's broad view: any operation that targets or exploits information media, covering hacking, electronic warfare, intelligence gathering and propaganda.">
    <defs><marker id="pulse-iw-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="245" y="4" width="250" height="40" rx="8" /><text x="370" y="24">information warfare</text></g>
    <path class="edge" d="M300 44L105 76" marker-end="url(#pulse-iw-head)" />
    <path class="edge" d="M370 44V76" marker-end="url(#pulse-iw-head)" />
    <path class="edge" d="M440 44L635 76" marker-end="url(#pulse-iw-head)" />
    <g class="node node--muted"><rect x="1" y="78" width="210" height="40" rx="8" /><text x="106" y="98">blind, then strike</text></g>
    <g class="node node--muted"><rect x="265" y="78" width="210" height="40" rx="8" /><text x="370" y="98">old work renamed</text></g>
    <g class="node node--ok"><rect x="529" y="78" width="210" height="40" rx="8" /><text x="634" y="98">Denning: all of it</text></g>
    <path class="edge" d="M634 118V140" marker-end="url(#pulse-iw-head)" />
    <text class="edge-label" x="106" y="140">mid-2000s military</text>
    <text class="edge-label" x="370" y="140">the cynics</text>
    <text class="edge-label" x="634" y="160">hacking, e-war, intelligence,</text>
    <text class="edge-label" x="634" y="180">propaganda</text>
  </svg>
  <figcaption>The broad view, once a minority, turned out to describe what states actually do</figcaption>
</figure>

- **The precursor weapon.** The mainstream view after the Gulf War: use information attacks to blind the enemy just before conventional operations.
- **Rebranding.** Cynics said it was what agencies had always done, renamed to protect budgets after the Cold War.
- **The broad view.** Dorothy Denning (1999) defined it as operations that target or exploit information media to gain an advantage over an adversary. That covers hacking, all of electronic warfare, all intelligence gathering from signals to spies, and propaganda. Edward Waltz, from a defence planning background, framed the goal as **information superiority**: keep your own flow of information going while exploiting or denying the enemy's.

The rest of this section follows the broad view: attacks on control systems and infrastructure, then on elections, then the doctrine that tries to make sense of it all.

> **Key idea:** pulses and beams threaten electronics, but mostly in rich, connected societies, and so do attacks on information in general. Information warfare grew from a way to blind air defences into a name for every operation on an opponent's information, propaganda included.
