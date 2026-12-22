---
title: "Signing & blinding"
order: 8
level: cryptography
summary: "Public key in daily use beyond TLS: code signing, PGP, end-to-end messaging and QUIC, plus threshold and blind signatures."
topics: ["code signing", "PGP", "threshold signatures", "blind signatures"]
takeaways:
  - "A signature proves who held a key, not that the code is good: Stuxnet used stolen keys and SolarWinds signed its own backdoor."
  - "Keep signing keys in hardware and log signatures publicly, as Sigstore does."
  - "PGP avoids CAs by exchanging keys directly, but Why Johnny Cant Encrypt showed users struggle with it."
  - "The Signal double ratchet gives forward secrecy and post-compromise security, with safety numbers to rule out a middleperson."
  - "Threshold signatures split a key so k of n parties must act, and blind signatures sign without seeing the message."
---

## Code signing

Once software came over the network instead of on disks, users needed to know where it came from. **Code signing** answers that: the vendor signs each release with a private key, and the device checks it with a public key it already holds before installing or running it.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 84" role="img" aria-label="The vendor builds the software, signs it with a private key kept in a hardware security module, distributes it through any server or mirror, and the device verifies the signature with a public key stored in protected hardware before running it.">
    <defs><marker id="sign-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M167 26H188" marker-end="url(#sign-head)" />
    <path class="edge" d="M358 26H379" marker-end="url(#sign-head)" />
    <path class="edge" d="M549 26H570" marker-end="url(#sign-head)" />
    <g class="node node--proc"><rect x="1" y="6" width="165" height="40" rx="8" /><text x="83" y="26">build</text></g>
    <g class="node node--call"><rect x="192" y="6" width="165" height="40" rx="8" /><text x="274" y="26">sign</text></g>
    <g class="node node--muted"><rect x="383" y="6" width="165" height="40" rx="8" /><text x="465" y="26">distribute</text></g>
    <g class="node node--ok"><rect x="574" y="6" width="165" height="40" rx="8" /><text x="656" y="26">verify, run</text></g>
    <text class="edge-label" x="83" y="72">source to binary</text>
    <text class="edge-label" x="274" y="72">private key in HSM</text>
    <text class="edge-label" x="465" y="72">any mirror</text>
    <text class="edge-label" x="656" y="72">key in hardware</text>
  </svg>
  <figcaption>The download channel doesn't need to be trusted; the two keys at the ends do</figcaption>
</figure>

It sounds like a simple use of signatures. It isn't:

| Question | Hard part |
|---|---|
| where does the device keep the **verification key**? | malware or a user who wants to jailbreak will try to replace it, so platforms anchor it in trusted hardware (secure boot, TPM) or, failing that, obfuscated code |
| where does the vendor keep the **signing key**? | in a hardware security module, which is expensive and has its own failure modes; since 2023 CA rules require hardware key storage for publicly trusted code-signing certificates |
| who certifies the vendor? | a commercial CA can be hacked or coerced by a government; some vendors run their own CA |
| who controls what runs? | platforms that only run signed code (iPhone, games consoles) also use signing to control app stores and take a cut, so the user can be the "enemy" |

Two cases show the limits:

- **Stuxnet** (2010) loaded its drivers with signatures made by stolen keys of two Taiwanese hardware companies. A signature proves who held the key, not who wrote the code.
- **SolarWinds** (2020): attackers got into the vendor's build system, and the vendor's own pipeline signed and shipped the backdoored update to thousands of customers. A valid signature on malicious code.

Newer supply-chain tools address this: **Sigstore** signs with short-lived certificates tied to a login and records every signature in a public transparency log (the same idea as Certificate Transparency), and reproducible builds let others check that the binary matches the source.

## PGP and GPG

In the 1990s "Crypto Wars", governments tried to restrict encryption. Phil Zimmermann wrote **Pretty Good Privacy** (PGP, 1991) and got round US export rules by publishing the source code as a printed book, which could be scanned and compiled abroad. **GPG** is the compatible open-source version.

Each user makes a key pair and exchanges public keys with contacts directly, so there is no CA to hack or coerce. You can sign, encrypt to several recipients, or both. It is used by security teams, malware researchers and CERTs, and for signing software: Linux package repositories, for example, are signed with OpenPGP keys.

Its main lesson was about people. In the 1999 study "Why Johnny Can't Encrypt", only 4 of 12 motivated users managed to send correctly encrypted email, and every one made at least one serious mistake. That paper started the field of security usability. Later problems confirmed it: **EFAIL** (2018) made mail clients leak decrypted text, and spam attacks on the public keyservers (2019) broke key distribution.

## End-to-end messaging

The book returns to the **Signal protocol** in its chapter on advanced crypto engineering. In brief, because it is now the most used public-key protocol after TLS:

| Part | What it gives |
|---|---|
| **X3DH**, upgraded to **PQXDH** in 2023 | start a session with someone who is offline, from keys they published in advance; PQXDH adds the post-quantum ML-KEM (Kyber) |
| **double ratchet** | a new DH exchange as messages go back and forth, plus a hash chain per message: **forward secrecy** and **post-compromise security** (after a break-in, security heals once a fresh DH exchange happens) |
| **safety numbers** | users compare a short code to rule out a middleperson |

It runs in Signal, WhatsApp and Google Messages. Apple's iMessage moved to a post-quantum design (PQ3) in 2024. For large groups, the IETF standardised **Messaging Layer Security** (MLS, RFC 9420) in 2023.

