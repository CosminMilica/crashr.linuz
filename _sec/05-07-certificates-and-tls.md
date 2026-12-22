---
title: "Certificates & TLS"
order: 7
level: cryptography
summary: "Elliptic curves and why they won, certification authorities and their failures, and how TLS evolved to the 1-RTT, forward-secret TLS 1.3."
topics: ["elliptic curves", "certificates", "Certificate Transparency", "TLS 1.3"]
takeaways:
  - "Elliptic curves give the same strength with short keys; X25519 and Ed25519 are designed to be hard to misuse."
  - "A certificate is a CA-signed binding of a name to a public key, but the weakest CA in the trust store sets the strength."
  - "Certificate Transparency logs every certificate so you can spot a bad one, and shorter lifetimes make revocation matter less."
  - "Old RSA key transport meant a later key theft decrypted all recorded sessions; TLS 1.3 allows only ephemeral (EC)DHE."
  - "TLS 1.3 encrypts the certificate, keeps only AEAD ciphers, and 0-RTT data can be replayed."
---

## Elliptic curves

The discrete-log trick works in other mathematical groups too. **Elliptic curve cryptography** (ECC) uses the points on a curve such as <code>y<sup>2</sup> = x<sup>3</sup> + ax + b</code>, which can be "added" to each other. Repeated addition replaces exponentiation, and undoing it is the elliptic-curve discrete log problem.

Why it won:

- **Smaller and faster.** The shortcut attacks that force RSA and classic DH up to 2048 or 3072 bits don't work on well-chosen curves. A 256-bit curve gives about the strength of a 128-bit symmetric key, with short keys and cheap operations. That suits smart cards, phones and busy servers.
- **Same tools.** Elliptic-curve Diffie-Hellman (**ECDH**) and **ECDSA** signatures work like the originals.

| Curve family | Typical use |
|---|---|
| NIST **P-256**, **P-384** | web certificates, government systems, EMV payment cards |
| **secp256k1** | Bitcoin and many other cryptocurrencies |
| **Curve25519**: **X25519** for key exchange, **Ed25519** for signatures | default in SSH, TLS 1.3 key exchange, Signal, WireGuard |

X25519 and Ed25519 (Daniel Bernstein and others) are popular because they are designed to be hard to misuse: constant-time code is natural, every 32-byte string is a valid X25519 public key, and Ed25519 derives its nonce from the key and message instead of needing fresh randomness for each signature.

### Identity-based crypto

Some curves have a **pairing** that lets your public key simply be your name or email address. A central authority holds a master secret and computes everyone's private key. It avoids certificates, but the authority can decrypt everything (key escrow by design), and renaming a department means re-keying everyone. It is used in niche systems such as the UK government's MIKEY-SAKKE and the Zcash cryptocurrency. Most systems use ordinary key pairs plus certificates.

## Certificates

Public keys are useless unless you know whose they are. Diffie and Hellman imagined a trusted directory. The approach that won (Loren Kohnfelder, 1978) is a **certificate**: a statement signed by a **certification authority** (CA) that binds a name to a public key.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>example.com</code><small>subject</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>public key</code><small>key</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>from..to</code><small>validity</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>issuer</code><small>CA name</small></span>
    <span class="part part--plain"><code> | </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>signature</code><small>by the CA</small></span>
  </div>
  <figcaption>A certificate: the CA signs everything to its left, so changing any field breaks the signature</figcaption>
</figure>

