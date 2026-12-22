---
title: "Radar & decoys"
order: 4
level: info-warfare
summary: "Sensors that find and track targets: how radars gate on range and speed, chaff, decoys and stealth, the ladder of jamming and counter-jamming, pulse compression, monopulse, passive radar, cognitive radar, infrared, and why fusing sensors is harder than it looks."
topics: ["radar", "chaff", "deception jamming", "sensor fusion"]
takeaways:
  - "Radar uses range and velocity gates as filters, and every filter is an assumption an opponent can exploit."
  - "Chaff and flares are slow, so Doppler or speed filters separate them; stealth shrinks the radar cross-section instead."
  - "Range gate pull-off captures the tracker with a stronger fake echo, then walks it away from the real target."
  - "Each countermeasure provokes a counter-countermeasure, such as PRF jitter and leading-edge tracking."
  - "Fusing sensors trades errors: needing either to fire gives false alarms, needing both lets one jammed sensor blind you."
---

## Sensors and seekers

Finding targets and guiding weapons to them is where jamming and deception are most highly developed. Three sensors dominate:

- **Sonar**, first deployed in World War 1, still rules under the sea.
- **Radar**, invented in 1904 to stop ships colliding, came of age in the 1930s and was used by every major power in World War 2. It finds ships, planes and vehicles.
- **Infrared** finds hot engines and exhausts.

Radar's attack and defence techniques are the most developed, and they often carry over to the other sensors and to communications, so this module is mostly about radar.

## How a radar looks

Radars come in many kinds: search, fire control, terrain following, counter-battery, weather. Their signals differ to suit the job. Low radio frequencies and a low **pulse repetition frequency** (PRF) suit search; high frequencies and a high PRF suit tracking. Early search radars spun an antenna; old fire-control radars used **conical scan**, circling the beam around the target and steering by the change in echo strength. Modern radars steer their beams electronically from many antenna elements, but tracking loops are still central.

Two ideas matter most, because most deception attacks aim at them:

| Term | What it does | Why |
|---|---|---|
| **Range gate** | only looks at echoes from a window of distances | a radar that had to wait for echoes from 100 miles away could only send pulses slowly, which hurts tracking |
| **Doppler** | measures a target's speed from the frequency shift of its echo | separates moving targets from **clutter**, the echoes off the ground |
| **Velocity gate** | only looks at targets closing or opening within a band of speeds | ignores clutter and irrelevant objects |

Your car has one. Adaptive cruise control uses a radar gated to ignore vehicles closing too fast (oncoming traffic) and vehicles too near or too far; the book notes that a car cutting in very close may not be noticed at all. Gates are filters, and every filter is an assumption an opponent can exploit.

*Update:* small drones exploit exactly these assumptions. They are small, slow and low, so radars built to gate out birds, clutter and slow objects tend to miss them. Counter-drone systems add sensors that pick up the drones' control radio, plus acoustic and optical sensors.

## Passive countermeasures

| Countermeasure | Idea | Counter |
|---|---|---|
| **Chaff** | clouds of thin metal foil strips cut to half the radar's wavelength give false echoes; by the end of World War 2 the Allies dropped about 2,000 tons a day | Doppler: chaff almost stops in the air, so it separates from moving targets |
| **Decoys** | reflectors, or small active repeaters that return the radar signal; one vehicle can decoy for a more valuable one; emitters lure weapons that home on radio; **flares** lure heat-seekers | better signal processing (below) |
| **Stealth** | reduce the **radar cross-section** (RCS) so the target is seen only at short range | the defender must buy many more radars and place them closer together; passive radar (below) |

Stealth is more than "very expensive black paint". RCS depends on the angle you are seen from, so the F-117's flight computer kept presenting its smallest aspect to known radars, and its pilots nicknamed it the "wobbly goblin".

## Active countermeasures

At one end is brute force. **Noise** or **barrage jamming** floods the radar's frequencies; swept and pulsed jammers move through them. These are easy to spot: a **guard band receiver** listening next to the working frequency blanks the radar when it hears jamming. Radars can jam too, sending spurious signals from an extra antenna to hide the real ones.

At the other end is the hard kill: **anti-radiation missiles** that home on a radar's emissions. Radars defend themselves with decoy transmitters, by switching on and off, or by not transmitting at all (passive radar, below).

