---
title: "Challenge & response"
order: 2
level: protocols
summary: "Nonces, counters and timestamps for freshness, the car immobiliser, how every early key system was broken, and why keyless entry falls to relays."
topics: ["nonces", "challenge-response", "relay attack", "distance bounding"]
takeaways:
  - "A nonce makes each message different so a recorded one can be rejected; key diversification limits a break to one token."
  - "Freshness comes from random numbers, counters, receiver challenges or timestamps; each has a cost (valet attack, resync, clocks)."
  - "Rolling codes still fall to jam and replay, and fleet-wide keys give break once, run anywhere attacks."
  - "Keyless relay works because the crypto is genuine; the false assumption is that a correct answer means the key is nearby."
  - "Only distance bounding (UWB time of flight) fixes the relay at the protocol level."
---

## Freshness with a nonce

The parking token from [Protocols & replay]({{ site.baseurl }}{% link _sec/04-01-replay.md %}) sends T → G : T, {T, N}K<sub>T</sub>. The nonce N makes every message different, so a recorded one can be rejected.

Its key comes from **key diversification** (key derivation): each token's key is its serial number encrypted under a master key that only the garage holds, K<sub>T</sub> = {T}K<sub>M</sub>. Drill into one token and you can clone that token only. To impersonate everyone, the attacker must break into the garage server, which may keep K<sub>M</sub> in a hardware security module.

Two classic mistakes:

- **Too little entropy behind a big key.** A 128-bit key derived from a 16-bit serial number is still one of only 2<sup>16</sup> keys, and some owners find their remote opens a stranger's car.
- **A weak freshness check.** An early prepayment electricity meter, widely used in South Africa, only checked that a token differed from the *last* one. Buy two cheap tokens A and B and enter ABABAB... forever.

The book's point: protocol mistakes give more attacks, and simpler ones, than weak ciphers do.

## Nonce, counter or timestamp?

Anything that proves freshness counts as a nonce. Each choice has a cost:

| Freshness from | How it works | Weakness |
|---|---|---|
| random number chosen by the sender | receiver rejects any number it has seen | must remember many old codes; the **valet attack**: someone with brief access records codes and uses them later |
| counter | receiver accepts only values above the last one | keys get pressed out of range, so you need resynchronization |
| challenge from the receiver | receiver picks a fresh random N, sender must answer it | needs two-way radio, but replay no longer works at all |
| timestamp | sender includes the current time | needs synchronized clocks, and clocks can be attacked |

Cheap one-way devices use random numbers or counters: they have no receiver and no clock. One common counter product resynchronizes like this:

<figure class="flow" style="--w: 600px">
  <svg viewBox="0 0 600 160" role="img" aria-label="Given the last valid counter c, a code from c plus 1 to c plus 16 opens the lock at once. A code from c plus 17 to c plus 32767 opens it on a second press in a row. Anything else is ignored.">
    <defs><marker id="ctr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 80H196V30H318" marker-end="url(#ctr-head)" />
    <path class="edge" d="M161 80H318" marker-end="url(#ctr-head)" />
    <path class="edge" d="M161 80H196V130H318" marker-end="url(#ctr-head)" />
    <text class="edge-label" x="258" y="22">+1 to +16</text>
    <text class="edge-label" x="258" y="72">+17 to +32767</text>
    <text class="edge-label" x="258" y="122">anything else</text>
    <g class="node node--muted"><rect x="1" y="60" width="160" height="40" rx="8" /><text x="81" y="80">last valid c</text></g>
    <g class="node node--ok"><rect x="320" y="10" width="270" height="40" rx="8" /><text x="455" y="30">open</text></g>
    <g class="node node--call"><rect x="320" y="60" width="270" height="40" rx="8" /><text x="455" y="80">open on a 2nd press</text></g>
    <g class="node node--muted"><rect x="320" y="110" width="270" height="40" rx="8" /><text x="455" y="130">ignore</text></g>
  </svg>
  <figcaption>A 16-bit rolling counter with a resync window (it wraps after 65,535)</figcaption>
</figure>

That copes with a key pressed in a pocket, or chewed by a dog. But a thief who collects six well-chosen codes, for example pairs of neighbouring counter values spread evenly around the counter's range, owns a consecutive pair in every window and can open the lock from any state.

