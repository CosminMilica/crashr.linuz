---
title: "Ideal boxes"
order: 2
level: cryptography
summary: "How cryptographers define a good cipher: perfect, concrete and semantic security, the random oracle, the birthday bound and attack models."
topics: ["random oracle", "birthday bound", "attack models", "semantic security"]
takeaways:
  - "Each primitive is an ideal random box: hash (long in, short out), stream cipher (short in, long out), block cipher, trapdoor."
  - "An 80-bit key can fall in under two weeks at 2^60 guesses a second, while 128 bits takes about ten trillion years."
  - "Collisions come after about 2^(n/2) tries (birthday bound), so signed hashes need at least 256 bits of output."
  - "Reusing a keystream cancels the key when you XOR the two ciphertexts (Venona); feed in a fresh nonce every time."
  - "Public-key encryption must be randomised, or an attacker just encrypts a guess and compares."
---

## What "secure" means

"This cipher is good" needs a precise meaning before anyone can prove or break it. Cryptographers use four models:

| Model | The question it answers |
|---|---|
| perfect secrecy | does the ciphertext tell the attacker anything at all, whatever computing power they have? (only the one-time pad and one-time authentication codes reach this) |
| concrete security | how much work does the best known attack need? A scheme is (t, ε)-secure if an attacker spending time t succeeds with probability at most ε |
| indistinguishability (the "standard model") | can an attacker who picks two messages of the same length tell which one was encrypted, with more than a negligible edge? |
| random oracle | does the primitive behave like an ideal random box, given the queries the attacker can make? |

**Concrete security** in numbers: at a billion billion (about 2<sup>60</sup>) guesses per second, an 80-bit key falls in under two weeks, while a 128-bit key takes about 2<sup>68</sup> seconds, roughly ten trillion years. That is why 128 bits is the normal minimum for symmetric keys today.

**Indistinguishability** is set up as a game. The attacker wins if they find an efficient way to tell apart things they shouldn't be able to tell apart. Note that the two messages must have the same length: most ciphers don't hide length, and the definition has to admit that. A **security proof** is usually a **reduction**: "if you could break my scheme, you could also break this primitive everyone already trusts". The strongest goal is **semantic security**: even an attacker who knows almost all of the plaintext, and can get any *other* ciphertext decrypted, learns nothing more from the target ciphertext.

## The random oracle

The **random oracle model** is less general but leads to simpler, faster designs. Picture an elf in a sealed box with dice and a scroll. For every query, the elf checks the scroll; if the question was asked before, it gives the same answer, otherwise it rolls a fresh random answer and writes it down. The elf only answers so many queries per second.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="A query goes to the oracle, which checks whether it has seen it before. If yes, it returns the stored answer. If no, it rolls a new random answer, records it in its scroll, and returns it.">
    <defs><marker id="ideal-elf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 40H198" marker-end="url(#ideal-elf-head)" />
    <path class="edge" d="M391 40H478" marker-end="url(#ideal-elf-head)" />
    <path class="edge" d="M295 60V98" marker-end="url(#ideal-elf-head)" />
    <path class="edge" d="M391 120H478" marker-end="url(#ideal-elf-head)" />
    <text class="edge-label" x="435" y="32">yes</text>
    <text class="edge-label" x="315" y="84">no</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="40" rx="8" /><text x="66" y="40">query x</text></g>
    <g class="node node--proc"><rect x="200" y="20" width="190" height="40" rx="8" /><text x="295" y="40">x in scroll?</text></g>
    <g class="node node--ok"><rect x="480" y="20" width="238" height="40" rx="8" /><text x="599" y="40">same answer</text></g>
    <g class="node node--call"><rect x="200" y="100" width="190" height="40" rx="8" /><text x="295" y="120">roll, record</text></g>
    <g class="node node--ok"><rect x="480" y="100" width="238" height="40" rx="8" /><text x="599" y="120">new answer</text></g>
  </svg>
  <figcaption>The oracle is consistent (same question, same answer) and otherwise completely random</figcaption>
</figure>

