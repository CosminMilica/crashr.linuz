---
title: "Curfew tags"
order: 6
level: metering
summary: "Ankle tags for offenders and suspects: false alarms, contractors who are also prosecutors, straps that break, and why GPS is weaker evidence than salesmen claim."
topics: ["electronic monitoring", "GPS", "spoofing", "evidence"]
takeaways:
  - "A tag is evidence, so its error rates, failure modes and owner's incentives must be open to challenge in court."
  - "One contractor supplying tags, running the call centre and bringing breach cases is a conflict of interest."
  - "Straps that fall off and false alarms convicted people until courts let experts test the equipment."
  - "GPS is good on average but weak in the worst case: multipath, poor geometry, jamming and spoofing (meaconing)."
  - "If your business depends on GPS, learn the worst case and when it happens, not only the average."
---

## What tags do

**Curfew tags** are ankle bracelets that monitor offenders and suspects. Britain introduced them in 1999 to cut the prison population: many prisoners are released early under a curfew, typically home from 7pm to 7am, and some offenders get a curfew instead of prison.

| Type | How it works | Used for |
|---|---|---|
| radio (RF) tag | talks to a home unit; an alarm fires if it goes out of range during curfew hours | ordinary curfews |
| GPS tag | reports the wearer's position continuously | exclusion zones (e.g. sex offenders near schools), persistent offenders, terror suspects, domestic violence cases (France) |

In the USA tags are often a condition of bail before trial. The book's economics: two firms dominate, wearers often pay about $10 a day plus a fee up front, and poor defendants fall into debt or go to jail for not paying, though jail costs the public around $100 a day. Judges see tags as free and order them defensively, and acquitted defendants don't get the money back, unlike bail.

> **Note:** update. Monitoring has widened since the book. England and Wales added **alcohol tags** that sense alcohol through the skin (from 2020–21) and GPS tags for people released after theft and burglary sentences (from 2022). In the USA, phone apps with face-recognition check-ins now replace or supplement ankle tags, especially for immigration cases. The same evidence questions apply to all of them.

## Tags in court

The book's author was an expert witness in several British cases from 2013. The pattern:

- **Many false alarms**, some explained (power cuts), many not. The technology looked unreliable and the procedures chaotic.
- **One contractor did everything**: supplied the tags and back end, ran the call centre and the court interface, and brought breach cases itself, with expert evidence from its own subcontractor. When the defence asked for test equipment, specifications and false-alarm statistics, the contractor dropped the case.
- **Straps that break.** Terror suspects under curfew orders were jailed for tampering when their tags fell off after months; when the government would not open the evidence to experts, three were acquitted. In a later case the court had experts wear tags: two broke off in daily life (caught on a radiator, a football game), and a sample from the broken lug turned out to be a plastic prone to fatigue cracks, despite the contractor's claims.
- **Fraud by the contractors.** In 2013 Serco and G4S were found to have billed the government for tagging people who were in prison, abroad, acquitted or dead, since 2005. Both lost the contracts and were later fined tens of millions of pounds.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="The tag reports to a home unit, which reports to a monitoring centre, which raises breach cases that go to court. In the early British cases one contractor supplied the tag, the home unit and the monitoring centre and also brought the breach cases, so only the court was independent.">
    <defs><marker id="ct-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="1" y="6" width="600" height="128" rx="12" />
    <text class="band-label" x="16" y="24">one contractor</text>
    <path class="edge" d="M129 85H151" marker-end="url(#ct-head)" />
    <path class="edge" d="M281 85H303" marker-end="url(#ct-head)" />
    <path class="edge" d="M433 85H455" marker-end="url(#ct-head)" />
    <path class="edge" d="M585 85H627" marker-end="url(#ct-head)" />
    <g class="node node--proc"><rect x="11" y="63" width="118" height="44" rx="8" /><text x="70" y="85">tag</text></g>
    <g class="node node--proc"><rect x="153" y="63" width="128" height="44" rx="8" /><text x="217" y="85">home unit</text></g>
    <g class="node node--call"><rect x="305" y="63" width="128" height="44" rx="8" /><text x="369" y="85">monitoring</text></g>
    <g class="node node--call"><rect x="457" y="63" width="128" height="44" rx="8" /><text x="521" y="85">prosecution</text></g>
    <g class="node node--muted"><rect x="629" y="63" width="130" height="44" rx="8" /><text x="694" y="85">court</text></g>
  </svg>
  <figcaption>When the evidence maker is also the accuser, ask for the specs and the false-alarm rate</figcaption>
</figure>

The lesson is about evidence (see the evidence point in [Hostile hands]({{ site.baseurl }}{% link _sec/14-01-hostile-hands.md %})): a monitoring system used in court must let the other side test it, and must not be run by someone who profits from breaches.

## How good is GPS?

GPS, or more generally **GNSS** (GPS, Galileo, GLONASS, BeiDou), works by satellites broadcasting precise time; a receiver that hears four or more solves for its position and time. Consumer receivers average about 10 m of error, but the tail matters more than the average:

| Error source | What it does |
|---|---|
| ionosphere | delays signals by a varying amount; **augmentation** with reference stations corrects it (aviation gets about 2 m) |
| poor geometry | few satellites bunched together **dilute precision**; in one case the expected error was 45 m, which you can look up for a place and time |
| multipath | a reflection off a building competes with the direct signal; tens of metres off in city streets |
| snap-to-fit | phones and navigators move you onto the nearest road or path |
| jamming | blocks reception, so the device has no fix at all |
| spoofing / **meaconing** | rebroadcasts signals recorded somewhere else, so the receiver believes it is there |

The book's example: a gangster on tag could meacon his tag to stay "at home" while he commits a crime. Better receivers help: professional kit, or signal processing that combines successive fixes to spot multipath and many kinds of jamming. If your business depends on GPS, learn the worst case and when it happens, not only the average.

> **Note:** update. Jamming and spoofing are no longer only for governments. Cheap software radios do it, and since 2023 airliners have been hit by GNSS spoofing on a large scale near conflict zones in the Middle East and around the Baltic. Galileo now offers signal authentication (OSNMA), and new smart tachographs use it, but most tags and phones still trust whatever signal they hear.

## How police use tags

Many burglaries are done by a small group of **prolific offenders**. Tag them, and when a burglary is reported the police can check who was within 100 yards and pick them up. That improves the crime figures. The book notes it may also fill prisons with people who need treatment, and pull attention away from more capable offenders who aren't tagged.

> **Key idea:** a tag is evidence, so its error rates, failure modes and owner's incentives must be open to challenge. GPS is good on average but weak in the worst case, and both jamming and spoofing are now cheap.