> **Note:** rolling codes have a second, well-known weakness: **jam and replay** (shown by Samy Kamkar's "RollJam" in 2015). The attacker jams the receiver while recording your press, you press again, they replay the first code to open the car and keep the second, still-unused code for later. Codes that are never used stay valid unless the design makes them expire.

Security is not always on the owner's side. Printer makers authenticate toner cartridges and games consoles authenticate accessories to lock customers in; there the "attacker" is the owner, and competitors hire cryptanalysts to set customers free.

## Challenge and response

Car **immobilisers**, compulsory in new European cars since the 1990s, use a two-pass protocol before the engine starts. A low-frequency (125 kHz) field powers an RFID chip in the key, so this works even when the fob battery is flat:

<figure class="flow" style="--w: 600px">
  <svg viewBox="0 0 600 198" role="img" aria-label="The engine controller sends a fresh random challenge N to the key transponder. The transponder answers with its name T and the encryption of T and N under the shared key K. The engine decrypts and checks both.">
    <defs><marker id="imm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 46V194" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M450 46V194" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M154 80H446" marker-end="url(#imm-head)" />
    <path class="edge" d="M446 124H154" marker-end="url(#imm-head)" />
    <text class="edge-label" x="300" y="71">1. N  (fresh random challenge)</text>
    <text class="edge-label" x="300" y="115">2. T, {T, N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <g class="node node--proc"><rect x="100" y="6" width="100" height="40" rx="8" /><text x="150" y="26">engine E</text></g>
    <g class="node node--ok"><rect x="359.5" y="6" width="181" height="40" rx="8" /><text x="450" y="26">key transponder T</text></g>
    <g class="node node--ok"><rect x="38" y="148" width="224" height="32" rx="8" /><text x="150" y="164">decrypt, check T and N</text></g>
  </svg>
  <figcaption>Two-pass challenge-response: the engine only starts if the key can encrypt this challenge</figcaption>
</figure>

Sound in theory. In practice every major remote key and immobiliser system was broken between 2005 and 2015, by researchers, thieves or both:

| System | What broke |
|---|---|
| TI DST40 | a 40-bit key, a side effect of US export controls, brute-forced from two responses (2005) |
| TI DST80 | 2020: Hyundai keys had only 24 bits of entropy; Toyota keys were derived from a serial number anyone can read |
| Keeloq | 2007: key recovered after about an hour with the fob; some makers derived keys as K<sub>T</sub> = T ⊕ K<sub>M</sub>, so renting one car revealed the master key |
| Hitag 2 | a weak 48-bit cipher; by 2016, a few authentication attempts and a minute on a laptop |
| Megamos Crypto | 96-bit key, effective strength about 49 bits; a protocol bug let attackers rewrite and search the key 16 bits at a time; Volkswagen used global master keys across millions of cars |

The causes repeat: protocol errors, bad key management, weak secret ciphers and short keys. A key shared across a whole fleet gives a **break once, run anywhere** (BORA) attack. Volkswagen also used a court injunction to delay publication of the Megamos research for two years.

A quick test of your own car: try to buy a spare key. If a local locksmith sells one cheaply, the key system has been reverse-engineered. If you must go to a main dealer with your passport and wait a week, it probably hasn't. Recovering from a lost key is as hard as password recovery, for the same reasons.

## Keyless entry and the relay

Then came **passive keyless entry** (PKES): the car unlocks as you walk up with the key in your pocket, and starts with a button. To make that work the radio range went up, and thieves built **relays**: one box near your front door, one next to the car.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 374" role="img" aria-label="The car sends a challenge to a relay near the car, which forwards it over a radio link to a second relay at the owner&#x27;s front door, which passes it to the key in the hall. The key&#x27;s correct response travels back the same way, and the car unlocks because the response is valid.">
    <defs><marker id="pkes-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M95 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M285 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M475 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M665 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M99 80H281" marker-end="url(#pkes-head)" />
    <path class="edge" d="M289 124H471" stroke-dasharray="7 5" marker-end="url(#pkes-head)" />
    <path class="edge" d="M479 168H661" marker-end="url(#pkes-head)" />
    <path class="edge" d="M661 212H479" marker-end="url(#pkes-head)" />
    <path class="edge" d="M471 256H289" stroke-dasharray="7 5" marker-end="url(#pkes-head)" />
    <path class="edge" d="M281 300H99" marker-end="url(#pkes-head)" />
    <text class="edge-label" x="190" y="71">1. challenge N</text>
    <text class="edge-label" x="380" y="115">2. N  (radio link)</text>
    <text class="edge-label" x="570" y="159">3. N</text>
    <text class="edge-label" x="570" y="203">4. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <text class="edge-label" x="380" y="247">5. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <text class="edge-label" x="190" y="291">6. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <g class="node node--proc"><rect x="45" y="6" width="100" height="40" rx="8" /><text x="95" y="26">car</text></g>
    <g class="node node--call"><rect x="208" y="6" width="154" height="40" rx="8" /><text x="285" y="26">relay near car</text></g>
    <g class="node node--call"><rect x="402.5" y="6" width="145" height="40" rx="8" /><text x="475" y="26">relay at door</text></g>
    <g class="node node--ok"><rect x="601.5" y="6" width="127" height="40" rx="8" /><text x="665" y="26">key in hall</text></g>
    <g class="node node--call"><rect x="1" y="324" width="197" height="32" rx="8" /><text x="99.5" y="340">key is near: unlock</text></g>
  </svg>
  <figcaption>The relay never decrypts anything: it just makes the key seem close to the car</figcaption>
</figure>

The crypto works perfectly: the response is genuine. What fails is the hidden assumption that a correct response means the key is *nearby*. UK car thefts jumped sharply from 2017, though many thefts also plug a kit into the diagnostic port or, more recently, inject messages into the car's internal CAN bus through a headlight connector.

| Defence | What it does |
|---|---|
| motion sensor in the fob | a key lying still in the hall goes to sleep (and can lock you out if you leave it on the seat) |
| metal tin, shielding pouch, or keyless turned off | the relay has nothing to talk to |
| steering-wheel lock | old-fashioned physical delay |
| **distance bounding** | measure the radio time of flight; a relay adds delay, so the key appears too far away |

Only distance bounding fixes the protocol, and it needs a new radio. Ultra-wideband (UWB) ranging, standardized as IEEE 802.15.4z, measures distance to within about 10 cm. Since the book was written it has shipped: the Car Connectivity Consortium's Digital Key 3.0 uses UWB, and many newer cars and phone-as-key systems use it. Bluetooth LE phone keys without secure ranging are just as relayable (researchers relayed a Tesla phone key in 2022), and research has shown distance-shortening attacks on some UWB implementations, so the ranging has to be done carefully.

## Beyond locks

The web has its own challenge-response. In **HTTP Digest authentication** the server sends a nonce and the client returns a hash of the nonce, the password and the URL, so the password never crosses the wire. It is still used in SIP for internet telephony, but it falls to a middleperson exactly as keyless entry does; today most logins rely on TLS instead.

> **Key idea:** a fresh challenge stops replay but not relay. A correct answer proves someone holding the key took part, not that they are here; only distance bounding measures *where* they are.
