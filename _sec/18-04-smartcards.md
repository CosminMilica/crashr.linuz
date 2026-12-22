---
title: "Smartcards"
order: 4
level: tamper-resistance
summary: "Single-chip crypto modules from transit tickets to SIMs and TPMs: where smartcards came from, why a cheap card personalises an expensive device, what is inside the chip, and eSIMs and secure elements today."
topics: ["smartcard", "SIM", "ISO 7816", "secure element"]
takeaways:
  - "A smartcard is a whole computer on one die, powered, clocked and spoken to by a reader that may be hostile."
  - "Attacker effort tracks what one break is worth: a bank card gives one account, a universal pay-TV key gives a business."
  - "A cheap card carrying the identity lets operators keep expensive devices generic and replace the card after a break."
  - "Cards use ISO 7816 contacts and APDU commands, run Java Card or MULTOS, and keep PIN retry and value counters in EEPROM or Flash."
  - "eSIMs and secure elements keep the chip but move the weak point to provisioning and vendor-signed firmware."
---

## Billions of small boxes

There are tens of thousands of HSMs in use, but **billions** of single-chip crypto modules: non-volatile memory, input and output, usually a CPU, often some special logic, and defences against reading the memory out. Most are cards; some are shaped like keys. At one end sit transit tickets; in the middle, bank cards and the TPMs in most computers and phones; at the top, pay-TV cards and accessory-control chips built to hold out against capable, motivated attackers for as long as possible.

How much effort an attacker puts in depends on what one break is worth:

| Card | Secret | One break gives |
|---|---|---|
| bank card | a key per card | that one account |
| SIM | a key per subscriber | calls billed to your own account |
| pay-TV card | often one **universal** key in every card | counterfeit cards for everyone: a business |
| printer cartridge chip | the vendor's authentication secret | a whole aftermarket |

So pay-TV and accessory control drove the arms race told in the next module, much as the class breaks of MIFARE ([Cards & smart locks]({{ site.baseurl }}{% link _sec/13-04-cards-and-smart-locks.md %})) and car keys ([Protocols & replay]({{ site.baseurl }}{% link _sec/04-01-replay.md %})) did elsewhere.

## A short history

- **mid-1970s to mid-1980s**: smartcards developed in France.
- **late 1980s**: first use at scale, as the **SIM** (subscriber identity module) in GSM phones and as satellite-TV subscriber cards.
- **1994**: bank cards with chips in France and South Africa, then trials in the UK and Norway, leading to the **EMV** standard: rolled out in the rest of Europe from 2003 and the US from about 2015 (see [Chip & PIN]({{ site.baseurl }}{% link _sec/12-08-chip-and-pin.md %})).

The packaging varies but the chip is much the same:

| Form | Example |
|---|---|
| bank card size | payment cards, ID cards |
| small plug-in card | phone SIMs |
| shaped like a key | the "crypto ignition key" of the STU-III secure phones the US government used from 1987 to 2009; some prepayment meters and set-top boxes |
| soldered on a board | the TPM: essentially a smartcard chip with a different interface, used to check that the right software boots the computer |
| chip plus wire antenna | contactless cards; a car key is the same idea plus a battery for range |

The book calls all of these "smartcards" regardless of package, and so does this module.

### A cheap card personalises an expensive device

The SIM shows a pattern worth copying. Phones are made in bulk for the world market; the SIM holds the key that authenticates *you* to the network. Set-top boxes and smart meters work the same way: the expensive device is generic, the cheap card carries the identity and pays for the service, and after a successful attack the operator can replace the cards quickly and cheaply.

*Update:* phones are leaving the removable SIM behind. An **eSIM** is a SIM chip (an **eUICC**) soldered to the board, and operators download subscriber profiles to it over the air using the GSMA's remote provisioning standards; Apple's US iPhones dropped the SIM tray in 2022. An **iSIM** goes further and runs the SIM inside a certified secure area of the phone's or IoT module's main chip. The chip stays tamper-resistant; the weak point moves to the provisioning process, where talking an operator into sending your profile to a new device is the eSIM version of a SIM swap.

## Inside the chip

