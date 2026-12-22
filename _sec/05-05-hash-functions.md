---
title: "Hash functions"
order: 5
level: cryptography
summary: "Which hash functions are still safe, HMAC and length extension, commitments, Merkle trees, hash-based signatures and key updating."
topics: ["SHA-2", "HMAC", "Merkle trees", "forward secrecy"]
takeaways:
  - "Use SHA-2, SHA-3 or BLAKE; MD5 and SHA-1 have practical collisions, and chosen-prefix ones can forge certificates."
  - "h(key, message) breaks by length extension; use HMAC, and compare tags in constant time."
  - "A hash commits you to a value without revealing it; add a long random nonce if the value is guessable."
  - "A Merkle tree gives one root over many items, so you can check one piece quickly."
  - "Hashing the key forward gives forward secrecy; hash-based signatures resist quantum but each key signs once."
---

## Hashes from block ciphers

You can build a hash function from a block cipher by feeding the message, one block at a time, into the cipher's **key** input, starting from a fixed value. Encryption alone can be reversed by anyone who knows the "key" (here the message block), so each output is also XORed with the previous hash value. This **feedforward** makes the step one-way. It is called the **Davies-Meyer** construction.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 170" role="img" aria-label="Davies-Meyer. The previous hash value is encrypted using the message block as the key. The result is XORed with the previous hash value, the feedforward, to give the new hash value.">
    <defs><marker id="hash-dm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M270 44V80" marker-end="url(#hash-dm-head)" />
    <path class="edge" d="M121 100H198" marker-end="url(#hash-dm-head)" />
    <path class="edge" d="M342 100H418" marker-end="url(#hash-dm-head)" />
    <path class="edge" d="M60 118V150H445V120" marker-end="url(#hash-dm-head)" />
    <path class="edge" d="M472 100H518" marker-end="url(#hash-dm-head)" />
    <text class="edge-label" x="292" y="66">key</text>
    <text class="edge-label" x="250" y="142">feedforward</text>
    <g class="node node--muted"><rect x="200" y="8" width="140" height="36" rx="8" /><text x="270" y="26">block Mi</text></g>
    <g class="node node--muted"><rect x="1" y="82" width="120" height="36" rx="8" /><text x="61" y="100">h(i-1)</text></g>
    <g class="node node--proc"><rect x="200" y="82" width="140" height="36" rx="8" /><text x="270" y="100">E</text></g>
    <g class="node node--call"><rect x="420" y="82" width="50" height="36" rx="8" /><text x="445" y="100">⊕</text></g>
    <g class="node node--ok"><rect x="520" y="82" width="118" height="36" rx="8" /><text x="579" y="100">h(i)</text></g>
  </svg>
  <figcaption>One Davies-Meyer step; repeat it once per message block</figcaption>
</figure>

The birthday bound applies: with an n-bit block, collisions cost about 2<sup>n/2</sup>. A 64-bit block (2<sup>32</sup> work) is far too weak; a 128-bit block was once just about enough, and Blu-ray's AACS copy protection used such an AES-based hash. Going the other way, four Feistel rounds turn a good hash into a block cipher (see [Block ciphers]({{ site.baseurl }}{% link _sec/05-03-block-ciphers.md %})), and both can be built from a stream cipher. Given one good primitive, you can build the others.

## Which hash functions

The common hash functions of the 1990s and 2000s grew from this pattern: a block cipher with a 512-bit "key" (the message block) and mixing rounds made of 32-bit register operations.

| Function | Output | Status today |
|---|---|---|
| MD4 | 128 bits | broken in the 1990s |
| MD5 | 128 bits | collisions since 2004, now found in seconds, even between meaningful documents and certificates. The Flame malware (2012) used an MD5 collision to forge a Microsoft code-signing certificate. Never use it for security |
| SHA-1 | 160 bits | first public collision in 2017 (SHAttered); **chosen-prefix collisions in 2020** ("SHA-1 is a Shambles"), for tens of thousands of dollars of computing, enough to forge certificates and PGP keys. Deprecated; NIST is retiring it by the end of 2030 |
| SHA-2 (SHA-256, SHA-384, SHA-512) | 224 to 512 bits | secure, the default; mind length extension (below) |
| SHA-3 (Keccak) | 224 to 512 bits, plus SHAKE with any output length | secure; a completely different "sponge" design, standardised in 2015 as a backup to SHA-2 |
| BLAKE2 | up to 512 bits | secure and faster than MD5 in software; used in WireGuard, Argon2 and libsodium |
| BLAKE3 | 256 bits, extendable | secure and very fast, internally a parallel tree; not a NIST standard |

