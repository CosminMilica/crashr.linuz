---
title: "Old ciphers"
order: 1
level: cryptography
summary: "Crypto vocabulary, and what Caesar, Vigenère, the one-time pad, Playfair and bank test keys still teach."
topics: ["one-time pad", "frequency analysis", "integrity", "test keys"]
takeaways:
  - "A huge key space is not security: substitution ciphers fall to frequency analysis because plaintext statistics survive."
  - "Vigenere repeats show the key length (Kasiski); any reuse of key material leaks structure."
  - "The one-time pad gives perfect secrecy but no integrity: change the ciphertext and the plaintext changes with it."
  - "A good block cipher needs diffusion (avalanche): flip one input bit and about half the output bits flip."
  - "Test keys were the first MACs, and universal hashing turned them into the idea behind AES-GCM tags."
---

## Why you need some crypto

Cryptography is the main tool for protecting distributed systems, and it is hard to get right. Most real failures are not broken algorithms: they are strong algorithms protecting the wrong thing, used the wrong way, or offered by libraries with unsafe defaults. A security engineer doesn't need to be a mathematician, but needs enough intuition to spot a bad construction, the way a surgeon needs some physiology.

You can approach crypto at three levels: the **intuitions**, the **mathematics** that makes them precise and gives proofs, and the **engineering**: which tools we use and how they fail. This section stays with the first and the third.

| Term | Meaning |
|---|---|
| cryptography | designing ciphers |
| cryptanalysis | breaking them |
| cryptology, "crypto" | both |
| plaintext, ciphertext | the input and output of encryption |
| symmetric (shared-key, secret-key) | one key both encrypts and decrypts |
| asymmetric (public-key) | separate keys for encryption and decryption |
| digital signature | an asymmetric primitive: one party signs, anyone can check |

The basic building blocks, or **primitives**, fit on one map:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 310" role="img" aria-label="Crypto primitives fall into three families. Symmetric primitives are block ciphers such as AES, stream ciphers such as ChaCha20, and message authentication codes such as HMAC. Hash functions include SHA-256 and SHA-3. Asymmetric primitives are public-key encryption such as RSA and ML-KEM, and signatures such as ECDSA and Ed25519.">
    <defs><marker id="old-map-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 148L188 86" marker-end="url(#old-map-head)" />
    <path class="edge" d="M141 160L188 178" marker-end="url(#old-map-head)" />
    <path class="edge" d="M141 168L188 248" marker-end="url(#old-map-head)" />
    <path class="edge" d="M340 74L388 34" marker-end="url(#old-map-head)" />
    <path class="edge" d="M340 80H388" marker-end="url(#old-map-head)" />
    <path class="edge" d="M340 86L388 126" marker-end="url(#old-map-head)" />
    <path class="edge" d="M340 180H388" marker-end="url(#old-map-head)" />
    <path class="edge" d="M340 249L388 234" marker-end="url(#old-map-head)" />
    <path class="edge" d="M340 261L388 276" marker-end="url(#old-map-head)" />
    <path class="edge" d="M570 30H608" marker-end="url(#old-map-head)" />
    <path class="edge" d="M570 80H608" marker-end="url(#old-map-head)" />
    <path class="edge" d="M570 130H608" marker-end="url(#old-map-head)" />
    <path class="edge" d="M570 180H608" marker-end="url(#old-map-head)" />
    <path class="edge" d="M570 230H608" marker-end="url(#old-map-head)" />
    <path class="edge" d="M570 280H608" marker-end="url(#old-map-head)" />
    <g class="node node--muted"><rect x="1" y="137" width="140" height="36" rx="8" /><text x="71" y="155">crypto</text></g>
    <g class="node node--proc"><rect x="190" y="62" width="150" height="36" rx="8" /><text x="265" y="80">symmetric</text></g>
    <g class="node node--proc"><rect x="190" y="162" width="150" height="36" rx="8" /><text x="265" y="180">hash</text></g>
    <g class="node node--proc"><rect x="190" y="237" width="150" height="36" rx="8" /><text x="265" y="255">asymmetric</text></g>
    <g class="node node--ok"><rect x="390" y="12" width="180" height="36" rx="8" /><text x="480" y="30">block cipher</text></g>
    <g class="node node--ok"><rect x="390" y="62" width="180" height="36" rx="8" /><text x="480" y="80">stream cipher</text></g>
    <g class="node node--ok"><rect x="390" y="112" width="180" height="36" rx="8" /><text x="480" y="130">MAC</text></g>
    <g class="node node--ok"><rect x="390" y="162" width="180" height="36" rx="8" /><text x="480" y="180">hash function</text></g>
    <g class="node node--ok"><rect x="390" y="212" width="180" height="36" rx="8" /><text x="480" y="230">public-key enc</text></g>
    <g class="node node--ok"><rect x="390" y="262" width="180" height="36" rx="8" /><text x="480" y="280">signature</text></g>
    <g class="node node--muted"><rect x="610" y="12" width="148" height="36" rx="8" /><text x="684" y="30">AES</text></g>
    <g class="node node--muted"><rect x="610" y="62" width="148" height="36" rx="8" /><text x="684" y="80">ChaCha20</text></g>
    <g class="node node--muted"><rect x="610" y="112" width="148" height="36" rx="8" /><text x="684" y="130">HMAC</text></g>
    <g class="node node--muted"><rect x="610" y="162" width="148" height="36" rx="8" /><text x="684" y="180">SHA-256, SHA-3</text></g>
    <g class="node node--muted"><rect x="610" y="212" width="148" height="36" rx="8" /><text x="684" y="230">RSA, ML-KEM</text></g>
    <g class="node node--muted"><rect x="610" y="262" width="148" height="36" rx="8" /><text x="684" y="280">ECDSA, Ed25519</text></g>
  </svg>
  <figcaption>The three families of primitives, with a common modern example of each</figcaption>
