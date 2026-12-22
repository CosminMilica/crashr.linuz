---
title: "Drones & robocars"
order: 1
level: new-directions
summary: "Why the last chapter looks at fast-moving applications, how cheap sensors made drones and self-driving cars possible, and why other road users, not the technology, are the hard part."
topics: ["drones", "self-driving cars", "Remote ID", "robotaxis"]
takeaways:
  - "Cheap sensing fell about a millionfold in cost, which is why consumer drones and self-driving cars exist."
  - "Remote ID only helps against operators who cooperate; someone who builds their own drone leaves the broadcast out."
  - "Other road users' intentions are the hard part, and AEB tuned to stay quiet is also less sensitive."
  - "The 2018 Uber crash combined switched-off emergency braking and a safety driver who had stopped watching."
  - "Real progress comes from restricting the domain (mapped city, good weather), not from solving general driving."
---

## Why a chapter on new directions

Most of the attacks in this course hit a particular kind of application. A hacked blog adds one more server to a botnet. Other applications lose money, expose private lives, hand over power, or can kill. The final section looks at four of them, because they are where new attack ideas, new protection problems and hard policy fights appear first: **autonomous and remote-piloted vehicles**, **machine learning**, **privacy tools** and **electronic voting**. This module and the next three cover vehicles and machine learning; privacy tools, operational security and voting come later in this section.

What they share is a change of difficulty. Earlier, security engineering was mostly about managing complexity *inside the technology*: the side effects of a protocol or a chip. Here the complexity is in *human society*. A self-driving car is hard because of the people driving the other cars. A machine-learning system is hard because it finds patterns in human behaviour, some of them unwelcome. A voting system is hard because it has to be trusted by the losers. The boundary between what humans do well and what machines do well is the real subject.

## Cheap sensing changes everything

In 1975 a fast-jet inertial navigation set, a head-up display and a satellite navigation receiver each weighed about 20 kg and cost the price of a house. Today your phone has all three, as a chip with MEMS gyros and accelerometers, a GNSS receiver and a maps app. Over four decades the cost fell by roughly a factor of a million and the mass by ten thousand. That is why autopilots now steer small yachts, robot submarines survey the ice and **drones** and **self-driving cars** exist at all.

## Drones

Military unmanned aircraft are old: the V-1 flew on a gyro autopilot, cruise missiles use terrain matching, and unmanned aircraft were used on a large scale from 1982 for reconnaissance and as decoys. The Predator and then the Reaper added hours of loitering and missiles. What is new is the **cheap consumer drone**: a quadcopter controlled from a smartphone appeared in 2010, and low-cost models soon sat in hobby shops.

The security problems follow from "small, cheap, everywhere":

- **Misuse.** Drones carry drugs and phones over prison walls, and insurgents fit them with explosives. The war in Ukraine made improvised attack and reconnaissance drones routine (see [Jam, deceive, exploit]({{ site.baseurl }}{% link _sec/23-01-jam-deceive-exploit.md %}) and [Radar & decoys]({{ site.baseurl }}{% link _sec/23-04-radar-and-decoys.md %}) for the electronic-warfare side, including jamming of their control and navigation links).
- **Airports.** A drone near a runway can halt a whole airport, whatever its operator meant. Brief closures and suspensions at several European airports in autumn 2025, after reported drone sightings, showed how cheap it is to cause disruption and how hard it is to find the operator.
- **Identification.** The classic defence is to make aircraft announce who they are. *Update:* the US FAA's **Remote ID** rule requires most drones to broadcast an identity and position for the authorities to read; operators had to comply from September 2023. It helps against careless or lawful operators and does nothing against someone who builds their own drone and leaves the broadcast out.
- **Counter-drone tools** are a mixed lot: radio detection, radar, jamming (which also harms legitimate users near it), spoofing and capture, and cheaper interceptors. Each has side effects, because radios and airspace are shared.

The same lesson as in [Friend or foe]({{ site.baseurl }}{% link _sec/23-05-friend-or-foe.md %}) applies: identification works for those who cooperate.

## Self-driving cars

The path to the self-driving car began with a US military contest in 2004 (no vehicle finished a 149-mile desert course; in 2005 a Stanford team won), followed by an urban challenge in 2007. Google started its project in 2009, Tesla shipped "Autopilot" as a software update in 2014, and predictions of full autonomy by 2017 or 2018 followed. They were wrong, as hype cycles usually are.

