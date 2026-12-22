---
title: "Hostile hands"
order: 1
level: metering
summary: "Meters, tachographs, tags and franking machines: devices that must keep working when the person holding them wants them to lie."
topics: ["metering", "threat model", "evidence", "IoT"]
takeaways:
  - "A meter sits in the hands of someone who gains if it lies or fails, so ask which way the holder wants it to err."
  - "The holder can feed false input or just make the device fail; a system that looks unreliable is as good as defeated."
  - "Meters often produce evidence, so design for both tampering with messages and false claims that someone tampered."
  - "Check who the real opponent is: for postage meters it was bribed insiders, not forgers."
  - "IoT baselines: no default passwords, a way to report vulnerabilities, and security updates for a stated support period."
---

## Counting for someone else

Your home is full of things that measure: utility meters, smoke detectors, fitness trackers, connected appliances. Many of them count something you pay for, or something someone else wants to check on you. The idea is old. James Watt licensed his steam engine patents by fitting a sealed counter of engine revolutions; his inspectors read it and billed royalties.

Electronics, cryptography and tamper resistance replaced most mechanical meters and made new uses possible. This section walks through four case studies, each with years of real attack and defence behind it:

| Case study | What it measures | Module |
|---|---|---|
| prepayment and smart meters | gas and electricity bought in advance | [Prepaid tokens]({{ site.baseurl }}{% link _sec/14-02-prepaid-tokens.md %}), [Meters gone wrong]({{ site.baseurl }}{% link _sec/14-03-meters-gone-wrong.md %}) |
| tachographs | truck drivers' speed and working hours | [Tickets & tachographs]({{ site.baseurl }}{% link _sec/14-04-tickets-and-tachographs.md %}), [Digital tachographs]({{ site.baseurl }}{% link _sec/14-05-digital-tachographs.md %}) |
| curfew tags | where an offender or suspect is | [Curfew tags]({{ site.baseurl }}{% link _sec/14-06-curfew-tags.md %}) |
| postage meters | postage paid on letters and parcels | [Postage meters]({{ site.baseurl }}{% link _sec/14-07-postage-meters.md %}) |

## Who wants it to lie

Compared with the bank vault alarm of the Locks & alarms section, where most attacks target the link to the alarm company, a meter sits in the attacker's own hands. The direction of the lie depends on who holds it:

| Device | Holder | Wants it to |
|---|---|---|
| taxi meter | driver | over-count miles and minutes |
| tachograph | truck driver | under-count speed and hours |
| electricity or gas meter | household | miss some of the energy |
| curfew tag | offender | miss an absence |
| postage meter | bulk mailer | print postage nobody paid for |

The holder can feed the device false input, or just make it fail. Recall from the alarms case that a system you can make *look* unreliable is often as good as defeated. Underground markets sell the tools.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="A reading flows from the real world through a sensor and a meter into recorded evidence that a verifier checks. Each stage has its own attack: gaming the rules, fooling the sensor, making the meter fail, forging or replaying records, and bribing the staff who check.">
    <defs><marker id="hh-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M135 30H155" marker-end="url(#hh-head)" />
    <path class="edge" d="M291 30H311" marker-end="url(#hh-head)" />
    <path class="edge" d="M447 30H467" marker-end="url(#hh-head)" />
    <path class="edge" d="M603 30H623" marker-end="url(#hh-head)" />
    <path class="edge" d="M68 110V54" marker-end="url(#hh-head)" />
    <path class="edge" d="M224 110V54" marker-end="url(#hh-head)" />
    <path class="edge" d="M380 110V54" marker-end="url(#hh-head)" />
    <path class="edge" d="M536 110V54" marker-end="url(#hh-head)" />
    <path class="edge" d="M692 110V54" marker-end="url(#hh-head)" />
    <text class="edge-label" x="302" y="88">attacks</text>
    <g class="node node--muted"><rect x="1" y="10" width="134" height="40" rx="8" /><text x="68" y="30">real world</text></g>
    <g class="node node--proc"><rect x="157" y="10" width="134" height="40" rx="8" /><text x="224" y="30">sensor</text></g>
    <g class="node node--proc"><rect x="313" y="10" width="134" height="40" rx="8" /><text x="380" y="30">meter</text></g>
    <g class="node node--proc"><rect x="469" y="10" width="134" height="40" rx="8" /><text x="536" y="30">evidence</text></g>
    <g class="node node--ok"><rect x="625" y="10" width="134" height="40" rx="8" /><text x="692" y="30">verifier</text></g>
    <g class="node node--call"><rect x="1" y="112" width="134" height="40" rx="8" /><text x="68" y="132">game rules</text></g>
    <g class="node node--call"><rect x="157" y="112" width="134" height="40" rx="8" /><text x="224" y="132">fool sensor</text></g>
    <g class="node node--call"><rect x="313" y="112" width="134" height="40" rx="8" /><text x="380" y="132">make it fail</text></g>
    <g class="node node--call"><rect x="469" y="112" width="134" height="40" rx="8" /><text x="536" y="132">forge, replay</text></g>
    <g class="node node--call"><rect x="625" y="112" width="134" height="40" rx="8" /><text x="692" y="132">bribe staff</text></g>
  </svg>
  <figcaption>Every stage between the real world and the verdict is a place to cheat</figcaption>
</figure>

## Evidence and the real threat

Many meters exist to produce **evidence**: a bill, a prosecution, a refund. That adds two attacks: tampering with the messages (replaying an old one, for example), and falsely *claiming* that someone else tampered with them. Design so that both sides can prove what happened.

Also check who the real opponent is. A postage meter that fails is useless to a cheat, who needs his letters delivered. The postal service's big loss was never forged stamps but bulk mailers bribing postal staff to slip whole truckloads in. A system that looks built against outsiders may really be aimed at insiders.

## IoT standards

Many connected devices still ship first and get fixed later (see [Ship, then patch]({{ site.baseurl }}{% link _sec/08-05-ship-then-patch.md %})). Baseline rules now exist:

| Rule set | Status (late 2026) | Core demands |
|---|---|---|
| ETSI EN 303 645 | European standard since 2020 | no universal default passwords, protected keys, software updates, small attack surface, users can delete personal data |
| UK PSTI Act | product rules in force since April 2024 | no default passwords, a way to report vulnerabilities, a stated support period |
| EU Cyber Resilience Act | in force since December 2024; vulnerability reporting from September 2026, full duties from December 2027 | security by design and updates for products with digital elements |

Principles are the easy part. The case studies show what turning them into a working design takes.

> **Key idea:** a meter works in the hands of someone who gains if it lies or fails. Ask who holds it, which way they want it to err, and who checks the evidence, including the insiders.