A **chosen-prefix collision** is the dangerous kind: the attacker picks two different starting documents (say, an honest certificate request and a forged CA certificate) and computes suffixes that make the hashes match. Plain collisions only let them pick a matching pair from scratch.

**Does a collision break your system?** Often not directly:

- Forensic tools hash seized files; a collision would only show that someone had tried to tamper, prompting closer checks.
- Banks protect transactions with MACs, not signatures on customer-written text, and every party keeps logs, so there is nowhere to slip in one half of a colliding pair.
- Many uses need a **second preimage**, a match to a hash someone else already made, which is far harder than a collision.

But broken hashes destroy trust. In 2005 a Sydney driver beat a speeding ticket because the authority couldn't find an expert to testify that MD5 still proved the camera photo unaltered, and the acquittal stood on appeal. A **certificational** weakness can become a legal one. Move off MD5 and SHA-1 everywhere, not just where you can prove an attack.

> **Note:** fast hashes are wrong for storing passwords: attackers can test billions of guesses per second. Use a slow, salted password hash such as Argon2id, scrypt or bcrypt, as discussed in the Psychology section.

## HMAC

The obvious way to make a MAC from a hash is `h(k, M)`: hash the key followed by the message. With MD5, SHA-1 and SHA-256 this is broken by **length extension**. These hashes output their entire internal state, so anyone who sees `h(k, M)` can carry on hashing and compute a valid tag for M plus padding plus extra data of their choice, without the key. Flickr's API signatures fell to exactly this in 2009.

**HMAC** (FIPS 198-1) hashes twice, with two variants of the key:

```
HMAC(k, M) = h( (k XOR opad) , h( (k XOR ipad) , M ) )

ipad = the byte 0x36 repeated to the block size
opad = the byte 0x5C repeated to the block size
```

The outer hash hides the inner state, which stops length extension, and HMAC stays secure even with hashes that have collision weaknesses. Use HMAC-SHA-256. SHA-3 and BLAKE2 don't have the length-extension flaw and have their own keyed modes (KMAC, keyed BLAKE2).

Two practical rules:

- Compare tags in **constant time**; a comparison that stops at the first wrong byte lets an attacker find a valid tag byte by byte by timing.
- To derive several keys from one shared secret, use **HKDF** (built on HMAC), not ad-hoc hashing.

## Commitments

To prove later that you knew something now, without revealing it now, publish its hash. When you reveal the document, anyone can check it matches. This is a digital version of Hooke's anagram from [Old ciphers]({{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %}). You can publish the hash, send it to a timestamping service, or have it included in a public blockchain.

A collision attack doesn't break this, because the attacker would need the colliding pair ready at commitment time.

> **Note:** if the committed value is guessable (a vote, a bid, a short number), add a long random nonce before hashing, or anyone can hash every possible value and compare.

## Merkle trees

A **Merkle tree** hashes many inputs into one value. The inputs are hashed into leaves; each parent holds the hash of its children's hashes, so the **root** depends on everything below it.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 260" role="img" aria-label="A Merkle tree. Four data blocks are hashed into leaves H1 to H4. H1 and H2 are hashed together into H12, H3 and H4 into H34, and H12 and H34 into the root hash.">
    <defs><marker id="hash-mk-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M87 222V186" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M262 222V186" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M437 222V186" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M612 222V186" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M87 148L160 116" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M262 148L190 116" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M437 148L510 116" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M612 148L540 116" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M175 78L300 46" marker-end="url(#hash-mk-head)" />
    <path class="edge" d="M525 78L400 46" marker-end="url(#hash-mk-head)" />
    <g class="node node--ok"><rect x="270" y="8" width="160" height="36" rx="8" /><text x="350" y="26">root hash</text></g>
    <g class="node node--ok"><rect x="105" y="80" width="140" height="36" rx="8" /><text x="175" y="98">H12</text></g>
    <g class="node node--proc"><rect x="455" y="80" width="140" height="36" rx="8" /><text x="525" y="98">H34</text></g>
    <g class="node node--proc"><rect x="27" y="150" width="120" height="36" rx="8" /><text x="87" y="168">H1</text></g>
    <g class="node node--proc"><rect x="202" y="150" width="120" height="36" rx="8" /><text x="262" y="168">H2</text></g>
    <g class="node node--call"><rect x="377" y="150" width="120" height="36" rx="8" /><text x="437" y="168">H3</text></g>
    <g class="node node--ok"><rect x="552" y="150" width="120" height="36" rx="8" /><text x="612" y="168">H4</text></g>
    <g class="node node--muted"><rect x="27" y="224" width="120" height="34" rx="8" /><text x="87" y="241">block 1</text></g>
    <g class="node node--muted"><rect x="202" y="224" width="120" height="34" rx="8" /><text x="262" y="241">block 2</text></g>
    <g class="node node--muted"><rect x="377" y="224" width="120" height="34" rx="8" /><text x="437" y="241">block 3</text></g>
    <g class="node node--muted"><rect x="552" y="224" width="120" height="34" rx="8" /><text x="612" y="241">block 4</text></g>
  </svg>
  <figcaption>To prove block 3 is under the root you only need H4 and H12 (teal): one hash per level, not the whole data set</figcaption>
