---
title: "Tempest"
order: 2
level: side-channels
summary: "Passive electromagnetic eavesdropping: leaks through cables and radio, red/black separation, reading screens at a distance, the zone system, Soft Tempest, malware-driven emissions and what goes wrong in practice."
topics: ["Tempest", "red/black", "zoning", "van Eck"]
takeaways:
  - "Hijack is conducted, Tempest radiated, Nonstop induced by a nearby transmitter and Teapot provoked by malware."
  - "Keep red (plaintext) equipment isolated from black (anything that can send signals out) with filters and shields."
  - "Every computer is a radio: screens, cables and voting machines have been read from rooms or metres away."
  - "Zones 0 to 3 measure leak range (about 1, 20, 120 and 1,200 metres), so shield only where an opponent can get close."
  - "Soft Tempest filters fonts to cut leaks, and malware can make a machine shout, leaking data out of an air gap."
---

## Four code words

In a **passive** attack the opponent just collects signals the target gives off. The military names the leaks by how they travel:

| Name | Leak | Example |
|---|---|---|
| **Hijack** | **conducted** along a wire: mains, phone line, signal cable | data riding on the power line into the next building |
| **Tempest** | **radiated** as radio energy | a screen's picture picked up from the next room |
| **Nonstop** | **induced**: a strong nearby transmitter's signal gets modulated by the equipment and re-radiated | a phone or a ship's radar picking up classified data |
| **Teapot** | **provoked**: emissions deliberately created or controlled by the attacker, usually through malware | an air-gapped PC turned into a radio transmitter |

They overlap: radio picked up by the mains becomes a conducted leak, and so on. Optical and acoustic leaks are in [Sound & light]({{ site.baseurl }}{% link _sec/19-05-sound-and-light.md %}).

## Red and black

High-frequency signals leak everywhere, and civilian equipment only has to be quiet enough not to disturb radio and TV. Stopping every **exploitable** leak is a much harder bar. The military divides equipment by what it carries:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="Red equipment holds plaintext and connects to black equipment, which talks to the outside world, only through the cipher machine. Any other path is a leak: conducted along power and signal cables (Hijack) or radiated as radio (Tempest), and both can reach an eavesdropper.">
    <defs><marker id="tempest-rb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 36H249" marker-end="url(#tempest-rb-head)" />
    <path class="edge" d="M421 36H519" marker-end="url(#tempest-rb-head)" />
    <path class="edge" d="M76 58V108" marker-end="url(#tempest-rb-head)" />
    <path class="edge" d="M130 58L290 108" marker-end="url(#tempest-rb-head)" />
    <path class="edge" d="M76 152V180H620V154" marker-end="url(#tempest-rb-head)" />
    <path class="edge" d="M421 131H519" marker-end="url(#tempest-rb-head)" />
    <text class="edge-label" x="200" y="26">plaintext</text>
    <text class="edge-label" x="470" y="26">ciphertext</text>
    <text class="edge-label" x="345" y="196">conducted</text>
    <text class="edge-label" x="470" y="121">radiated</text>
    <g class="node node--call"><rect x="1" y="14" width="150" height="44" rx="8" /><text x="76" y="36">red: secrets</text></g>
    <g class="node node--ok"><rect x="251" y="14" width="170" height="44" rx="8" /><text x="336" y="36">cipher machine</text></g>
    <g class="node node--proc"><rect x="521" y="14" width="198" height="44" rx="8" /><text x="620" y="36">black: to outside</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="150" height="42" rx="8" /><text x="76" y="131">Hijack: cables</text></g>
    <g class="node node--muted"><rect x="251" y="110" width="170" height="42" rx="8" /><text x="336" y="131">Tempest: radio</text></g>
    <g class="node node--call"><rect x="521" y="110" width="198" height="42" rx="8" /><text x="620" y="131">eavesdropper</text></g>
  </svg>
  <figcaption>Only the cipher machine may join red to black; every other wire and every radio harmonic is a possible leak</figcaption>
</figure>

Filters and shields isolate **red** equipment (plaintext) from **black** equipment (anything that can send signals out). Devices with both red and black connections, like cipher machines, are the hard part. Costs climb fast: an operations room may have hundreds of cables to filter, configuration must be policed so nobody plugs red into black, and contractors need clearances because NATO's emission standards are classified.

## Radio leaks

Every computer is a radio. A transistor radio held near an old mainframe whistled with the work it was doing, and some programmers used that to play tunes.

