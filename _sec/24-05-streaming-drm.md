---
title: "Streaming DRM"
order: 5
level: copyright-drm
summary: "DRM on a general-purpose PC: licences and content keys, Windows rights management, FairPlay, Widevine and Encrypted Media Extensions, security levels, and why software obfuscation only buys time."
topics: ["DRM", "Widevine", "EME", "obfuscation"]
takeaways:
  - "On a PC the owner is the attacker, so streaming DRM is pay-TV's bulk encryption plus per-customer licence keys, in software."
  - "EME hands key exchange to a CDM the page cannot inspect; Widevine, PlayReady and FairPlay share one file via Common Encryption."
  - "Software-only levels (Widevine L3) get broken and limited to low resolution; hardware-backed L1 guards the premium catalogue."
  - "HDCP and the analogue route mean DRM raises the cost of a perfect copy but never makes one impossible."
  - "Obfuscation, packers and white-box crypto only buy time, and buyers cannot tell good from bad."
---

## The hard problem

A PC can copy any file perfectly and send it anywhere. Worse, from the content owner's point of view the **PC owner is the attacker**: the person who has to be kept from copying is the person who holds the machine, the debugger and the time. Software DRM was tried in the mid-1990s (InterTrust, whose patents were later worth a nine-figure payout) for newspapers and journals, long before music and video had the bandwidth.

The computer industry said this was impossible on a general-purpose machine. The music and film industries were a fraction of its size, but they owned the content the PC and phone makers wanted to play, and they had more clout with lawmakers. DRM shipped anyway.

> **Note:** compare pay-TV conditional access earlier in this section: the same pattern of **bulk encryption** (one encrypted copy for everyone) plus **per-customer key management** (a licence or smartcard that is cheap to replace). Streaming DRM is that design with the smartcard replaced by software and, later, by the trusted hardware of the Enclaves sections ([rings and enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}), [building on enclaves]({{ site.baseurl }}{% link _sec/20-05-building-on-enclaves.md %})).

## Windows media rights management

Microsoft's first big scheme, **WMRM**, shows the whole pattern:

| Piece | Role |
|---|---|
| **content key** | encrypts the media once; the store keeps the encrypted file on a streaming server |
| **licence** | object ID, a key seed and a **rights language** ("play 5 times", "may burn to CD") |
| **licence server** | creates the licence per customer and encrypts it to the public key of that customer's player |
| **"individualised black box"** | the player component that holds the private key and does the key management, hidden in a file and replaced through Windows Update when it is reverse-engineered |

Hackers reverse-engineered the black box from time to time and Microsoft patched it each time. The same company's **Trusted Computing** push of the early 2000s (a trusted path to the screen and speakers) failed commercially and technically, but left us TPMs for trusted boot, TrustZone and, later, SGX. **Information Rights Management** tried to give every user DRM for their own documents ("this email vanishes in a month"). It met corporate resistance to lock-in and never worked across ecosystems; today you get much the same inside a single cloud suite. WMRM was later replaced by **PlayReady**.

The low point of the era was Sony's **XCP** (2005): a music CD that installed a hidden rootkit on the PC to block other players. Microsoft classed it as malware and removed it. A copy-protection scheme that is itself malware shows what happens when the PC owner is treated as the enemy.

## FairPlay, EME and the modern flow

Apple's **FairPlay** had the same shape: tunes encrypted under master keys, keys delivered encrypted to the player. The browser version of the idea is **Encrypted Media Extensions (EME)**. The web page asks the browser to play encrypted media, and the browser hands the key exchange to a **content decryption module (CDM)** that the web page cannot inspect. The W3C adopted it despite fierce opposition (a standard that effectively excludes browsers that can't get a CDM licence); it later became a formal W3C Recommendation (2017).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="Modern streaming DRM flow. A CDN serves encrypted media segments to the player in the browser. The player passes them through EME to the content decryption module. The module sends a licence request to the licence server, which checks the account and the device security level and returns a wrapped content key. The module decrypts and decodes inside protected memory and sends the picture to the display over a protected link.">
    <defs><marker id="sdrm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M90 54V100" marker-end="url(#sdrm-head)" />
    <path class="edge" d="M180 122H290" marker-end="url(#sdrm-head)" />
    <path class="edge" d="M440 100V32H600" marker-end="url(#sdrm-head)" />
    <path class="edge" d="M680 54V122H472" marker-end="url(#sdrm-head)" />
    <path class="edge" d="M380 144V190" marker-end="url(#sdrm-head)" />
    <path class="edge" d="M470 212H560" marker-end="url(#sdrm-head)" />
    <text class="edge-label" x="190" y="82">encrypted segments</text>
    <text class="edge-label" x="235" y="112">EME</text>
    <text class="edge-label" x="520" y="22">licence request</text>
    <text class="edge-label" x="570" y="112">wrapped key</text>
    <text class="edge-label" x="490" y="180">clear frames</text>
    <g class="node node--muted"><rect x="1" y="10" width="180" height="44" rx="8" /><text x="91" y="32">CDN</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="180" height="44" rx="8" /><text x="91" y="122">browser + EME</text></g>
    <g class="node node--call"><rect x="290" y="100" width="180" height="44" rx="8" /><text x="380" y="122">CDM</text></g>
    <g class="node node--muted"><rect x="600" y="10" width="159" height="44" rx="8" /><text x="679" y="32">licence server</text></g>
    <g class="node node--ok"><rect x="290" y="190" width="180" height="44" rx="8" /><text x="380" y="212">decrypt + decode</text></g>
    <g class="node node--muted"><rect x="560" y="190" width="199" height="44" rx="8" /><text x="659" y="212">display + HDCP</text></g>
  </svg>
  <figcaption>The page and the player never see a content key; the licence server decides, per device, whether to hand one out</figcaption>