Now only the CA's own key has to reach everyone safely. On the web, browsers and operating systems ship a **trust store** of root CA keys, and servers send a chain up to one of them:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 210" role="img" aria-label="A root CA, kept in the browser trust store, signs an intermediate CA certificate. The intermediate CA signs the leaf certificate for example.com, which holds the server's name and public key. The browser trusts the root and checks each signature down the chain. Every leaf certificate is also logged in public Certificate Transparency logs, which the domain owner watches.">
    <defs><marker id="cert-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 52H271" marker-end="url(#cert-head)" />
    <path class="edge" d="M467 52H536" marker-end="url(#cert-head)" />
    <path class="edge" d="M105 148V84" marker-end="url(#cert-head)" />
    <path class="edge" d="M635 82V146" marker-end="url(#cert-head)" />
    <path class="edge" d="M467 175H536" marker-end="url(#cert-head)" />
    <text class="edge-label" x="237" y="40">signs</text>
    <text class="edge-label" x="502" y="40">signs</text>
    <text class="edge-label" x="150" y="120">trusts</text>
    <text class="edge-label" x="680" y="120">logged</text>
    <text class="edge-label" x="502" y="163">watches</text>
    <g class="node node--call"><rect x="10" y="20" width="190" height="62" rx="8" /><text x="105" y="42">Root CA</text></g>
    <text class="edge-label" x="105" y="70">in trust store</text>
    <g class="node node--proc"><rect x="275" y="20" width="190" height="62" rx="8" /><text x="370" y="42">Intermediate</text></g>
    <text class="edge-label" x="370" y="70">issues leaves</text>
    <g class="node node--ok"><rect x="540" y="20" width="190" height="62" rx="8" /><text x="635" y="42">example.com</text></g>
    <text class="edge-label" x="635" y="70">name + key</text>
    <g class="node node--proc"><rect x="10" y="150" width="190" height="50" rx="8" /><text x="105" y="175">browser</text></g>
    <g class="node node--muted"><rect x="275" y="150" width="190" height="50" rx="8" /><text x="370" y="175">domain owner</text></g>
    <g class="node node--muted"><rect x="540" y="150" width="190" height="50" rx="8" /><text x="635" y="175">CT logs</text></g>
  </svg>
  <figcaption>The browser checks each signature from the leaf up to a root it already trusts</figcaption>
</figure>

The root key stays offline; intermediates do the daily signing, so one can be replaced without touching every browser.

### Why certification is hard

- **Naming is hard.** Which "John Smith"? Is `examp1e.com` the bank?
- **Names are often the wrong question.** Real systems care about authorisation: a clearance level, a credit limit, a role. A certificate proves a name, not a right.
- **Every CA can vouch for every name.** Browsers trust well over a hundred root CAs more or less equally, and many governments can coerce at least one. In 2011 the Dutch CA **DigiNotar** was hacked and fake Google certificates were used to spy on Iranian users; browsers distrusted it and it went bankrupt. In 2019 Kazakhstan told citizens to install a state root; browsers blocked it even when installed by hand.
- **Revocation is flaky.** Revocation lists and OCSP lookups are slow and often "fail open" when unreachable.

### What changed since 2020

| Change | What it does |
|---|---|
| **Certificate Transparency** (CT, RFC 6962) | CAs must publish every publicly trusted certificate in public append-only logs; Chrome and Safari reject certificates without proof of logging. It doesn't stop a bad certificate, but domain owners and researchers can spot it quickly (e.g. on crt.sh) |
| **Let's Encrypt** and **ACME** (RFC 8555) | a free CA since 2015 that issues domain-validated certificates automatically; it made HTTPS the default and is now the largest CA |
| **shorter lifetimes** | maximum 398 days since 2020. A CA/Browser Forum ballot passed in 2025 cuts it in steps: 200 days from March 2026, 100 days from 2027, 47 days from 2029. Short-lived certificates make revocation matter less and force automation |
| **less OCSP** | the CA/Browser Forum made OCSP optional; Let's Encrypt shut down its OCSP service in 2025. Browsers push compact revocation lists to clients instead |
| **distrust as the sanction** | browsers removed Symantec (2018) and Entrust (2024) for repeated failures. Losing the trust store ends a CA's public business |

> **Note:** the security of a web certificate is set by the *weakest* CA in the trust store, not the one you chose. CT is how you find out when another CA issued one for your name.

## TLS

**TLS** (called SSL until 1999) was built at Netscape in the mid-1990s for e-commerce: protect HTTP requests and responses against eavesdropping and tampering, with the server proving its identity by certificate. It is behind the padlock in your browser, and also protects email, VPNs, APIs and service-to-service traffic (**mutual TLS**, where the client has a certificate too).

The classic handshake used **RSA key transport**:

```
C → S : ClientHello, client nonce Nc
S → C : ServerHello, server nonce Ns, certificate with key Ks
C → S : pre-master secret K0, encrypted with Ks
C → S : Finished = MAC over all messages so far
S → C : Finished = MAC over all messages so far, then data
          session keys = hash(K0, Nc, Ns)
```

The flaw: anyone who records the traffic and later gets the server's private key (theft, a court order, a bug like Heartbleed) can decrypt every past session. There is no forward secrecy unless the server chose a signed ephemeral DH suite instead.

### Two decades of patches

| Version | Status today |
|---|---|
| SSL 2.0, 3.0 | broken (SSL 3.0 by POODLE, 2014), prohibited |
| TLS 1.0 (1999), 1.1 (2006) | formally deprecated by RFC 8996 (2021); browsers dropped them in 2020 |
| TLS 1.2 (2008) | still acceptable with ECDHE and AEAD suites |
| TLS 1.3 (2018, RFC 8446) | the norm |

