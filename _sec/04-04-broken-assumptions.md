---
title: "Broken assumptions"
order: 4
level: protocols
summary: "Attacks that change the message, protocols that fail when the world around them changes, and chosen protocol attacks that reuse your key."
topics: ["message manipulation", "environment change", "chosen protocol", "key reuse"]
takeaways:
  - "Authenticate the content and its sequence, not just the sender: replayed tokens, pulses and satellite commands all worked."
  - "Protocols fail when the world moves under their assumptions: stripe data went from harmless to secret yet stayed in clear."
  - "In a chosen protocol attack the attacker designs a new protocol that makes you sign or answer for another; one key, one job."
  - "Cross-protocol attacks are real: DROWN broke modern TLS through a server still speaking SSLv2 with the same RSA key."
---

## Manipulating the message

The attacks so far impersonate someone. Others change what the message *says*:

| Target | Manipulation | Defence |
|---|---|---|
| prepayment meter that remembers only the last token | feed two old tokens in turn: ABABAB... | remember every token used, or use counters |
| taximeter fed by pulses from a gearbox sensor | a pulse generator in the cable adds fake distance | authenticate the sensor stream |
| truck tachograph recording speed and hours | a device drops pulses, so the truck seems slow or parked | encrypted pulses from a sealed sensor (digital tachographs) |
| satellite control commands | replay a manoeuvre command until the fuel runs out | accept each command only once |

The lesson: authenticate the *content* and its *sequence*, not just the sender. Monitoring and control systems need this as much as logins do.

## Changing the environment

A common cause of protocol failure is that the world changes until the design assumptions no longer hold. In 1993 the Netherlands had an epidemic of "phantom withdrawals" from cash machines. Victims had all used one filling station near Utrecht, where a staff member had wiretapped the cable between the card reader and its PC to copy the magnetic stripes, and simply watched customers type their PINs. A gang did the same in Britain once chip and PIN arrived in the mid-2000s: they wiretapped perhaps 200 filling stations, filmed PINs with CCTV, and cashed magnetic-stripe clones in countries whose ATMs still read the stripe.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="At a shop, the PIN pad sends the PIN encrypted towards the bank, but a camera can see the PIN being typed. The card's stripe goes from the card reader to the shop PC in clear, and a wiretap on that line copies it.">
    <defs><marker id="tap-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M193 30H127" marker-end="url(#tap-head)" />
    <path class="edge" d="M337 30H495V98" marker-end="url(#tap-head)" />
    <path class="edge" d="M127 120H193" marker-end="url(#tap-head)" />
    <path class="edge" d="M337 120H433" marker-end="url(#tap-head)" />
    <path class="edge" d="M557 120H633" marker-end="url(#tap-head)" />
    <path class="edge" d="M385 124V188" marker-end="url(#tap-head)" />
    <text class="edge-label" x="416" y="22">{PIN}K</text>
    <text class="edge-label" x="160" y="110">swipe</text>
    <text class="edge-label" x="385" y="110">in clear</text>
    <text class="edge-label" x="418" y="160">copies</text>
    <g class="node node--call"><rect x="5" y="10" width="120" height="40" rx="8" /><text x="65" y="30">camera</text></g>
    <g class="node node--proc"><rect x="195" y="10" width="140" height="40" rx="8" /><text x="265" y="30">PIN pad</text></g>
    <g class="node node--muted"><rect x="5" y="100" width="120" height="40" rx="8" /><text x="65" y="120">card</text></g>
    <g class="node node--proc"><rect x="195" y="100" width="140" height="40" rx="8" /><text x="265" y="120">card reader</text></g>
    <g class="node node--muted"><rect x="435" y="100" width="120" height="40" rx="8" /><text x="495" y="120">shop PC</text></g>
    <g class="node node--ok"><rect x="635" y="100" width="120" height="40" rx="8" /><text x="695" y="120">bank</text></g>
    <g class="node node--call"><rect x="320" y="190" width="130" height="34" rx="8" /><text x="385" y="207">wiretap</text></g>
  </svg>
  <figcaption>Only the PIN was protected; the stripe crossed an untrusted shop in clear</figcaption>
</figure>

Why did such a design last more than a decade, through a major technology change? The card standards of the early 1980s rested on two assumptions that quietly stopped being true:

