---
title: "RSA & Diffie-Hellman"
order: 6
level: cryptography
summary: "Public-key crypto built on factoring and discrete logs: RSA and why it needs padding, Diffie-Hellman and the middleperson, ElGamal and DSA signatures."
topics: ["RSA", "Diffie-Hellman", "forward secrecy", "DSA"]
takeaways:
  - "RSA rests on factoring and Diffie-Hellman on the discrete log; use at least 2048-bit RSA keys."
  - "Textbook RSA is multiplicative and deterministic, so pad it: OAEP for encryption, PSS for signatures."
  - "Error messages and timing are part of your crypto output: a bad padding versus bad MAC answer is an oracle (Bleichenbacher)."
  - "Ephemeral Diffie-Hellman gives forward secrecy, but unauthenticated it gives you a key with no idea who is at the other end."
  - "A reused or predictable signature nonce leaks the private key, as with the PlayStation 3 and Android Bitcoin wallets."
---

## Locks made of hard problems

Public-key (asymmetric) crypto gives each user a key pair: a **public key** anyone may have and a **private key** only the owner holds. Its two building blocks are **public-key encryption** (anyone can encrypt to you, only you can decrypt) and **digital signatures** (only you can sign, anyone can check).

The security rests on a maths problem that many clever people have tried and failed to solve quickly. Almost every real system uses one of two:

| Problem | Easy direction | Hard direction | Used by |
|---|---|---|---|
| **factoring** | multiply two big primes `p × q = N` | given `N`, find `p` and `q` | RSA |
| **discrete logarithm** | compute <code>y = g<sup>x</sup> mod p</code> | given `y`, find `x` | Diffie-Hellman, ElGamal, DSA, and elliptic-curve versions of them |

"Hard" means nobody has published a fast method, not that one can't exist. Both problems also fall to a large enough quantum computer; that comes later in this section.

## RSA

**RSA** (Rivest, Shamir, Adleman, 1977) picks two large random primes `p` and `q` and publishes their product `N` with an exponent `e`. Knowing `p` and `q` lets the owner compute a matching private exponent `d`. Without them, nobody knows how to get `d` short of factoring `N`.

| Operation | Formula | Key used |
|---|---|---|
| encrypt | <code>C = M<sup>e</sup> mod N</code> | public `(N, e)` |
| decrypt | <code>M = C<sup>d</sup> mod N</code> | private `d` |
| sign | <code>S = h(M)<sup>d</sup> mod N</code> | private `d` |
| verify | check <code>S<sup>e</sup> mod N = h(M)</code> | public `(N, e)` |

How big must `N` be? Factoring records give a feel. RSA-512 numbers fell around 2000, and a group of students broke a 512-bit book challenge with a few hundred borrowed machines. The public record in 2020 was RSA-250, an 829-bit number, at about 2,700 core-years of work. 1024-bit keys are assumed to be within reach of large agencies. Use **2048 bits** at least, and 3072 for data that must stay secret for decades.

## Raw RSA is unsafe

The bare formulas above are "textbook RSA". They leak, because RSA is pure algebra and keeps algebraic structure:

| Weakness | What goes wrong | Fix |
|---|---|---|
| **multiplicative** | encrypting or signing `M1` and `M2` lets anyone build the result for `M1 × M2`: forged signatures, altered ciphertexts | padding with structure |
| **deterministic** | the same message always gives the same ciphertext; if the message is "attack" or "retreat", encrypt both and compare | add randomness |
| **small exponent** | the same message sent with a small `e` to several recipients can be recovered with algebra | padding |

