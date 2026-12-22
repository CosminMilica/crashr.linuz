---
title: "Hitting infrastructure"
order: 7
level: info-warfare
summary: "Why the grid is the prime target, why industrial protocols can't simply be encrypted, how utilities re-perimeterised instead, the record of attacks on control systems from Maroochy to Lviv, and why taking down the Internet hurts the attacker too."
topics: ["control systems", "re-perimeterisation", "black start", "BGP"]
takeaways:
  - "Industrial protocols such as Modbus and DNP3 have no authentication and moved onto IP networks without adding any."
  - "Substation crypto is hard: three vendors, 40-year lifetimes and 4 ms timing, so utilities guard the logical perimeter instead."
  - "Ransomware on the business network now stops physical operations, so map the plant's business dependencies before an incident."
  - "Maroochy, Stuxnet, Industroyer, Triton and FrostyGoop show attackers reaching grids, safety systems and heating."
  - "Mutual dependence restrains attacks on the whole Internet, except from countries that have walled themselves off."
---

## Why the grid comes first

If you want to hurt a modern country, turn off its electricity: almost everything else stops with it. Some reminders of how much a grid failure costs:

- **Auckland, 1998.** Cable failures cut power to the city's business district for about five weeks. Most of the people who worked there had to move or work from home, and most residents moved out.
- **London, 1996.** An IRA plan to blow up transformers at the substations feeding London failed only because a senior member was a British agent. It could have blacked out a large share of the UK economy for months.
- **War.** Bombing power plants and lines has been a standard US tactic from Serbia to Iraq, and slow restoration of power after 2003 helped fuel the Iraqi insurgency.

## Protocols from a private world

Industrial control systems (ICS, often called SCADA) grew up on private wires: fixed LANs inside a plant and leased lines to a control centre. Their protocols, such as **Modbus** and **DNP3**, have no authentication: whoever can send a packet to a sensor can read it, and whoever can reach an actuator can operate it. From the late 1990s utilities moved this traffic onto cheaper IP networks without adding any.

The wake-up call was **Maroochy Shire**, Australia, in 2000: an angry ex-employee of the water company's IT contractor used radio commands to release about 800,000 litres of sewage into parks and rivers. A control-system security research community grew from there.

### Regulation and its side effects

The US started a government programme in 2006, and the grid's standards body, NERC, made its **Critical Infrastructure Protection** (CIP) rules apply to any generator with **black-start** capability: the ability to restart with the grid down. Hydro plants can do it; coal plants usually only with an auxiliary diesel generator. Since regulators would not let security costs into the rates, some coal plants simply **scrapped their diesel generators** to escape the rules, making the grid less resilient. A rule aimed at one risk raised another, through incentives (see [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})).

### Why not just encrypt?

Adding cryptography to substation protocols turned out to be very hard:

| Obstacle | Detail |
|---|---|
| interoperability | there are three main substation vendors, and a prime contractor buys parts from the other two |
| lifetime | substations are built to last about 40 years under maintenance contracts, so change is glacial |
| timing | some protection traffic must arrive within about 4 ms |
| threat model | anyone inside can already press the red button, or wreck a transformer, without touching the network |

So the industry protected the **logical perimeter** instead, just as it protects the physical one with a fence and a building:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="The control centre talks to the substation over a wide-area link that is authenticated and encrypted, ending at a gateway or industrial firewall. Behind it, inside the physical fence, the substation LAN carries fast, unauthenticated traffic to protection relays and breakers.">
    <defs><marker id="infra-perim-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="304" y="4" width="436" height="162" rx="10" />
    <text class="band-label" x="320" y="24">inside the fence</text>
    <path class="edge" d="M171 90H319" marker-end="url(#infra-perim-head)" />
    <path class="edge" d="M471 90H529" marker-end="url(#infra-perim-head)" />
    <text class="edge-label" x="236" y="80">WAN link</text>
    <text class="edge-label" x="236" y="114">authenticated,</text>
    <text class="edge-label" x="236" y="132">encrypted</text>
    <g class="node node--proc"><rect x="1" y="68" width="170" height="44" rx="8" /><text x="86" y="90">control centre</text></g>
    <g class="node node--ok"><rect x="321" y="68" width="150" height="44" rx="8" /><text x="396" y="90">gateway</text></g>
    <g class="node node--muted"><rect x="531" y="68" width="200" height="44" rx="8" /><text x="631" y="90">relays, breakers</text></g>
    <text class="edge-label" x="631" y="136">plain LAN, no auth,</text>
    <text class="edge-label" x="631" y="154">millisecond timing</text>
  </svg>
  <figcaption>Re-perimeterisation: secure the one link out, and let the fence guard the fast, legacy inside</figcaption>