| Assumption (early 1980s) | What changed |
|---|---|
| the stripe holds no secrets (card number, expiry), only the PIN is secret | after a wave of forgery, banks added authentication codes to the stripe, so stripe data became worth stealing |
| card equipment sits only in trusted places: ATMs and bank counters | debit cards spread to terminals in every kind of shop |

Together: secret data, sent in clear, through untrusted machines. The change was so gradual that nobody saw it coming. Chip cards now authenticate themselves cryptographically, and Mastercard, for one, has announced it will phase out the magnetic stripe entirely.

## Chosen protocol attacks

Governments and vendors like **multi-function** credentials: one card for ID, banking and transport, or one phone that authenticates you everywhere. Singapore once tried a bank card that doubled as military ID, which raises the question of whether a captain whose card is swallowed by an ATM on Saturday night can take his ship to sea before Monday.

A **chosen protocol attack** turns reuse into an exploit: given a target protocol, the attacker designs a *new* protocol that attacks it, and persuades users to run it with the same key. Suppose phones sign challenges for everything, including the age checks on adult sites. A crooked site can then mount a "Mafia in the middle":

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 330" role="img" aria-label="The Mafia site orders gold coins from a dealer, who asks for a signature on transaction data X. The site asks a visiting customer to sign X as proof of age, gets the signature made with the customer&#x27;s key K, and forwards it to the dealer, who ships the gold.">
    <defs><marker id="mafia-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126.667 46V326" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V326" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M633.333 46V326" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M384 80H629.333" marker-end="url(#mafia-head)" />
    <path class="edge" d="M629.333 124H384" marker-end="url(#mafia-head)" />
    <path class="edge" d="M376 168H130.667" marker-end="url(#mafia-head)" />
    <path class="edge" d="M130.667 212H376" marker-end="url(#mafia-head)" />
    <path class="edge" d="M384 256H629.333" stroke-dasharray="7 5" marker-end="url(#mafia-head)" />
    <text class="edge-label" x="506.667" y="71">1. buy 10 gold coins</text>
    <text class="edge-label" x="506.667" y="115">2. please sign X</text>
    <text class="edge-label" x="253.333" y="159">3. prove your age: sign X</text>
    <text class="edge-label" x="253.333" y="203">4. sig<tspan baseline-shift="sub" font-size="10">K</tspan>(X)</text>
    <text class="edge-label" x="506.667" y="247">5. sig<tspan baseline-shift="sub" font-size="10">K</tspan>(X)</text>
    <g class="node node--proc"><rect x="76.6667" y="6" width="100" height="40" rx="8" /><text x="126.667" y="26">customer</text></g>
    <g class="node node--call"><rect x="321" y="6" width="118" height="40" rx="8" /><text x="380" y="26">Mafia site</text></g>
    <g class="node node--proc"><rect x="569.833" y="6" width="127" height="40" rx="8" /><text x="633.333" y="26">coin dealer</text></g>
    <g class="node node--call"><rect x="557.333" y="280" width="152" height="32" rx="8" /><text x="633.333" y="296">ships the gold</text></g>
  </svg>
  <figcaption>A chosen protocol attack: the customer's key signs a payment it thinks is an age check</figcaption>
</figure>

When thousands of customers complain about the charges at the end of the month, the site and the gold are gone. In the 1990s exactly this kind of flaw got into international standards: the signature and authentication standards could be run back to back. Many protocols that are secure alone break once their keys are reused elsewhere.

Rules that follow:

- **One key, one job.** Never use a key in two protocols, and label what each signature means (domain separation).
- **Don't let others bootstrap off your security.** Banks that send login codes by SMS rely on the phone company's identity checks, and **SIM swap** fraud attacks exactly that, as the People section describes.
- **Keep applications apart.** If one phone does everything, the banking app must be isolated from the rest, the subject of the Access control section.

Cross-protocol attacks are real, not theory. **DROWN** (2016) let attackers decrypt modern TLS sessions by talking to a server, often a different one sharing the same RSA key, that still supported the obsolete SSLv2. And WebAuthn, from [Relays & reflections]({{ site.baseurl }}{% link _sec/04-03-relays.md %}), is designed against the Mafia attack: one authenticator keeps a separate credential per site and signs the requesting origin, so one site cannot get you to sign for another.

> **Key idea:** protocols fail when the world moves under their assumptions or when one key serves two protocols. Write the assumptions down, revisit them as the system spreads, and give every key exactly one job.