</figure>

The old ciphers below are worth a few minutes because each one failed in a way that modern designs still have to avoid.

## Substitution and frequency

Julius Caesar wrote `D` for `A`, `E` for `B`, and so on: every letter shifted by a fixed amount. In modern terms the shift is the **key**. A mafia boss used almost the same scheme with digits until 2006, when Italian police read his notes and caught him.

A **monoalphabetic substitution** uses any scrambled alphabet as the key, so there are far too many keys to try. It still falls to **frequency analysis**: in English, `e`, `t`, `a`, `o`, `i`, `n` are much more common than `q` or `z`, and letter pairs have their own statistics. A computer needs a few hundred letters of ciphertext, fewer if it can guess probable words.

> **Note:** a huge key space is not security. The cipher must also hide the statistics of the plaintext.

There are two ways to do better:

| Kind | Idea |
|---|---|
| stream cipher | the encryption rule changes with each symbol's position in the stream |
| block cipher | encrypt several symbols at once, as one block |

## Vigenère: a repeating key

The Vigenère cipher adds a keyword, repeated, to the plaintext, letter by letter, with `A` = 0 ... `Z` = 25 and wrap-around: `C = P + K mod 26`. Caesar is the special case of a one-letter key.

```
plain   wewillattackatdawnwewillattack
key     keykeykeykeykeykeykeykeykeykey
cipher  GIUSPJKXRKGIKXBKALGIUSPJKXRKGI
```

It looked unbreakable for three centuries. Friedrich Kasiski published the attack in 1863: when the same plaintext lines up with the same part of the key, the same ciphertext appears, at a distance that is a multiple of the key length. Above, `GIUSPJ` repeats after 18 letters, so the key length divides 18. Guess 3, split the ciphertext into three columns, and each column is just a Caesar cipher open to frequency analysis.

**Lesson:** any reuse of key material leaks structure.

## The one-time pad

If the key is truly random, as long as the message, and never reused, you get the **one-time pad** (Vernam, during World War I). Every plaintext of the right length is equally likely, whatever computing power the attacker has. Claude Shannon proved this is **perfect secrecy**, and that it needs at least as many keys as possible messages, so the one-time pad is essentially the only way to get it.

The same property means the ciphertext proves nothing about what was sent:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 140" role="img" aria-label="The same ciphertext KQZBMR decrypts to attack under the key kxgbkh and to defend under the key hmuxzo. Without the key, both are equally likely.">
    <defs><marker id="old-otp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 62L448 32" marker-end="url(#old-otp-head)" />
    <path class="edge" d="M172 78L448 108" marker-end="url(#old-otp-head)" />
    <text class="edge-label" x="310" y="34">key kxgbkh</text>
    <text class="edge-label" x="310" y="118">key hmuxzo</text>
    <g class="node node--proc"><rect x="1" y="50" width="170" height="40" rx="8" /><text x="86" y="70">KQZBMR</text></g>
    <g class="node node--ok"><rect x="450" y="10" width="188" height="40" rx="8" /><text x="544" y="30">attack</text></g>
    <g class="node node--call"><rect x="450" y="90" width="188" height="40" rx="8" /><text x="544" y="110">defend</text></g>
  </svg>
  <figcaption>One ciphertext, two keys, two equally valid plaintexts</figcaption>
