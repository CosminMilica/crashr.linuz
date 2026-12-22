---
title: "Books, music, pay-TV"
order: 3
level: copyright-drm
summary: "Libraries and cassettes as friends of publishers, the MP3 shock, and the architecture of pay-TV conditional access: ECMs, EMMs, set-top box, smartcard, and the hybrid video scramblers of the 1990s."
topics: ["conditional access", "ECM", "set-top box", "scrambling"]
takeaways:
  - "Each copying scare, from libraries to cassettes, ended up building the market it was feared to kill."
  - "Pay-TV conditional access sends EMMs to manage entitlements and ECMs that let the card release the control word."
  - "The split puts bulk descrambling in a cheap fixed box chip and key management in a replaceable smartcard."
  - "Cut-and-rotate only rearranges a redundant picture, so adjacent lines can be matched back without any key."
  - "A scrambler must hide the content, not just reorder it."
---

## Every new copying technology was a scare

The history is a repeating pattern, and it is worth knowing because it was repeated again in the Napster years.

| Technology | Industry fear | What happened |
|---|---|---|
| circulating libraries (1800s) | printers feared lost sales | readers grew from tens of thousands to millions; people bought books they had first borrowed |
| cassette recorder (1960s) | home taping would kill records | a levy on blank tapes in some countries; a 20 kHz "spoiler tone" on one famous album meant to interfere with taping did not work on most equipment; the Walkman then made prerecorded cassettes big business |
| videocassette (1970s to 80s) | Hollywood refused to release films for home viewing; Macrovision added fake sync pulses to confuse recorders | easy to defeat; rentals sold VCRs; by 2000 cassette sales were most of Disney's income |
| MP3 (1990s) | CD audio was protected by size (about 650 MB); MP3 shrank a track to a few MB, and broadband shared it | the industry pushed for technical fixes, the start of the rights-management industry |

The lesson the book draws, again and again: the "threat" often builds the market. Libraries, rentals and cassettes made people want to own. Where copying turns into **counterfeiting** (a cassette with convincing packaging), it becomes an industrial problem solved by field agents, supply-chain tracing and prosecution, as with perfume and watches today.

Music has a long history of copying: Paganini handed out the parts for his concertos only just before a performance and collected them afterwards, and lost many of his works as a result. **Collecting societies** (the first in Paris in the 1850s) charge venues for performances and share the money among members, and in many countries they are legal monopolies. Works whose heirs are unknown ("orphan works") leave money with the society. The free-culture movement and pirate parties would restrict or abolish copyright, but have been outgunned on the world stage.

### Books and the Internet Archive

*Update:* ebooks revived the library question. The Internet Archive scanned print books and lent each one digitally to one reader at a time, and expanded the scheme during the 2020 pandemic. Four publishers sued; in *Hachette v. Internet Archive* a US district court ruled against the Archive in 2023, and the Second Circuit affirmed in 2024, rejecting the fair-use defence. The Archive said it would not take the case further. The dispute shows the old pattern in digital form: is a lending library of scans a library or a copier? Publishers pointed out that libraries license ebooks from them, with limits.

## Pay-TV needs conditional access

The 1980s videocassette gave way to broadcast pay-TV, which needed **conditional access**: the operator must control who can watch what. Reasons include rights bought for one country only (a satellite footprint covers many), channels that are illegal in some countries, and extra charges for single events such as boxing.

Generations:

| Generation | Technique | Break |
|---|---|---|
| 1st (1970s) | analog tricks: invert the picture now and then, mangle the sync pulses, spike the gain control | an oscilloscope and patience; no cryptanalysis needed |
| 2nd (late 1980s) | **hybrid**: analog video scrambled by a digital system with a smartcard (Videocrypt, Nagravision) | the subject of this and the next module |
| 3rd (early 2000s) | **digital**: block cipher over the whole stream (DVB) | see the next module |

## The architecture

A hybrid or digital system has three parts, and the split is clever economics.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 300" role="img" aria-label="Architecture of a pay-TV system. The operator's subscription management system sends entitlement management messages to cards and, with the scrambled video, embeds entitlement control messages in the broadcast. The broadcast reaches the set-top box, which passes the control messages to the smartcard. The smartcard checks entitlement and returns a control word. The set-top box's descrambler chip uses the control word to turn scrambled video into clear video for the television.">
    <defs><marker id="ptv-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="190" height="90" rx="8" /><text x="96" y="58">operator</text><text x="96" y="80">subscription</text><text x="96" y="102">management</text></g>
    <g class="node node--muted"><rect x="1" y="190" width="190" height="60" rx="8" /><text x="96" y="214">video, scrambled</text><text x="96" y="236">with control word</text></g>
    <g class="node node--proc"><rect x="290" y="30" width="190" height="220" rx="12" /><text x="385" y="52">set-top box</text></g>
    <g class="node node--call"><rect x="310" y="70" width="150" height="50" rx="8" /><text x="385" y="100">smartcard</text></g>
    <g class="node node--ok"><rect x="310" y="170" width="150" height="60" rx="8" /><text x="385" y="194">descrambler</text><text x="385" y="216">chip</text></g>
    <g class="node node--muted"><rect x="600" y="170" width="150" height="60" rx="8" /><text x="675" y="194">television</text><text x="675" y="216">clear video</text></g>
    <path class="edge" d="M191 75H308" marker-end="url(#ptv-head)" />
    <path class="edge" d="M191 220H308" marker-end="url(#ptv-head)" />
    <path class="edge" d="M385 120V168" marker-end="url(#ptv-head)" />
    <path class="edge" d="M460 200H598" marker-end="url(#ptv-head)" />
    <text class="edge-label" x="240" y="62">EMM, ECM</text>
    <text class="edge-label" x="250" y="205">broadcast</text>
    <text class="edge-label" x="393" y="148" text-anchor="start">control word</text>
    <text class="edge-label" x="530" y="188">clear</text>
  </svg>
  <figcaption>The expensive bulk work sits in a mass-produced chip; the secrets and subscriber rights sit in a cheap card the operator can replace</figcaption>
