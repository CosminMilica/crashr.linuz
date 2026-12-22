---
title: "Levels & hacking"
order: 2
level: new-directions
summary: "The five levels of driving automation and why the handover between machine and human is the weak point, then how connected cars are attacked: the CAN bus, fleet servers, fooled sensors and the legal rules now required."
topics: ["SAE levels", "CAN bus", "UN R155", "adversarial sensors"]
takeaways:
  - "For each automation level ask who monitors the road and who is the fallback; Level 2 plus an inattentive driver is a bad Level 3."
  - "Safety gains are eaten by the risk thermostat, easy-driving affordances and names like autopilot."
  - "The CAN bus trusts every node, so split the car into buses behind gateways and authenticate critical messages."
  - "Attacks reach the fleet: back-end servers and cloud inputs matter as much as the car itself."
  - "Liability flips from driver negligence to product liability when the computer drives, so makers blur who is driving."
---

## Who is watching the road?

The engineering body SAE sorts driving automation into levels. The book lists five; the standard also has a level 0 for no automation. The useful question at each level is **who monitors the road, and who is the fallback**:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Levels 1 and 2: assistance</span><span class="stack-mode">human monitors</span></div>
    <ul><li>software steers or sets speed (level 2: both)</li><li>the driver must watch, and take over at zero notice</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Level 3: conditional</span><span class="stack-mode">machine monitors, human is backup</span></div>
    <ul><li>the car drives and watches in set conditions</li><li>it asks the human to take over when it gets confused</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Level 4: high</span><span class="stack-mode">machine monitors, no human needed</span></div>
    <ul><li>in a limited area or weather, if confused it stops safely</li><li>often a remote operator helps</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Level 5: full</span><span class="stack-mode">everywhere, any conditions</span></div>
    <ul><li>everything a human driver can do</li><li>nobody sells this</li></ul>
  </div>
  <figcaption>Each step down hands more of the watching to the machine; the dangerous zone is the handover at levels 2 and 3</figcaption>
</figure>

| Level | Examples today |
|---|---|
| 2 | Tesla "Autopilot" and supervised "FSD", GM Super Cruise, Ford BlueCruise, many lane-centring plus adaptive-cruise packages |
| 3 | Mercedes Drive Pilot: approved in Germany from 2021 and in Nevada and California from 2023, for slow motorway traffic in good conditions; Mercedes has said it accepts responsibility while the system is engaged |
| 4 | robotaxis such as Waymo and the Chinese services, inside mapped areas |
| 5 | none |

The book's point holds: a Level 2 car plus an inattentive driver behaves like a bad Level 3. Insurers disliked the word "autopilot" because it makes owners treat a Level 2 car like Level 4. And a **remote** operator at Level 4 can't replace the person in the seat: no road noise, no peripheral vision and no feel for the optical flow that makes driving (or landing a plane) safe to judge.

## Why full automation is stuck

Level 5 would need something close to general intelligence, because driving is partly *social*:

- Narrow streets with cars parked on both sides involve negotiation by wave, nod and eye contact. Systems that can't do this wait for a bigger gap than a human would and annoy everyone behind.
- Judgment calls: may I double-park for thirty seconds, can I read a police officer's hand signal, how do I handle eight students carrying a bed?
- Bad weather, road works (old lines still visible), unusual roundabouts and rough surfaces defeat many lane-keeping systems.

Meanwhile the car gathers data: Tesla runs a "shadow mode" that records where its predictions differ from what the human did, which gives it huge amounts of training data.

**Why assistance doesn't deliver all the safety it could.** Falling asleep causes a large share of serious crashes, so a system that keeps you in lane and stops at the roadside should save lives. Three effects work against it:

| Effect | Meaning |
|---|---|
| **risk thermostat** | people take back the safety they were given: a safer-feeling car is driven faster or with less care |
| **affordances** | an interface that makes driving easy invites relaxing; the design teaches the driver what to do |
| **marketing** | names such as "autopilot" suggest you can nap, which is not what an aircraft autopilot allows either |

The independent evidence on whether such systems cut crashes has also been argued over, mostly because the makers hold the data. That is an incentive problem like those in the Economics section.

## How to hack a car

Vehicle security became a specialist field around 2005. Milestones:

| Year | What happened | Lesson |
|---|---|---|
| about 2008 | engine tuning by changing the engine controller's software | software switches decide power, so people hack them |
| 2010 | researchers took over a Ford's brakes and locks after compromising the radio | the internal bus trusts every node |
| 2015 | researchers drove a Jeep off the road over its mobile link; Chrysler recalled 1.4 million vehicles | remote attack at scale is real |
| 2020 | a hacker was reported to have reached the server that controls Tesla's fleet | the cloud is part of the car |

