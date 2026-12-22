---
title: "Inside an HSM"
order: 2
level: tamper-resistance
summary: "How hardware security modules evolved through seven rounds of attack and defence, from stolen key PROMs and scraped epoxy to frozen memory and API attacks, and what cloud HSMs change."
topics: ["HSM", "memory remanence", "cold boot", "API attacks"]
takeaways:
  - "Each physical attack produced a defence layer: shared control, potted core, tamper membrane, remanence rotation, shielding."
  - "The hard opponent is the maintenance engineer: sensors stop strangers, and shared control fails if managers hand over both parts."
  - "SRAM remembers (about 90% of key bits survived) and cold extends that: freeze, cut power and read, the cold boot attack."
  - "Logic still breaks HSMs: API attacks use valid commands, like the decimalisation table attack finding a PIN in about 15 queries."
  - "Cloud HSMs keep the key in certified hardware but you trust the provider's staff, software and your account permissions."
---

## Why banks built boxes

In the 1970s Mikhail Atalla proposed a black box to manage bank PINs. IBM's work on PIN security produced the block cipher that became DES, and the banks concluded that no commercial operating system would protect PINs well enough, above all from their own staff. So the PIN logic moved into separate hardware: the **hardware security module** (HSM), whose day job is described in [PINs and HSMs]({{ site.baseurl }}{% link _sec/12-05-pins-and-hsms.md %}).

An HSM is a small computer in a strong metal case, with crypto hardware and a special key memory: static RAM that is **zeroized** (wiped) when the case is opened. In the first designs, lid switches simply cut the power to that memory. The maintenance crew opened the lid to change batteries and destroyed the keys; the bank's key custodians then loaded them again. The keys stayed under the control of the owner's trusted staff, at least in theory.

The IBM 4758, the leading HSM of the early 2000s, is the book's running example. It was the first commercial product certified to the top level of the US standard (FIPS 140-1 level 4), it is well documented, and the author's team spent 2000 to 2005 attacking it. Each round of attack below forced a new layer of defence.

## Seven rounds

| Round | Attack | Defence that followed |
|---|---|---|
| 1 | **steal the keys**: master keys sat in PROMs or on paper, easy to pocket or copy | **shared control**: two or three key components in different safes, combined inside the box |
| 2 | **cut through the case** | photocells and tilt switches; then a **potted core** (sensors, CPU, key memory and alarms set in hard opaque epoxy) with the batteries outside it, so a visiting engineer can't touch the core without visible cutting |
| 3 | **scrape the potting** and put a probe on a chip | a **tamper-sensing barrier**: first fine wire wound through the epoxy, then printed conductive **membranes** |
| 4 | **memory remanence**: keys stored for years burn into SRAM | rotate or move stored keys, radiation sensors |
| 5 | **freeze the memory** so it keeps its contents without power | temperature alarms |
| 6 | **emissions**: radio and power signals leak what the chip computes | metal shielding and filtered power |
| 7 | **logical attacks** on the firmware and the command interface | formal verification, cleaner APIs, HSM firewalls |

### Shared control is a usability hazard

Shared control (see [Codes & quorums]({{ site.baseurl }}{% link _sec/15-03-codes-and-quorums.md %})) works only if custodians follow it. The manual says: erase the live keys, let the engineer fix the box, reload the keys. In practice managers often handed both components to the engineer to save time. One dishonest engineer had the keys typed in on a laptop with logging turned on; in one branch, paper ATM master keys sat in the correspondence file for any clerk to read.

### The hard opponent is the maintenance engineer

Sensors stop a stranger with a saw, but the engineer can disable them on one visit and take the keys on the next. Potting is meant to make any attack visible to the guard who escorts the engineer, but the book doubts a minimum-wage guard can tell which tools are allowed. Given unsupervised time, an attacker scrapes the epoxy patiently and drops a logic analyser probe on a chip. That is enough: for RSA, DES and AES, watching **any single bit line** during the computation reveals the key.

