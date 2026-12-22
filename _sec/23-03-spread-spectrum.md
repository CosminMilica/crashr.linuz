---
title: "Spread spectrum"
order: 3
level: info-warfare
summary: "Protecting radio links against direction finding and jamming: cables and narrow beams, frequency hopping, direct-sequence spread spectrum, burst transmission, how they trade off, and how civil and military uses of the spectrum (GPS above all) became entangled."
topics: ["frequency hopping", "DSSS", "LPI", "GNSS jamming"]
takeaways:
  - "Encryption does nothing against jamming or direction finding; redundant cables, narrow beams and fibre are the simplest fixes."
  - "Spread spectrum smears a signal over a wide band by a secret pattern, so a jammer must spread power over the whole band."
  - "Frequency hopping is cheap anti-jam but easy to detect; direct sequence can hide below the noise; burst hides in time."
  - "Hiding needs low power and beating a jammer needs high power, so real systems stay quiet until detected, then power up."
  - "GNSS signals are faint and easy to jam or spoof, so keep a ground-based backup for anything safety-critical."
---

## What encryption can't do

Encryption protects content and authenticity. Applied at the link layer, with a constant-rate stream of ciphertext on every link at all times, it also defeats traffic analysis. But over radio link encryption is awkward, because staying in sync fights with resisting jamming, and capturing one node may expose the whole network. Above all, encryption does nothing against direction finding, jamming or a bomb on the relay station. For those you need other tools:

1. **Redundant cables or optical fibres.** An enemy who doesn't know the routes, or can't get to them, will struggle to cut them all. Stalingrad's phone network kept working, for both sides, through the whole siege.
2. **Highly directional links**: infrared lasers, or microwave links with narrow beams at very high frequencies.
3. **Radio built to resist interception and jamming**: low probability of intercept (**LPI**), low probability of position fix (**LPPF**) and anti-jam techniques.

The first two are simple and, where you can use them, usually best. *Update:* the war in Ukraine gave a striking example. Radio-controlled drones became so heavily jammed that since 2024 both sides have used drones that unspool an optical fibre behind them. The fibre can't be jammed and emits nothing to locate; the cost is limited range and a cable that can snag. Other drones use machine vision to finish the attack on their own once the link drops.

## The spread spectrum idea

The third option mostly means **spread spectrum**: take a signal that needs a narrow band and smear it over a much wider one, following a pseudorandom pattern that only the authorised parties know. Your receiver, knowing the pattern, gathers the energy back together. A jammer who doesn't know it has to spread his power over the whole wide band.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 176" role="img" aria-label="Two spectrum sketches. Before spreading, the data signal is a narrow, tall peak that stands well above the noise floor, easy to find and easy to jam with a narrow tone. After spreading, the same energy is a wide, low plateau that sits below the noise floor, hard to notice without knowing the code.">
    <defs><marker id="ss-spec-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M20 140H360" />
    <path class="edge" d="M20 108H360" stroke-dasharray="5 5" />
    <path class="edge" d="M172 140L182 34H198L208 140" />
    <text class="edge-label" x="290" y="100">noise floor</text>
    <text class="edge-label" x="190" y="164">narrow and strong</text>
    <path class="edge" d="M366 87H394" marker-end="url(#ss-spec-head)" />
    <text class="edge-label" x="380" y="76">spread</text>
    <path class="edge" d="M400 140H740" />
    <path class="edge" d="M400 108H740" stroke-dasharray="5 5" />
    <path class="edge" d="M416 140L428 122H712L724 140" />
    <text class="edge-label" x="670" y="100">noise floor</text>
    <text class="edge-label" x="570" y="164">wide and below the noise</text>
  </svg>
  <figcaption>The same energy, spread a thousand times wider, is a thousand times fainter at any one frequency</figcaption>
</figure>