The idealised protocol was formally verified in 1998, yet over a dozen serious attacks followed. They hit the edges: **export ciphers** with 40-bit keys that a middleperson could force (FREAK and Logjam, 2015), **Bleichenbacher** padding oracles, **CBC padding** and timing (Lucky 13, POODLE), **RC4** biases, and plain code bugs. Upgrading was slow because every client talks to millions of old servers. The big browser vendors pushed change from their side: dropping old cipher suites, **HSTS** (a site tells browsers to use only HTTPS from now on, defeating downgrade to plain HTTP), CT and shorter certificate lifetimes.

### TLS 1.3

TLS 1.3 broke backward compatibility on purpose:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 320" role="img" aria-label="The client sends ClientHello with a random nonce and a key share. The server replies with ServerHello and its key share. Both derive keys from the Diffie-Hellman result. The server then sends, encrypted, its certificate, a signature over the handshake and a Finished message. The client sends its encrypted Finished together with its first request, and the server sends the encrypted response. Application data flows after one round trip.">
    <defs><marker id="tls-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M100 48V312M620 48V312" />
    <path class="edge" d="M102 86H614" marker-end="url(#tls-head)" />
    <path class="edge" d="M618 128H106" marker-end="url(#tls-head)" />
    <path class="edge" d="M618 214H106" marker-end="url(#tls-head)" />
    <path class="edge" d="M102 256H614" marker-end="url(#tls-head)" />
    <path class="edge" d="M618 298H106" marker-end="url(#tls-head)" />
    <text class="edge-label" x="360" y="76">ClientHello: random, key share</text>
    <text class="edge-label" x="360" y="118">ServerHello: random, key share</text>
    <text class="edge-label" x="360" y="204">{Certificate, CertificateVerify, Finished}</text>
    <text class="edge-label" x="360" y="246">{Finished} {HTTP request}</text>
    <text class="edge-label" x="360" y="288">{HTTP response}</text>
    <g class="node node--proc"><rect x="10" y="6" width="180" height="40" rx="8" /><text x="100" y="26">client</text></g>
    <g class="node node--proc"><rect x="530" y="6" width="180" height="40" rx="8" /><text x="620" y="26">server</text></g>
    <g class="node node--ok"><rect x="25" y="146" width="150" height="36" rx="8" /><text x="100" y="164">derive keys</text></g>
    <g class="node node--ok"><rect x="545" y="146" width="150" height="36" rx="8" /><text x="620" y="164">derive keys</text></g>
  </svg>
  <figcaption>Braces mean encrypted. The request leaves after one round trip, and even the certificate travels encrypted</figcaption>
</figure>

| TLS 1.3 rule | Why |
|---|---|
| **ephemeral (EC)DHE only**: no RSA key transport, no static DH | every session has forward secrecy |
| the server **signs the whole handshake** (CertificateVerify) | a middleperson can't swap key shares or force weaker options |
| **1-RTT**: the client guesses the group and sends its key share in the first message | one round trip less than TLS 1.2 |
| everything after ServerHello is **encrypted**, certificate included | less for observers to see |
| only **AEAD** ciphers: AES-GCM, ChaCha20-Poly1305, AES-CCM | removed RC4, CBC modes, MD5, SHA-1, export suites, compression, renegotiation, DSA and custom DH groups |
| a **downgrade sentinel** in the server's random value | a 1.3 client notices if pushed back to 1.2 |

Two options to know:

- **0-RTT resumption** lets a returning client send data in its very first message. That data can be **replayed** by an attacker, so it should only carry requests that are safe to repeat.
- **Post-quantum hybrid key exchange.** Chrome, Firefox, Cloudflare and recent OpenSSL now send a key share that combines X25519 with ML-KEM (`X25519MLKEM768`) by default, so recorded traffic stays safe even against a future quantum computer (see [Strength & quantum]({{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %})).

Removing static RSA upset banks and other enterprises that decrypted their own traffic passively with a copy of the server's private key, for compliance monitoring. That no longer works. The alternatives are monitoring at the endpoints, TLS-terminating proxies, or ETSI's "Enterprise Transport Security", a TLS 1.3 variant with a fixed DH key that critics say deliberately throws away forward secrecy.

> **Key idea:** elliptic curves made public-key crypto small and fast; certificates bind keys to names, but only as well as the weakest CA, so CT and short lifetimes watch them. TLS 1.3 keeps only ephemeral key exchange and AEAD ciphers and gets you talking in one round trip.
