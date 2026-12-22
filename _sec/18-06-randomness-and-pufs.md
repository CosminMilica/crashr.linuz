---
title: "Randomness & PUFs"
order: 6
level: tamper-resistance
summary: "Why security chips need good random numbers, how hardware generators fail, where factory keys leak, and what physical unclonable functions can and can't do."
topics: ["RNG", "Dual_EC_DRBG", "PUF", "personalisation"]
takeaways:
  - "Weak randomness is rarely a small bug: a reused ECDSA nonce leaks the long-term key, and a resetting PRNG repeats keys."
  - "Dual_EC_DRBG held an NSA trapdoor and NIST withdrew it in 2014, so distrust designs you cannot inspect."
  - "Run health tests continuously, mix sources and follow hardware with software; a Ryzen RDRAND returned all ones yet said OK."
  - "Safest personalisation has the chip generate its own key pair and export only the public key; GCHQ copied SIM keys at Gemalto."
  - "A weak PUF gives a per-chip secret so no key sits at rest; strong PUFs fell to machine learning, so do not call them unclonable."
---

## Why chips need dice

Many crypto chips come with a **random number generator** (RNG), a **physical unclonable function** (PUF), or both. Randomness feeds nonces, session keys and key generation, and when it is weak the damage is rarely small:

| Weakness | What breaks |
|---|---|
| predictable or repeated nonces | replay attacks, because old messages look fresh |
| a biased or reused ECDSA nonce | the signer's **long-term private key** (see [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})) |
| a generator whose state resets | the same "random" keys come out again |
| a backdoored design | whoever holds the trapdoor can predict the output |

In the 1990s the fashion was a **pseudorandom number generator** (PRNG): an algorithm, for example a counter encrypted under a key-generation key. If anything resets the counter, the output repeats, and several products failed that way.

The worst case was deliberate. NIST standardised **Dual_EC_DRBG**, which looked like it held an NSA trapdoor; the Snowden papers later showed it did, and a 2013 Reuters report said the NSA paid RSA $10m to make it the default in a toolkit many firms licensed (see [Five eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})).

*Update:* NIST withdrew Dual_EC_DRBG in 2014; the 2015 revision of its generator standard no longer includes it.

## Hardware generators

A **true** RNG measures something physical: the jitter of a free-running oscillator, or a **metastable** circuit such as a pair of cross-coupled inverters that settles to 0 or 1 by chance. Such generators are hard to test, because their output looks random even when it isn't, and heat, supply voltage and radiation can all push them off course.

The book's "SP800-A/B/C" is NIST **SP 800-90A/B/C**, which split the job into three parts:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="A physical noise source feeds raw bits to continuous health tests and then to a conditioner; together these form the entropy source described in SP 800-90B. Its output seeds a deterministic random bit generator, described in SP 800-90A, which produces keys and nonces. If a health test fails, output stops. SP 800-90C describes how the parts are put together.">
    <defs><marker id="rngpipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 42H156" marker-end="url(#rngpipe-head)" />
    <path class="edge" d="M288 42H313" marker-end="url(#rngpipe-head)" />
    <path class="edge" d="M445 42H470" marker-end="url(#rngpipe-head)" />
    <path class="edge" d="M602 42H627" marker-end="url(#rngpipe-head)" />
    <path class="edge" d="M223 64V106" marker-end="url(#rngpipe-head)" />
    <text class="edge-label" x="262" y="90">fail</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="44" rx="8" /><text x="66" y="42">noise source</text></g>
    <g class="node node--proc"><rect x="158" y="20" width="130" height="44" rx="8" /><text x="223" y="42">health tests</text></g>
    <g class="node node--proc"><rect x="315" y="20" width="130" height="44" rx="8" /><text x="380" y="42">conditioner</text></g>
    <g class="node node--proc"><rect x="472" y="20" width="130" height="44" rx="8" /><text x="537" y="42">DRBG</text></g>
    <g class="node node--ok"><rect x="629" y="20" width="130" height="44" rx="8" /><text x="694" y="42">keys, nonces</text></g>
    <g class="node node--call"><rect x="143" y="108" width="160" height="40" rx="8" /><text x="223" y="128">stop output</text></g>
    <path class="edge" d="M1 168H445" />
    <path class="edge" d="M472 168H602" />
    <text class="edge-label" x="223" y="190">SP 800-90B: entropy source</text>
    <text class="edge-label" x="537" y="190">SP 800-90A</text>
  </svg>
  <figcaption>SP 800-90C covers how the pieces are combined; 90A's DRBG is a "deterministic random bit generator"</figcaption>
</figure>

- **Health tests run all the time**, not just at the factory. SP 800-90B asks for at least a repetition count test (the same value too often in a row) and an adaptive proportion test (one value too common in a window).
- **Mix several sources.** Strong products combine environmental and internal noise, and the top certification levels demand it. How the sources are combined is often the weak point, so distrust clever designs.
- **Follow hardware with a software generator.** Intel's on-chip generator (since 2012, the `RDRAND` instruction) feeds a hardware noise source into a DRBG; the book calls this a conservative design.
- **Don't trust one black box.** Hardware RNGs are usually proprietary and sometimes specific to one fab, so you can't check them for flaws or backdoors. Linux mixes the CPU's generator into its own pool rather than relying on it alone; whether it also counts it as entropy at boot is a setting (`random.trust_cpu`).

*Update:* in 2019 some AMD Ryzen 3000 processors shipped with firmware that made `RDRAND` return the same all-ones value every time while still reporting success. systemd failed to boot on them until a firmware fix. A stuck generator that says "OK" is exactly what continuous health tests and software mixing are for.