A real primitive is an algorithm, not an elf. We call it **pseudorandom** if no efficient test can tell it apart from the matching random oracle. Each primitive in this section is one kind of ideal box:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 395" role="img" aria-label="Five ideal boxes. A random function turns any message into an n-bit digest: a hash function. A random generator turns a key and nonce into a long keystream: a stream cipher. A random permutation encrypts a block under a key and can decrypt it back: a block cipher. A trapdoor permutation lets anyone encrypt with a public key, but only the owner can invert it: public-key encryption. A signature box lets only the owner sign, and anyone check: a digital signature.">
    <defs><marker id="ideal-box-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M163 30H268" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M482 30H588" marker-end="url(#ideal-box-head)" />
    <text class="edge-label" x="375" y="66">hash function</text>
    <path class="edge" d="M163 110H268" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M482 110H588" marker-end="url(#ideal-box-head)" />
    <text class="edge-label" x="375" y="146">stream cipher</text>
    <path class="edge" d="M163 183H268" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M482 183H588" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M588 197H482" marker-end="url(#ideal-box-head)" />
    <text class="edge-label" x="215" y="175">encrypt</text>
    <text class="edge-label" x="535" y="216">decrypt</text>
    <text class="edge-label" x="375" y="226">block cipher</text>
    <path class="edge" d="M163 263H268" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M482 263H588" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M588 277H482" marker-end="url(#ideal-box-head)" />
    <text class="edge-label" x="215" y="255">anyone</text>
    <text class="edge-label" x="535" y="296">owner only</text>
    <text class="edge-label" x="375" y="306">public-key encryption</text>
    <path class="edge" d="M163 343H268" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M482 343H588" marker-end="url(#ideal-box-head)" />
    <path class="edge" d="M588 357H482" marker-end="url(#ideal-box-head)" />
    <text class="edge-label" x="215" y="335">owner signs</text>
    <text class="edge-label" x="535" y="376">anyone checks</text>
    <text class="edge-label" x="375" y="386">digital signature</text>
    <g class="node node--muted"><rect x="1" y="12" width="160" height="36" rx="8" /><text x="81" y="30">any message</text></g>
    <g class="node node--proc"><rect x="270" y="12" width="210" height="36" rx="8" /><text x="375" y="30">random function</text></g>
    <g class="node node--ok"><rect x="590" y="12" width="168" height="36" rx="8" /><text x="674" y="30">n-bit digest</text></g>
    <g class="node node--muted"><rect x="1" y="92" width="160" height="36" rx="8" /><text x="81" y="110">key + nonce</text></g>
    <g class="node node--proc"><rect x="270" y="92" width="210" height="36" rx="8" /><text x="375" y="110">random generator</text></g>
    <g class="node node--ok"><rect x="590" y="92" width="168" height="36" rx="8" /><text x="674" y="110">long keystream</text></g>
    <g class="node node--muted"><rect x="1" y="172" width="160" height="36" rx="8" /><text x="81" y="190">key + block</text></g>
    <g class="node node--proc"><rect x="270" y="172" width="210" height="36" rx="8" /><text x="375" y="190">random permutation</text></g>
    <g class="node node--ok"><rect x="590" y="172" width="168" height="36" rx="8" /><text x="674" y="190">block</text></g>
    <g class="node node--muted"><rect x="1" y="252" width="160" height="36" rx="8" /><text x="81" y="270">public key + M</text></g>
    <g class="node node--call"><rect x="270" y="252" width="210" height="36" rx="8" /><text x="375" y="270">trapdoor perm.</text></g>
    <g class="node node--ok"><rect x="590" y="252" width="168" height="36" rx="8" /><text x="674" y="270">ciphertext</text></g>
    <g class="node node--muted"><rect x="1" y="332" width="160" height="36" rx="8" /><text x="81" y="350">private key + M</text></g>
    <g class="node node--call"><rect x="270" y="332" width="210" height="36" rx="8" /><text x="375" y="350">signature box</text></g>
    <g class="node node--ok"><rect x="590" y="332" width="168" height="36" rx="8" /><text x="674" y="350">signature</text></g>
  </svg>
  <figcaption>Five ideal boxes (centre) and the real primitive each one models (below it). Amber boxes are asymmetric: the two directions belong to different people</figcaption>
</figure>

## Random functions: hash functions

A **random function** takes an input of any length and returns a fixed-length output, say n bits. Same input, same output; otherwise the outputs look random. It models a **cryptographic hash function**. Uses include password storage (since the 1960s), forensic tools that hash every file on a seized disk so the court can see nothing was changed later, and proving you had a document by a date without revealing it.

A pseudorandom function gives three properties:

| Property | Meaning | Generic attack cost, n-bit output |
|---|---|---|
| one-way (preimage resistance) | given h(x), you can't find x | about 2<sup>n</sup> tries |
| second-preimage resistance | given x, you can't find another x' with the same hash | about 2<sup>n</sup> tries |
| collision resistance | you can't find *any* two inputs with the same hash | about 2<sup>n/2</sup> tries |

The output also leaks nothing about any part of the input, so hashing a value together with a secret key looks like a one-way encryption. That is only as safe as the hash is random: phone networks in the 1990s used a weak hash this way to authenticate SIM cards, and it was attacked. (The proper keyed construction, HMAC, is in [Hash functions]({{ site.baseurl }}{% link _sec/05-05-hash-functions.md %}).)

### The birthday bound

Why is collision search only 2<sup>n/2</sup>? In a class of 23 pupils the chance that two share a birthday is already over 50%. With about √N samples from N possible values, there are about N pairs, so a match is likely. The same maths was used in the 1930s to count fish by catching, ringing and re-catching them.

Consequences:

- A biometric system with a one-in-a-million false match rate is fine for **checking a claimed identity**, but useless for **finding** someone in a population: with only somewhat over a thousand people enrolled you expect the first pair who can be mistaken for each other.
- Where an attacker must answer a fresh challenge, collisions don't help, so short responses are fine. Military identify-friend-or-foe systems use 48 to 80 bits.
- Where someone signs a hash, collisions are fatal: a crook prepares two messages with the same hash, a harmless order and a mortgage on your house, gets you to sign the first and presents the signature on the second.

> **Note:** if you need collision resistance, use a hash with at least 256 bits of output, such as SHA-256 or SHA-3. MD5 (128 bits) and SHA-1 (160 bits) were weak even by this bound and are now fully broken; see [Hash functions]({{ site.baseurl }}{% link _sec/05-05-hash-functions.md %}).

## Random generators: stream ciphers

A **random generator** is the opposite shape: short input (the key), long output (the **keystream**). You XOR the keystream with your data to encrypt it, and XOR again to decrypt. It protects confidentiality only: as with the one-time pad, nothing detects changes, so integrity needs a separate mechanism.

The classic failure is **keystream reuse**. If two messages are encrypted with the same keystream, XOR-ing the two ciphertexts cancels the key and leaves the XOR of the two plaintexts, which ordinary text has enough redundancy to unpick. When Soviet embassies ran short of one-time tape in World War II and reused it, US and UK analysts read large amounts of it in the Venona project: a "two-time pad".

The fix is to feed in a fresh **nonce** ("number used once", also called IV or seed) with the key each time, such as a message counter, so the keystream starts somewhere new. Both sides must agree on it, even when an attacker tries to make them reuse an old one.

## Random permutations: block ciphers

A **block cipher** is modelled as a **random permutation**: input and output are blocks of the same fixed size (64 bits for DES, 128 for AES), and with the key it can be inverted. Each key selects one independent permutation, like a separate scroll for each key. Given the key, you can go both ways; without it, seeing plaintext-ciphertext pairs tells you nothing about any other pair. We write encryption of M under key K as `{M}K`.

The model makes attack types precise:

| Attack | What the attacker gets | Where it's realistic |
|---|---|---|
| known plaintext | some plaintext-ciphertext pairs | pay-TV: buy a decoder, compare films with the broadcast |
| chosen plaintext | ciphertexts of plaintexts they choose | anything that encrypts attacker input |
| chosen ciphertext | plaintexts of ciphertexts they choose | servers that decrypt whatever they receive |
| chosen plaintext/ciphertext | both | a "lunchtime attack": temporary access to someone's crypto device |
| related key | answers under keys related to the target, like K+1 | a block cipher used inside a hash function |

The attacker's goal is either a **forgery** (the answer to a query they never made) or **key recovery**.

Chosen plaintext is easier to arrange than it sounds. In 1942, US analysts suspected that the target the Japanese called "AF" was Midway. They had Midway report a broken water plant in clear, then read a Japanese message saying AF was short of water.

Precision matters when attacks are announced. The first big attacks on DES needed 2<sup>47</sup> chosen or 2<sup>43</sup> known plaintexts: a scientific milestone, but no real system leaks that much. Such attacks are called **certificational**: they hurt the cipher's certification, not real systems. They can still move the market, and sometimes later work turns them into practical exploits, so read the attack's requirements before panicking, or dismissing it.

## Trapdoor permutations: public-key encryption

**Public-key encryption** is a block cipher where the elf encrypts for anyone who names the public key, but decrypts only for the key's owner. Alice publishes her key; Bob, who has never met her, can encrypt to her. The model is a **trapdoor one-way permutation**: easy for everyone in one direction, reversible only with the secret trapdoor. Formally, key generation from a random input gives a public key and a private key such that:

1. the private key can't be computed from the public key;
2. anyone can encrypt a message with the public key;
3. only the private key decrypts it.

Real public-key encryption must be **randomised**: encrypting the same message twice gives different ciphertexts. Otherwise an attacker who guesses the plaintext ("yes" or "no"?) just encrypts the guess and compares.

## Digital signatures

A **digital signature** can be made by one principal and checked by anyone, like a handwritten signature or a seal. Software updates are the classic use: your computer checks that an update really comes from the vendor. The formal model mirrors public-key encryption: a private signing key that can't be derived from the public verification key, a signing function, and a verification function that answers TRUE or FALSE.

| Variant | Meaning |
|---|---|
| deterministic | the same message always gives the same signature |
| randomised | each signature differs, but all verify |
| with message recovery | the message can be read back out of the signature, saving space; postage-meter barcodes ("indicia") use this |
| without message recovery | the verifier must already have the message; the usual case |

In the usual case the message is hashed first and the hash is signed, so the hash must be **collision resistant** as well as one-way. The real algorithms follow later in this section.

> **Key idea:** each primitive is modelled as an ideal random box with a given shape: hash (any input, short output), stream cipher (short input, long output), block cipher (keyed and invertible), public-key and signature (invertible only by the key owner). Collisions come after about 2<sup>n/2</sup> tries, so size outputs for that.
