---
title: "Deter and delay"
order: 2
level: locks-and-alarms
summary: "Deter, detect, alarm, delay, respond: designing crime out of places, deciding what to protect, and the timing rule that makes barriers worth their cost."
topics: ["deterrence", "CPTED", "barriers", "delay vs response"]
takeaways:
  - "Physical protection runs on one policy: deter, detect, alarm, delay, respond; a weak step wastes money spent on the rest."
  - "Be dull and hard to find; hidden protection that gets criminals caught, like LoJack, protects your neighbours too."
  - "Design crime out of places: even lighting, overlooked fronts and single exits beat floodlights and barbed wire."
  - "Barriers buy time, not safety: a vault rated 10 minutes fell to a fire crew's angle grinder in about 2."
  - "Delay is worth something only after detection and must outlast the response time, or the alarm just tells you what you lost."
---

## Five steps, one system

Physical protection runs on one policy: **deter, detect, alarm, delay, respond**. Each step has a job, and a weakness in any one wastes money spent on the others.

| Step | Job | Examples |
|---|---|---|
| **deter** | make bad people not try, or try elsewhere | an anonymous building, good sightlines, visible occupancy |
| **detect** | notice a deliberate intruder as early as possible | fence sensors, door contacts, cameras, staff |
| **alarm** | get the news to someone who can act | signalling to an alarm centre (see [Cut the line]({{ site.baseurl }}{% link _sec/13-06-cut-the-line.md %})) |
| **delay** | hold the intruder back after detection | walls, doors, safes, vaults |
| **respond** | arrive and stop the attack in time | guards, police, an armed force on site |

Entry control (metal keys, cards, biometrics) is how authorized people pass the barriers, and operational controls such as dual control hold the whole thing together.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 262" role="img" aria-label="Layered defence: the outer site deters; the perimeter detects and raises the alarm; walls, doors and the vault delay the intruder around the asset. The alarm goes to guards or police, who must reach the inner layers before the delay runs out.">
    <defs><marker id="layers-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="540" height="258" rx="12" /><text x="271" y="20">site: deter</text></g>
    <g class="node node--proc"><rect x="24" y="38" width="494" height="208" rx="10" /><text x="271" y="57">perimeter: detect, alarm</text></g>
    <g class="node node--call"><rect x="48" y="76" width="446" height="158" rx="10" /><text x="271" y="95">walls, doors, vault: delay</text></g>
    <g class="node node--ok"><rect x="171" y="150" width="200" height="44" rx="8" /><text x="271" y="172">the asset</text></g>
    <path class="edge" d="M518 57H679V148" marker-end="url(#layers-head)" />
    <path class="edge" d="M598 172H373" marker-end="url(#layers-head)" />
    <text class="edge-label" x="604" y="49">alarm</text>
    <text class="edge-label" x="679" y="216">must arrive in time</text>
    <g class="node node--proc"><rect x="600" y="150" width="158" height="44" rx="8" /><text x="679" y="172">respond</text></g>
  </svg>
  <figcaption>Each layer has one main job; the response must reach the asset before the delay runs out</figcaption>
</figure>

## Deterrence

The first question is whether you can stop bad people from trying at all.

**Be dull and hard to find.** A nondescript building in the suburbs, or half a floor of an anonymous office block. Then limit how many people know where your important sites are. Many firms now skip the question by moving to cloud providers, which saves physical security costs as well as staff and power, and makes the provider's physical security part of your threat model.

**Location and neighbours matter.** Visible protection can just push crime next door. Hidden protection that gets criminals *caught* protects everyone nearby. Ian Ayres and Steven Levitt studied LoJack, a hidden radio tag that lets police find stolen cars: where many cars had it, thieves and chop shops were caught, and each owner paying about $100 a year gave others about $1,500 a year in reduced car crime. That is a positive externality (see [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %})). Quiet alarms that call the police work the same way for houses.

**Design crime out of places.** Architects and criminologists learned which layouts invite crime:

| Idea | Who | Lesson |
|---|---|---|
| social surveillance | Elizabeth Wood, 1961 | let residents see entrances and shared spaces; what nobody sees is vulnerable |
| defensible space | Oscar Newman, 1972 | small courtyards beat big parks: strangers are noticed and challenged |
| CPTED (crime prevention through environmental design) | Ray Jeffery | offenders differ and are not all rational, so design for a range of them |
| broken windows | Kelling and Coles | fix small damage fast or it invites more; whether New York's crime drop came from this is still argued |
| situational crime prevention | Ronald Clarke | raise effort and risk, cut rewards and provocations, remove excuses; treat each crime (joyriding, getting home, professional car theft) as a separate problem |

CPTED overturned some old habits:

| Old habit | Better |
|---|---|
| bright security floodlights | even lighting: glare leaves pools of shadow to hide in |
| chain-link fence with barbed wire | an active, overlooked public front; it shows someone is in control |
| solid walls everywhere | railings you can see through |
| cameras everywhere | cameras deter mainly where there is a single exit, such as car parks |
| many ways in and out | single exits, so intruders fear being trapped |

Small tricks add up: windows overlooking pavements and car parks, trees in shared areas, low thorny bushes under windows. Clarke's framework is close to what security engineers do online: [Cybercrime economics]({{ site.baseurl }}{% link _sec/08-09-cybercrime-economics.md %}) applies it to the Internet.