The gain has a name. **Process gain** is the ratio of the transmitted bandwidth to the data bandwidth: a 100 bit/s signal spread over 10 MHz has a process gain of 10<sup>5</sup>, or 50 dB. The **jamming margin**, the strongest jamming the link can survive relative to its own signal, is roughly the process gain minus implementation losses and the signal-to-noise ratio the receiver needs.

Spread spectrum began around World War 2 and grew into an industry. Three forms matter: frequency hopping, direct sequence and burst.

## Frequency hopping

A **frequency hopper** jumps rapidly from channel to channel in a pseudorandom order known to both ends. The best-known invention is the 1942 patent by actress Hedy Lamarr and composer George Antheil (the book calls him a screenwriter) for guiding torpedoes without being jammed; the Germans built a hopping radar independently at about the same time.

- **Against jamming.** If hops are slow and a capable jammer is close, it can listen and **follow** the signal around the band. If hops are fast, or the jammer is far enough away that propagation delay matters, it must cover much of the band at once, which needs far more power. Its best strategy then is **partial-band jamming**: jam just enough of the band to push the error rate too high.
- **Against detection: weak.** A receiver sweeping the band will usually catch a hopper, perhaps several times, so hopping gives little protection against direction finding.
- **In practice.** Hoppers are simple and cheap, so military field radios use them, typically hopping tens to hundreds of times a second. **Fast hoppers** hop faster than the bit rate, in practice thousands of times a second or more, and outrun even large jammers. Bluetooth hops to cope with interference.

## Direct sequence

**Direct-sequence spread spectrum** (DSSS) multiplies each data bit by a much faster pseudorandom sequence of **chips**, usually produced by something like a stream cipher. Gustav Guanella patented it in Switzerland in 1938; the US developed it in the 1950s and first used it operationally in Berlin in 1959.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="Direct-sequence spreading. Data bits are combined by XOR with a fast chip sequence and sent over the radio channel, where a jammer adds its own signal. The receiver combines what it hears by XOR with the same chip sequence, generated in sync from the same key, which brings the data back. The jammer's energy is spread out by the same step and mostly filtered away. Both ends must run the same code, in sync.">
    <defs><marker id="ss-dsss-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M124 42H162" marker-end="url(#ss-dsss-head)" />
    <path class="edge" d="M234 42H272" marker-end="url(#ss-dsss-head)" />
    <path class="edge" d="M424 42H462" marker-end="url(#ss-dsss-head)" />
    <path class="edge" d="M534 42H572" marker-end="url(#ss-dsss-head)" />
    <path class="edge" d="M199 118V66" marker-end="url(#ss-dsss-head)" />
    <path class="edge" d="M349 118V66" marker-end="url(#ss-dsss-head)" />
    <path class="edge" d="M499 118V66" marker-end="url(#ss-dsss-head)" />
    <g class="node node--proc"><rect x="4" y="20" width="120" height="44" rx="8" /><text x="64" y="42">data bits</text></g>
    <g class="node node--muted"><rect x="164" y="20" width="70" height="44" rx="8" /><text x="199" y="42">XOR</text></g>
    <g class="node node--proc"><rect x="274" y="20" width="150" height="44" rx="8" /><text x="349" y="42">radio channel</text></g>
    <g class="node node--muted"><rect x="464" y="20" width="70" height="44" rx="8" /><text x="499" y="42">XOR</text></g>
    <g class="node node--ok"><rect x="574" y="20" width="150" height="44" rx="8" /><text x="649" y="42">data back</text></g>
    <g class="node node--ok"><rect x="124" y="120" width="150" height="44" rx="8" /><text x="199" y="142">chips from key</text></g>
    <g class="node node--call"><rect x="299" y="120" width="100" height="44" rx="8" /><text x="349" y="142">jammer</text></g>
    <g class="node node--ok"><rect x="434" y="120" width="130" height="44" rx="8" /><text x="499" y="142">same chips</text></g>
    <text class="edge-label" x="660" y="92">jamming gets</text>
    <text class="edge-label" x="660" y="108">spread and filtered</text>
    <text class="edge-label" x="349" y="190">both ends run the same code, in sync</text>
  </svg>
  <figcaption>Despreading with the right code rebuilds the data and scatters everything else, including the jamming</figcaption>