In between lies **deception jamming**, which most self-protection jammers use. The aim is to deny the attacker range and bearing:

- **Inverse gain jamming** exploits the radar antenna's imperfect directionality: shaped right, the jamming seems to come from all around, so instead of a blip the operator sees a ring. It worked well against conical-scan radars.
- **Retransmission**: send the radar's own pulse back with a deliberate change of delay or frequency. A **transponder** does this crudely; a coherent **repeater** reproduces the exact waveform. Modern jammers store the received waveform in **digital radio frequency memory** (DRFM) and manipulate it digitally.

### The measure and countermeasure ladder

Each trick provokes an answer, and each answer another trick. The book's classic example is the fight over the range gate:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 322" role="img" aria-label="A ladder of measures and countermeasures between a radar and a jammer. The radar locks on to the target. The jammer sends stronger fake pulses that capture the range gate and drag it away from the target. The radar jitters its pulse timing at random. The jammer can then only follow, so its fakes can only appear farther away than the target. The radar tracks only the leading edge of the first echo. The jammer answers by overpowering the receiver or covering the whole jitter window with long pulses.">
    <defs><marker id="radar-ladder-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M340 30L418 82" marker-end="url(#radar-ladder-head)" />
    <path class="edge" d="M420 82L342 134" marker-end="url(#radar-ladder-head)" />
    <path class="edge" d="M340 134L418 186" marker-end="url(#radar-ladder-head)" />
    <path class="edge" d="M420 186L342 238" marker-end="url(#radar-ladder-head)" />
    <path class="edge" d="M340 238L418 290" marker-end="url(#radar-ladder-head)" />
    <g class="node node--proc"><rect x="20" y="10" width="320" height="40" rx="8" /><text x="180" y="30">radar locks on target</text></g>
    <g class="node node--call"><rect x="420" y="62" width="320" height="40" rx="8" /><text x="580" y="82">fake pulses drag gate off</text></g>
    <g class="node node--proc"><rect x="20" y="114" width="320" height="40" rx="8" /><text x="180" y="134">jitter pulse timing</text></g>
    <g class="node node--call"><rect x="420" y="166" width="320" height="40" rx="8" /><text x="580" y="186">fakes only seem farther</text></g>
    <g class="node node--proc"><rect x="20" y="218" width="320" height="40" rx="8" /><text x="180" y="238">track the leading edge</text></g>
    <g class="node node--call"><rect x="420" y="270" width="320" height="40" rx="8" /><text x="580" y="290">overpower or cover</text></g>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>radar <span class="flow-key flow-key--call"></span>jammer: every rung is answered by the next</figcaption>
</figure>

- **Burn-through** is the radar's simplest answer to jamming: dwell longer on the target so the echo grows stronger, at the cost of precision.
- **Range gate pull-off** (RGPO) sends fake pulses stronger than the real echo, captures the tracker, then walks the fakes away so the real target drops out of the gate. **Velocity gate pull-off** (VGPO) does the same to a Doppler radar's speed gate. Modern radars reacquire lock fast, so the trick is repeated or combined with angle deception.
- **PRF jitter** delays pulses at random, so a jammer can't anticipate the next one and can only answer it, which means its false targets always look farther away. Hence the **leading-edge tracker**, which trusts only the first echo; and then jammers that capture the receiver's automatic gain control with sheer power, or **cover pulses** long enough to span the jitter.
- Then tactics: chaff to force the radar into Doppler mode, where jitter is harder; frequency agility; and signal processing that notices real echoes fluctuate and accelerate realistically while simple fakes are too steady.

Designers can be too clever. A MiG-29 could slow down faster, with a sharp pull-up in level flight, than some radar designers had assumed was possible, so pilots used the manoeuvre to break lock. And processors are now fast enough to manufacture realistic false echoes.

## Advanced radars

