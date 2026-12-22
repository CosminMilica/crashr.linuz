---
title: "Modes of operation"
order: 4
level: cryptography
summary: "Turning a block cipher into encryption for real messages: why ECB leaks, CBC and padding oracles, CTR, MACs, AEAD with GCM or ChaCha20-Poly1305, and XTS for disks."
topics: ["ECB", "CTR", "AEAD", "nonce reuse"]
takeaways:
  - "ECB encrypts each block alone, so patterns show through (the penguin) and blocks can be cut and spliced."
  - "CBC needs an unpredictable IV, a separate MAC, and leaks through padding oracles; TLS 1.3 dropped it."
  - "CTR is a stream cipher: reuse a nonce and you get a two-time pad, flip a bit and the same plaintext bit flips."
  - "Use an AEAD (AES-GCM or ChaCha20-Poly1305) from a good library, and never reuse a nonce, which also leaks the authentication key."
  - "XTS encrypts disk sectors with no integrity, so it protects a stolen laptop, not a disk someone can tamper with."
---

## Why modes matter

A block cipher encrypts one block: 8 bytes for DES, 16 for AES. A **mode of operation** says how to use it on messages of any length. Strong ciphers are routinely ruined by the wrong mode, and some libraries have offered the worst one as the default. Picking the mode is as important as picking the cipher.

## ECB: how not to do it

**Electronic codebook** (ECB) mode encrypts each block on its own. Equal plaintext blocks give equal ciphertext blocks, so patterns show through:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>9f3a</code><small>PAY TO</small></span>
    <span class="part part--2"><code>c71e</code><small>ALICE</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>9f3a</code><small>PAY TO</small></span>
    <span class="part part--3"><code>04bd</code><small>BOB</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>e250</code><small>zeros</small></span>
    <span class="part part--4"><code>e250</code><small>zeros</small></span>
  </div>
  <figcaption>ECB: every identical plaintext block (below) becomes the identical ciphertext block (above), under the same key</figcaption>
</figure>

The best-known demonstration is a bitmap of the Linux penguin encrypted in ECB: the "encrypted" picture is still clearly a penguin. Real failures:

- A corporate email system of the 1990s used DES in ECB with a key derived from an eight-character password. One ciphertext block, the encryption of a block of zero bytes, was far more common than the rest. Encrypt a zero block under every password in a dictionary, sort, and you can read any message whose password is in your list at a glance.
- Multi-block payment messages in ECB invite **cut and splice**: an attacker who can get a payment of his own encrypted swaps blocks between messages, for example moving digits from a reference field into the account number.

ECB is acceptable only where each message is a single, unique block, such as encrypting a random key or a PIN block.

## CBC: cipher block chaining