</figure>

Start-ups built the specialist firewalls and gateways for this, and they are now mainstream products in the energy sector. The same pattern appears wherever the inside can't be fixed (see [Routes & names]({{ site.baseurl }}{% link _sec/21-01-routes-and-names.md %})); on a Linux box the building block is the packet filter in [Firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}).

The research also exposed indirect threats, notably smart meters: a remotely commandable off switch in every home, at first without proper authentication (see [Meters gone wrong]({{ site.baseurl }}{% link _sec/14-03-meters-gone-wrong.md %})).

## Finding exposed devices

Researchers built tools to measure the problem. The **Shodan** search engine (2009) indexes devices connected to the Internet; in 2011 it was used to find thousands of vulnerable control systems, and a 2016 scan found about 60,000 vulnerable devices, from substations to building air conditioning. Honeypots that pretend to be such devices showed who scans for them: mostly security companies, but a notable minority from China or from hidden hosts. Watching underground forums, the book's authors saw no sustained, competent criminal interest, so they concluded control-system attacks were mostly the work of states and their proxies.

*Update:* that last point needs a caveat. Criminals still rarely attack control systems directly, but **ransomware on the business network** now stops physical operations regularly:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 130" role="img" aria-label="Colonial Pipeline, 2021: ransomware encrypted the company's business IT systems; with those systems down the company shut the pipeline as a precaution, although the control systems were not hit; the shutdown caused fuel shortages and panic buying on the US East Coast.">
    <defs><marker id="infra-col-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H197" marker-end="url(#infra-col-head)" />
    <path class="edge" d="M369 40H395" marker-end="url(#infra-col-head)" />
    <path class="edge" d="M567 40H593" marker-end="url(#infra-col-head)" />
    <g class="node node--call"><rect x="1" y="18" width="170" height="44" rx="8" /><text x="86" y="40">ransomware</text></g>
    <g class="node node--proc"><rect x="199" y="18" width="170" height="44" rx="8" /><text x="284" y="40">business IT</text></g>
    <g class="node node--call"><rect x="397" y="18" width="170" height="44" rx="8" /><text x="482" y="40">pipeline shut</text></g>
    <g class="node node--muted"><rect x="595" y="18" width="144" height="44" rx="8" /><text x="667" y="40">fuel queues</text></g>
    <text class="edge-label" x="86" y="90">one old VPN account,</text>
    <text class="edge-label" x="86" y="108">no MFA</text>
    <text class="edge-label" x="284" y="90">encrypted;</text>
    <text class="edge-label" x="284" y="108">billing down</text>
    <text class="edge-label" x="482" y="90">a precaution:</text>
    <text class="edge-label" x="482" y="108">control systems fine</text>
    <text class="edge-label" x="667" y="90">US East Coast,</text>
    <text class="edge-label" x="667" y="108">about five days</text>
  </svg>
  <figcaption>Colonial Pipeline, 2021: the plant was never touched, yet it stopped</figcaption>
</figure>

The physical process depends on business systems (billing, scheduling, tracking product), so the business network is part of the control system's real attack surface. Map those dependencies before an incident, not during one (see [The crime economy]({{ site.baseurl }}{% link _sec/02-05-crime-economy.md %})).

## The record of attacks

The burst of research ran alongside states learning what was possible. **Stuxnet**, which damaged Iran's uranium centrifuges in 2008–10, was reportedly built with help from a US national lab that had worked on grid security (see [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})). Russia's 2015 attack on Ukraine's grid is in [China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %}). The book saw it as a warning shot and said there had been no serious attack on power distribution since; that was already not quite true when it was printed. The fuller record:

