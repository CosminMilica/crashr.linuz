---
title: "Block ciphers"
order: 3
level: cryptography
summary: "How block ciphers are built from rounds: SP-networks and AES, Feistel networks and DES, and which key sizes still hold."
topics: ["AES", "DES", "Feistel", "key length"]
takeaways:
  - "Strong ciphers repeat simple rounds of confusion (mix in key, substitute) and diffusion (spread bits across the block)."
  - "Linear and differential cryptanalysis chain biases through rounds; designers add extra rounds as a safety margin."
  - "AES (SubBytes, ShiftRows, MixColumns, AddRoundKey) is broken only through implementations: cache timing and power analysis."
  - "Pick AES or ChaCha20 and do not negotiate algorithms; pluggable crypto bugs are likelier than attacks on AES."
  - "DES fell to its 56-bit key, and 64-bit blocks like 3DES hit the birthday bound; AES-256 covers long-term and quantum needs."
---

## Confusion and diffusion

Claude Shannon suggested in the 1940s that a strong cipher can be built by repeating two simple steps many times:

| Property | What it does | Built from |
|---|---|---|
| **confusion** | mixes in key material, so the attacker can't tell what any plaintext symbol became | key addition and nonlinear substitution |
| **diffusion** | spreads each plaintext bit across the whole block | permutations and linear mixing |

Modern cryptanalysis is mostly computer science rather than deep mathematics: guessing bits, hunting for patterns, sorting candidates, with persistence. Knowing the structure of a cipher is enough to follow how attacks work.

## SP-networks

A **substitution-permutation network** (SP-network) does each round in three steps: add the round key, push each chunk through a small **S-box** (substitution box: a lookup table that is a permutation of its inputs), then rewire or mix the bits so each S-box feeds several S-boxes in the next round.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 310" role="img" aria-label="One SP-network round on a 16-bit block. The input block is XORed with the round key. The result is split into four 4-bit chunks, each passed through an S-box, which provides confusion. The S-box outputs are then rewired so each output bit goes to a different S-box of the next round, which provides diffusion.">
    <defs><marker id="blk-sp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M320 46V78" marker-end="url(#blk-sp-head)" />
    <path class="edge" d="M568 98H522" marker-end="url(#blk-sp-head)" />
    <path class="edge" d="M170 116V148" marker-end="url(#blk-sp-head)" />
    <path class="edge" d="M270 116V148" marker-end="url(#blk-sp-head)" />
    <path class="edge" d="M370 116V148" marker-end="url(#blk-sp-head)" />
    <path class="edge" d="M470 116V148" marker-end="url(#blk-sp-head)" />
    <path class="edge" d="M140 186L140 262" />
    <path class="edge" d="M160 186L240 262" />
    <path class="edge" d="M180 186L340 262" />
    <path class="edge" d="M200 186L440 262" />
    <path class="edge" d="M240 186L160 262" />
    <path class="edge" d="M260 186L260 262" />
    <path class="edge" d="M280 186L360 262" />
    <path class="edge" d="M300 186L460 262" />
    <path class="edge" d="M340 186L180 262" />
    <path class="edge" d="M360 186L280 262" />
    <path class="edge" d="M380 186L380 262" />
    <path class="edge" d="M400 186L480 262" />
    <path class="edge" d="M440 186L200 262" />
    <path class="edge" d="M460 186L300 262" />
    <path class="edge" d="M480 186L400 262" />
    <path class="edge" d="M500 186L500 262" />
    <text class="edge-label" x="58" y="172">confusion</text>
    <text class="edge-label" x="58" y="228">diffusion</text>
    <text class="edge-label" x="572" y="228">wiring</text>
    <g class="node node--muted"><rect x="120" y="8" width="400" height="36" rx="8" /><text x="320" y="26">input block, 16 bits</text></g>
    <g class="node node--call"><rect x="120" y="80" width="400" height="36" rx="8" /><text x="320" y="98">XOR round key</text></g>
    <g class="node node--muted"><rect x="570" y="80" width="148" height="36" rx="8" /><text x="644" y="98">round key</text></g>
    <g class="node node--proc"><rect x="125" y="150" width="90" height="36" rx="8" /><text x="170" y="168">S-box</text></g>
    <g class="node node--proc"><rect x="225" y="150" width="90" height="36" rx="8" /><text x="270" y="168">S-box</text></g>
    <g class="node node--proc"><rect x="325" y="150" width="90" height="36" rx="8" /><text x="370" y="168">S-box</text></g>
    <g class="node node--proc"><rect x="425" y="150" width="90" height="36" rx="8" /><text x="470" y="168">S-box</text></g>
    <g class="node node--ok"><rect x="120" y="264" width="400" height="36" rx="8" /><text x="320" y="282">to the next round</text></g>
  </svg>
  <figcaption>One round of a toy SP-network: key, substitute, spread. Real ciphers repeat this ten or more times</figcaption>