</figure>

1. **Subscription management** at the operator scrambles the video and embeds two kinds of messages in the broadcast: **EMMs** (entitlement management messages, addressed to one card or group: "you now have the sports package") and **ECMs** (entitlement control messages, sent with the programme and carrying the material for the next key).
2. The **set-top box** receives the signal and descrambles it. It does the heavy, fixed work in a custom chip with a long product life.
3. The **smartcard** personalises the box. The box hands it the ECMs; the card decides whether this subscriber is entitled, and if so returns a **control word**, the short-lived key that drives the descrambler. The same message can also say "card 123356: your subscriber hasn't paid, stop working."

The split puts the expensive, stable thing (bulk video processing) in the mass-produced box and the thing that may need replacing after a hack (key management) in a cheap token. Now that boxes cost a few dollars and shipping dominates, the card is often soldered in and the whole box replaced after a hack. Compare the same idea in SIMs ([Smartcards]({{ site.baseurl }}{% link _sec/18-04-smartcards.md %})).

## Scrambling the picture

With the cheap chips of the early 1990s, hybrid systems scrambled each video line by **transposition**: Videocrypt's **cut-and-rotate** cuts a line at a point given by a control byte and swaps the two halves. It needed analog-to-digital conversion, a line buffer and conversion back, which just fitted into a low-cost custom chip by 1990.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 170" role="img" aria-label="Cut-and-rotate scrambling. A plain video line is split at a cut point into a left part A and a right part B. The scrambled line carries B first, then A. The cut point changes from line to line under control of the keystream.">
    <defs><marker id="car-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="60" y="26">plain line</text>
    <g class="node node--proc"><rect x="120" y="8" width="180" height="40" rx="6" /><text x="210" y="28">A</text></g>
    <g class="node node--call"><rect x="300" y="8" width="240" height="40" rx="6" /><text x="420" y="28">B</text></g>
    <text class="edge-label" x="300" y="70">cut point (set by control byte)</text>
    <path class="edge" d="M300 76V90" />
    <text class="edge-label" x="60" y="124">scrambled</text>
    <g class="node node--call"><rect x="120" y="106" width="240" height="40" rx="6" /><text x="240" y="126">B</text></g>
    <g class="node node--proc"><rect x="360" y="106" width="180" height="40" rx="6" /><text x="450" y="126">A</text></g>
  </svg>
  <figcaption>The picture is only rearranged, not hidden: that redundancy is what the attack uses</figcaption>
</figure>

**The systemic weakness:** video is highly redundant, and neighbouring lines look alike, so an attacker can try cut points until adjacent lines match. Markus Kuhn did this in 1995 on a university supercomputer; by 2000 a PC could do it in real time. Had that been practical earlier, it would have broken every hybrid system outright, however good the card, because the picture can be recovered *without* the keys. What saved the operators for a few years was that nobody had the processing power. Hybrid systems still survive in some poorer markets, with frequent key changes to inconvenience pirates, whose real problem is distributing each new key to customers.

The big operators moved to digital in the early 2000s: a block cipher over the whole stream, with the same card-and-ECM structure (see [Block ciphers]({{ site.baseurl }}{% link _sec/05-03-block-ciphers.md %})).

## Since 2020

- **Cord-cutting.** Pay-TV peaked around 2008, with about 75% of US households, and Netflix and other broadband subscriptions took the market. Satellite and cable still exist, and sports remain the stronghold of live pay-TV.
- **Streaming now dominates recorded music and growing parts of video.** The old conditional access has moved into account management and DRM (covered later in this section). Netflix and others cracked down on password sharing in 2023, a modern form of licence enforcement.
- **Privacy.** The book's point stands: the record of everything you watch used to sit at a licence server; now it sits at the streaming service.

> **Key idea:** pay-TV separated the cheap, replaceable secret (a smartcard that releases control words) from the expensive, permanent hardware (a descrambler), but a scrambler that only rearranges a redundant signal can be broken without any keys, so the cipher must hide the content, not just reorder it.
