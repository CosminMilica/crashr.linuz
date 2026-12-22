---
title: "Codes & quorums"
order: 3
level: nuclear-command
summary: "Authentication codes that no computer can break, the one-way codes that protect maintainers, and secret sharing: letting any k of n people arm, but never fewer."
topics: ["authentication codes", "secret sharing", "two-person rule", "k-of-n"]
takeaways:
  - "One-time authentication codes resist any computing power; bound both impersonation and substitution separately."
  - "AES-GCM and ChaCha20-Poly1305 tags use this idea: a one-time tag whose key comes from a cipher."
  - "Splitting a key in halves is weak; Shamir sharing lets any `k` of `n` shares rebuild it while `k - 1` reveal nothing."
  - "Pick `n` so quorums survive losses, keep delegation from putting two shares in one pair of hands, and expect collusion."
---

## Authentication codes

Command messages must be **authentic**: an enemy who controls the radio link must not be able to forge or alter an order. Nuclear command drove the theory of **one-time authentication codes**, the modern form of the bank test keys in [Old ciphers]({{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %}). A keyed function turns the message into a short **tag** (authenticator). Because each key is used only once, the protection is **unconditional**: it doesn't depend on how much computing power the attacker has. It does for integrity what the one-time pad does for secrecy.

Even an unbreakable code can be guessed, so the designer bounds two **deception probabilities**:

| Attack | The attacker | Bounded by |
|---|---|---|
| **impersonation** | invents a valid message from nothing | how many valid codes exist among all possible ones |
| **substitution** | sees one valid message and turns it into another | how much one valid message reveals about the key |

They are separate goals, and a scheme can be strong at one and useless at the other. A toy example:

| Part | Value |
|---|---|
| message space | numbers `000` to `999` |
| secret key, part 1 | "advance" is sent as an even number, "withdraw" as an odd one |
| secret key, part 2 | a valid number leaves remainder `25` when divided by `331` |
| valid codes | `356` = advance; `025` or `687` = withdraw |
| impersonation | a random number is valid about 1 time in 330 |
| substitution | see `356`, subtract `331`, send `025`: success every time |

Real schemes choose the arithmetic so both probabilities are small. Like other authentication, these codes may or may not hide the message, may use an arbitrator (or several, so no single one must be trusted), and may be combined with an ordinary cipher for secrecy. The universal-hash tags of AES-GCM and ChaCha20-Poly1305 are exactly this mix: an unconditionally secure one-time tag whose one-time key comes from a cipher (see [Cipher modes]({{ site.baseurl }}{% link _sec/05-04-cipher-modes.md %})).

Authentication codes are the **mirror image of error-correcting codes**. An error-correcting code makes it easy to find the nearest valid codeword to a damaged one; an authentication code makes finding any valid codeword impossible without the key. Both designers optimise length: the shortest key for a given bound on deception.

## Keys inside weapons

Codes are the easy part. A working command system also needs:

- **key control built into the weapon** that resists disarming or dismantling by anyone without the right key;
- a way to **generate keys and load them** into weapons and control devices;
- defences against **social engineering of maintenance staff**;
- **one-wayness**: a technician who unlocks one weapon to change its battery must not learn the universal unlock code;
- **recovery and re-keying** after a crisis in which weapons were authorised and then stood down.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 92" role="img" aria-label="The universal unlock code and a weapon's identifier go into a one-way function, which produces that weapon's own code. A maintainer only ever sees the weapon's code, and cannot work back to the universal code.">
    <defs><marker id="oneway-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 30H266" marker-end="url(#oneway-head)" />
    <path class="edge" d="M450 30H546" marker-end="url(#oneway-head)" />
    <path class="edge" d="M548 82H162" stroke-dasharray="6 6" />
    <text class="edge-label" x="214" y="20">+ weapon ID</text>
    <text class="edge-label" x="355" y="74">no way back</text>
    <g class="node node--call"><rect x="2" y="6" width="160" height="48" rx="8" /><text x="82" y="30">universal</text></g>
    <g class="node node--proc"><rect x="270" y="6" width="180" height="48" rx="8" /><text x="360" y="30">one-way f</text></g>
    <g class="node node--ok"><rect x="550" y="6" width="168" height="48" rx="8" /><text x="634" y="30">weapon code</text></g>
  </svg>
  <figcaption>Each weapon's code is derived from the top code, never the other way round</figcaption>
</figure>

The book reports that US systems now get this one-wayness from public-key cryptography (one-way functions would also do), so real systems mix unconditional and computational security.

## Why shared control

From the late 1970s two fears grew:

- a **decapitation** strike could kill the national command authority and leave the arsenal intact but unusable;
- in a real crisis, **communications** from the top to field commanders might not survive (electromagnetic pulse, jamming, destroyed links).

The answer was a backup system that activates in a crisis, in which **combinations** of office holders or commanders can jointly arm weapons. Submarine-launched missiles are the clearest case: they exist to strike back after the home country is destroyed, so they must remain usable when nobody at home can send a code. The UK keeps arming material in safes aboard each submarine, with the Prime Minister's handwritten "letters of last resort" on when to use them; if the officers agree, they can fire.

## Splitting a key

| Method | How | Problem |
|---|---|---|
| **halves** | each of two people holds half the key | each half must be as long as the full key, or one traitor halves the work |
| **sum** | each holds a random number; the key is their sum (or XOR) | all must be present; fine for one-time codes, but combining banking keys this way later enabled API attacks |
| **secret sharing** | Blakley and Shamir, both in 1979: any `k` of `n` shares rebuild the key, fewer reveal nothing | the general solution |

The idea in pictures: hide the secret as the point where a line crosses an axis, and give each person a different point on the line. Two points fix a line, so any two holders can find the secret. One point alone fits infinitely many lines, so one holder learns nothing at all.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 290" role="img" aria-label="A vertical axis holds the secret code C, where a line crosses it. Four shares are points on that line. Any two shares fix the line and so reveal C. A single share, share 1, lies on many other possible lines, drawn dashed, which cross the axis at other places, so one share alone says nothing about C.">
    <path class="edge" d="M80 276V30" />
    <text class="edge-label" x="80" y="18">code axis</text>
    <path class="edge" d="M80 200L612 36" />
    <path class="edge" d="M80 70L320 218" stroke-dasharray="6 6" />
    <path class="edge" d="M80 250L330 84" stroke-dasharray="6 6" />
    <g class="node node--muted"><rect x="74" y="64" width="12" height="12" rx="6" /></g>
    <g class="node node--muted"><rect x="74" y="244" width="12" height="12" rx="6" /></g>
    <text class="edge-label" x="50" y="75">?</text>
    <text class="edge-label" x="50" y="255">?</text>
    <g class="node node--call"><rect x="72" y="192" width="16" height="16" rx="8" /></g>
    <text class="edge-label" x="45" y="205">C</text>
    <g class="node node--proc"><rect x="214" y="151" width="12" height="12" rx="6" /></g>
    <g class="node node--proc"><rect x="334" y="114" width="12" height="12" rx="6" /></g>
    <g class="node node--proc"><rect x="454" y="77" width="12" height="12" rx="6" /></g>
    <g class="node node--proc"><rect x="574" y="40" width="12" height="12" rx="6" /></g>
    <text class="edge-label" x="220" y="196">share 1</text>
    <text class="edge-label" x="356" y="151">share 2</text>
    <text class="edge-label" x="476" y="114">share 3</text>
    <text class="edge-label" x="596" y="77">share 4</text>
  </svg>
  <figcaption>2-of-n: two points fix the line and its crossing C; one point (dashed lines) could mean any code</figcaption>
</figure>

**Shamir's** version uses polynomials instead of geometry: for a `k`-of-`n` rule, pick a random polynomial of degree `k − 1` whose value at zero is the secret, and give each holder one point on it. Any `k` points determine the polynomial; `k − 1` points leave every secret equally likely. Like the one-time pad, that is unconditional.

## Weighted rules

Shares can carry different weights. Suppose the rule after the Prime Minister's death is: **any two ministers, any three generals, or one minister and two generals**. Put the secret where a line meets an axis, embed that line in a plane that also meets the axis only at the secret, give ministers points on the line and generals points on the plane:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 280" role="img" aria-label="Four cases. Two ministers hold two points on the line, which fix the line and give the code C. Three generals hold three points on the plane, which fix the plane and give C. One minister and two generals also give three points on the plane, so they get C. Two generals alone have only two points on the plane, which is not enough, so they learn nothing.">
    <defs><marker id="quorum-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="4" width="740" height="62" rx="10" />
    <rect class="band" x="0" y="72" width="740" height="62" rx="10" />
    <rect class="band" x="0" y="140" width="740" height="62" rx="10" />
    <rect class="band" x="0" y="208" width="740" height="66" rx="10" />
    <path class="edge" d="M302 35H372" marker-end="url(#quorum-head)" />
    <path class="edge" d="M556 35H616" marker-end="url(#quorum-head)" />
    <path class="edge" d="M302 103H372" marker-end="url(#quorum-head)" />
    <path class="edge" d="M556 103H616" marker-end="url(#quorum-head)" />
    <path class="edge" d="M302 171H372" marker-end="url(#quorum-head)" />
    <path class="edge" d="M556 171H616" marker-end="url(#quorum-head)" />
    <path class="edge" d="M302 241H372" marker-end="url(#quorum-head)" />
    <path class="edge" d="M556 241H616" marker-end="url(#quorum-head)" />
    <g class="node node--proc"><rect x="14" y="15" width="288" height="40" rx="8" /><text x="158" y="35">2 ministers</text></g>
    <g class="node node--proc"><rect x="14" y="83" width="288" height="40" rx="8" /><text x="158" y="103">3 generals</text></g>
    <g class="node node--proc"><rect x="14" y="151" width="288" height="40" rx="8" /><text x="158" y="171">1 minister + 2 generals</text></g>
    <g class="node node--muted"><rect x="14" y="221" width="288" height="40" rx="8" /><text x="158" y="241">2 generals</text></g>
    <g class="node node--proc"><rect x="374" y="15" width="182" height="40" rx="8" /><text x="465" y="35">fix the line</text></g>
    <g class="node node--proc"><rect x="374" y="83" width="182" height="40" rx="8" /><text x="465" y="103">fix the plane</text></g>
    <g class="node node--proc"><rect x="374" y="151" width="182" height="40" rx="8" /><text x="465" y="171">fix the plane</text></g>
    <g class="node node--muted"><rect x="374" y="221" width="182" height="40" rx="8" /><text x="465" y="241">too few points</text></g>
    <g class="node node--ok"><rect x="618" y="15" width="108" height="40" rx="8" /><text x="672" y="35">C</text></g>
    <g class="node node--ok"><rect x="618" y="83" width="108" height="40" rx="8" /><text x="672" y="103">C</text></g>
    <g class="node node--ok"><rect x="618" y="151" width="108" height="40" rx="8" /><text x="672" y="171">C</text></g>
    <g class="node node--muted"><rect x="618" y="221" width="108" height="40" rx="8" /><text x="672" y="241">nothing</text></g>
  </svg>
  <figcaption>A minister's point lies on the line, and so also on the plane: it counts as one general</figcaption>
</figure>

Extended to more dimensions, or to general algebra instead of lines and planes, this links weapons, commanders and options in rules as complex as you need. It also inspired **threshold signatures**, where the key is never rebuilt in one place at all (see [Signing & blinding]({{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %})). Everyday uses today: HashiCorp Vault and OpenBao split their unseal key with Shamir's scheme (by default any 3 of 5 shares), and exchanges and custodians require "any two officers" to move funds from a cold wallet.

## Making quorums work

- **Pick `n` for survival.** Military systems typically use 2-of-`n`, with `n` large enough that two holders are still alive and reachable after combat losses.
- **Watch delegation.** If a commander dies, the deputy must not end up holding both shares. Banks have the same problem when two officers must approve a large payment: delegation rules must never put both keys in one pair of hands (see [The access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %})).
- **Expect collusion.** In some civilian systems several insiders conspire. A pay-TV pirate buys dozens of subscriber cards and extracts all their secrets, so the operator needs schemes that survive many compromised members and can trace leaked keys back to them (the Copyright section covers this **traitor tracing**).

> **Key idea:** one-time authentication codes protect orders against any amount of computing power, and secret sharing turns "two people must agree" from a procedure into mathematics: any `k` of `n` shares rebuild the code, `k − 1` reveal nothing.