A typical smartcard is one die of up to about 25 mm² of silicon: bigger dies tend to crack when the card flexes.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="A card reader connects through a serial line to a single smartcard die. On the die, a CPU, a crypto engine and a random number generator sit on an internal bus together with three kinds of memory: ROM or Flash holding the program, EEPROM or Flash holding keys and counters, and RAM holding working data.">
    <defs><marker id="sc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="180" y="1" width="579" height="248" rx="12" /></g>
    <path class="edge" d="M121 110H198" marker-end="url(#sc-head)" />
    <path class="edge" d="M200 110H740" />
    <path class="edge" d="M285 70V110" />
    <path class="edge" d="M470 70V110" />
    <path class="edge" d="M655 70V110" />
    <path class="edge" d="M285 110V150" />
    <path class="edge" d="M470 110V150" />
    <path class="edge" d="M655 110V150" />
    <text class="edge-label" x="150" y="100">serial</text>
    <text class="edge-label" x="470" y="234">one die, up to about 25 mm²</text>
    <g class="node node--muted"><rect x="1" y="85" width="120" height="50" rx="8" /><text x="61" y="110">reader</text></g>
    <g class="node node--proc"><rect x="200" y="20" width="170" height="50" rx="8" /><text x="285" y="45">CPU</text></g>
    <g class="node node--call"><rect x="385" y="20" width="170" height="50" rx="8" /><text x="470" y="45">crypto engine</text></g>
    <g class="node node--call"><rect x="570" y="20" width="170" height="50" rx="8" /><text x="655" y="45">RNG</text></g>
    <g class="node node--proc"><rect x="200" y="150" width="170" height="60" rx="8" /><text x="285" y="170">ROM / Flash</text><text x="285" y="192">program</text></g>
    <g class="node node--ok"><rect x="385" y="150" width="170" height="60" rx="8" /><text x="470" y="170">EEPROM</text><text x="470" y="192">keys, counters</text></g>
    <g class="node node--proc"><rect x="570" y="150" width="170" height="60" rx="8" /><text x="655" y="170">RAM</text><text x="655" y="192">working data</text></g>
  </svg>
  <figcaption>Everything the attacker wants is on one die; the only way in by design is the serial line</figcaption>
</figure>

| Part | Cheap card | Better card |
|---|---|---|
| CPU | 8-bit (8051 or 6805 class) | 32-bit Arm |
| crypto | in software | a modular multiplier for public-key crypto and AES hardware, which is also easier to protect against side channels |
| RNG | maybe none | a hardware random number generator (covered later in this section) |
| program memory | ROM | ROM or Flash |
| data memory | EEPROM | EEPROM or Flash: account number, keys, **PIN retry counter**, **value counters** |
| working memory | RAM | RAM, for temporary data during a computation |

The outside world gets only a few connections, fixed by **ISO 7816**:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> VCC </code><small>power</small></span>
    <span class="part part--1"><code> RST </code><small>reset</small></span>
    <span class="part part--2"><code> CLK </code><small>clock</small></span>
    <span class="part part--plain"><code> GND </code><small>ground</small></span>
    <span class="part part--4"><code> VPP </code><small>programming voltage</small></span>
    <span class="part part--3"><code> I/O </code><small>serial data</small></span>
  </div>
  <figcaption>The contact pads of a chip card. Early cards took their EEPROM programming voltage from the VPP pad; SIMs now reuse it for the NFC link to the phone</figcaption>
</figure>

Every one of these pads, including power and clock, is supplied by the reader, which may be the attacker's. The next module shows how each was abused.

### Software on the card

ISO 7816 also defines a file-system-like access protocol and the **APDU** (application protocol data unit), the command a reader sends to a card application:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>00</code><small>class</small></span>
    <span class="part part--1"><code> A4 </code><small>SELECT</small></span>
    <span class="part part--2"><code>04 00</code><small>by app name</small></span>
    <span class="part part--plain"><code> 07 </code><small>length</small></span>
    <span class="part part--3"><code>A0000000041010</code><small>Mastercard app ID</small></span>
  </div>
  <figcaption>The first command of many payment transactions: the terminal asks the card to start its Mastercard application</figcaption>
</figure>

Cards run either one fixed application called through APDUs, or a card operating system such as **MULTOS** or **Java Card**, which runs apps written in a subset of Java. Java Card has shipped in billions of cards, more installs than almost any other operating system, and anyone can buy blank cards and write apps, criminals included. An **overlay SIM**, a programmable card 160 microns thick with contacts on both sides, sticks on top of a real card as a middleperson (see [Fraud and insiders]({{ site.baseurl }}{% link _sec/02-06-fraud-and-insiders.md %})).

## Secure elements today

*Update:* the same kind of chip now lives inside phones and gadgets as a **secure element**: Apple Pay's card keys sit in one, Google's Pixel phones have the Titan M2 chip, Android's StrongBox keystore requires a separate secure chip, and hardware crypto wallets use one to hold the seed. Larger security chips, enclaves in main processors and TPMs are covered later in this section.

> **Note:** a secure element enforces whatever its firmware says, and the vendor signs the firmware. In 2023 Ledger announced **Ledger Recover**, an optional paid service that splits a wallet's seed into three encrypted shares held by three companies. Many users had assumed the seed could never leave the chip; the outcry showed that "never" really meant "unless the next firmware update says otherwise".

> **Key idea:** a smartcard is a whole computer on one die, powered, clocked and spoken to by a reader that may be hostile. A cheap card carrying the identity lets operators keep expensive devices generic and replace the card when it is broken.
