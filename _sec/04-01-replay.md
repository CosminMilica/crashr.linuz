---
title: "Protocols & replay"
order: 1
level: protocols
summary: "What a security protocol is, how to read protocol notation, and why a code that never changes can simply be recorded and replayed."
topics: ["protocols", "notation", "replay", "remote key entry"]
takeaways:
  - "A protocol is only as good as its threat model: password login assumed you type into the right machine, which fails on the web."
  - "Upgrades can make things worse: keyless entry brought car theft back, and chip cards first raised fraud."
  - "A fixed code is a password anyone in radio range can record and replay; making it longer (32 bits) did not help."
  - "Separate lock and unlock codes failed too, because the thief records the unlock code in the morning."
---

## What a protocol is

A **security protocol** is the set of rules that principals follow to build trust over a channel: who sends what, in which order, and how each message is protected. Principals are people, firms, phones, servers and card readers. Channels are fibre, Wi-Fi, mobile networks, Bluetooth, NFC, or a card carried in a pocket. Passwords are just one protocol. Protocols are where cryptography and access control meet, which makes them the core topic of security engineering.

Not every protocol is technical. Ordering a good bottle of wine is one:

| Step | What it gives you |
|---|---|
| the host alone sees the wine list with prices | privacy: the guests don't learn the price |
| the waiter shows the bottle, label and seal intact | integrity: the right wine, not refilled |
| you taste it before it is served | non-repudiation: you can't complain later that it was off |

Every protocol rests on a **threat model**, so evaluating one means asking two questions:

1. Is the threat model realistic?
2. Does the protocol actually deal with it?

A password login assumes you type the password into the right machine. That held for a wired terminal in an office. It fails on the web, where a phishing page can look exactly like the real one.

Upgrades can make things worse. Electronic car keys cut theft, then keyless entry brought it back, because thieves learned to relay the radio signal. Europe's move from magnetic stripe to chip cards raised fraud for several years: crooks cloned European cards and cashed them in American ATMs that still read only the stripe, and a protocol bug let thieves use stolen chip cards without the PIN.

## Reading protocol notation

Protocols are written as a list of messages, one per line. A parking garage token that sends its name and an encrypted nonce looks like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>T → G</code><small>sender → receiver</small></span>
    <span class="part part--plain"><code>: </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>T, </code><small>in clear</small></span>
    <span class="part part--2"><code>{T, N}</code><small>encrypted</small></span>
    <span class="part part--4"><code>K<sub>T</sub></code><small>under this key</small></span>
  </div>
  <figcaption>The token T sends the garage G its name, then its name and a nonce encrypted under its own key</figcaption>
</figure>

| Symbol | Meaning |
|---|---|
| A → B : M | A sends message M to B. This is what the designer intends; an attacker may intercept, redirect or replay it |
| {X}K | X encrypted under key K. The encryption also binds the parts of X together |
| N, N<sub>A</sub> | a **nonce**, a "number used once", that proves a message is fresh |
| T | often a timestamp, sometimes a name: read the protocol's legend |
| K<sub>AB</sub> | a key shared by A and B |
| A, B, S | principals, by tradition Alice, Bob and Sam, a trusted server |

> **Note:** a letter on the left of the colon is a principal; on the right it is that principal's *name*, just some bytes. Once you look at attacks, messages often reach someone other than the intended receiver, so treat `A → B` as a hint about intent, not a guarantee.

The garage checks the token like this: read T, look up the key K<sub>T</sub>, decrypt, check that N has not been seen before, and check that the plaintext contains T.

## Why replay works

Early remote controls for garage doors and cars, up to the mid-1990s, just broadcast a fixed serial number. The attack that killed them was the **grabber**, a cheap device that records the code and plays it back later:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 298" role="img" aria-label="The key fob sends unlock code C to the car. A grabber nearby records it. After the owner leaves, the grabber replays C and the car unlocks for the thief.">
    <defs><marker id="grab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126.667 46V294" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V294" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M633.333 46V294" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M130.667 80H629.333" marker-end="url(#grab-head)" />
    <path class="edge" d="M384 224H629.333" stroke-dasharray="7 5" marker-end="url(#grab-head)" />
    <text class="edge-label" x="380" y="71">1. unlock code C</text>
    <text class="edge-label" x="506.667" y="215">2. C (replayed)</text>
    <g class="node node--proc"><rect x="76.6667" y="6" width="100" height="40" rx="8" /><text x="126.667" y="26">key fob</text></g>
    <g class="node node--call"><rect x="330" y="6" width="100" height="40" rx="8" /><text x="380" y="26">grabber</text></g>
    <g class="node node--proc"><rect x="583.333" y="6" width="100" height="40" rx="8" /><text x="633.333" y="26">car</text></g>
    <g class="node node--call"><rect x="326.5" y="104" width="107" height="32" rx="8" /><text x="380" y="120">records C</text></g>
    <g class="node node--ok"><rect x="588.833" y="104" width="89" height="32" rx="8" /><text x="633.333" y="120">unlocks</text></g>
    <g class="node node--muted"><rect x="59.6667" y="154" width="134" height="32" rx="8" /><text x="126.667" y="170">owner leaves</text></g>
    <g class="node node--call"><rect x="525.833" y="248" width="215" height="32" rx="8" /><text x="633.333" y="264">unlocks for the thief</text></g>
  </svg>
  <figcaption>A fixed code is a password shouted across the car park: record it once, use it forever</figcaption>
</figure>

Vendors tried several fixes before they understood the problem:

| Fix tried | Why it failed |
|---|---|
| separate codes for lock and unlock | the thief records the unlock code in the morning and comes back at night |
| 16-bit codes | a code-cycling device finds one in about 2<sup>15</sup> tries, under an hour at ten per second; in a car park with a hundred cars in range, a car flashes its lights within a minute |
| 32-bit codes, "over 4 billion combinations" | there is still one fixed code per car, so the grabber works just as well |

Length was never the issue: the code **never changes**. A serial number used as a password has another flaw: many people know it. For a car that means dealer staff and perhaps the vehicle registry; for a bank's burglar alarm, everyone who handled the order, delivery note and invoice.

> **Note:** a common garage door chip has 12 three-state address pins, 3<sup>12</sup> codes, but builders often wire them as binary and use only eight. With no lockout, an attacker opens the door after about 2<sup>7</sup> tries on average.

Fixed codes are sometimes fine. A swimming pool season ticket can be a plain barcode, because attendants know the regulars. For anything online or worth stealing they are dangerous: the Mirai botnet (2016) grew by logging into cameras and video recorders whose default passwords owners could not change. Since then, law has caught up in places: the UK has banned universal default passwords on consumer connected products since 2024, and the EU's Cyber Resilience Act will require secure default settings on products with digital elements from late 2027.

> **Key idea:** a protocol is only as good as its threat model, and a code that never changes is a password anyone in radio range can record and replay. The cure is freshness, covered in [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}).
