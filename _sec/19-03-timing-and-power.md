---
title: "Timing & power"
order: 3
level: side-channels
summary: "Covert channels between programs, timing attacks on RSA and AES, simple and differential power analysis, faults and differential fault analysis, and the constant-time and masking defences."
topics: ["timing attack", "differential power analysis", "fault analysis", "constant time"]
takeaways:
  - "If time, current or correctness depends on a secret, statistics over enough runs pull the secret out."
  - "Timing attacks work remotely: an Apache RSA key fell over the network, and blinding stops it if switched on."
  - "Write constant-time code with no secret-dependent branches or memory addresses; KyberSlash and Marvin show how hard it is."
  - "Differential power analysis needs no knowledge of the code; defend with fresh keys per transaction, masking and noise."
  - "A single fault in an RSA-CRT signature leaks the key, so check every result before it leaves the device."
---

## From covert channels to side channels

Butler Lampson pointed out in 1973 that a High process can signal to a Low one through anything they share: fill the disk for a 1, keep the CPU busy for a 0. Such **storage** and **timing** channels can usually be converted into each other, and there are endless others: process IDs, file locks, access times. [Where MLS breaks]({{ site.baseurl }}{% link _sec/09-07-where-mls-breaks.md %}) covers them. Two numbers to remember:

- the classic target was about **1 bit per second**: too slow to leak many satellite photos, fast enough to leak a 256-bit key in minutes;
- networks make it worse: malware has smuggled card numbers out through **DNS queries**, which no firewall can simply block.

In the mid-1990s attacks on smartcards turned the field around: the leak needn't be deliberate. The crypto code itself gives the key away.

## Timing attacks

In 1996 Paul Kocher showed that RSA and DSA leak their keys through how long they take. The textbook way to raise a number to a secret power walks through the exponent bit by bit and does extra work for each 1 bit:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> 1 </code><small>slow</small></span>
    <span class="part part--2"><code> 0 </code><small>fast</small></span>
    <span class="part part--1"><code> 1 </code><small>slow</small></span>
    <span class="part part--1"><code> 1 </code><small>slow</small></span>
    <span class="part part--2"><code> 0 </code><small>fast</small></span>
  </div>
  <figcaption>Square-and-multiply: each 1 bit costs a square and a multiply, each 0 bit only a square, so time and power follow the secret exponent</figcaption>
</figure>

Kocher's trick was statistical: guess the next key bit, predict how that changes the timings of many operations, and keep the guess that explains them better. Later results showed how far this reaches:

| Attack | What leaked | Lesson |
|---|---|---|
| Brumley and Boneh (2003) | an Apache server's RSA key over the network, after about a million timed decryptions | timing attacks work remotely; **blinding** (randomising the input before exponentiation) stops this one, but Apache hadn't switched it on |
| cache timing on AES (warned of in 1998, practical by 2005) | table look-ups hit or miss the cache depending on key bytes; a naive AES falls after a few hundred encryptions | it isn't only public-key crypto; any secret-dependent memory access leaks |
| TLS implementations | about one side-channel attack a year since the late 1990s, mostly timing of padding and error handling | a proof of the protocol says nothing about its code (see [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})) |

The defence is **constant-time** code: no branches, memory addresses or variable-time instructions that depend on secrets. Hardware AES instructions remove the table look-ups altogether.

*Update:* constant time is still hard to get right, even in certified products and new algorithms:

- **Minerva** and **TPM-Fail** (2019): ECDSA code whose time depended on the length of the secret per-signature nonce; a few thousand signatures and a lattice computation gave the key. Minerva hit a certified smartcard and several crypto libraries; TPM-Fail hit TPMs (see [Big chips]({{ site.baseurl }}{% link _sec/18-07-big-chips.md %})).
- **Marvin** (2023): the 1998 Bleichenbacher padding attack on RSA decryption came back through timing differences in many libraries.
- **KyberSlash** (2024): the reference code of Kyber, now NIST's ML-KEM post-quantum standard, divided secret-dependent values; division instructions take variable time on many CPUs, and keys were recovered in some settings. The fix replaced the division with a multiply and shift.
- CPUs don't promise that even simple instructions run in constant time. Arm (DIT) and Intel (DOITM) added modes in which certain instructions are guaranteed data-independent; crypto code has to turn them on.

