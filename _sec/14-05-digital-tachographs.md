---
title: "Digital tachographs"
order: 5
level: metering
summary: "Europe's smartcard tachographs: why going digital didn't stop fraud, powerful workshop cards, the encrypted sensor that a gearbox simulator still fools, and the smart tachograph."
topics: ["digital tachograph", "sensor defeat", "resurrecting duckling", "smart tachograph"]
takeaways:
  - "Going digital did nothing about procedural fraud, so fraud moved rather than ended."
  - "Enforcement that worked was legal and organisational: cross-checks, audits, extraterritoriality and roadside fines."
  - "Digital signatures reached courts as hex strings, so police fell back on chain of custody."
  - "The resurrecting duckling lets a vehicle unit imprint on one sensor, and a workshop card resets it with a log entry."
  - "Encrypting the sensor wire does not stop a gearbox simulator's authenticated lie; add an independent motion signal."
---

## Enforcement differs by country

Countries fought tachograph fraud in their own ways: Britain with roadside checks and by tailing suspect trucks, the Netherlands by auditing firms' records, Italy by using motorway toll times to prosecute drivers whose average speed was too high. Drivers **arbitrage** between regimes: keep the papers in a French depot where Dutch inspectors can't reach them, or skip a British court summons months later from abroad.

## The digital system

The EU replaced paper charts with smartcards. Digital units became compulsory in new trucks from 2006, and with trucks lasting about ten years the change took far longer than one truck's life.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 210" role="img" aria-label="The vehicle unit in the middle keeps about a year of records. A driver card records the driver's own activity. A company card lets the operator download data. A workshop card calibrates the unit and pairs it with a sensor. A control card lets police and inspectors read it out.">
    <defs><marker id="dt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 40H260V92H288" marker-end="url(#dt-head)" />
    <path class="edge" d="M201 170H260V118H288" marker-end="url(#dt-head)" />
    <path class="edge" d="M559 40H500V92H472" marker-end="url(#dt-head)" />
    <path class="edge" d="M559 170H500V118H472" marker-end="url(#dt-head)" />
    <g class="node node--proc"><rect x="1" y="18" width="200" height="44" rx="8" /><text x="101" y="40">driver card</text></g>
    <g class="node node--muted"><rect x="1" y="148" width="200" height="44" rx="8" /><text x="101" y="170">company card</text></g>
    <g class="node node--call"><rect x="559" y="18" width="200" height="44" rx="8" /><text x="659" y="40">workshop card</text></g>
    <g class="node node--call"><rect x="559" y="148" width="200" height="44" rx="8" /><text x="659" y="170">control card</text></g>
    <g class="node node--ok"><rect x="290" y="80" width="180" height="50" rx="8" /><text x="380" y="105">vehicle unit</text></g>
    <text class="edge-label" x="101" y="84">own records</text>
    <text class="edge-label" x="101" y="136">downloads</text>
    <text class="edge-label" x="659" y="84">calibrates, re-pairs</text>
    <text class="edge-label" x="659" y="136">roadside readout</text>
  </svg>
  <figcaption>Four kinds of card; the amber ones can change or read everything</figcaption>
</figure>

The main objection, raised before launch: **70% of fraud was procedural**, and digital tachographs do nothing about it. Ghosting even got easier: during the long changeover a firm could run one digital truck and one analogue one, giving each driver one card and one chart that can't be mixed up. Fleets went digital faster than required, which suggested they found the new units easier to fiddle.

The second objection: less detail. Germany wanted the driver card to be a memory card holding full records; France, lobbied by its smartcard industry, won a smartcard with little memory and only a few alarm events.

## What helped and what didn't

Enforcement moved from the device to systems around it:

| Measure | Where | Effect |
|---|---|---|
| fleet management systems reconciling tachograph, fuel, delivery and payroll data | Germany, UK | management data for firms, surveillance data for police |
| truck road pricing | Germany | another independent record of where trucks went |
| sampling logged journeys against number plate cameras (ANPR) | UK | discrepancies trigger closer audits |
| extraterritoriality | EU | a driver stopped in Germany must show his last week's records from Italy too |
| roadside fines for past offences (2018) | UK | foreign drivers can't just skip court; fines rose almost tenfold |

The fixes that worked were mostly legal and organisational, not technical. Officials' view is that unrealistic journeys are spotted as before, but digital defeat devices are harder to find. The book's verdict: going digital didn't make things better.

## New problems