Barriers raised the bar step by step:

- IBM's μABYSS (mid-1980s): loops of thin nichrome wire in the epoxy, so milling, etching or laser cutting would break a wire and erase the keys. Slow sand blasting can expose the wires so they can be bridged, and in 2018 Sergei Skorobogatov used acid etching and masking to get at a live chip under wire-in-epoxy protection.
- IBM 4753, then 4758: a membrane of overlapping zig-zag conductive tracks in a urethane sheet, potted in a material of similar chemistry, so an attacker cutting in can barely see the tracks, let alone bridge them.

Here is the result, from the outside in:

<figure class="stack">
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Serviceable parts</span><span class="stack-mode">outside</span></div>
    <ul><li>Batteries</li><li>Host interface</li><li>Casing</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Tamper-sensing membrane</span><span class="stack-mode">detects cutting</span></div>
    <ul><li>Zig-zag conductive tracks</li><li>Potting of similar chemistry</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Metal shield</span><span class="stack-mode">stops emissions</span></div>
    <ul><li>Aluminium shielding</li><li>Low-pass filtered power</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Secure core</span><span class="stack-mode">keys live here</span></div>
    <ul><li>CPU and crypto engine</li><li>Battery-backed key RAM</li><li>Temperature and radiation sensors</li><li>Zeroize circuit</li></ul>
  </div>
  <figcaption>The 4758's layers: the shield sits inside the membrane, so cutting a slot to use as an antenna trips the alarm</figcaption>
</figure>

### Memory remembers

**Memory remanence** means memory keeps traces of old data. One HSM had used the same master keys for years; on power-up about 90% of the key bits came back in SRAM by themselves, enough to recover the keys. Flash in microcontrollers can be read after being "erased" several times (Skorobogatov, 2005), so the wear-levelling logic of a Flash chip becomes part of your trusted computing base. Ionising radiation can also burn data in.

**Cold** makes it worse. Below about −20 °C, SRAM keeps its contents for seconds without power, and for minutes at liquid nitrogen temperatures: freeze the box, cut the power, cut through the barrier, move the chips to a test rig. In 2008 Alex Halderman and colleagues turned this into the **cold boot attack** on PCs and phones: chill the DRAM with freezing spray, reboot into a tiny operating system, read the disk encryption keys out of memory.

> **Note:** a TPM that only limits password guesses and then copies the disk key into main memory doesn't protect that key from cold boot. Know exactly what your crypto chip guarantees. (*Update:* in the same spirit, researchers have repeatedly sniffed the BitLocker key off the bus between a discrete TPM and the CPU when no PIN is set, by 2024 with a hobbyist microcontroller board.)

Two lessons about alarms:

- **Components change under you.** Remanence varies wildly, even within one product line: a design that passes a test with one batch of SRAM may fail with the same part bought a year later. Don't rely on a property the component maker doesn't care about.
- **False alarms versus missed alarms.** Vibration, power spikes and interference cause false alarms, but temperature is the worst. Aircraft holds can reach −40 °C, so a box that wipes itself when cold can't be shipped normally (the author bought modules on eBay that arrived dead). Military kit has the opposite problem: it must work from −55 °C to +155 °C, and some of it destroys its memory chips with a small, precisely sized thermite charge.

### Emissions

Chips leak what they compute through radio emissions and power consumption. The 4758's answer was solid aluminium shielding plus a low-pass filter on the power supply, placed inside the membrane. Power analysis and emission security get their own treatment later, in the Side channels section.

## Round 7: the software

The author's team never broke the 4758's hardware. What breaks high-end HSMs is **logic**:

| Product | Flaw |
|---|---|
| Chrysalis-ITS Luna CA3 | reverse engineering its key token found code that accepted an unauthenticated key, which could then approve the export of live keys |
| Gemalto SafeNet ProtectServer (2019) | researchers fuzzed the emulator in the vendor's SDK, found a buffer overflow, confirmed it on a real HSM, and could install persistent firmware that dumped every secret |
| IBM 4758 with the CCA banking software | the OS was formally verified, but the **API** the host used had flaws: a sequence of valid commands leaked PINs and keys |