The attackers are a varied crowd: tuning hobbyists, independent garages, farmers repairing tractors, safety researchers, intelligence agencies, and above all thieves. Theft is still the main threat; relay attacks on keyless entry are covered in [Relays]({{ site.baseurl }}{% link _sec/04-03-relays.md %}). Thieves have also been reported to plug a device into wiring reachable from outside the car and inject messages to the internal bus so it believes a valid key is present.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="Attack paths into a car. Four entry points on the left: the mobile link, the key fob, the app and cloud, and the OBD-II diagnostic port. They lead into the infotainment unit, then pivot to the gateway, then over the CAN bus to the powertrain bus that controls steering and brakes. A dashed note says that a gateway that filters messages is the main defence.">
    <defs><marker id="hk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 28L225 94" marker-end="url(#hk-head)" />
    <path class="edge" d="M141 76L225 100" marker-end="url(#hk-head)" />
    <path class="edge" d="M141 124L225 106" marker-end="url(#hk-head)" />
    <path class="edge" d="M141 172L225 112" marker-end="url(#hk-head)" />
    <path class="edge" d="M375 103H425" marker-end="url(#hk-head)" />
    <path class="edge" d="M525 103H575" marker-end="url(#hk-head)" />
    <text class="edge-label" x="400" y="90">pivot</text>
    <text class="edge-label" x="550" y="90">CAN</text>
    <g class="node node--muted"><rect x="1" y="10" width="140" height="36" rx="8" /><text x="71" y="28">mobile link</text></g>
    <g class="node node--muted"><rect x="1" y="58" width="140" height="36" rx="8" /><text x="71" y="76">key fob</text></g>
    <g class="node node--muted"><rect x="1" y="106" width="140" height="36" rx="8" /><text x="71" y="124">app / cloud</text></g>
    <g class="node node--muted"><rect x="1" y="154" width="140" height="36" rx="8" /><text x="71" y="172">OBD-II port</text></g>
    <g class="node node--proc"><rect x="225" y="81" width="150" height="44" rx="8" /><text x="300" y="103">infotainment</text></g>
    <g class="node node--call"><rect x="425" y="81" width="100" height="44" rx="8" /><text x="475" y="103">gateway</text></g>
    <g class="node node--proc"><rect x="575" y="81" width="184" height="44" rx="8" /><text x="667" y="103">powertrain bus</text></g>
    <text class="edge-label" x="667" y="150">steering, brakes,</text>
    <text class="edge-label" x="667" y="168">engine</text>
    <text class="edge-label" x="475" y="150">filters traffic</text>
  </svg>
  <figcaption>Attackers enter through the weakest outside link and pivot toward the bus that moves the car</figcaption>
</figure>

### Inside the car

The **CAN bus** that links the 50 to 100 control units in a car trusts every node. A subverted node can send forged messages, or talk non-stop (the book's "blethering idiot") and make the bus unusable. On the powertrain bus that means a car with no power-assisted brakes or steering at speed. The defence is the usual one from [Sideways walls]({{ site.baseurl }}{% link _sec/10-01-sideways-walls.md %}): split the car into buses and put a **gateway** between them that passes only the messages each side needs. Add authentication of critical messages, secure boot and signed updates.

The worst case the book worries about is a state or activist group causing thousands of simultaneous crashes. That makes bugs in cars *unacceptable* to leave unpatched, but patching is costly: dozens of units from many suppliers must still work together after each change. *Update:* **over-the-air updates** are now common and let makers patch at scale (they also add a new path to attack). Regulation caught up: the UN rules **R155** (a cybersecurity management system for the whole life of the vehicle) and **R156** (secure software updates), together with the industry standard ISO/SAE 21434, have applied to new vehicle types in the EU and several other countries since 2022 and to all new vehicles since mid-2024.

### Outside the car

The target is often the fleet, not the vehicle:

- **Back-end servers.** One fleet server could in principle send every car anywhere, which the Tesla remark about "send them all to Rhode Island" half-joked at.
- **Cloud inputs.** In 2020 an artist pulled a handcart with 99 phones round Berlin and made a map service show a traffic jam. Cars that route on crowd data inherit this weakness.
- **Fooled sensors.** Models for object detection can be fooled by crafted road markings, stickers or projected images, and lidar and radar can be jammed or spoofed in the lab; see [Attacks on ML]({{ site.baseurl }}{% link _sec/25-03-ml-attacks.md %}). Defence: fuse several different sensors so that no one of them is trusted alone.
- **Plain behaviour.** If cars always stop for pedestrians, some pedestrians will walk out at will, as they already do in some countries. Machine politeness invites exploitation.
- **Labour.** If automation lets firms claim drivers need fewer rest breaks, the result may be longer hours for the same pay, and resentment, which can turn to sabotage.

### Society and law

Robotaxis raise **safeguarding** questions: a taxi driver is vetted, so how do you protect a child alone in a car with no driver? And **liability** flips: when a person drives, each crash is a question of driver negligence; when the computer drives, it is product liability and the maker pays. That gives makers an incentive to blur who is "driving" and to count crashes in their own favour.

> **Key idea:** automation is safest when it is clear who is watching, and most dangerous at the handover. Car hacking follows the old pattern: reach a weak outside link, pivot over a bus that trusts everyone, and in the fleet, attack the server. Segment the car, authenticate messages, patch over the air, and never trust a single sensor.