- **Signatures in court.** Tachographs put digital signatures before judges in large numbers for the first time, as hex strings on printed slips, with no approved way to verify them. Police fell back on chain of custody: image the firm's disk, seal copies in evidence bags, log every step.
- **Extra cards.** Holding two driver cards is illegal but common: borrowed from occasional drivers, or issued in two countries under slightly different names. The EU's TACHOnet register of cards is meant to catch duplicates.
- **Card destruction.** Feed a card 24 volts and it dies; the driver may then drive for 15 days while a replacement comes. About 1% of cards die naturally, so this is hard to prosecute.
- **Lost nuance.** An inspector could "feel" a wrong paper chart and trace a route from its speed curve; the digital record mostly says infringed or not.
- **Powerful cards.** A workshop card can wind a unit's clock back and make the intervening days unreadable. Britain vets mechanics, but convictions hit companies, and their owners open new ones behind nominee directors.

## Encrypted pulses and the duckling

To beat interruptors, the EU required the gearbox sensor to **encrypt its pulse train** to the vehicle unit. The hard part was the keys: a garage hotline would be abused, as such lines had been for stolen car radio PINs.

The answer was the **resurrecting duckling** from [Key distribution]({{ site.baseurl }}{% link _sec/04-05-key-distribution.md %}): a new vehicle unit imprints on the first sensor that sends it a key at power-up and stays loyal to it. To fit a new sensor, a workshop card "kills" the unit's key store so it can imprint again, and every resurrection is logged. (In one product the log code for re-keying matched the code for a power cut, which undid the point.)

## Fooling the sensor

The interruptor makers answered with a **gearbox simulator**: the driver moves the genuine sensor into a box of electromagnets that mimics a gearbox, and a second sensor feeds the box from the real gearbox. On command the box passes pulses, drops them or thins them out. The vehicle unit receives a perfectly encrypted, perfectly authenticated lie.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="The real gearbox drives a second sensor that feeds a simulator. The simulator passes, drops or thins the pulses and drives the genuine paired sensor, which encrypts them correctly for the vehicle unit. The vehicle unit records a lie that passes every cryptographic check.">
    <defs><marker id="gs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 45H195" marker-end="url(#gs-head)" />
    <path class="edge" d="M329 45H413" marker-end="url(#gs-head)" />
    <path class="edge" d="M547 45H627" marker-end="url(#gs-head)" />
    <text class="edge-label" x="153" y="35">pulses</text>
    <text class="edge-label" x="371" y="35">edited</text>
    <text class="edge-label" x="587" y="35">encrypted</text>
    <g class="node node--muted"><rect x="1" y="23" width="110" height="44" rx="8" /><text x="56" y="45">gearbox</text></g>
    <g class="node node--call"><rect x="197" y="23" width="132" height="44" rx="8" /><text x="263" y="45">simulator</text></g>
    <g class="node node--proc"><rect x="415" y="23" width="132" height="44" rx="8" /><text x="481" y="45">real sensor</text></g>
    <g class="node node--proc"><rect x="629" y="23" width="130" height="44" rx="8" /><text x="694" y="45">vehicle unit</text></g>
    <text class="edge-label" x="263" y="90">pass / drop / thin</text>
    <text class="edge-label" x="380" y="120">crypto protects the wire, not the measurement</text>
  </svg>
  <figcaption>The attack moves to the far side of the sensor, where the crypto can't see</figcaption>
</figure>

Secure sensing is harder than secure communication. The EU responded in 2009 by banning any device that manipulates data before encryption, and from 2012 by requiring a **second, independent motion signal** to cross-check the gearbox sensor.

## Smart tachographs

The **smart tachograph**, required in trucks first registered from 15 June 2019, adds stronger security, satellite positions at the start and end of the day and every few hours of driving, and a short-range radio link so roadside officers can screen a moving truck. It still stops short of a full GPS track, which privacy law in some countries would resist.

> **Note:** update. **Smart tachograph version 2** has been required in newly registered trucks since 21 August 2023. It also records border crossings and loading and unloading, and checks that satellite positions are genuine using Galileo's signal authentication (OSNMA), a response to cheap GNSS jamming and spoofing. Trucks in international transport had to retrofit it: those with analogue or first-generation digital units by the end of 2024, those with version 1 by August 2025. Vans over 2.5 tonnes in international transport need one from July 2026, and roadside checks now cover the current day plus the previous 56 days.

> **Key idea:** going digital moved the fraud rather than ending it. Encryption protects the wire, not the measurement, and powerful service cards are a target. Enforcement worked through laws, audits and independent cross-checks.