</figure>

In theory DSSS gives the same jamming margin as hopping, but it can also hide. Arrange the power so that at the enemy's receiver the signal sits below the noise floor, and only someone with the code can pull it out; hence the nickname "encrypting the RF". The catch is the LPI/anti-jam tension from the previous module: hiding needs low power, beating a jammer needs high power. The usual tactic is to run quiet until detected, for example on coming within radar range, then turn the power up.

DSSS is harder to engineer than hopping. **Synchronisation** is critical: users may take turns sending a reference, or rely on a time signal such as GPS, which makes GPS a dependency an enemy can jam or spoof. (The book recounts a report that in 2000 France jammed GPS during Greek tank trials so that a rival British tank got lost.) Variants include **chirp**, which sweeps the frequency instead.

Civilian descendants: GPS and the other satellite navigation systems use direct sequence for precise ranging, and 3G phones used it as **CDMA**. *Update:* CDMA networks have since been switched off in most countries (the big US ones by 2022) and Wi-Fi, 4G and 5G moved to OFDM, so today the main civilian DSSS users are satellite navigation and some low-power radios.

## Burst

**Burst transmission**, or time hopping, compresses a message and sends it in short bursts at unpredictable moments. It resists jamming only as far as the higher burst rate spreads the spectrum, but with a low duty cycle a sweeping receiver easily misses it, so it can be even harder to detect than DSSS. Special forces, agents and high-grade room bugs use it.

A neat variant is **meteor burst**. Tiny meteors burn up in the upper atmosphere all day long, each leaving an ionised trail that reflects radio for a fraction of a second. A base station transmits continuously; when a trail briefly links it to an outstation, the outstation fires off a burst of data. Rates are low and delays are minutes, but the kit is small, cheap and reaches hundreds of miles: it suits covert work, backup links for early-warning radars, and rain gauges in remote areas.

## Choosing a mix

| | Jam resistance | Hard to detect | Hard to locate | Cost | Civilian use |
|---|---|---|---|---|---|
| **Frequency hopping** | large margin for simple kit | weak: sweep receivers see it | weak if slow | low | Bluetooth |
| **Direct sequence** | same in theory; about twice as power-efficient | strong, if below the noise | strong | high; sync is critical | satellite navigation |
| **Burst** | weak | very strong at low duty cycle | good | moderate | meteor-burst telemetry |
| **Narrow beams, cables** | strong | strong | strong | needs line of sight or a route | fibre, microwave backhaul |

The jammer adapts too. A jammer too weak to blot out a DSSS signal can pulse over part of its band (**partial-time jamming**), the counterpart of partial-band jamming against a hopper. So real military systems combine tight beams, DSSS, hopping and burst, and design for **survivability**:

- **Limit what a captured radio gives away.** NATO's Link 16 data link (begun in 1967 by Gordon Welchman, the Bletchley Park codebreaker, and fully deployed around 2000) hops with a code that every user shares but spreads with a code per circuit. An enemy who captures one radio can jam only one narrow channel, not the whole band.
- **Narrow beams from orbit.** US military satellites such as Milstar use very narrow spot beams plus fast hopping, so users close to the enemy can transmit without being detected.
- **Move the soldier away from the emitter.** French field radios have remote handsets usable a hundred yards away, so a missile homing on the transmitter doesn't hit the operator.
- **Jam your own band.** Transmit in a band you are jamming yourself, with a waveform your own radios know and can cancel. The enemy must spread his power wider, and his signals intelligence gets harder.

## Civil and military, entangled