| Technique | Idea | Strength | Weak spot |
|---|---|---|---|
| **Pulse compression** (Germany, World War 2) | a long coded pulse, a kind of direct-sequence spreading, squeezed back by a **matched filter** on return | processing gain of about 10 to 1,000; resists transponders | DRFM repeaters that copy the code |
| **Pulsed Doppler** | trains of phase-stable pulses | spots low fliers against the ground ("look-down, shoot-down"); can even recognise the modulation of jet-engine turbine blades | every choice of PRF leaves blind ranges or speeds; deceived by velocity-gate pull-off or many false speeds |
| **Monopulse** | four linked antennas compute direction from every single echo | very hard and costly to jam: the Exocet missiles in the Falklands war proved hard to stop | often the best defence is a towed decoy |
| **Passive coherent location** | no transmitter: track aircraft by their reflections of TV and radio broadcasts | nothing to locate or hit with an anti-radiation missile; knocking it out means destroying civilian broadcasting; works against some stealth shaping | needs suitable broadcasters |
| **Cognitive radar** | the radar keeps a model of its surroundings and adapts its waveform as it learns, like a hunting bat (Simon Haykin, 2006) | adapts to jammers in real time | jammers adapt too |

Passive radar is old. From 1942 the German **Klein Heidelberg** stations tracked RAF aircraft using the signals of Britain's own Chain Home radars, a "hitchhiker"; when the British found out in 1944, they jittered Chain Home's signals. Pulse compression also shows the **LPI** theme from [Spread spectrum]({{ site.baseurl }}{% link _sec/23-03-spread-spectrum.md %}): a radar that spreads its signal can see the target before the target's warning receiver hears the radar.

*Update:* the book called cognitive radar a research frontier in 2020. Radars and jammers are now largely software-defined, and machine learning is being applied on both sides: to classify emitters and to choose waveforms or jamming on the fly.

## Other sensors and fusion

**Infrared.** Flares worked well against early heat-seekers with a mechanically spun detector, less well against modern seekers with signal processing. Like chaff they slow down quickly, so a seeker can filter on speed; like repeaters they are stronger and steadier than real targets. Active infrared jamming is harder than radar jamming and works by pulsing in patterns that confuse a particular seeker; some systems now use lasers against the seekers of incoming missiles. Some "UFO" sightings turned out to be radar or infrared jamming.

**Fusion.** Combining radar, infrared, video and human observers should beat any single sensor; Britain's Rapier missile found targets by radar and tracked them optically. But fusing two alarms trades one error for another, as with burglar alarms and biometrics ([Sensors & false alarms]({{ site.baseurl }}{% link _sec/13-05-sensors-and-false-alarms.md %}), [What goes wrong]({{ site.baseurl }}{% link _sec/17-06-what-goes-wrong.md %})):

| Rule | Effect |
|---|---|
| launch fighters if **either** radar **or** infrared sees something | fewer misses, more false alarms |
| launch only if **both** see it | fewer false alarms, but jamming either sensor blinds you |

Self-driving cars face the same problem when they fuse radar, lidar, ultrasound and cameras; *update:* robotaxis now carry paying passengers in several US and Chinese cities. Autonomous systems come up again later in the book.

**Platforms.** A tank, ship or aircraft carries its own threat warning, direction finding and missile warning receivers, which its own jammer deafens. The usual fix is to stop jamming for short **look-through** periods at random moments.

**Many platforms.** In the Cold War both sides expected support aircraft with high-power jammers, so the fight became partly an energy battle: "he with the most watts wins". Air defences answered with belts of radars on different frequencies. Jamming, like stealth, shrinks a radar's effective range; jamming margin, numbers and tactics matter too. With cognitive systems the doctrine has shifted towards disrupting the enemy's radars and networks so subtly that he doesn't notice he is being deceived.

*Update:* surveillance from space is no longer a state monopoly. Commercial firms now photograph most of the Earth's land every day, and commercial **synthetic aperture radar** (SAR) satellites see through cloud and at night. In the months before Russia's 2022 invasion of Ukraine, anyone could watch the build-up in commercial images, and Ukraine bought access to a commercial SAR satellite with crowdfunded money. When the battlefield is this transparent, concealment and decoys, the oldest tricks in this module, matter again.

> **Key idea:** every sensor makes assumptions about what a real target looks like (its range, speed, strength, steadiness) and every assumption is a gate an opponent can drag, flood or fake. Each counter invites a counter-counter, so the side that adapts faster, and fuses sensors without simply adding their weaknesses, keeps the edge.