An **API attack** uses only legitimate commands, in an order the designers didn't foresee. A well-known example (Mike Bond and Piotr Zieliński, 2003) is the **decimalisation table attack**: the PIN verify command takes as a parameter the table that turns hexadecimal digits into decimal ones. Change one entry, ask whether a guess still verifies, and you learn which digits the PIN contains; about 15 queries recover a whole PIN.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="An API attack: a program on the bank's host computer sends the HSM a sequence of valid commands with chosen parameters. Each answer, such as PIN valid or not valid, leaks a little information. After enough queries the attacker knows the PIN or key, without any physical attack.">
    <defs><marker id="hsmapi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 40H318" marker-end="url(#hsmapi-head)" />
    <path class="edge" d="M318 80H221" marker-end="url(#hsmapi-head)" />
    <path class="edge" d="M500 60H558" marker-end="url(#hsmapi-head)" />
    <text class="edge-label" x="270" y="30">valid commands</text>
    <text class="edge-label" x="270" y="104">yes / no</text>
    <g class="node node--call"><rect x="1" y="35" width="220" height="50" rx="8" /><text x="111" y="60">insider on host</text></g>
    <g class="node node--proc"><rect x="320" y="35" width="180" height="50" rx="8" /><text x="410" y="60">HSM API</text></g>
    <g class="node node--muted"><rect x="560" y="35" width="199" height="50" rx="8" /><text x="660" y="60">PIN or key out</text></g>
  </svg>
  <figcaption>No drilling, no probes: each answer leaks a little, and enough answers leak everything</figcaption>
</figure>

These flaws were mostly inherited from older devices that the HSMs had to stay compatible with, and most other HSMs were worse. They were hard to stamp out, because card schemes kept mandating new commands for new payment features, and each could open new holes across the whole fleet. Some HSMs now have two APIs: a clean internal one guarded by the vendor, and an external one implementing the industry standard, with trusted code in between that has to anticipate and block API attacks. The book's verdict: many banks pay top dollar for secure HSMs as a compliance item, then protect them with other access controls, and firms even sell firewalls for HSMs. API attacks get a full treatment later in the course, in the Advanced cryptographic engineering section.

## Since 2020

- **Cloud HSMs.** Providers now rent HSMs and key management: single-tenant boxes you administer (AWS CloudHSM, Azure Managed HSM) and shared key management services backed by HSMs (AWS KMS, Google Cloud KMS with Cloud HSM). Payment HSMs are rented too (Azure Payment HSM, AWS Payment Cryptography). The trust model shifts: the key never leaves certified hardware, but you now trust the provider's staff, its software in front of the HSM, and its access controls; your own risk moves to the cloud account and its permissions. External key manager options (AWS KMS External Key Store, Google Cloud EKM) keep the root key in a box you run, at the price of availability.
- **Payment rules.** Payment HSMs are certified under the PCI Security Standards Council's **PTS HSM** requirements as well as FIPS 140, and key blocks that bind each key to its use now blunt the classic key-type confusion API attacks.
- **Post-quantum.** After NIST published ML-KEM, ML-DSA and SLH-DSA in 2024 (FIPS 203 to 205, see [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})), the major HSM vendors added them in firmware. HSMs are also a natural home for stateful hash-based signatures (LMS, XMSS) for firmware signing, because the signer must never reuse a state.
- IBM's line moved on from the 4765 to newer cards (4767 and later), built on the same design.

> **Key idea:** each physical attack on HSMs (stolen keys, cutting, scraping, remanence, freezing, emissions) produced a layer of defence, and the best boxes now resist all of them. What still breaks them is logic: buggy firmware and command interfaces that leak secrets through valid requests.