</figure>

Three systems cover almost every device, and services ship one encrypted file that all three can decrypt thanks to the **Common Encryption** standard (the same ciphertext, different licence formats):

| System | Owner | Typical devices |
|---|---|---|
| **Widevine** | Google | Chrome, Firefox, Android, many smart TVs |
| **PlayReady** | Microsoft | Edge, Xbox, many TVs and set-top boxes |
| **FairPlay** | Apple | Safari, iPhone, iPad, Apple TV |

The licence server is the policy point. It sees which account and which **device security level** is asking, and can refuse 4K to a weak device:

- **Widevine L1**: decryption and video handling happen inside a trusted execution environment, so the key and the clear frames never reach normal memory.
- **Widevine L3**: everything runs in software in the browser or app, which an attacker who owns the machine can study. Services often limit these devices to lower resolutions.
- **PlayReady** has the same split: its higher level (SL3000) requires hardware-backed protection.

Software-only levels have been broken again and again, which is exactly what the "player owner is the enemy" model predicts. The right reading of the levels is **economic**: a software break gives you a copy of a low-resolution stream, while a hardware break is rarer and costs the attacker a chip-level attack (see [Chip arms race]({{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %}) and [Worth protecting]({{ site.baseurl }}{% link _sec/18-09-worth-protecting.md %})). A key leaked from one device model can be **revoked** for that model, as pay-TV cards were.

The book argues that the standard excludes open-source browsers. In practice the CDM is a closed binary that vendors licence or distribute separately; browsers such as Firefox download Widevine as a plug-in, and the dispute is about who may ship a browser that plays Netflix at all.

> **Note:** the last link, from decoder to display, is protected by **HDCP**, which has also had its keys leaked and its protocol broken; analogue and capture-card routes remain. DRM raises the cost of a perfect copy. It does not make one impossible.

## Obfuscation

Where a key must sit in software the attacker controls, the defender can only **hide**, so early DRM, dongle checks and licence checks all relied on obscurity, and kids with disassemblers beat them. Where possible, vendors moved the secret to a server or to trusted hardware instead.

That is not always possible. **Runtime application self-protection (RASP)** is used by mobile apps that must run on rooted or jailbroken phones (banking apps, authenticators): the goal is to protect cryptographic keys from an attacker who controls the OS. This is the same threat model as the old Windows media player.

| Technique | Idea | Why it only buys time |
|---|---|---|
| **Obfuscating compilers** | scramble code so it is hard to understand | patient reverse engineers and better decompilers; an early Intel DVD-player tool resisted two weeks of testing and then fell to a one-person month-long effort |
| **Renewal** | move and change the key-handling code regularly (the black box) | only works if the maintainers are capable and motivated |
| **Packers** | encrypt the program body behind a changing header (malware does the same) | the program must decrypt itself in memory to run |
| **Custom virtual machine** | run the crypto in an odd instruction set, then obfuscate the VM | each deployment is its own puzzle, but nobody can say how hard |
| **White-box crypto** | bake the key into lookup tables so even full memory access reveals no key | published designs were broken by running the code many times and analysing its traces, a cousin of the [power analysis]({{ site.baseurl }}{% link _sec/19-03-timing-and-power.md %}) attacks |

Theory agrees with practice. A 2001 result (Barak and others) showed that a general-purpose obfuscator with a strong guarantee cannot exist. *Update:* since 2013, cryptographers have built **indistinguishability obfuscation** candidates, and a 2020-21 result derived one from better-understood assumptions; these remain far too slow and large for real software. Practical obfuscation is therefore an arms race, not a proof.

The real trouble is **evaluation**. If a tester fails to extract the key in a fortnight, that tells you nothing about someone with a month. Buyers can't tell good obfuscation from bad, so you get the **lemons market** of [Beyond the chip]({{ site.baseurl }}{% link _sec/18-08-beyond-the-chip.md %}), and naive buyers of RASP from confident salespeople should expect the worst. Lighter tools exist: ProGuard-style shrinkers that incidentally rename Java code, and the International Obfuscated C Code Contest for fun.

## Since 2020

- **EME and CDMs are the norm.** A browser that wants to play subscription video needs a CDM licence. Software-only levels (such as Widevine L3) continue to be broken and to be limited to lower quality; hardware-backed levels (L1, PlayReady SL3000) are used for the premium catalogue.
- **Apple Music replaced iTunes** on the Mac in 2019, with FairPlay-protected downloads for subscribers.
- **Banking apps and platform attestation.** European banks use RASP-style checks, and phones add hardware-backed attestation such as Play Integrity, which gives the app a verdict about the device (see [Worth protecting]({{ site.baseurl }}{% link _sec/18-09-worth-protecting.md %})).

> **Key idea:** DRM on an open computer is a licence plus a key that must reach a machine owned by the enemy. Obfuscation and software CDMs only raise the price of a break; hardware-backed levels, per-device revocation and server-side policy are what keep the valuable content out of the cheap attacks.