</figure>

That is great for secrecy and terrible for **integrity**. Anyone who knows or guesses the plaintext can change the ciphertext so it decrypts to a message of their choice, without knowing the rest of the key. Secrecy and integrity are different properties, and a cipher that gives you one can give you none of the other.

The pad's other price is key material: as much key as traffic. It was used for top-level links (the US-USSR hotline from 1963), but most stream ciphers instead **expand a short key into a long keystream** with a pseudorandom generator and combine it with the data. The keystream must be **unpredictable**: seeing lots of it must not let anyone predict more. Passing statistical randomness tests is not enough. The rotor machines of World War II, such as Enigma, were mechanical keystream generators; breaking them at Bletchley Park helped start the computer industry.

## Playfair: an early block cipher

Playfair (1854) puts a keyed alphabet in a 5×5 grid and encrypts **pairs** of letters using their positions in it. Statistics of letter pairs are much flatter than those of single letters, so it needs far more ciphertext to break than Vigenère. It was a field cipher in both world wars.

Its flaw: change one plaintext letter and often only one ciphertext letter changes. Patterns survive, and with enough text the grid can be rebuilt. A good block cipher needs **diffusion**, also called the **avalanche effect**: flipping any input bit should flip about half the output bits, unpredictably.

Block size matters too: DES uses 64-bit blocks, AES 128-bit blocks. But a big block is not enough. If an account number always sits in the same block and the key doesn't change, it always encrypts the same way, and an attacker can **cut and paste** blocks from two messages: take the payee block from one payment he caused and the amount block from someone else's large payment. Unless one block covers the whole message, the blocks must be bound together. That is the job of the modes of operation in [Modes of operation]({{ site.baseurl }}{% link _sec/05-04-cipher-modes.md %}).

## Test keys: the first MACs

Telegraph clerks could alter payment orders, and banks learned that neither secret code books nor stream ciphers stop this: a crooked clerk who sees enough traffic learns which code word means "1,000" and which means "1,000,000", and swaps them.

Their fix, used from the late 19th century to the 1980s, was the **test key**: secret tables map each part of the payment (amount digits, currency, date) to numbers, which are added up, and the sum is sent with the message. It is **one-way**: the test can be computed from the message and tables, but one test doesn't reveal the tables. It wasn't strong (a patient analyst with a few dozen to a few hundred messages could rebuild the tables), but real frauds were rare because attackers also had to understand bank procedures.

Two modern ideas come from here:

- **One-way functions** are older still: in 1678 Robert Hooke published a sorted anagram of his law of springs to claim priority without revealing it. That is a **commitment**, covered in [Hash functions]({{ site.baseurl }}{% link _sec/05-05-hash-functions.md %}).
- **Universal hashing** turns test keys into a perfect tool. With a fresh key `(k1, k2)` per message and a large prime `p`, the tag `A = k1·M + k2 mod p` can't be forged with better than a lucky-guess chance, even by an attacker with unlimited computing power, for the same reason the one-time pad is secure. The authentication tags of AES-GCM and ChaCha20-Poly1305 are built on this idea.

## Asymmetric ideas

Some systems use different keys to encrypt and decrypt. A web site's certificate holds a **public key**; your browser uses it to set up an encrypted TLS session that only the holder of the matching **private key** can read. A **digital signature** reverses the roles: only the private key can sign, and anyone with the public key can check.

The post box is the paper analogy: anyone can drop a letter in, only the owner can read it. The failures carry over too:

| Post | Public-key crypto |
|---|---|
| wrong address, by error or deception | a false public key substituted for the real one |
| mail redirected by a fraudster | traffic routed to an attacker's endpoint |
| postman or burglar steals the letter | the end computer is hacked |
| police open the mail with a warrant | keys or plaintext obtained by legal compulsion |

How these primitives work is covered later in this section. Making sure a public key really belongs to the right person is a recurring problem in later sections.

> **Key idea:** old ciphers failed through leaked statistics, reused keys and missing integrity. The one-time pad shows that perfect secrecy says nothing about tampering, so you always need to ask separately "can they read it?" and "can they change it?".