</figure>

That makes them useful wherever you want to check one piece of a large thing quickly:

| Use | What the tree gives |
|---|---|
| code signing | check each file as it loads, instead of verifying the whole application first |
| blockchains, Git | each block or commit commits to everything before it |
| Certificate Transparency | public, append-only logs of issued TLS certificates with short inclusion proofs |
| public-key lists | one short hash for a big file of public keys (Ralph Merkle's original use) |

### Signatures from hashes alone

A **Lamport signature** needs only a hash function. The private key is 512 random 256-bit values, two per bit of a SHA-256 digest; the public key is their hashes, or the Merkle root of them. To sign, reveal one value of each pair, chosen by the bits of the message's hash. It is as secure as the hash, but each key may sign **only once**. Merkle's fix was to generate many one-time keys from a master secret and publish a tree root over all their public keys.

The book notes that most systems use number-theory signatures instead (covered later in this section). Since then, hash-based signatures have come back because they resist quantum computers: the stateful schemes **LMS** and **XMSS** were standardised by NIST in 2020 (firmware signing is the typical use), and the stateless **SLH-DSA** (SPHINCS+) became FIPS 205 in 2024.

> **Note:** stateful hash-based signatures fail badly if a one-time key is ever used twice, for example after restoring a signer from a backup or cloning a VM. Track state carefully or use SLH-DSA.

## Key updating

Hashes can also limit the damage when a key is stolen.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 110" role="img" aria-label="Key updating. Each key is the hash of the previous one: K1 is h of K0, K2 is h of K1, and so on. An attacker who steals K2 can compute later keys, but not K1 or K0.">
    <defs><marker id="hash-ku-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H198" marker-end="url(#hash-ku-head)" />
    <path class="edge" d="M321 40H398" marker-end="url(#hash-ku-head)" />
    <path class="edge" d="M521 40H588" marker-end="url(#hash-ku-head)" />
    <text class="edge-label" x="160" y="30">h</text>
    <text class="edge-label" x="360" y="30">h</text>
    <text class="edge-label" x="555" y="30">h</text>
    <text class="edge-label" x="160" y="92">past keys safe</text>
    <text class="edge-label" x="460" y="92">stolen now</text>
    <g class="node node--ok"><rect x="1" y="22" width="120" height="36" rx="8" /><text x="61" y="40">K0</text></g>
    <g class="node node--ok"><rect x="200" y="22" width="120" height="36" rx="8" /><text x="260" y="40">K1</text></g>
    <g class="node node--call"><rect x="400" y="22" width="120" height="36" rx="8" /><text x="460" y="40">K2</text></g>
    <g class="node node--muted"><rect x="590" y="22" width="48" height="36" rx="8" /><text x="614" y="40">...</text></g>
  </svg>
  <figcaption>A hash chain of keys: the thief can go forward, never back</figcaption>
</figure>

| Technique | How | Protects against |
|---|---|---|
| key updating | at agreed times both sides replace the key with its hash, K<sub>i</sub> = h(K<sub>i-1</sub>), and erase the old one | a thief who steals today's key can't decrypt yesterday's traffic |
| autokeying | hash the key together with the messages exchanged since the last update | as soon as the parties exchange one message the thief didn't see, he is locked out again |

Watch the vocabulary. The book calls the first property **backward security** and the second **forward security**. Most protocol literature today calls the first **forward secrecy** and the second **post-compromise security** (or "self-healing"). Signal's double ratchet does both: a hash chain per message for the first, and a fresh public-key exchange as replies flow for the second. Autokeying was first used in Australian payment terminals; with public-key cryptography, recovery works even if the attacker sees the messages, as described later in this section.

> **Key idea:** use SHA-2, SHA-3 or BLAKE2/3, never MD5 or SHA-1. Build MACs with HMAC (not `h(key, message)`), and use hashes for commitments, Merkle trees and one-way key updates, whose one-wayness keeps past secrets safe after a compromise.