## QUIC

**QUIC** began at Google in 2013 as a UDP-based replacement for TCP plus TLS: faster connection setup, and connections that survive moving between networks. The IETF standardised it in 2021 (RFC 9000), and it now carries **HTTP/3**. The IETF version uses the TLS 1.3 handshake inside QUIC instead of Google's original crypto, and identifies connections by **connection IDs** rather than IP addresses, so a phone can switch from Wi-Fi to mobile data without starting over. See [TCP, UDP, QUIC]({{ site.baseurl }}{% link _perf/10-05-tcp-udp-quic.md %}) for the performance side.

The book raises two concerns: per-client keys and resumption tokens can be used to **track** users, and the measured speed gains were mostly on desktops. More generally it warns against big firms replacing open standards with their own, as IBM, Microsoft and Facebook each tried in their time. QUIC is a case where the standards process took the design over.

## Threshold crypto

**Threshold** schemes split a signing or decryption key among `n` parties so that any `k` of them together can use it, and fewer can't.

<figure class="flow" style="--w: 600px">
  <svg viewBox="0 0 600 170" role="img" aria-label="A signing key is split into three shares held by three people. Any two shares, here shares 1 and 3, are enough to produce a valid signature. Share 2 alone, or any single share, can do nothing.">
    <defs><marker id="thr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 30L376 76" marker-end="url(#thr-head)" />
    <path class="edge" d="M172 140L376 94" marker-end="url(#thr-head)" />
    <text class="edge-label" x="290" y="90">any 2 of 3</text>
    <g class="node node--proc"><rect x="10" y="10" width="160" height="40" rx="8" /><text x="90" y="30">share 1</text></g>
    <g class="node node--muted"><rect x="10" y="65" width="160" height="40" rx="8" /><text x="90" y="85">share 2</text></g>
    <g class="node node--proc"><rect x="10" y="120" width="160" height="40" rx="8" /><text x="90" y="140">share 3</text></g>
    <g class="node node--ok"><rect x="380" y="65" width="210" height="40" rx="8" /><text x="485" y="85">signature</text></g>
  </svg>
  <figcaption>No single holder can sign, and losing one share doesn't lose the key</figcaption>
</figure>

For `k = n` it is easy: split an RSA private exponent as `d = d1 + d2 + ... + dn`, each party applies its part, and the results multiply together. For `k < n` you use polynomial interpolation, the same maths as Shamir's secret sharing.

| Variant | How it works | Example |
|---|---|---|
| **secret sharing** | the key is rebuilt in one place when enough shares meet | backup of a master key |
| **multisignature** | each party signs separately; the verifier checks that enough signed | "any two of the seven directors" rules on cryptocurrency wallets |
| **threshold signature** | parties compute one ordinary-looking signature; the full key never exists anywhere | replicated servers that vote on transactions; FROST threshold Schnorr signatures (RFC 9591, 2024) |

## Blind signatures

A **blind signature** lets someone sign a message without seeing it. With RSA:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 220" role="img" aria-label="The customer picks a random R and sends the bank R to the e times M, which hides M. The bank signs it with its private key d and returns R times M to the d. The customer divides by R and is left with M to the d, a valid bank signature on M that the bank has never seen.">
    <defs><marker id="blind-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 48V164M610 48V164" />
    <path class="edge" d="M112 84H606" marker-end="url(#blind-head)" />
    <path class="edge" d="M608 130H114" marker-end="url(#blind-head)" />
    <text class="edge-label" x="360" y="74">blinded: R^e · M</text>
    <text class="edge-label" x="360" y="120">signed: (R^e · M)^d = R · M^d</text>
    <g class="node node--proc"><rect x="10" y="6" width="200" height="40" rx="8" /><text x="110" y="26">customer</text></g>
    <g class="node node--call"><rect x="510" y="6" width="200" height="40" rx="8" /><text x="610" y="26">bank (key d)</text></g>
    <g class="node node--ok"><rect x="10" y="166" width="200" height="44" rx="8" /><text x="110" y="188">÷ R → M^d</text></g>
    <g class="node node--muted"><rect x="510" y="166" width="200" height="44" rx="8" /><text x="610" y="188">never saw M</text></g>
  </svg>
  <figcaption>The random R hides the message on the way in and is divided out on the way back</figcaption>
</figure>

Why sign blind? David Chaum's **digital cash**: the bank signs a coin's serial number without seeing it, so when the coin is spent, the bank can check its signature but can't link it to the customer who withdrew it. The hard part was catching people who spend a coin twice, later solved with ledgers. The book argues it failed commercially because neither banks nor governments want anonymous payments: anti-money-laundering rules cap anonymous payments at small amounts.

Where the idea lives on:

- **Privacy tokens.** RSA blind signatures were standardised in 2023 (RFC 9474) and power **Privacy Pass**-style tokens, which let a trusted issuer vouch that you are a real user (so a site can skip the CAPTCHA) without the site learning who you are.
- **Attestation.** A TPM can prove facts about the software on your PC without identifying the machine (anonymous credentials). The book warns that Intel SGX's attestation design meant one compromised device could break the whole ecosystem.
- **Voting.** Prototype e-voting systems use blind or anonymous signatures to separate "who voted" from "what they voted".

> **Key idea:** a signature proves who held a key, never that the signed thing is good. Guard signing keys in hardware, log signatures publicly, and use threshold or blind signatures when no single party should hold the key or see the message.