</figure>

Why small S-boxes? An arbitrary 16-bit-to-16-bit function needs a table of about a million bits; a 4-bit S-box needs 64. Iterating cheap rounds approximates a random permutation at a tiny cost. To make it secure, get three things right:

| Requirement | Why |
|---|---|
| a wide enough block | with 16-bit blocks an attacker just builds a dictionary of observed blocks; the birthday bound gives repeats after a few hundred. Real ciphers use 64 or 128 bits |
| enough rounds | with two rounds, an attacker can flip a few input bits at a time and read off each S-box. How many rounds you need depends on how fast diffusion works, which is why real designs use linear mixing (each bit the XOR of several others) instead of plain rewiring |
| good S-boxes | a bad S-box that passes one input bit straight through to the output lets that bit cross every round untouched |

### How ciphers are attacked

- **Linear cryptanalysis** looks for linear relations between some input, output and key bits that hold with probability a little different from one half, and chains them through the rounds. If the bias is 1/M, about M<sup>2</sup> known texts start revealing key bits.
- **Differential cryptanalysis** feeds in pairs of inputs with a chosen difference and looks for an output difference that appears more often than chance, then chains those through the rounds. It needs chosen plaintexts.
- **Impossible differentials** use differences that can never occur. A version of this helped break Enigma, which never encrypted a letter to itself.

A cipher counts as secure against these attacks if they need more texts than exist for one key. Designers add **extra rounds** as a safety margin, because attacks only get better. No proof says a cipher will resist attacks nobody has invented yet; that would need a breakthrough on the scale of proving P ≠ NP.

## AES

The **Advanced Encryption Standard** (AES), designed by Joan Daemen and Vincent Rijmen as Rijndael, won an open NIST competition and became FIPS 197. It is an SP-network on 128-bit blocks, with 128-, 192- or 256-bit keys and 10, 12 or 14 rounds. The 16 bytes of the state are laid out as a 4×4 square, and each round does:

| Step | What it does |
|---|---|
| SubBytes | every byte goes through the same 8-bit S-box, chosen (from inversion in a finite field) for tight linear and differential bounds |
| ShiftRows | row 0 stays, rows 1, 2 and 3 rotate left by 1, 2 and 3 bytes |
| MixColumns | each column's four bytes are mixed together by a matrix multiplication |
| AddRoundKey | XOR in 16 bytes of round key, derived from your key |

ShiftRows spreads bytes across columns and MixColumns spreads them within a column, so after two rounds every output bit depends on every input bit.

**Cryptanalysis:** the best key-recovery attacks (biclique attacks, from 2011) save only a factor of about 2 to 4 over brute force, and related-key attacks need special key relationships that proper protocols never create. In practice AES is not broken mathematically.

**Implementation is where it breaks.** Table-based software AES leaks the key through **cache timing**, and smartcards leak it through **power analysis**: think of a bank card in a terminal in a crook's shop. The defence is hardware AES instructions (AES-NI on x86, the crypto extensions on ARM), which run in constant time and are far faster. Both are covered in the Side channels section.

The book's author co-designed Serpent, the runner-up, which has a larger safety margin; Rijndael won because it is faster. The book still recommends AES over national alternatives (GOST, Camellia) and over Serpent, because implementations matter more than margins and AES has by far the most implementation experience. It also argues against **pluggable cryptography** ("support Serpent too, in case AES breaks"): bugs in algorithm negotiation are far more likely than a practical attack on AES.

> **Note:** for public-key algorithms the post-quantum migration has made some algorithm agility necessary (see later in this section), but the book's point stands for symmetric ciphers: pick AES (or ChaCha20) and don't negotiate.

### Key sizes in the quantum era

**Grover's algorithm** lets a large quantum computer search n-bit keys in about 2<sup>n/2</sup> steps instead of 2<sup>n</sup>. That sounds like halving key length, but the steps must run one after another and parallelise badly, so attacking AES-128 this way stays far out of reach. NIST's post-quantum standards even use "as hard as breaking AES-128" as their lowest security category.

| Key | Today | With large quantum computers |
|---|---|---|
| 56-bit (DES) | broken by brute force | broken |
| 80-bit | too short for well-funded attackers | broken |
| AES-128 | secure | considered adequate |
| AES-256 | secure | secure; required by the NSA's CNSA 2.0 suite, and the safe choice for data that must stay secret for decades |

## Feistel ciphers