- **Screens.** A cathode-ray monitor modulates its beam with the video signal, and harmonics of the pixel rate radiate as a TV-like signal; a broadband receiver rebuilds the picture. This is what Wim van Eck published in 1985. Flat panels leak too: a laptop's video signal runs over a serial link through the hinge, and Markus Kuhn rebuilt one laptop's screen several rooms and three plasterboard walls away.
- **Other kit.** Fax machines, shielded serial cables and Ethernet have all been read. A cash machine leaked card and PIN data at about 8 metres.
- **Voting machines.** In 2006 a Dutch campaign group showed that the machine used for about 90% of Dutch votes could be read from tens of metres away. The government then required voting machines to pass a Tempest test, and soon after dropped voting computers altogether in favour of paper ballots.

Most businesses ignored the risk: shielding and jamming done properly are expensive, and the military's know-how stayed classified.

## Zones: shielding only where it pays

After the Cold War, budgets shrank and governments admitted that real Tempest attacks were rare except against high-value targets someone could get close to, such as embassies. The **zone** system replaced shielding everything:

| Zone | The equipment must not leak exploitable signals beyond about |
|---|---|
| 0 | 1 metre (an opponent in the next room, behind plasterboard) |
| 1 | 20 metres |
| 2 | 120 metres |
| 3 | 1,200 metres |

NATO's equipment levels A, B and C correspond roughly to zones 0, 1 and 2. Ordinary commercial (COTS) equipment usually tests as zone 2, with some noisy kit in zone 3. So you measure what each device radiates, put the most sensitive work on equipment deepest inside the site, and shield only where the distance to the fence is too short. The Dutch voting requirement, "zone 1 minus 12 dB", meant no readable vote at about 5 metres.

The Snowden documents showed the US's main Tempest target was diplomatic missions at the UN in New York, and even there only for the few countries whose computers couldn't be hacked with malware. Close-access collection like this is described in [The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %}).

## Software can quieten or shout

**Soft Tempest**, developed by Kuhn and the author, uses software to cut leaks. Most of the RF energy that carries text sits at the top of the spectrum, so a font smoothed by a **low-pass filter** (removing the top 30% or so of its frequency content) looks almost the same on screen but radiates far less readable signal. On CRT monitors this was worth about one zone; on flat screens the gains are smaller.

The reverse also works: a program can make the video signal, the memory bus or another circuit radiate on purpose. Malware can then **leak data out of an air-gapped machine** to a receiver hidden nearby, the Teapot case. The NSA had studied this for years, and it is why Tempest testing doesn't only listen passively: testers also drive the device with worst-case signals, as if malware had taken it over.

*Update:* since 2014 Mordechai Guri's group in Israel has published dozens of air-gap covert channels: FM radio from a video card, GSM-band signals from memory buses, sound from fans and disks, light from status LEDs and, in 2024, radio from RAM. All need malware inside first; the defence is the air gap's own discipline plus shielding and distance.

## Nonstop

If a mobile phone transmits next to classified equipment, its signal can pick up data through nonlinear junctions and carry it out. Hence the old rule of no phones within about 5 metres of classified kit. Nonstop is also the main Emsec worry for ships and aircraft, whose own powerful radios and radars might accidentally broadcast something useful; Soviet spy ships once listened to US military data on Guam from outside the 3-mile limit.

## What goes wrong

- **Hostile hosts.** One UK embassy occupied a floor sandwiched between two floors of the local secret police. Shielding is only part of the answer when the cleaners are paid to loosen your gaskets and change the batteries in the room bugs.
- **Botched installs.** In 2007 leaked documents showed that a contractor had ignored Tempest rules on US Coast Guard ships: wrong cable types, broken cable separation, bad grounding, missing filters, red/black violations, alongside hull cracks and leaky radios. The Emsec failures were one symptom of a generally poor job.
- **Phones.** Smartphones were never built to resist an opponent in the next room with a good receiver; in 2015 researchers extracted private keys from phones by passive RF monitoring. The main obstacle was the clock frequency changing with load; fix it, for example with malware, and the attack becomes an ordinary timing attack ([Timing & power]({{ site.baseurl }}{% link _sec/19-03-timing-and-power.md %})).

*Update:* cheap software-defined radios have turned Tempest into a hobby. Open tools such as TempestSDR rebuild screens from their emissions in real time, and in 2024 **Deep-TEMPEST**, from researchers in Uruguay, trained a neural network to read text from the radio leak of an HDMI cable, with far fewer character errors than earlier methods. "Screaming Channels" (2018) showed another twist: in chips that combine a processor and a radio, such as Bluetooth chips, the processor's electromagnetic leak can ride out on the radio's own transmitter, so AES keys were recovered from metres away instead of with a probe on the chip. Machine learning improves every one of these attacks.

> **Key idea:** all electronics leak through wires and radio; the question is how far. Zoning measures each device's leak range, keeps secrets deep inside the site and spends on shielding only where an opponent can get close enough to listen.