**CBC** XORs each plaintext block with the previous ciphertext block before encrypting it. The first block is XORed with an **initialisation vector** (IV).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="CBC mode. The initialisation vector is XORed with plaintext block P1, then encrypted under key K to give C1. C1 is XORed with P2 and encrypted to give C2, and C2 is XORed with P3 and encrypted to give C3, and so on.">
    <defs><marker id="mode-cbc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M180 44V68" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M400 44V68" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M620 44V68" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M180 106V130" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M400 106V130" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M620 106V130" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M180 168V192" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M400 168V192" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M620 168V192" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M91 88H153" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M240 212H290V88H373" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M460 212H510V88H593" marker-end="url(#mode-cbc-head)" />
    <path class="edge" d="M680 212H720" />
    <text class="edge-label" x="742" y="216">...</text>
    <g class="node node--muted"><rect x="1" y="70" width="90" height="36" rx="8" /><text x="46" y="88">IV</text></g>
    <g class="node node--muted"><rect x="140" y="8" width="80" height="36" rx="8" /><text x="180" y="26">P1</text></g>
    <g class="node node--muted"><rect x="360" y="8" width="80" height="36" rx="8" /><text x="400" y="26">P2</text></g>
    <g class="node node--muted"><rect x="580" y="8" width="80" height="36" rx="8" /><text x="620" y="26">P3</text></g>
    <g class="node node--call"><rect x="155" y="70" width="50" height="36" rx="8" /><text x="180" y="88">⊕</text></g>
    <g class="node node--call"><rect x="375" y="70" width="50" height="36" rx="8" /><text x="400" y="88">⊕</text></g>
    <g class="node node--call"><rect x="595" y="70" width="50" height="36" rx="8" /><text x="620" y="88">⊕</text></g>
    <g class="node node--proc"><rect x="120" y="132" width="120" height="36" rx="8" /><text x="180" y="150">E(K)</text></g>
    <g class="node node--proc"><rect x="340" y="132" width="120" height="36" rx="8" /><text x="400" y="150">E(K)</text></g>
    <g class="node node--proc"><rect x="560" y="132" width="120" height="36" rx="8" /><text x="620" y="150">E(K)</text></g>
    <g class="node node--ok"><rect x="120" y="194" width="120" height="36" rx="8" /><text x="180" y="212">C1</text></g>
    <g class="node node--ok"><rect x="340" y="194" width="120" height="36" rx="8" /><text x="400" y="212">C2</text></g>
    <g class="node node--ok"><rect x="560" y="194" width="120" height="36" rx="8" /><text x="620" y="212">C3</text></g>
  </svg>
  <figcaption>CBC: each ciphertext block is chained into the next encryption, so equal plaintext blocks encrypt differently</figcaption>
</figure>

Chaining hides patterns, and a fresh IV stops identical messages or standard headers from encrypting identically. It has problems:

- **The IV must be unpredictable**, not just unique. TLS 1.0 used the last ciphertext block of the previous record as the next IV, which the 2011 BEAST attack exploited.
- **No integrity.** Changing one ciphertext block garbles that block and makes a chosen change in the next one, so an attacker can make controlled edits. CBC always needs a separate MAC.
- **Padding oracles.** Messages are padded to a whole number of blocks. If the receiver reveals, by an error message or just by timing, whether the padding was valid, an attacker can tweak ciphertext byte by byte and decrypt whole messages (Vaudenay, 2002). Variants such as Lucky Thirteen (2013) and POODLE (2014) hit SSL and TLS for years.
- **Serial.** Each block waits for the previous one, so encryption can't be parallelised.

TLS 1.3 (2018) dropped CBC altogether.

## CTR: counter mode

**Counter mode** turns the block cipher into a stream cipher: encrypt a nonce combined with a counter (nonce+1, nonce+2, and so on), and XOR the resulting keystream with the plaintext.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 270" role="img" aria-label="Counter mode. The values nonce plus 1, nonce plus 2 and nonce plus 3 are each encrypted under key K, independently. Each output is a keystream block that is XORed with plaintext block P1, P2 or P3 to give ciphertext C1, C2 or C3.">
    <defs><marker id="mode-ctr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 44V80" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M380 44V80" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M610 44V80" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M150 118V150" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M380 118V150" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M610 118V150" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M90 170H123" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M320 170H353" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M550 170H583" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M150 188V220" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M380 188V220" marker-end="url(#mode-ctr-head)" />
    <path class="edge" d="M610 188V220" marker-end="url(#mode-ctr-head)" />
    <text class="edge-label" x="195" y="138">keystream</text>
    <g class="node node--muted"><rect x="75" y="8" width="150" height="36" rx="8" /><text x="150" y="26">nonce+1</text></g>
    <g class="node node--muted"><rect x="305" y="8" width="150" height="36" rx="8" /><text x="380" y="26">nonce+2</text></g>
    <g class="node node--muted"><rect x="535" y="8" width="150" height="36" rx="8" /><text x="610" y="26">nonce+3</text></g>
    <g class="node node--proc"><rect x="90" y="82" width="120" height="36" rx="8" /><text x="150" y="100">E(K)</text></g>
    <g class="node node--proc"><rect x="320" y="82" width="120" height="36" rx="8" /><text x="380" y="100">E(K)</text></g>
    <g class="node node--proc"><rect x="550" y="82" width="120" height="36" rx="8" /><text x="610" y="100">E(K)</text></g>
    <g class="node node--muted"><rect x="30" y="152" width="60" height="36" rx="8" /><text x="60" y="170">P1</text></g>
    <g class="node node--muted"><rect x="260" y="152" width="60" height="36" rx="8" /><text x="290" y="170">P2</text></g>
    <g class="node node--muted"><rect x="490" y="152" width="60" height="36" rx="8" /><text x="520" y="170">P3</text></g>
    <g class="node node--call"><rect x="125" y="152" width="50" height="36" rx="8" /><text x="150" y="170">⊕</text></g>
    <g class="node node--call"><rect x="355" y="152" width="50" height="36" rx="8" /><text x="380" y="170">⊕</text></g>
    <g class="node node--call"><rect x="585" y="152" width="50" height="36" rx="8" /><text x="610" y="170">⊕</text></g>
    <g class="node node--ok"><rect x="90" y="222" width="120" height="36" rx="8" /><text x="150" y="240">C1</text></g>
    <g class="node node--ok"><rect x="320" y="222" width="120" height="36" rx="8" /><text x="380" y="240">C2</text></g>
    <g class="node node--ok"><rect x="550" y="222" width="120" height="36" rx="8" /><text x="610" y="240">C3</text></g>
  </svg>
  <figcaption>CTR: blocks are independent, so encryption runs in parallel and you can decrypt any block directly</figcaption>
</figure>

CTR is fast, parallel, needs no padding, and allows random access. It inherits both weaknesses of any additive stream cipher:

- **Keystream reuse.** Repeat a nonce under the same key and the XOR of the two ciphertexts is the XOR of the two plaintexts, as in the "two-time pad" of [Ideal boxes]({{ site.baseurl }}{% link _sec/05-02-ideal-boxes.md %}).
- **Malleability.** Flipping a ciphertext bit flips the same plaintext bit. If you know that bytes 37 to 42 of a payment message hold the amount, you can turn your own encrypted $500 transfer into $500,000 without knowing the key, by XORing the difference into those bytes. Integrity needs a MAC.

**Legacy stream modes.** You may still meet **OFB** (output feedback: keep re-encrypting the IV to make a keystream) and **CFB** (cipher feedback: self-synchronising after bit loss, built for jam-resistant radio, but it costs one cipher call per bit or byte and multiplies errors). Neither has any advantage over CTR in new designs; link layers handle synchronisation and error correction better.

## MACs: integrity from a block cipher

A **message authentication code** (MAC) is a short tag computed from the message and a secret key; without the key, nobody can produce a valid tag for a new message. **CBC-MAC** runs CBC encryption over the message and keeps only the final block as the tag.

- It is provably secure (if the cipher is) for messages of **one fixed length**.
- With variable lengths, a tag on one message can be used as the IV for another, letting an attacker forge a tag for the two joined together. **CMAC** (a NIST standard) fixes this by mixing a variant of the key into the last block.
- Old systems sometimes keep only half the final block as the tag.

The most common MAC today is **HMAC**, built from a hash function; see [Hash functions]({{ site.baseurl }}{% link _sec/05-05-hash-functions.md %}).

## Authenticated encryption: GCM and ChaCha20-Poly1305

Encrypting with CBC or CTR and adding a CBC-MAC costs two cipher calls per block, with no parallelism, and the composition is easy to get wrong. **Authenticated encryption with associated data** (AEAD) does both jobs in one mode: it encrypts the payload and authenticates it together with **associated data** (headers that must stay readable but must not be changed). Decryption either returns the plaintext or fails; there is nothing in between to leak.

**AES-GCM** (Galois/Counter Mode, McGrew and Viega, a NIST standard since 2007) encrypts with a counter-mode variant and computes the tag with GHASH, a universal hash over the ciphertext evaluated at a key-dependent point, the modern descendant of the bank test key in [Old ciphers]({{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %}). It makes one AES call per block, runs in parallel at line speed, and outputs ciphertext the same length as the plaintext plus a nonce (normally 96 bits) and a tag (normally 128 bits).

**ChaCha20-Poly1305** (RFC 8439) pairs the ChaCha20 stream cipher with the Poly1305 universal-hash MAC. It is fast and constant-time in plain software, without AES hardware, which is why phones, TLS 1.3, WireGuard and OpenSSH (see [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %})) all use it. These two are today's standard AEADs.

> **Note:** **never reuse a nonce with the same key in GCM** (or ChaCha20-Poly1305). It is catastrophic, not a small leak: the attacker gets the XOR of the two plaintexts *and* can solve for the authentication key, after which they can forge valid messages at will. Internet scans in 2016 found real HTTPS servers repeating GCM nonces. Use a counter, or random 96-bit nonces only up to about 2<sup>32</sup> messages per key (NIST's limit). Where you can't guarantee unique nonces, use a variant built for it: XChaCha20-Poly1305 (192-bit nonces, safe to pick at random) or AES-GCM-SIV (nonce-misuse resistant: a repeat only reveals that the same message was sent twice).

The advice since the book has become simple: **use an AEAD from a well-reviewed library** (libsodium, Google Tink, or your platform's standard crypto library), not a hand-built "encrypt, then add a MAC". If you are ever forced to compose your own, use separate keys, **encrypt then MAC** the ciphertext together with IV and headers, and check the tag in constant time *before* decrypting anything.

**CCM** is an older AEAD: counter mode plus CBC-MAC. It costs two cipher calls per block and can't be parallelised, but it is in Wi-Fi's WPA2 (CCMP, see [Wi-Fi]({{ site.baseurl }}{% link _modules/09-27-wi-fi.md %})) and Bluetooth.

## XTS: disk encryption

AEAD makes the ciphertext longer (nonce plus tag), but a disk sector must stay exactly the same size. Disk encryption used CBC with the sector number as IV; **XTS** (standardised in 2007) replaced it. It is a codebook mode with **whitening**: before and after AES, each 16-byte block is XORed with a **tweak** derived from the sector number and the block's position, so every block position encrypts differently.

XTS is what BitLocker, macOS FileVault and Linux dm-crypt/LUKS use by default (dm-crypt is built on the device mapper from [LVM]({{ site.baseurl }}{% link _modules/04-04-lvm.md %})).

> **Note:** XTS has **no integrity**. Moving or changing a block turns it into random garbage, but nothing detects it, and an attacker who sees the disk at two moments can tell which blocks changed or restore old ones. It protects a stolen laptop, not a disk that an attacker can tamper with and give back. Detection needs a higher layer, such as checksums or an integrity-protecting filesystem.

## Choosing a mode

| Mode | Gives | Pitfalls |
|---|---|---|
| ECB | confidentiality of single, unique blocks | patterns leak; cut and splice; never for multi-block data |
| CBC | confidentiality | IV must be unpredictable; malleable; padding oracles; serial; needs a separate MAC |
| CTR | confidentiality, parallel, random access | nonce reuse is a two-time pad; bit-flipping; needs a MAC |
| OFB, CFB | confidentiality (legacy) | same as CTR, slower, no advantage |
| CBC-MAC, CMAC | integrity and authenticity | raw CBC-MAC only for fixed-length messages; no secrecy |
| GCM | confidentiality + integrity (AEAD) | nonce reuse leaks plaintext and the authentication key; message count limits per key |
| ChaCha20-Poly1305 | AEAD, fast without AES hardware | nonce reuse as for GCM; use XChaCha20 for random nonces |
| CCM | AEAD (legacy, Wi-Fi, Bluetooth) | twice the cost of GCM, serial |
| XTS | length-preserving disk confidentiality | no integrity; changes between snapshots visible |

> **Key idea:** a cipher is only as good as its mode. Default to an AEAD (AES-GCM or ChaCha20-Poly1305) from a good library, never repeat a nonce, and treat ECB and unauthenticated CBC or CTR as bugs.
