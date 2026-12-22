---
title: "Key distribution"
order: 5
level: protocols
summary: "Trust on first use (the resurrecting duckling), how a trusted server introduces two strangers, and the freshness flaw in Needham-Schroeder."
topics: ["TOFU", "key distribution", "Needham-Schroeder", "freshness"]
takeaways:
  - "Trust on first use means the device imprints on the first key it sees, like the resurrecting duckling; first contact wins."
  - "A trusted third party introduces strangers: Sam gives Alice and Bob a session key, each copy under their own key with Sam."
  - "In Needham-Schroeder Bob must assume the key is fresh, so a stolen old session key lets an attacker replay the old ticket."
  - "Timestamps in the ticket fix the replay and bound how long revoked keys work; design revocation in from day one."
---

## The resurrecting duckling

Protocols that manage cryptographic **keys** are a class of their own. In the Internet of Things, keys are often set up physically, with a policy of **trust on first use** (TOFU):

- A digital truck tachograph, after a factory reset, trusts the first key it receives over the cable from its speed sensor.
- A HomePlug AV powerline adapter in "just works" mode trusts the first key it sees. If your new adapter pairs with the neighbour's, press reset and try again. A "secure mode" makes you type in a key printed on the box; most people have no reason to bother.

Frank Stajano and Ross Anderson called this the **resurrecting duckling**: a newly hatched duckling imprints on the first moving, quacking thing it sees, even if that is the farmer. A device that imprints on the wrong "mother" must be killed and resurrected into a newborn state, which is what the reset button does.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 24 640 96" role="img" aria-label="A newborn device imprints on the first key it sees and becomes imprinted, obeying only that key. A reset, its death, returns it to the newborn state.">
    <defs><marker id="duck-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 58H418" marker-end="url(#duck-head)" />
    <path class="edge" d="M418 82H222" marker-end="url(#duck-head)" />
    <text class="edge-label" x="320" y="48">first key it sees</text>
    <text class="edge-label" x="320" y="102">reset (death)</text>
    <g class="node node--muted"><rect x="40" y="50" width="180" height="40" rx="8" /><text x="130" y="70">newborn</text></g>
    <g class="node node--ok"><rect x="420" y="50" width="180" height="40" rx="8" /><text x="510" y="70">imprinted</text></g>
  </svg>
  <figcaption>Once imprinted, the device obeys only its "mother" key until it is reset</figcaption>
</figure>

You use TOFU every day. The first time you [connect with SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %}) to a server, you accept its host key and `known_hosts` remembers it; a later change raises an alarm. Bluetooth "Just Works" pairing is TOFU too, while smart-home standards such as Matter use a setup code printed on the device, like HomePlug's secure mode. TOFU is only as safe as that first contact: whoever is there first wins.

## Introductions by a trusted third party

For remote devices, the usual answer goes back to the late 1970s, when cash machines were an early customer: two principals who share no key are **introduced** by a trusted third party. Call them Alice, Bob and Sam. Each shares a long-term key with Sam: K<sub>AS</sub> and K<sub>BS</sub>. (In real life they are programs: to mate a replacement key with a car, the car could play Alice, the new key Bob, and the manufacturer Sam.)

| Step | Message | Meaning |
|---|---|---|
| 1 | A → S : A, B | "I'm Alice and I want to talk to Bob" |
| 2 | S → A : {A, B, K<sub>AB</sub>, T}K<sub>AS</sub>, {A, B, K<sub>AB</sub>, T}K<sub>BS</sub> | a new session key K<sub>AB</sub> with timestamp T, one copy for each of them |
| 3 | A → B : {A, B, K<sub>AB</sub>, T}K<sub>BS</sub>, {M}K<sub>AB</sub> | Alice forwards Bob's copy and sends her message M |

Each "certificate" holds the same key, readable only by the principal it is meant for. The timestamp lets both check freshness, and its expiry limits how long a revoked user's keys stay useful. This shared-key style leads to Kerberos; public-key protocols such as TLS and SSH are covered in the Cryptography section.

## The Needham-Schroeder protocol

