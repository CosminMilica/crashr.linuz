---
title: "Cards & smart locks"
order: 4
level: locks-and-alarms
summary: "Electronic entry control: why it wins on revocation, where the chain breaks, how MIFARE Classic and proximity cards were cloned, vendor lock-in, and the weak spots of home smart locks."
topics: ["access control", "MIFARE Classic", "card cloning", "smart locks"]
takeaways:
  - "Electronic locks fix revocation: a lost credential is cancelled in seconds and every door logs who passed."
  - "An electronic lock is a chain of credential, reader, wire, controller and server, and the weakest link decides."
  - "MIFARE Classic's 48-bit Crypto-1 was broken, so cards became as copyable as metal keys; 125 kHz cards have no protection."
  - "Today's baseline is AES cards like DESFire with a separate key per card, and readers must not accept every legacy format."
  - "Smart locks add risks: the cloud account, Bluetooth relay, the vendor going away, and a fail-secure or fail-safe choice."
---

## Why electronic locks win

Revocation is just one reason electronic locks keep taking market share. Hotels have used card locks since the 1970s, and today's products use contactless cards, PIN pads, biometrics and phones. When the system is online, a lost or stolen credential is cancelled in seconds, and every door logs who went through.

The vision is a **smart building** that knows who is where and ties physical to logical access: sound an alarm if someone without clearance is in a room where classified material is open, track valuable equipment as well as people, and save energy by switching off lights and air conditioning in empty rooms. Getting there is a long haul.

Electromechanical locks are hard to get right, because the locksmithing, the cryptography and the electromagnetics must all work together, and you only learn whether they do by testing. Two hotel-lock cases show the pattern:

| Case | What went wrong |
|---|---|
| Onity, 2012 | a power and programming socket on the outside of millions of hotel locks let a cheap microcontroller read the lock's secrets and open it; the full fix needed new hardware in every lock |
| Saflok ("Unsaflok"), disclosed 2024 | reading one ordinary keycard from a hotel let researchers forge a card opening any door there, on about three million locks; fixing it means updating every lock, encoder and card |

## The system, not the lock

For a big company the hard part is not one lock but hundreds of doors in hundreds of buildings, and every link of the chain can be attacked:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 222" role="img" aria-label="An electronic entry system as a chain: credential, reader and its wire, door controller, and server or cloud. Above each link is a typical attack: cloning or relaying the credential, sniffing or replaying the reader wire, tampering with or bypassing the controller and door, and taking over the admin account. Below each link is the matching defence: modern AES cards and distance bounding, OSDP secure channel, tamper switches with the controller on the secure side, and multi-factor login with patching.">
    <defs><marker id="pacs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M175 110H203" marker-end="url(#pacs-head)" />
    <path class="edge" d="M365 110H393" marker-end="url(#pacs-head)" />
    <path class="edge" d="M555 110H583" marker-end="url(#pacs-head)" />
    <path class="edge" d="M95 52V88" marker-end="url(#pacs-head)" />
    <path class="edge" d="M285 52V88" marker-end="url(#pacs-head)" />
    <path class="edge" d="M475 52V88" marker-end="url(#pacs-head)" />
    <path class="edge" d="M665 52V88" marker-end="url(#pacs-head)" />
    <path class="edge" d="M95 168V132" marker-end="url(#pacs-head)" />
    <path class="edge" d="M285 168V132" marker-end="url(#pacs-head)" />
    <path class="edge" d="M475 168V132" marker-end="url(#pacs-head)" />
    <path class="edge" d="M665 168V132" marker-end="url(#pacs-head)" />
    <g class="node node--call"><rect x="15" y="10" width="160" height="40" rx="8" /><text x="95" y="30">clone, relay</text></g>
    <g class="node node--call"><rect x="205" y="10" width="160" height="40" rx="8" /><text x="285" y="30">sniff, replay</text></g>
    <g class="node node--call"><rect x="395" y="10" width="160" height="40" rx="8" /><text x="475" y="30">tamper, bypass</text></g>
    <g class="node node--call"><rect x="585" y="10" width="160" height="40" rx="8" /><text x="665" y="30">take over admin</text></g>
    <g class="node node--proc"><rect x="15" y="90" width="160" height="40" rx="8" /><text x="95" y="110">card or phone</text></g>
    <g class="node node--proc"><rect x="205" y="90" width="160" height="40" rx="8" /><text x="285" y="110">reader + wire</text></g>
    <g class="node node--proc"><rect x="395" y="90" width="160" height="40" rx="8" /><text x="475" y="110">controller</text></g>
    <g class="node node--proc"><rect x="585" y="90" width="160" height="40" rx="8" /><text x="665" y="110">server, cloud</text></g>
    <g class="node node--ok"><rect x="15" y="170" width="160" height="40" rx="8" /><text x="95" y="190">AES, UWB</text></g>
    <g class="node node--ok"><rect x="205" y="170" width="160" height="40" rx="8" /><text x="285" y="190">OSDP secure</text></g>
    <g class="node node--ok"><rect x="395" y="170" width="160" height="40" rx="8" /><text x="475" y="190">tamper switch</text></g>
    <g class="node node--ok"><rect x="585" y="170" width="160" height="40" rx="8" /><text x="665" y="190">MFA, patching</text></g>
  </svg>
  <figcaption>Attacks (top) hit every link of the chain, not just the card; defences (bottom) must cover each one</figcaption>
</figure>