The 1991 Gulf War ran on a network built in weeks from satellites, radio links and leased lines of the Gulf states' civilian networks, and US commanders called communications decisive. Since then the two worlds have grown together.

**GPS** began as a US military system with **selective availability**, which degraded civilian accuracy to about a hundred metres unless you held the key. It had to be switched off during the Gulf War because there weren't enough military receivers, so troops used civilian ones. Civil aviation then found ways around it, chiefly **differential GPS**, in which a reference receiver at a known spot broadcasts corrections, and in May 2000 President Clinton ended it for good. *Update:* in 2007 the US decided that new GPS III satellites would not even have the feature. Russia (GLONASS), China (BeiDou) and Europe (Galileo) run their own systems on the same principles; together they are **GNSS**.

So much now depends on GNSS that switching it off is unthinkable, which is exactly why it attracts motivated opponents:

| Attack | How | Who and why |
|---|---|---|
| **Jamming** | drown the very faint satellite signals in noise | truck drivers dodging GPS road tolls, employees hiding trips from the boss, car thieves; cheap jammers reach a few metres, state jammers whole regions (Russia along its border with Norway, already before 2020) |
| **Spoofing / meaconing** | record the signals at place A and replay them at B, or synthesise false ones | anyone near B believes they are at A; some heads of government use it defensively in their cars so a missile can't home on them |

Defences include reference receivers at known positions that spot inconsistencies, and processing that combines many readings to reject reflections and fakes. Tags and evidence are covered in [Curfew tags]({{ site.baseurl }}{% link _sec/14-06-curfew-tags.md %}), and GPS as a time source in [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}).

### Since 2020

- **GNSS interference hits civil aviation.** Since 2023 jamming and spoofing have affected thousands of flights around the Baltic, the Black Sea, the eastern Mediterranean and the Middle East. Spoofed airliners have seen their position jump many kilometres, and Finnair suspended flights to Tartu in Estonia for about a month in 2024 because the airport's approaches relied on GPS. Aviation regulators now tell airlines to keep the old ground-based radio aids as a backup, and Galileo offers authenticated signals.
- **War in Ukraine.** Jamming is everywhere: of drones' control and video links, of navigation, and of guided weapons. Reports in 2024 said some US GPS-guided shells and bombs lost much of their accuracy against Russian jamming. Fibre-guided and vision-guided drones are the answer described above.
- **Commercial satellites at war.** Ukraine's forces have relied heavily on SpaceX's **Starlink** since 2022. Russia tried to jam it; SpaceX said a quick software update countered the attempt. The dependence of an army on one company's decisions has itself become a policy problem.
- **Viasat KA-SAT.** About an hour before the invasion on 24 February 2022, attackers broke into the management network of Viasat's KA-SAT satellite service and pushed a wiper to its customers' modems, disabling tens of thousands across Ukraine and Europe, including the remote monitoring of thousands of German wind turbines. The EU, UK and US blamed Russia. The lesson: when the radio link is hard to jam, attackers go for the ground segment instead ([China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})).
- **Spectrum sharing.** Mobile networks keep wanting bands near those used by aircraft and military radars. In the US, 5G in the C-band (3.7–3.98 GHz) was delayed to January 2022 over fears of interference with aircraft radar altimeters (4.2–4.4 GHz); airports got buffer zones and airlines had to fit filters or new altimeters, with a deadline in early 2024. In the CBRS band (3.55–3.7 GHz), commercial users have shared with US Navy radars since 2020: coastal sensors detect a radar and a database moves the commercial users off. Arguments continue over opening other military radar bands to mobile networks.

> **Key idea:** encryption can't stop jamming or direction finding. Spread spectrum trades bandwidth for resistance: hopping is cheap anti-jam, direct sequence also hides below the noise, burst hides in time, and real systems mix them so one captured radio can't sink the net. Civil systems now share the same spectrum, so their jamming and spoofing problems are ours too.