The standard fix for encryption is **OAEP** (in PKCS #1): mix the message with a random nonce through a hash, in a small two-round Feistel structure, then apply RSA. It is proven secure in the random oracle model, and it gives **semantic security**: an attacker learns nothing about the plaintext, even if they can get other ciphertexts decrypted. Randomness turned out to help against many attacks, not just the mathematical ones.

For signatures, hash first and then sign the hash. The modern randomised scheme is **RSA-PSS**, which TLS 1.3 uses. The older PKCS #1 v1.5 formats are still everywhere for compatibility.

### Where real RSA broke

- **Padding oracles.** In 1998 Daniel Bleichenbacher broke the RSA in SSL by sending crafted ciphertexts and watching whether the server complained about the padding. Enough yes/no answers decrypt a message or forge a signature. The same flaw came back in SSL/TLS servers as DROWN (2016) and ROBOT (2017).
- **Timing.** How long decryption takes can leak the private key.
- **Faults.** Implementations speed up RSA by working mod `p` and mod `q` separately. A single computing error in one half (from a glitch, a tampered device, or a buggy multiply in the chip) gives a result from which `N` can be factored.
- **Code bugs.** Buffer overflows from oversized keys or badly parsed padding.

> **Note:** error messages and timing are part of your crypto's output. A server that answers "bad padding" differently from "bad MAC" is an oracle.

## Discrete logarithms

Work modulo a prime `p` and pick a **generator** `g`, a number whose powers visit every nonzero value mod `p`. With `p = 7` and `g = 5`:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>5</code><small>5<sup>1</sup></small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>4</code><small>5<sup>2</sup></small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>6</code><small>5<sup>3</sup></small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>2</code><small>5<sup>4</sup></small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>3</code><small>5<sup>5</sup></small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>1</code><small>5<sup>6</sup></small></span>
  </div>
  <figcaption>Powers of 5 mod 7 hit every value from 1 to 6. Going back, from 6 to the exponent 3, is the discrete logarithm</figcaption>
</figure>

With seven values you can read the answer off the list. With a random prime of 2048 bits nobody knows an efficient way back. So <code>x → g<sup>x</sup> mod p</code> is a **one-way function**, and it is also a homomorphism: <code>g<sup>x+y</sup> = g<sup>x</sup> · g<sup>y</sup></code>. That structure is what signatures and key exchange are built from.

The book motivates it with padlocks: Anthony locks a box and sends it to Brutus, Brutus adds his own lock and sends it back, Anthony removes his, Brutus removes his. This needs encryption that **commutes**. XOR commutes too, but XOR the three messages together and both keys cancel, leaving the plaintext. Exponentiation mod `p` commutes and doesn't have that flaw.

## Diffie-Hellman

The first published public-key scheme (Diffie and Hellman, 1976) lets two parties agree on a shared key over an open channel:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="Alice and Bob share the public prime p and generator g. Alice picks a secret a and sends A equals g to the a mod p. Bob picks a secret b and sends B equals g to the b mod p. Alice computes B to the a and Bob computes A to the b; both equal g to the a b. Eve sees p, g, A and B but cannot compute the key without solving a discrete logarithm.">
    <defs><marker id="dh-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 102V198M610 102V198" />
    <path class="edge" d="M112 135H606" marker-end="url(#dh-head)" />
    <path class="edge" d="M608 172H114" marker-end="url(#dh-head)" />
    <text class="edge-label" x="360" y="125">A = g^a mod p</text>
    <text class="edge-label" x="360" y="162">B = g^b mod p</text>
    <g class="node node--muted"><rect x="250" y="6" width="220" height="38" rx="8" /><text x="360" y="25">public: p, g</text></g>
    <g class="node node--call"><rect x="10" y="60" width="200" height="40" rx="8" /><text x="110" y="80">Alice: secret a</text></g>
    <g class="node node--call"><rect x="510" y="60" width="200" height="40" rx="8" /><text x="610" y="80">Bob: secret b</text></g>
    <g class="node node--ok"><rect x="10" y="200" width="200" height="40" rx="8" /><text x="110" y="220">B^a = g^ab</text></g>
    <g class="node node--ok"><rect x="510" y="200" width="200" height="40" rx="8" /><text x="610" y="220">A^b = g^ab</text></g>
    <g class="node node--muted"><rect x="240" y="200" width="240" height="40" rx="8" /><text x="360" y="220">Eve sees p g A B</text></g>
  </svg>
  <figcaption>Both sides reach the same key; the eavesdropper would need a discrete log</figcaption>
</figure>

There are two ways to use it:

| Mode | How | Property |
|---|---|---|
| **static** | each user publishes <code>g<sup>x</sup></code> once, like a phone-book entry | no messages needed, but stealing a private key later opens all past traffic |
| **ephemeral** | fresh random secrets for every session, deleted afterwards | **forward secrecy**: a later break-in can't decrypt recorded old sessions |

Ephemeral DH is stronger than it looks. Even an opponent who copied every stored key before the session can't eavesdrop on it, as long as the random number generators are good and no malware is left running. The key is made "out of nothing" each time. Write the result as `DH(a, b)`.

Parameters matter. The **Logjam** attack (2015) showed that many servers still accepted 512-bit "export" DH groups, and that most of the Internet shared a handful of 1024-bit primes. The expensive part of the discrete-log attack is done once per prime, so an agency that pays for it can read everyone using that prime. The book reads the Snowden documents as showing the NSA could do this. Use 2048-bit or larger standard groups, or better, elliptic-curve DH (next module).

## The middleperson

Diffie-Hellman gives you a key, but not the name of whoever holds the other end:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="Charlie sits between Alice and Bob. He runs one Diffie-Hellman exchange with Alice, giving key DH(a, c), and another with Bob, giving key DH(c, b). Alice thinks she is talking to Bob, Bob thinks he is talking to Alice, and Charlie decrypts and relays everything.">
    <defs><marker id="mitm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 36H286" marker-end="url(#mitm-head)" />
    <path class="edge" d="M288 60H154" marker-end="url(#mitm-head)" />
    <path class="edge" d="M432 36H566" marker-end="url(#mitm-head)" />
    <path class="edge" d="M568 60H434" marker-end="url(#mitm-head)" />
    <text class="edge-label" x="220" y="84">DH(a, c)</text>
    <text class="edge-label" x="500" y="84">DH(c, b)</text>
    <g class="node node--proc"><rect x="10" y="20" width="140" height="56" rx="8" /><text x="80" y="48">Alice</text></g>
    <g class="node node--call"><rect x="290" y="20" width="140" height="56" rx="8" /><text x="360" y="48">Charlie</text></g>
    <g class="node node--proc"><rect x="570" y="20" width="140" height="56" rx="8" /><text x="640" y="48">Bob</text></g>
    <text class="edge-label" x="80" y="112">thinks: Bob</text>
    <text class="edge-label" x="360" y="112">reads, relays</text>
    <text class="edge-label" x="640" y="112">thinks: Alice</text>
  </svg>
  <figcaption>Two separate keys, one attacker in the middle, and nothing looks wrong to either side</figcaption>
</figure>

The fix is to **authenticate** the exchanged values:

| Method | Example |
|---|---|
| sign them with a long-term key vouched for by a certificate | TLS |
| remember the server's key from the first visit | SSH `known_hosts` (see [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %})) |
| both people compare a short hash of the key | the old STU-2 secure phone read out 8 digits; Signal "safety numbers"; Bluetooth numeric comparison |

Pairing protocols show how this goes wrong. In the **KNOB** attack (2019), Bluetooth's key-length negotiation ran in the clear, so a middleperson could force a one-byte key and brute-force it. The standard allowed 1 to 16 bytes, so every compliant chip was vulnerable.

> **Note:** don't write your own public-key code. Weak parameters, accepting bad keys, timing leaks and parsing bugs are easy to get wrong. Use a well-reviewed library and standard protocols, and have an expert review how you use them.

## ElGamal and DSA signatures

The **ElGamal** signature uses a private key `x` and public key <code>y = g<sup>x</sup></code>. For each message the signer picks a fresh random **nonce** `k`, computes <code>r = g<sup>k</sup></code>, then solves a linear equation linking `k`, `r`, `x` and the message to get `s`. The pair `(r, s)` is the signature, and the homomorphism lets anyone check it with `y` alone.

Hash the message first, fix the parameter choices, and you get the US standard **DSA**:

```
r = (g^k mod p) mod q
s = (h(M) - x·r) / k   mod q       p: 2048 bits, q: 256 bits, h: SHA-256
```

Its elliptic-curve version, **ECDSA**, is far more common: certificates, bank cards, Bitcoin.

The nonce `k` is the weak spot. It must be secret, unpredictable and never reused:

- Reuse `k` on two messages and anyone can solve for the private key. Sony signed PlayStation 3 software with a fixed `k`, and its signing key was extracted in 2010.
- A biased or predictable `k` leaks the key over many signatures. In 2013 a random-number bug in Android let thieves take money from Bitcoin wallets.
- Modern fixes derive `k` from the key and message (deterministic ECDSA, RFC 6979) or use **EdDSA** (Ed25519), which does that by design.

Since 2023 the US signature standard (FIPS 186-5) no longer allows DSA for new signatures; ECDSA, EdDSA and RSA remain. OpenSSH removed DSA keys entirely in 2025.

> **Key idea:** RSA and Diffie-Hellman are hard maths wrapped in fragile engineering. Pad RSA, authenticate Diffie-Hellman, use fresh keys for forward secrecy, and never reuse a signature nonce.