## Keys born in the factory

Chips are **personalised** at the end of manufacture: serial numbers and keys are written into their flash or EEPROM. That step is a target in its own right. According to the Snowden papers, GCHQ hacked the systems Gemalto used to personalise SIM cards and copied the keys of millions of them.

The cleaner design is a key that never leaves the chip: the chip generates its own key pair, exports only the public key, and the vendor certifies it. That costs time on the production line and needs a good RNG on the chip.

*Update:* this is now common. TPMs carry an **endorsement key** with a manufacturer certificate, and Android phones can produce **key attestation** certificates, so a server can check that a key really lives in secure hardware. FIDO security keys attest their model in a similar way.

## Physical unclonable functions

A **PUF** identifies a device by the random variation it picked up in manufacture. The idea started with paper: Sandia proposed chopping optical fibres into banknote pulp so each note had a unique speckle pattern ([Glue & paper]({{ site.baseurl }}{% link _sec/16-03-glue-and-paper.md %}) shows how such patterns are enrolled and checked). Chip versions followed:

| Year | Proposal | Source of randomness |
|---|---|---|
| 2000 | a coating PUF | metal fibres in the chip's packaging; drilling through it destroys the key that encrypts the chip's contents |
| 2002 | silicon PUFs | process variation in the circuit itself, for example ring oscillators that run at slightly different speeds |
| later | oxide breakdown PUF | a voltage pulse just long enough to break down the gate oxide of about half of a bank of transistors, at random |

### Weak PUFs

A **weak PUF** gives one stable secret per chip. The common one is the **SRAM PUF**: when SRAM powers up, each cell settles to 0 or 1 according to tiny differences between its transistors. The pattern is mostly stable but noisy, so the chip stores public **helper data** that lets error correction recover the same value every time.

<figure class="flow" style="--w: 750px">
  <svg viewBox="0 0 750 150" role="img" aria-label="Enrolment: read the SRAM at power-up, derive a key from it, and store only the helper data. Later use: read the SRAM again, which gives a slightly noisy pattern, apply the stored helper data to correct the errors, and get the same key back. The key itself is never stored.">
    <defs><marker id="srampuf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="750" height="62" rx="10" />
    <rect class="band" x="0" y="80" width="750" height="62" rx="10" />
    <text class="band-label" x="16" y="37">Enrol</text>
    <text class="band-label" x="16" y="111">Use</text>
    <g class="node node--proc"><rect x="96" y="17" width="200" height="40" rx="8" /><text x="196" y="37">SRAM at power-up</text></g>
    <g class="node node--proc"><rect x="322" y="17" width="190" height="40" rx="8" /><text x="417" y="37">derive key</text></g>
    <g class="node node--muted"><rect x="538" y="17" width="200" height="40" rx="8" /><text x="638" y="37">store helper data</text></g>
    <g class="node node--proc"><rect x="96" y="91" width="200" height="40" rx="8" /><text x="196" y="111">noisy re-read</text></g>
    <g class="node node--proc"><rect x="322" y="91" width="190" height="40" rx="8" /><text x="417" y="111">apply helper</text></g>
    <g class="node node--ok"><rect x="538" y="91" width="200" height="40" rx="8" /><text x="638" y="111">same key</text></g>
    <path class="edge" d="M296 37H320" marker-end="url(#srampuf-head)" />
    <path class="edge" d="M512 37H536" marker-end="url(#srampuf-head)" />
    <path class="edge" d="M296 111H320" marker-end="url(#srampuf-head)" />
    <path class="edge" d="M512 111H536" marker-end="url(#srampuf-head)" />
  </svg>
  <figcaption>The helper data is not secret; the key exists only while the chip is powered</figcaption>
</figure>

The result serves as a device ID, as an AES key that encrypts the chip's memory, or as a seed. Its value is modest but real: an attacker who can reverse your circuit and read your flash still finds no key at rest, and has to probe it off the bus while it is in use, or extract it bit by bit with fault attacks.

*Update:* PUFs now ship in mainstream parts, for example SRAM PUFs in NXP's LPC55S6x microcontrollers and a PUF that wraps the bitstream key in AMD (Xilinx) Zynq UltraScale+ FPGAs.

### Strong PUFs

A **strong PUF** would be a hardware challenge-response function: any input gives an output unique to that chip, so a verifier could store a thousand challenge-response pairs at personalisation and use them later. The leading design around 2020, the **XOR arbiter PUF**, races two signals through a chain of multiplexers chosen by the challenge, lets an arbiter decide which arrived first, and XORs several arbiters together.

It hasn't held up:

- **Machine learning** can model the delays of each path from observed challenge-response pairs, so the "unclonable" function gets cloned in software.
- **Laser fault injection**, aimed using the chip's own light emissions, can switch off some arbiters so the rest are learned faster.
- **Something has to read the PUF**: the boot loader or a monitor, which is often left open for personalisation, warranty and upgrades. Probe that and the PUF adds little.
- **It wouldn't have stopped the Gemalto theft.** The attackers took the personalisation files; with PUFs they would have taken the challenge-response files instead.
- **Fabs fight variation.** A PUF depends on exactly the randomness chipmakers work to remove, so a process change can quietly make a design insecure. It also makes personalisation slower and protocols more complex.

> **Note:** PUF marketing often promises far more than a weak PUF delivers. Treat a PUF as "no key stored in flash", not as an unclonable chip.

> **Key idea:** randomness and per-device keys are where chips quietly fail: stuck or backdoored generators, and keys stolen during personalisation. Test generators continuously, mix sources, generate keys on the chip, and treat PUFs as a way to avoid keys at rest, nothing more.