| Year | Attack | Lesson |
|---|---|---|
| 2000 | Maroochy sewage release | insiders and unauthenticated radio links |
| 2010 | Stuxnet on Iran's enrichment plant | air gaps leak; code can break machines |
| 2015 | Ukraine: 30 substations off, about 230,000 people dark for hours | attackers clicked through the operators' own control screens, then wiped them |
| 2016 | **Industroyer** cuts power to part of Kyiv for about an hour | malware that speaks grid protocols itself |
| 2017 | **Triton** targets the safety system of a Saudi petrochemical plant | even the last line of defence, built to prevent explosions, is a target |
| 2020 | Iran tries to tamper with chlorine levels in Israeli water systems; Israel disrupts an Iranian port a month later | tit-for-tat, detected in time |
| 2022 | **Industroyer2** against Ukraine's grid, stopped by Ukrainian responders; a separate Russian attack that October caused an outage using the grid's own tools | defenders who rehearse win; living off the land works in plants too |
| 2022 | the Viasat satellite attack as Russia invaded Ukraine also cut remote monitoring of about 5,800 wind turbines in Germany | collateral damage crosses borders through shared suppliers |
| 2023 | Iranian-linked hackers deface **Unitronics** controllers at US water utilities | exposed devices with default passwords |
| 2023–24 | US agencies warn that China's **Volt Typhoon** is pre-positioned inside energy, water and transport networks | the aim is the option to disrupt in a crisis, not theft |
| 2024 | **FrostyGoop** sends Modbus commands to heating controllers in Lviv; about 600 apartment blocks lose heat for two days in January | the unauthenticated protocols of 2000 are still out there |

Regulation followed. The EU's **NIS2** directive (national laws from October 2024) covers energy, water, transport and many more sectors (see [Privacy and organisations]({{ site.baseurl }}{% link _sec/08-08-privacy-and-organisations.md %})); the EU **Cyber Resilience Act** (2024) sets security duties for connected products, phased in to 2027; US pipeline operators got binding TSA security directives after Colonial; and the UK banned universal default passwords on consumer connected devices from April 2024.

## Attacking the Internet itself

After Stuxnet, governments everywhere wanted cyber weapons. Prices for exploits rose and grey markets formed to sell researchers' bugs to arms suppliers (see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %})). Attention also turned to the Internet's own infrastructure. Bogus routing announcements have already taken YouTube offline worldwide (Pakistan, 2008) and briefly diverted about 15% of Internet addresses (China Telecom, 2010); see [Routes & names]({{ site.baseurl }}{% link _sec/21-01-routes-and-names.md %}). Taking down a developed country's Internet for a few days would cause chaos.

What restrains capable states is **mutual dependence**: most countries' online services are global, so an attacker who breaks the Internet breaks its own economy too. The exceptions are the countries that have walled themselves off:

| Country | Position |
|---|---|
| China | Great Firewall and local champions instead of US platforms (see [Filtering]({{ site.baseurl }}{% link _sec/21-06-filtering.md %})): largely insulated |
| North Korea | barely connected at all |
| Russia | a 2019 "sovereign Internet" law requires networks that can run cut off from the world; Russian services are far more entangled with Western infrastructure, so it is harder |

A country that could disconnect safely could disrupt everyone else with less fear of the backlash.

*Update:* Russia has moved further down that road. Since 2022 it has blocked major Western social networks, slowed YouTube from 2024, filtered traffic centrally with equipment installed at every large ISP, and regularly shut down mobile Internet in its regions. Meanwhile the physical layer became a target: several Baltic Sea power and data cables and a gas pipeline were damaged by ships dragging anchors in 2023–24, which led NATO to start patrols there in 2025, and cables in the Red Sea were cut in 2024 after a ship crippled in a missile attack dragged its anchor. And in July 2024 a faulty CrowdStrike security update crashed about 8.5 million Windows machines, grounding flights and disrupting hospitals: no attacker was needed to show how much rides on one common dependency (see [Redundancy & DDoS]({{ site.baseurl }}{% link _sec/07-04-redundancy-and-ddos.md %})).

> **Key idea:** control systems were built for private networks and can't be retrofitted with crypto, so utilities guard the perimeter and the business systems the plant depends on. States have shown they can switch off grids and heating; what restrains attacks on the Internet as a whole is that most attackers depend on it too.
