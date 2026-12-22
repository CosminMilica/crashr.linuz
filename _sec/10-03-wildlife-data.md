---
title: "Wildlife data"
order: 3
level: boundaries
summary: "Protecting the location of endangered animals and plants: why aggregated data is more sensitive than raw sightings, and how peer transparency deters insiders."
topics: ["poaching", "location privacy", "aggregation", "peer audit"]
takeaways:
  - "Wildlife defenders are a loose coalition with no central clearance authority, facing poachers, organised crime and insiders."
  - "Citizen-science photos and geotags leak where rare animals are, so protection is set per species and place."
  - "Aggregates and trained models are the crown jewels: the more abstract the data, the more sensitive it can be."
  - "The goal is to give criminals no actionable intelligence, such as a species at a place and time."
  - "Without a security bureaucracy, make access visible to peers so mission loyalty and local auditability deter insiders."
---

## The threat

People who protect wildlife face a full intelligence-style threat model:

| Opponent | Capability |
|---|---|
| small-scale poachers | hunting for bushmeat; local knowledge |
| organised crime | industrial harvesting of ivory, rhino horn, tiger parts; money, weapons, bribes |
| corrupt officials, up to heads of government | weaken environmental law or protect gangs |
| insiders | the best poacher is often a former ranger |

Mobile phones made it worse: as masts went up in poorer countries, poaching rose. The difference from national security is on the defending side. Defenders are a **loose coalition** of NGOs, park rangers and police, often in mutually suspicious countries (snow leopards cross India, Pakistan, China, Nepal and Tajikistan). Nobody runs clearances or counterintelligence for all of them.

## Citizen science leaks locations

Platforms such as **Wildbook** use image recognition to identify individual animals (zebras, giraffes, elephants by their markings) from tourist photos, camera traps and drones, then link sightings into movement histories. Great for ecology, and dangerous:

- In 2015 two collectors were caught in a Namibian reserve with rare succulents and had about 2,000 more in their hotel; they had found specimens through botanists' mailing lists, social networks and a citizen-science site.
- Tourists post geotagged photos of rhinos despite warnings, often because they don't know how to switch tagging off.

What to protect depends on the species and the place:

| Case | Threat | Policy |
|---|---|---|
| rare plants | collectors dig them up | never reveal the location of even one specimen |
| Coahuilan box tortoises | sold as "captive-bred" pets with false papers | the opposite: a **public** photo database of every wild tortoise, so wildlife officers can check shipments |
| snow leopards | a few hundred per country | share camera-trap data across sites in three countries without handing it to poachers |
| rhinos | armed poaching gangs | Namibia wants geotagged photos stopped; in Kenya, where rhinos have armed guards, it matters less |

## Aggregates are the crown jewels

Linking sightings into movement models quickly produces outputs like "this waterhole has lots of leopards" or "whales breed off this island". Unlike human privacy, **the more abstract the data, the more sensitive** it often is. A trained model holds the "lore" a ranger learns in ten years, and that ranger is exactly who makes the best poacher. Sensitivity also spreads sideways: protecting snow leopard data achieves little if a poacher can track the mountain goats they eat.

The same effect hits people: in 2018 the fitness app Strava's global heatmap, built from users' runs, outlined patrol routes inside military bases.

The protection goal is: **give criminals no actionable intelligence**, such as "an animal of species A is likely at place X at time T". So access rules are set separately, and tunable per species and place, for three kinds of output:

1. recent geotagged photos
2. predictive models
3. photo collections (volumetric: a few photos are fine, the whole set is not)

Big biodiversity platforms now do some of this by default: iNaturalist, for example, automatically blurs the coordinates of threatened species shown to the public, and the global biodiversity database GBIF publishes guidance for generalising sensitive locations.

## Who gets what

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Level 0: core platform team</span><span class="stack-mode">trusted</span></div>
    <ul><li>Maintains the software</li><li>Operational access to almost everything</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Level 1: admins</span><span class="stack-mode">hopefully not in league with poachers</span></div>
    <ul><li>About 20 per species</li><li>Delegated admins per conservancy or reserve</li><li>Enrol level 2 staff, set up data sharing with other conservancies</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Level 2: conservancy staff</span><span class="stack-mode">a few careless or disloyal</span></div>
    <ul><li>Hundreds of people</li><li>Collect and contribute data</li><li>See data for their species or site</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Level 3: citizen scientists</span><span class="stack-mode">assume poachers among them</span></div>
    <ul><li>Thousands of contributors</li><li>Rewarded with non-sensitive outputs only</li></ul>
  </div>
  <figcaption>Four access levels, each with its own threat assumption</figcaption>
</figure>

## Deterring the insider

The main insider risk is conservancy staff tempted to defect. In weak states, the threat of prison feels remote, and a small conservancy with ten or twenty low-paid staff can't afford a security officer watching everyone. The strongest deterrent left is **peer pressure**: loyalty to colleagues and a sense of mission. So the design supports it with **local public auditability**, in two dimensions:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="Members of the rhino group and of the Serengeti group may both read Serengeti rhino data. Every read is written to an access log, and the log is visible to both groups.">
    <defs><marker id="wild-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40H253" marker-end="url(#wild-head)" />
    <path class="edge" d="M599 40H507" marker-end="url(#wild-head)" />
    <path class="edge" d="M380 60V108" marker-end="url(#wild-head)" />
    <path class="edge" d="M290 130H81V62" marker-end="url(#wild-head)" />
    <path class="edge" d="M470 130H679V62" marker-end="url(#wild-head)" />
    <text class="edge-label" x="207" y="30">may read</text>
    <text class="edge-label" x="553" y="30">may read</text>
    <text class="edge-label" x="430" y="89">every read</text>
    <text class="edge-label" x="185" y="122">visible to</text>
    <text class="edge-label" x="575" y="122">visible to</text>
    <g class="node node--proc"><rect x="1" y="20" width="160" height="40" rx="8" /><text x="81" y="40">rhino group</text></g>
    <g class="node node--call"><rect x="255" y="20" width="250" height="40" rx="8" /><text x="380" y="40">Serengeti rhino data</text></g>
    <g class="node node--proc"><rect x="599" y="20" width="160" height="40" rx="8" /><text x="679" y="40">Serengeti group</text></g>
    <g class="node node--ok"><rect x="290" y="110" width="180" height="40" rx="8" /><text x="380" y="130">access log</text></g>
  </svg>
  <figcaption>Everyone who may read a record also sees who else read it, and shares the duty to notice</figcaption>
</figure>

- Every staff member belongs to at least one **species** group and one **place** group.
- You see Serengeti rhino data if you work in the Serengeti or are a rhino expert.
- Either way you see who else has looked at it, so you share first-line responsibility for spotting a colleague who suddenly pulls lots of rhino records.
- Admins' relevant actions (enrolling staff, peering with other conservancies) are visible to level 2 colleagues too.

Analytics that raise an alarm are easy; the hard part is getting people to pay attention and act. The book presents this design as an experiment still to be proven in the field.

> **Key idea:** with wildlife, aggregated data and trained models are more dangerous than single sightings, so control them per species, place and volume. Where there is no central security bureaucracy, make access visible to the peers who share the mission and let their vigilance deter insiders.