Almost every driver-assistance feature came first: anti-lock brakes, adaptive cruise control, **automatic emergency braking** (AEB) and lane keeping. Combining a dozen of them into one autopilot is hard, because they interact and each needed years of tuning. Roughly, a car runs this pipeline:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="The pipeline of a self-driving car: sensors such as lidar, radar and cameras feed perception, which finds objects, lanes and signs. Prediction guesses what other road users will do next and is marked as the hardest step. Planning chooses a path and speed, and controls steer and brake. If planning is confused, a dashed arrow leads to a human taking over.">
    <defs><marker id="dc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 42H153" marker-end="url(#dc-head)" />
    <path class="edge" d="M283 42H305" marker-end="url(#dc-head)" />
    <path class="edge" d="M435 42H457" marker-end="url(#dc-head)" />
    <path class="edge" d="M587 42H609" marker-end="url(#dc-head)" />
    <path class="edge" d="M522 100V142" stroke-dasharray="6 5" marker-end="url(#dc-head)" />
    <text class="edge-label" x="590" y="126">if confused</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="44" rx="8" /><text x="66" y="42">sensors</text></g>
    <g class="node node--proc"><rect x="153" y="20" width="130" height="44" rx="8" /><text x="218" y="42">perception</text></g>
    <g class="node node--call"><rect x="305" y="20" width="130" height="44" rx="8" /><text x="370" y="42">prediction</text></g>
    <g class="node node--proc"><rect x="457" y="20" width="130" height="44" rx="8" /><text x="522" y="42">planning</text></g>
    <g class="node node--muted"><rect x="609" y="20" width="130" height="44" rx="8" /><text x="674" y="42">controls</text></g>
    <text class="edge-label" x="66" y="86">lidar, radar,</text>
    <text class="edge-label" x="66" y="104">cameras, GNSS</text>
    <text class="edge-label" x="218" y="86">objects, lanes,</text>
    <text class="edge-label" x="218" y="104">signs</text>
    <text class="edge-label" x="370" y="86">what will others</text>
    <text class="edge-label" x="370" y="104">do next?</text>
    <text class="edge-label" x="522" y="86">path and speed</text>
    <text class="edge-label" x="674" y="86">steer, brake</text>
    <g class="node node--ok"><rect x="412" y="144" width="220" height="40" rx="8" /><text x="522" y="164">human takes over</text></g>
  </svg>
  <figcaption>The hard step is prediction: reading the intentions of people, not the geometry of objects</figcaption>
</figure>

### Why it is slower than promised

**Other road users are unpredictable.** A robot can brake faster than you when the car in front stops. It cannot easily read intentions. On a country road, a car ahead indicates a turn and slows; you hold your speed because you know it will be gone by the time you arrive, but an AEB system may see only a closing gap and brake hard. Test results for AEB still vary in both false alarms and stopping, and many systems are tuned to be quiet, which means less sensitive.

The 2018 Uber crash in Arizona that killed a pedestrian pushing a bicycle shows what compromise costs. The investigation found that the vision system flipped between labels for her and that she was not on a crosswalk; the car's factory emergency braking had been switched off to avoid "erratic" behaviour, i.e. false alarms; and the safety driver, who was supposed to catch everything else, was watching a video. People who monitor a system that almost never fails stop paying attention, and a human needs many seconds to take over properly (about eight seconds for airline crews after an autopilot failure).

*Update:* the years since 2020 have shown both progress and limits.

- **Robotaxis exist.** Waymo runs paid driverless services in several US cities, and Chinese companies such as Baidu and Pony.ai run them in several Chinese cities. They work inside mapped areas and under remote monitoring, which fits the book's warning that remote overseers can't feel the road.
- **Failures are public.** In October 2023 California suspended Cruise's driverless permits after a pedestrian, first hit by another car, was dragged by a Cruise vehicle, and regulators accused the company of an incomplete account to them; GM ended its robotaxi programme in December 2024. Trust is part of the safety case.
- **Supervised is not driverless.** Tesla sells "Full Self-Driving (Supervised)", which still needs a driver who is paying attention, and began a small robotaxi pilot in Austin in 2025. The name was a regulatory and legal argument for years.
- **AEB became standard.** The EU requires it in new cars, and the US finalised a rule in 2024 requiring it in new light vehicles by 2029.

> **Note:** the progress on the roads, if you look closely, comes from restricting the *domain* (a mapped city, good weather, low speed), not from solving general driving. The next module turns that into the formal levels.

> **Key idea:** cheap sensors made drones and self-driving cars possible, but the hard part is people: other road users whose intentions a machine can't read, and the human backup who stops paying attention. Expect the first real security and safety problems to appear where the system meets society.
