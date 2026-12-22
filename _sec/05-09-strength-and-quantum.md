---
title: "Strength & quantum"
order: 9
level: cryptography
summary: "How long public keys must be, what quantum computers would break, the 2024 post-quantum standards and hybrid key exchange, and the ways crypto really fails."
topics: ["key lengths", "post-quantum", "harvest now, decrypt later", "bad randomness"]
takeaways:
  - "Public keys need far more bits than symmetric ones: 128-bit strength means about 3072-bit RSA or a 256-bit curve."
  - "A big quantum computer would break RSA, DH and elliptic curves but only square-roots AES brute force, so AES-256 is safe."
  - "Mosca rule: if data must stay secret x years and migration takes y, then x plus y above arrival time z means you are late."
  - "Deploy hybrid post-quantum key exchange now (X25519 with ML-KEM), since new maths can fail like SIKE and Rainbow."
  - "Most real breaks hit randomness, side channels and bugs, not the maths: use vetted libraries and plan for crypto agility."
---

## How long is long enough?

Public keys need to be much longer than symmetric keys for the same protection, because there are shortcut attacks: the **number field sieve** for factoring and discrete logs in prime fields. Elliptic curves have no such shortcut known for good curves, so they only need about twice the symmetric length.

Comparable strengths, after the NIST key-management guidance (SP 800-57):

| Symmetric key | RSA or classic DH | Elliptic curve | Status |
|---|---|---|---|
| 80 bits | 1024 | 160 | broken or within reach of agencies; don't use |
| 112 bits | 2048 | 224 | today's minimum |
| 128 bits | 3072 | 256 | normal choice (X25519, P-256) |
| 192 bits | 7680 | 384 | high assurance (P-384) |
| 256 bits | 15360 | 512 | top level |

Public records show the trend. The number field sieve reached 512 bits around 2000 (about the effort of searching for a 56-bit DES key), RSA-768 fell in 2009, and RSA-250 (829 bits) in 2020. The record for a discrete log in a prime field was 795 bits in 2019. Agencies can spend far more than academics, which is why 1024-bit keys are considered gone.

The book notes that the NSA's old "Suite B" used 384-bit elliptic curves. It was replaced by CNSA (2016) and then **CNSA 2.0** (2022), which moves US national security systems to post-quantum algorithms, plus AES-256 and SHA-384 or stronger.

## Quantum computers

In 1994 Peter Shor showed that a large enough **quantum computer** could factor and compute discrete logs quickly. That breaks every public-key primitive in the earlier modules: **RSA, DH, ECDH, ECDSA, Ed25519 and X25519**. Symmetric crypto is hurt much less. **Grover's algorithm** only square-roots the cost of brute force and is hard to run in parallel, so AES and SHA-2 survive; AES-256 is the conservative choice.

The book (2020) is sceptical that quantum computers will ever threaten real systems, and more sceptical still of **quantum key distribution** (QKD) and its security proofs. As of late 2026:

- No quantum computer has broken any real-sized key, and the ones built are far too small and noisy.
- But estimates of the machine needed keep falling: a 2025 estimate put RSA-2048 at under a million noisy qubits running for under a week.
- QKD is still a niche: the NSA and the UK's NCSC both advise against relying on it and recommend post-quantum algorithms instead.

So the sensible engineering view is to treat quantum attack as a planning problem, because of this:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 84" role="img" aria-label="Harvest now, decrypt later: an attacker records encrypted traffic today, including the key exchange, stores it cheaply for years, runs Shor's algorithm once a large quantum computer exists, and recovers old secrets.">
    <defs><marker id="hndl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M167 26H188" marker-end="url(#hndl-head)" />
    <path class="edge" d="M358 26H379" marker-end="url(#hndl-head)" />
    <path class="edge" d="M549 26H570" marker-end="url(#hndl-head)" />
    <g class="node node--call"><rect x="1" y="6" width="165" height="40" rx="8" /><text x="83" y="26">record</text></g>
    <g class="node node--muted"><rect x="192" y="6" width="165" height="40" rx="8" /><text x="274" y="26">store</text></g>
    <g class="node node--call"><rect x="383" y="6" width="165" height="40" rx="8" /><text x="465" y="26">quantum</text></g>
    <g class="node node--call"><rect x="574" y="6" width="165" height="40" rx="8" /><text x="656" y="26">decrypt</text></g>
    <text class="edge-label" x="83" y="72">today, key shares too</text>
    <text class="edge-label" x="274" y="72">for years, cheaply</text>
    <text class="edge-label" x="465" y="72">runs Shor later</text>
    <text class="edge-label" x="656" y="72">old secrets out</text>
  </svg>
  <figcaption>Harvest now, decrypt later: traffic sent today is only as safe as its key exchange will be in the future</figcaption>
</figure>

**Mosca's rule** puts it as arithmetic: if your data must stay secret for `x` years, migrating takes `y` years, and a quantum computer arrives in `z` years, then `x + y > z` means you are already late. Key exchange is urgent (it can be harvested); signatures are less so (a forged signature only matters once the machine exists).

## Post-quantum crypto

**Post-quantum cryptography** (PQC) means ordinary algorithms, run on ordinary computers, built on problems that quantum computers aren't known to help with. The book reports NIST's competition in its third round in 2020. It has since finished its first standards, published in **August 2024**:

| Standard | Was called | Does | Based on | Size, about |
|---|---|---|---|---|
| **FIPS 203 ML-KEM** | CRYSTALS-Kyber | key encapsulation (replaces DH key exchange) | lattices | ML-KEM-768: 1.2 KB public key, 1.1 KB ciphertext |
| **FIPS 204 ML-DSA** | CRYSTALS-Dilithium | signatures | lattices | ML-DSA-65: 2 KB public key, 3.3 KB signature |
| **FIPS 205 SLH-DSA** | SPHINCS+ | signatures | hash functions only | tiny keys, signatures of about 8 to 50 KB |

For comparison, an X25519 public key is 32 bytes and an Ed25519 signature 64. More are coming: Falcon as **FN-DSA** (smaller lattice signatures) and **HQC**, a code-based backup KEM chosen in 2025. Stateful hash-based signatures (LMS, XMSS) are already approved for firmware signing. Old ideas made it too: the book notes that McEliece dates from 1978 and hash-based signatures from about then.

New maths can fail. Two well-studied candidates broke in 2022 on ordinary computers: **SIKE** in about an hour on one core, **Rainbow** over a weekend on a laptop. That is why early deployments are **hybrid**:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A hybrid key exchange runs X25519 and ML-KEM side by side. Both shared secrets go into a key derivation function, which produces the session key. An attacker has to break both X25519 and ML-KEM to get the key.">
    <defs><marker id="hyb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M192 30L316 66" marker-end="url(#hyb-head)" />
    <path class="edge" d="M192 120L316 84" marker-end="url(#hyb-head)" />
    <path class="edge" d="M442 75H496" marker-end="url(#hyb-head)" />
    <g class="node node--proc"><rect x="10" y="10" width="180" height="40" rx="8" /><text x="100" y="30">X25519</text></g>
    <g class="node node--proc"><rect x="10" y="100" width="180" height="40" rx="8" /><text x="100" y="120">ML-KEM-768</text></g>
    <g class="node node--muted"><rect x="320" y="55" width="120" height="40" rx="8" /><text x="380" y="75">KDF</text></g>
    <g class="node node--ok"><rect x="500" y="55" width="190" height="40" rx="8" /><text x="595" y="75">session key</text></g>
    <text class="edge-label" x="595" y="125">break both to read</text>
  </svg>
  <figcaption>A hybrid is as strong as the stronger of its two parts</figcaption>
</figure>

Where it is deployed:

| Where | What |
|---|---|
| browsers and TLS | Chrome, Firefox and Cloudflare use `X25519MLKEM768` by default in TLS 1.3; OpenSSL 3.5 (2025) supports it out of the box |
| SSH | OpenSSH made a hybrid post-quantum key exchange the default in 2022 and switched it to ML-KEM with X25519 in version 10.0 (2025); see [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %}) |
| messaging | Signal's PQXDH (2023), Apple iMessage PQ3 (2024) |
| certificates and signatures | still mostly classic: post-quantum signatures are large, and a TLS chain carries several of them |

Governments have set deadlines: a 2024 NIST draft plans to deprecate quantum-vulnerable algorithms from 2030 and disallow them after 2035, and CNSA 2.0 also aims to finish by 2035. The general lesson is **crypto agility**: build systems so an algorithm can be swapped without redesigning everything.

The book also flags a different risk: a better classical algorithm for elliptic-curve discrete logs. Curves have a lot of structure and some special ones have already been weakened. If that happened, we could fall back to RSA and prime-field DH, but Bitcoin signatures would become forgeable overnight.

## What really goes wrong

Very few real attacks break the mathematics. The ones that did mostly hit keys kept short by export controls or by naive design, such as the car remote-key systems broken one after another between 2005 and 2015. Most attacks hit the **implementation**:

| Failure | Example | Lesson |
|---|---|---|
| **backdoored generator** | NIST standardised Dual_EC_DRBG, an elliptic-curve random number generator with an NSA backdoor (exposed 2013); in 2015, Juniper firewalls turned out to use it with constants someone had swapped | don't use constructions whose design can't be explained |
| **weak randomness** | a 2006 Debian patch left OpenSSL with only about 32,768 possible keys of each type until 2008; in 2012 researchers factored many Internet RSA keys because they shared a prime with another key, and the book cites a later study finding 1 in 172 IoT certificates breakable this way | seed key generation well, especially on devices at first boot |
| **flawed key generation** | ROCA (2017): an Infineon chip library made structured RSA keys, affecting TPMs and hundreds of thousands of Estonian ID cards | test key generators, not just ciphers |
| **nonce reuse** | PlayStation 3 ECDSA signing key (2010) | use deterministic nonces or EdDSA |
| **side channels** | timing, power and error messages: Bleichenbacher, Lucky 13 | constant-time code, uniform errors (the book has a whole chapter on side channels) |
| **memory bugs** | Heartbleed (2014) read private keys out of server memory | memory-safe code, keys in HSMs |
| **downgrade and weak options** | FREAK, Logjam, KNOB | remove old options instead of negotiating them |

Rules of thumb:

- Don't design your own primitives, protocols or crypto code. Use a vetted library and a standard protocol (TLS 1.3, SSH, Signal, Noise).
- Prefer modern defaults: X25519 or a hybrid with ML-KEM for key exchange, Ed25519 or ECDSA with good nonces for signatures, AEAD for data.
- Plan for algorithm changes and key rotation from day one.
- Get your design reviewed by people who try to break it.

Later chapters of the book use public-key crypto in more intricate systems (Signal, Tor, cryptocurrencies, SGX enclaves) and in network infrastructure (DKIM, DNSSEC, DNS over HTTPS, SSH).

> **Key idea:** public keys need long lengths or curves, and today's public-key crypto will fall to a large quantum computer, so move key exchange to hybrid post-quantum now. But most real breaks come from bad randomness, side channels and bugs, not from the maths.