## Power analysis

If you can get close to the device, you can measure its **current draw**: a small resistor in the ground line and a digital oscilloscope are enough. Different instructions draw different currents, and so does the data. Much of the data-dependent part comes from the large transistors that drive the bus: each bit that changes costs a little current, so the trace reveals how many bus bits flipped (the **Hamming distance**), and sometimes how many are 1 (the **Hamming weight**).

**Simple power analysis** reads the trace directly. A microcontroller's stored password can be found a byte at a time, because the trace changes when a guessed byte is right. Writes to EEPROM are especially loud: if a wrong PIN makes the card decrement its retry counter, the charge pump's surge shows on the trace, and an attacker may cut power before the write lands. The answer is to charge the attempt before checking the PIN, as in [The chip arms race]({{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %}).

**Differential power analysis** (DPA, Kocher, 1998) needs no knowledge of the code. Collect many traces with known inputs or outputs, guess a few key bits, and use the guess to sort the traces:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 130" role="img" aria-label="Differential power analysis: record many power traces with known inputs; guess a few key bits; split the traces into two groups by a bit the guess predicts; subtract the average of one group from the other; a clear peak means the guess was right, otherwise try the next guess.">
    <defs><marker id="dpa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M137 45H154" marker-end="url(#dpa-head)" />
    <path class="edge" d="M293 45H310" marker-end="url(#dpa-head)" />
    <path class="edge" d="M449 45H466" marker-end="url(#dpa-head)" />
    <path class="edge" d="M605 45H622" marker-end="url(#dpa-head)" />
    <path class="edge" d="M692 75V105H224V77" marker-end="url(#dpa-head)" />
    <text class="edge-label" x="458" y="122">no peak: next guess</text>
    <g class="node node--muted"><rect x="1" y="15" width="136" height="60" rx="8" /><text x="69" y="35">many traces</text><text x="69" y="57">known input</text></g>
    <g class="node node--proc"><rect x="156" y="15" width="136" height="60" rx="8" /><text x="224" y="35">guess a few</text><text x="224" y="57">key bits</text></g>
    <g class="node node--proc"><rect x="312" y="15" width="136" height="60" rx="8" /><text x="380" y="35">split by</text><text x="380" y="57">predicted bit</text></g>
    <g class="node node--call"><rect x="468" y="15" width="136" height="60" rx="8" /><text x="536" y="35">mean A minus</text><text x="536" y="57">mean B</text></g>
    <g class="node node--ok"><rect x="624" y="15" width="135" height="60" rx="8" /><text x="692" y="35">peak: right</text><text x="692" y="57">guess</text></g>
  </svg>
  <figcaption>A wrong guess sorts the traces at random and the difference is noise; the right guess lines up a real current difference</figcaption>
</figure>

With DES, each guess covers the 6 key bits feeding one S-box in the last round, so 64 guesses per S-box; eight S-boxes give 48 of the 56 key bits, and the rest fall to brute force. Every smartcard then on sale was vulnerable, and because the attack needs no tampering, a crooked terminal can harvest keys from customers' cards at almost no extra cost. Bank smartcard rollouts slipped two or three years.

Variations followed: **electromagnetic analysis** with a tiny coil moved over the chip to pick up one area's signal; power analysis combined with a laser aimed at one transistor; and **template attacks**, which first profile an identical device so that a single trace can be matched against a statistical model. In 2016 a power-analysis attack recovered the one AES key that protected firmware updates for millions of Philips Hue bulbs, and the researchers showed a worm could then spread from lamp to lamp over ZigBee across a city. One global key turned one lab attack into a fleet attack.

| Defence | How it helps |
|---|---|
| **fresh keys per transaction** | EMV cards derive a session key from a master key and a counter, so no key is used often enough to collect many traces |
| **masking** | randomise intermediate values on each run (and fix up the tables to match), so no trace correlates with the real data |
| **noise and jitter** | random clocks, dummy operations and power filtering make traces hard to align and average |
| **crypto hardware** | dedicated AES and modular-multiplication engines, designed for low leakage |
| **testing** | evaluation labs attack the device itself; certification schemes require it |

> **Note:** a timer that pads every encryption to the same length doesn't stop cache attacks on power: a cache miss lights up extra circuitry and shows on the trace even when the total time is fixed.

*Update:* power analysis has moved on in three ways. **Deep learning** is now a standard tool for profiled attacks, and leakage testing with simple statistical tests (TVLA, now in ISO/IEC 17825) is routine in evaluations. Post-quantum algorithms, standardised by NIST in 2024 (ML-KEM, ML-DSA), need fresh masking schemes, and many power and electromagnetic attacks on unprotected implementations have been published. And power can be measured **from software**: **PLATYPUS** (2020) read secrets through Intel's energy counters, which Linux then restricted to root; **Hertzbleed** (2022) showed that because CPUs scale their clock speed with power use, a data-dependent power draw becomes a data-dependent **running time**, so "constant-time" code leaked a key over the network.

## Glitches and fault analysis

Active attacks make the chip compute wrongly on purpose. In 1996 Kuhn and the author showed that a **clock glitch**, two very short pulses in place of one, made some smartcards skip an instruction. Skipping the jump after a security check bypasses it; skipping chosen instructions lets the attacker assemble new behaviour from the card's own code.

Faults are deadly for crypto. In 1997 Boneh, DeMillo and Lipton showed that RSA signatures computed with the Chinese remainder trick fall to a single error:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 140" role="img" aria-label="RSA signing with the Chinese remainder trick computes a half modulo p and a half modulo q. If a glitch corrupts only the half modulo q, the combined signature is faulty. A greatest-common-divisor computation between the faulty signature's error and the public modulus then reveals p, which breaks the key.">
    <defs><marker id="bellcore-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 32L268 60" marker-end="url(#bellcore-head)" />
    <path class="edge" d="M211 108L268 80" marker-end="url(#bellcore-head)" />
    <path class="edge" d="M450 70H558" marker-end="url(#bellcore-head)" />
    <text class="edge-label" x="505" y="60">gcd with N</text>
    <g class="node node--ok"><rect x="1" y="10" width="210" height="44" rx="8" /><text x="106" y="32">mod p: correct</text></g>
    <g class="node node--call"><rect x="1" y="86" width="210" height="44" rx="8" /><text x="106" y="108">mod q: glitched</text></g>
    <g class="node node--proc"><rect x="270" y="48" width="180" height="44" rx="8" /><text x="360" y="70">faulty signature</text></g>
    <g class="node node--call"><rect x="560" y="48" width="139" height="44" rx="8" /><text x="630" y="70">reveals p</text></g>
  </svg>
  <figcaption>The bad signature is still right modulo p, so its error is a multiple of p, and one gcd with the public modulus N exposes it</figcaption>
</figure>

The same year Biham and Shamir described **differential fault analysis**: compare correct and faulty encryptions, or force key bits to zero one at a time and watch which ciphertexts change. Lasers later made bit-by-bit faults routine in reverse-engineering labs.

Faults aren't limited to chips. In 2019 Kevin Fu's team found that a laser beam aimed at the **MEMS microphone** of a smart speaker registers as sound; modulate the laser with speech and you can give voice commands, such as "open the front door", through a window from tens of metres away. Many real attacks mix active and passive tricks: a laser during power analysis, or a power glitch that makes the chip glow brighter for a moment.

| Defence | Against |
|---|---|
| **check before release**: verify a signature, or compute twice and compare | the RSA fault and most differential fault attacks |
| **glitch, voltage, light and clock sensors** | the fault getting in at all |
| **random delays**, redundant checks on critical branches | precisely timed instruction skips |
| **randomness in signatures** (hedged signing) | faults on deterministic signatures, where signing the same message twice, once faulted, leaks the key; NIST's ML-DSA uses hedged signing by default |
| **microphone design**, liveness checks, a PIN for sensitive voice commands | light injection into sensors |

Cheap glitching and electromagnetic fault injection kits are now standard lab tools, as [The chip arms race]({{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %}) describes. The next module covers faults caused from software, with no lab at all.

> **Key idea:** if the time, current or correctness of a computation depends on a secret, statistics over enough runs will pull the secret out. Write constant-time code, mask intermediate values, use fresh keys, and check every result before it leaves the device.