The famous ancestor of most key distribution protocols, published in 1978, uses nonces instead of timestamps:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 380" role="img" aria-label="Alice asks Sam for a key to talk to Bob, sending her nonce NA. Sam replies, under the key he shares with Alice, with NA, Bob&#x27;s name, a new session key KAB and a ticket for Bob. Alice forwards the ticket to Bob. Bob challenges Alice with NB under KAB and she answers with NB minus one. Bob has nothing in the ticket that tells him KAB is fresh.">
    <defs><marker id="ns-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M80 46V376" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M440 46V376" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M670 46V376" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M436 80H84" marker-end="url(#ns-head)" />
    <path class="edge" d="M84 124H436" marker-end="url(#ns-head)" />
    <path class="edge" d="M444 218H666" marker-end="url(#ns-head)" />
    <path class="edge" d="M666 312H444" marker-end="url(#ns-head)" />
    <path class="edge" d="M444 356H666" marker-end="url(#ns-head)" />
    <text class="edge-label" x="260" y="71">1. A, B, N<tspan baseline-shift="sub" font-size="10">A</tspan></text>
    <text class="edge-label" x="260" y="115">2. {N<tspan baseline-shift="sub" font-size="10">A</tspan>, B, K<tspan baseline-shift="sub" font-size="10">AB</tspan>, {K<tspan baseline-shift="sub" font-size="10">AB</tspan>, A}K<tspan baseline-shift="sub" font-size="10">BS</tspan>}K<tspan baseline-shift="sub" font-size="10">AS</tspan></text>
    <text class="edge-label" x="555" y="209">3. {K<tspan baseline-shift="sub" font-size="10">AB</tspan>, A}K<tspan baseline-shift="sub" font-size="10">BS</tspan></text>
    <text class="edge-label" x="555" y="303">4. {N<tspan baseline-shift="sub" font-size="10">B</tspan>}K<tspan baseline-shift="sub" font-size="10">AB</tspan></text>
    <text class="edge-label" x="555" y="347">5. {N<tspan baseline-shift="sub" font-size="10">B</tspan> − 1}K<tspan baseline-shift="sub" font-size="10">AB</tspan></text>
    <g class="node node--muted"><rect x="30" y="6" width="100" height="40" rx="8" /><text x="80" y="26">Sam S</text></g>
    <g class="node node--proc"><rect x="390" y="6" width="100" height="40" rx="8" /><text x="440" y="26">Alice A</text></g>
    <g class="node node--proc"><rect x="620" y="6" width="100" height="40" rx="8" /><text x="670" y="26">Bob B</text></g>
    <g class="node node--ok"><rect x="350.5" y="148" width="179" height="32" rx="8" /><text x="440" y="164">N<tspan baseline-shift="sub" font-size="10">A</tspan> matches: fresh</text></g>
    <g class="node node--call"><rect x="472" y="242" width="287" height="32" rx="8" /><text x="615.5" y="258">is K<tspan baseline-shift="sub" font-size="10">AB</tspan> fresh? Bob cannot tell</text></g>
  </svg>
  <figcaption>Alice can check freshness with her nonce; Bob has no nonce in the message that brings him the key</figcaption>
</figure>

| Step | What happens |
|---|---|
| 1 | Alice tells Sam who she is, whom she wants, and her nonce N<sub>A</sub> |
| 2 | Sam sends, under K<sub>AS</sub>: her nonce back (so she knows it is fresh), the new key K<sub>AB</sub>, and a ticket for Bob |
| 3 | Alice forwards the ticket {K<sub>AB</sub>, A}K<sub>BS</sub> to Bob |
| 4, 5 | Bob checks that Alice holds K<sub>AB</sub> with a challenge-response on his nonce N<sub>B</sub> |

The flaw: Bob must **assume** K<sub>AB</sub> is fresh. Nothing in message 3 shows when Sam made it; Alice could have waited a year between steps 2 and 3. So if an attacker, Charlie, ever gets an old session key, he can replay the old ticket and pass Bob's check forever:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 292" role="img" aria-label="Charlie holds an old session key KAB and the old ticket for Bob. He replays message 3, answers Bob&#x27;s challenge correctly because he knows KAB, and Bob accepts him as Alice.">
    <defs><marker id="nsatk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 46V288" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M480 46V288" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M164 130H476" stroke-dasharray="7 5" marker-end="url(#nsatk-head)" />
    <path class="edge" d="M476 174H164" marker-end="url(#nsatk-head)" />
    <path class="edge" d="M164 218H476" marker-end="url(#nsatk-head)" />
    <text class="edge-label" x="320" y="121">3. {K<tspan baseline-shift="sub" font-size="10">AB</tspan>, A}K<tspan baseline-shift="sub" font-size="10">BS</tspan>  (replayed)</text>
    <text class="edge-label" x="320" y="165">4. {N<tspan baseline-shift="sub" font-size="10">B</tspan>}K<tspan baseline-shift="sub" font-size="10">AB</tspan></text>
    <text class="edge-label" x="320" y="209">5. {N<tspan baseline-shift="sub" font-size="10">B</tspan> − 1}K<tspan baseline-shift="sub" font-size="10">AB</tspan></text>
    <g class="node node--call"><rect x="105.5" y="6" width="109" height="40" rx="8" /><text x="160" y="26">Charlie C</text></g>
    <g class="node node--proc"><rect x="430" y="6" width="100" height="40" rx="8" /><text x="480" y="26">Bob B</text></g>
    <g class="node node--call"><rect x="39" y="60" width="242" height="32" rx="8" /><text x="160" y="76">has old K<tspan baseline-shift="sub" font-size="10">AB</tspan> + old ticket</text></g>
    <g class="node node--call"><rect x="354.5" y="242" width="251" height="32" rx="8" /><text x="480" y="258">talks to 'Alice' over K<tspan baseline-shift="sub" font-size="10">AB</tspan></text></g>
  </svg>
  <figcaption>The Denning-Sacco replay: an old session key, once leaked, works forever</figcaption>
</figure>

This replay was published by Dorothy Denning and Giovanni Sacco in 1981. It also makes **revocation** hard: if Alice is fired, Sam must remember everyone he ever gave a key for talking to her and warn them all, and those logs grow forever unless keys expire. Timestamps (as in the table above, and in [Kerberos]({{ site.baseurl }}{% link _sec/04-06-kerberos.md %})) fix it, as would letting Bob put his own nonce into the ticket.

Who was wrong? The simple view is that Needham and Schroeder made a mistake. The book leans to another view: 1978 was a gentler world that assumed all users behave and attacks come from outside. Under those assumptions the protocol is sound; the assumptions shifted. Either way it is the same lesson as [Broken assumptions]({{ site.baseurl }}{% link _sec/04-04-broken-assumptions.md %}).

> **Key idea:** a key is only as fresh as the proof each party has of it. For every message, ask who can check freshness, and design revocation in from day one.