## First decide what you protect

Barriers only make sense once you know what they are for. Banks once made life very hard for robbers, until it became clear that a robber can always threaten a customer. By the 1980s the policy was "give him all the cash he can see", and retail followed. After three employees were killed in a botched 1997 robbery, Starbucks moved its safes to the front of the store, in full view of customers, passers-by and CCTV; losses fell and service improved. The same logic leaves car keys by the front door at home: if someone breaks in at night for your car, you don't want a fight.

> **Note:** protect people first. A barrier that turns a theft into a hostage situation has made things worse.

## Barriers buy time

Next decide which perimeters you need, and where. Don't chase rare, exciting threats at the expense of mundane ones: vehicle traps at the front gate don't help if a protester can climb onto the roof of your chip fab, cut a hole and drop in burning newspaper.

Standards bodies (UL in the US, and equivalents elsewhere) rate walls, doors, safes and vaults by **how long they resist an attacker with a given tool set**. The numbers are sobering:

| Barrier | How long it lasts |
|---|---|
| cavity brick wall | under a minute with a sledgehammer |
| front door, whatever its lock | seconds with a battering ram, for police or robbers |
| steering-wheel lock | rated for a man's weight; a scaffolding pole gives the leverage to snap it |
| bank vault rated for 10 minutes | about 2 minutes for a fire crew with a modern angle grinder |
| almost anything | seconds against explosives, minutes against a thermic lance |

So data centres and vaults use reinforced concrete walls, floors and roofs with steel door frames, and even those fall to a team that can work undisturbed. In the 2015 Hatton Garden burglary in London, an elderly gang drilled through a vault's concrete wall over a long holiday weekend and took about £14m. The alarm did reach the monitoring company, but police graded the call as needing no response, and later apologised.

> **Note:** certification assumes yesterday's tools. Ratings for locks, safes and vaults often ignore what thieves and fire crews actually carry now.

## The timing rule

A barrier is worth something only **after** the intruder has been detected. Delay before the first sensor buys nothing, because nobody is coming yet. The rule:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Timeline. The intruder approaches unseen, then is detected at the fence. After detection, the fence, wall and vault door delay him until the asset is gone. In parallel the response needs time to raise and assess the alarm, dispatch and travel. The defence works only if the response time is shorter than the delay after detection.">
    <defs><marker id="timing-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="74" width="760" height="62" rx="10" />
    <text class="band-label" x="16" y="37">Intruder</text>
    <text class="band-label" x="16" y="105">Response</text>
    <g class="node node--muted"><rect x="128" y="17" width="100" height="40" rx="8" /><text x="178" y="37">approach</text></g>
    <g class="node node--call"><rect x="234" y="17" width="86" height="40" rx="8" /><text x="277" y="37">fence</text></g>
    <g class="node node--call"><rect x="324" y="17" width="126" height="40" rx="8" /><text x="387" y="37">wall</text></g>
    <g class="node node--call"><rect x="454" y="17" width="184" height="40" rx="8" /><text x="546" y="37">vault door</text></g>
    <g class="node node--muted"><rect x="644" y="17" width="110" height="40" rx="8" /><text x="699" y="37">escape</text></g>
    <g class="node node--proc"><rect x="234" y="85" width="140" height="40" rx="8" /><text x="304" y="105">alarm, assess</text></g>
    <g class="node node--proc"><rect x="378" y="85" width="218" height="40" rx="8" /><text x="487" y="105">dispatch, travel</text></g>
    <g class="node node--ok"><rect x="604" y="85" width="150" height="40" rx="8" /><text x="679" y="105">arrive</text></g>
    <path class="edge" d="M231 6V194" stroke-dasharray="4 5" />
    <path class="edge" d="M600 74V166" stroke-dasharray="4 5" />
    <path class="edge" d="M641 6V194" stroke-dasharray="4 5" />
    <path class="edge" d="M234 160H596" marker-end="url(#timing-head)" />
    <path class="edge" d="M234 188H637" marker-end="url(#timing-head)" />
    <text class="edge-label" x="415" y="154">response time</text>
    <text class="edge-label" x="435" y="182">delay after detection</text>
    <text class="edge-label" x="180" y="160">detected</text>
  </svg>
  <figcaption>Detect early, then delay longer than the response takes: response time &lt; delay after detection</figcaption>
</figure>

| If ... | then ... |
|---|---|
| detection comes late (at the vault, not the fence) | most of your delay is wasted |
| delay is shorter than the response time | the alarm only tells you what you lost |
| response is slow or uncertain (no guards on site, police busy) | you need more delay, or a nearer response |
| the attacker can make the alarm unreliable | detection and response both fail (see [Sensors & false alarms]({{ site.baseurl }}{% link _sec/13-05-sensors-and-false-alarms.md %})) |

The October 2025 Louvre theft shows the rule from the wrong side. In broad daylight, thieves used a truck-mounted lift to reach an upper-floor window of the Apollo Gallery, cut their way in, smashed two display cases and left with French crown jewels that prosecutors valued at about €88 million, all in roughly seven minutes. A window and some display cases bought minutes; getting a response to the spot took longer.

> **Key idea:** barriers don't stop attackers, they buy time. A barrier is worth its cost only if it sits after the point of detection and holds out longer than the response takes to arrive.