| Link | Typical weakness | Defence |
|---|---|---|
| credential | fixed ID or broken crypto, so it can be read at a distance and copied; or relayed in real time | cards with modern crypto and per-card keys; distance bounding for phones and fobs |
| reader and wire | the classic reader-to-controller link (Wiegand) is unencrypted, so a small device behind the reader can record and replay card data | OSDP with Secure Channel (encrypted, supervised); readers that hold no secrets |
| controller and door | the controller sits by the door on the public side, or the reader can be pulled off and its wires shorted | controller on the secure side; tamper switches that alarm |
| server or cloud | admin accounts with weak passwords; unpatched servers on the office network | multi-factor login, segregated network, patching, audit of who has which rights |

## Lock-in

Only a few firms sell large entry-control systems, and they make their money the way other systems houses do: from **lock-in**, in the economic rather than the locksmithing sense. A door lock that costs perhaps $10 to make sells for $200, held in place by proprietary cabling and card formats; the limit is what it costs to rip out and replace the whole system (see [Links and lock-in]({{ site.baseurl }}{% link _sec/08-06-links-and-lock-in.md %})). The book describes one organisation that chose MIFARE cards simply because several vendors supported them, kept metal master-keyed locks on office doors, and hoped to move to locks that run off standard building Ethernet once such parts became affordable.

## MIFARE Classic: a case study

Then the card itself was broken. NXP's MIFARE Classic used **Crypto-1**, a secret cipher with a 48-bit key (a length shaped by 1990s export controls), plus a weak random number generator and a protocol that leaked keystream through its error handling. It dominated transport ticketing and was in tens of thousands of buildings.

| Year | Event |
|---|---|
| 2007 | Karsten Nohl and colleagues partly reverse-engineer the chip |
| 2008 | Flavio Garcia's team at Nijmegen publish a full analysis and show how to subvert Dutch transport tickets; NXP goes to court to stop publication and loses |
| after | transport operators add fraud detection; in buildings, card keys become as copyable as metal ones |

What cloning means in a building:

- anyone who holds a card briefly can copy it, just as with a metal key;
- a fake reader on a door copies the card of everyone who uses it, including cleaners (every door in a building) and security patrols (every door in every building);
- a reader hidden in a coffee cup held at chest height copies cards worn on lanyards.

The economics moved too. One vendor sold hotel locks near cost and made its profit on replacement cards at about $1 each; once cheap compatible cards appeared, that business model collapsed. NXP responded with cards carrying a digital signature, so a lock could tell it held a *genuine* weak card.

Firms with many buildings on one staff card had two choices: replace every lock and card at once, or stay with NXP's successors. "Hardened" Classic cards fixed the implementation bugs but kept the 48-bit cipher, and were broken too. DESFire cards used triple-DES and later AES, though the first DESFire fell to a side-channel (power analysis) attack in 2011. Reader makers captured some of the value by building multi-technology readers that accept several card families plus phones over NFC and Bluetooth, and some now add ultra-wideband (IEEE 802.15.4z) to measure distance (see [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %})).

### Card families today

| Card family | Protection | Status |
|---|---|---|
| 125 kHz proximity cards (HID Prox, EM4100 and similar) | none: the card just broadcasts a fixed number | read from a short distance and copied with cheap handheld tools; still widely installed |
| MIFARE Classic, including "hardened" versions | Crypto-1, 48-bit | broken; in 2024 researchers also found a hardware backdoor key in widely used Classic-compatible cards made by Fudan, letting them be cloned in minutes |
| legacy HID iCLASS | proprietary crypto with a key shared by standard readers | broken around 2010 when that key was extracted |
| DESFire EV2/EV3 and similar | AES, mutual authentication, a separate key per card | today's baseline, if keys are managed well and diversified (see [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %})) |
| phone credentials (NFC wallet badges, Bluetooth apps) | the phone's secure hardware; revocable over the air | growing; Bluetooth "unlock as you approach" can be relayed |

> **Note:** a building is only as strong as the weakest card its readers still accept. Multi-technology readers left in "accept everything" mode keep 125 kHz and Classic cards working long after the upgrade.

The whole field has become too complex for the architect or building services manager who traditionally bought locks. That is one more reason the CISO's team has to take an interest in physical security.

## Smart locks at home

Consumer smart locks (Wi-Fi or Bluetooth deadbolts, keypads, fingerprint readers, remote unlock through an app, and increasingly the Matter smart-home standard) bring the same lessons to the front door:

| Weak spot | Why it matters | What helps |
|---|---|---|
| the cloud account | whoever controls the app account can open the door; reused passwords and weak recovery are the usual way in | a unique password, MFA or passkeys (see [Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %})); review who has shared access |
| Bluetooth proximity unlock | a relay makes a distant phone seem near; in 2022 NCC Group relayed Bluetooth Low Energy to open a Tesla Model 3 and a Kwikset/Weiser Kevo smart lock | require a deliberate tap; distance bounding with UWB |
| the vendor | servers shut down, firms are sold, firmware stops getting patches | local control that works offline; a vendor with a stated support period |
| the backup cylinder | many smart locks keep a cheap pin-tumbler cylinder for emergencies | everything in [Metal keys]({{ site.baseurl }}{% link _sec/13-03-metal-keys.md %}) still applies |
| power failure | a dead battery or a power cut must leave the door in a defined state | **fail-secure** (stays locked) for stores and server rooms; **fail-safe** (unlocks) where fire exits require it |
| the log | it records who came and went | useful evidence, and also a surveillance tool for whoever reads it |

Cars went the same way. Keyless entry is open to relays, and since about 2022 thieves have also injected messages into the car's internal CAN bus through wiring reachable from outside, such as at a headlight. [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}) covers both.

> **Key idea:** an electronic lock is a distributed system: credential, reader, wiring, controller and server. It fixes revocation, but only if every link is secure, legacy cards are retired, and the vendor's lock-in doesn't keep you on broken technology.