Horst Feistel's team designed the other big structure, first for an identify-friend-or-foe system, then at IBM for DES. A **Feistel network** splits the block into a left and a right half. Each round runs a **round function** f on one half with a round key and XORs the result into the other half, then the halves swap.

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 270" role="img" aria-label="One Feistel round. The right half R goes through the round function f with round key Ki, and the result is XORed into the left half L. The halves then swap: the new left half is the old R, and the new right half is L XOR f of R.">
    <defs><marker id="blk-fe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 46V88" marker-end="url(#blk-fe-head)" />
    <path class="edge" d="M500 108H392" marker-end="url(#blk-fe-head)" />
    <path class="edge" d="M268 108H192" marker-end="url(#blk-fe-head)" />
    <path class="edge" d="M330 44V88" marker-end="url(#blk-fe-head)" />
    <path class="edge" d="M160 128V150L500 210V228" marker-end="url(#blk-fe-head)" />
    <path class="edge" d="M500 46V150L160 210V228" marker-end="url(#blk-fe-head)" />
    <g class="node node--muted"><rect x="80" y="8" width="160" height="36" rx="8" /><text x="160" y="26">L</text></g>
    <g class="node node--muted"><rect x="420" y="8" width="160" height="36" rx="8" /><text x="500" y="26">R</text></g>
    <g class="node node--call"><rect x="130" y="90" width="60" height="36" rx="8" /><text x="160" y="108">⊕</text></g>
    <g class="node node--proc"><rect x="270" y="90" width="120" height="36" rx="8" /><text x="330" y="108">f</text></g>
    <g class="node node--muted"><rect x="275" y="8" width="110" height="36" rx="8" /><text x="330" y="26">key Ki</text></g>
    <g class="node node--ok"><rect x="80" y="230" width="160" height="36" rx="8" /><text x="160" y="248">new L = R</text></g>
    <g class="node node--ok"><rect x="390" y="230" width="220" height="36" rx="8" /><text x="500" y="248">new R = L ⊕ f(R)</text></g>
  </svg>
  <figcaption>One Feistel round. To decrypt, run the same rounds with the round keys in reverse order</figcaption>
</figure>

The trick: decryption is the same ladder with the round keys in reverse order, so **f never has to be invertible**. Any good one-way function can become a block cipher, which gives designers freedom over speed, code size and gate count.

Luby and Rackoff proved in 1988 that if the round functions were truly random, three Feistel rounds already give a permutation indistinguishable from random under chosen-plaintext attack, and four rounds under chosen plaintext and ciphertext. In engineering terms: from a hash you trust, four rounds of keyed hash in a Feistel ladder give you a block cipher.

## DES

The **Data Encryption Standard** (DES, from the mid-1970s) is a 16-round Feistel cipher with a 64-bit block and a 56-bit key. Its round function expands the 32-bit half to 48 bits, XORs in 48 bits of round key, runs the result through eight S-boxes (6 bits in, 4 out) and permutes the output. ATM networks made it the backbone of payment security.

Two controversies:

- **The key was too short.** Diffie and Hellman argued in 1977 that a $20 million machine could find a key in under a day on average. History proved them right:

| Year | Keysearch | Time |
|---|---|---|
| 1997 | 14,000 PCs over the internet | over four months |
| 1998 | EFF's "Deep Crack", under $250,000 | about three days |
| 2006 | 120 FPGAs for about $10,000 | about a week on average |

- **Secret design.** IBM kept the S-box design criteria secret at the NSA's request, and people suspected a trapdoor. After academics published differential cryptanalysis around 1990, IBM revealed that it had known the technique since 1972 and had hardened the S-boxes against it; the NSA knew it earlier still.

The best shortcut attack on DES is linear cryptanalysis with about 2<sup>43</sup> known texts, which no real system leaks. Its real problem is the key length.

**Triple-DES** (3DES) fixes the key length by encrypting, decrypting, then encrypting again with independent keys: `DES(k2; DES⁻¹(k1; DES(k0; M)))`. Setting all three keys equal gives single DES, for backward compatibility; two-key 3DES sets k2 = k0. Payment networks adopted it because their message formats and PIN processing assume 8-byte blocks.

> **Note:** since the book, 3DES has been retired. Its 64-bit block hits the birthday bound after about 2<sup>32</sup> blocks (tens of gigabytes), which the 2016 Sweet32 attack exploited against 3DES in TLS and VPNs. NIST disallowed 3DES for encryption after 2023, and the payment industry is moving to AES. Any 64-bit block cipher, Blowfish included, has the same limit.

**Whitening** is another way to stretch a key: XOR one extra key into the input and another into the output, `DESX = DES(k0; M ⊕ k1) ⊕ k2`. It adds resistance to keysearch and makes power analysis harder. The same idea, with AES and a different whitening value for every block, is the basis of the XTS disk encryption mode in [Modes of operation]({{ site.baseurl }}{% link _sec/05-04-cipher-modes.md %}).

> **Key idea:** block ciphers repeat simple rounds (key, substitute, spread) until the result looks like a random permutation. AES is the default and is broken only through bad implementations; DES fell to its short key, 64-bit blocks fall to the birthday bound, and 256-bit keys cover long-term and post-quantum needs.
