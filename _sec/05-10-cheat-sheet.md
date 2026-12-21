---
title: "Cheat sheet"
order: 10
level: cryptography
summary: "Section 5 on one page: primitives and their ideal models, ciphers, modes, hashes, public-key crypto, TLS and post-quantum."
topics: ["cheat sheet"]
---

## Cryptography on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %}">Old ciphers</a></h3>
    <dl>
      <dt>Substitution</dt><dd>broken by letter frequencies</dd>
      <dt>Vigenère</dt><dd>a repeating key leaks its length</dd>
      <dt>One-time pad</dt><dd>perfect secrecy, no integrity, key used once</dd>
      <dt>Two questions</dt><dd>can they read it? can they change it?</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-02-ideal-boxes.md %}">Ideal boxes</a></h3>
    <dl>
      <dt>Hash</dt><dd>random function: any input, short output</dd>
      <dt>Stream cipher</dt><dd>random generator: short key, long keystream</dd>
      <dt>Block cipher</dt><dd>keyed random permutation</dd>
      <dt>Public key, signature</dt><dd>invertible only by the key owner</dd>
      <dt>Birthday bound</dt><dd>collisions after about 2<sup>n/2</sup> tries</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-03-block-ciphers.md %}">Block ciphers</a></h3>
    <dl>
      <dt>Rounds</dt><dd>add key, substitute, spread</dd>
      <dt>AES</dt><dd>the default; 128-bit block, 128/256-bit key</dd>
      <dt>DES, 3DES</dt><dd>short key / 64-bit block: retired</dd>
      <dt>Side channels</dt><dd>use AES-NI or ARM crypto instructions</dd>
      <dt>Post-quantum</dt><dd>AES-256 for long-term secrets</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-04-cipher-modes.md %}">Modes</a></h3>
    <dl>
      <dt>ECB</dt><dd>never: equal blocks look equal</dd>
      <dt>CBC, CTR</dt><dd>secrecy only; add a MAC</dd>
      <dt>AEAD</dt><dd>AES-GCM, ChaCha20-Poly1305: the default</dd>
      <dt>Nonce reuse</dt><dd>catastrophic in GCM</dd>
      <dt>XTS</dt><dd>disk encryption, no integrity</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-05-hash-functions.md %}">Hash functions</a></h3>
    <dl>
      <dt>Use</dt><dd>SHA-2, SHA-3, BLAKE2/3</dd>
      <dt>Never</dt><dd>MD5, SHA-1 (collisions)</dd>
      <dt>HMAC</dt><dd>not <code>h(key, message)</code>: length extension</dd>
      <dt>Merkle tree</dt><dd>short proofs: CT logs, Git</dd>
      <dt>Key updating</dt><dd>one-way: past keys stay safe</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-06-rsa-and-diffie-hellman.md %}">RSA & Diffie-Hellman</a></h3>
    <dl>
      <dt>RSA</dt><dd>factoring; always padded (OAEP, PSS)</dd>
      <dt>Diffie-Hellman</dt><dd>discrete logs; shared secret over an open line</dd>
      <dt>Middleperson</dt><dd>unauthenticated DH is open to it</dd>
      <dt>Forward secrecy</dt><dd>ephemeral keys per session</dd>
      <dt>DSA/ECDSA</dt><dd>a reused nonce leaks the key</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-07-certificates-and-tls.md %}">Certificates & TLS</a></h3>
    <dl>
      <dt>Curves</dt><dd>X25519 for key exchange, Ed25519 for signatures</dd>
      <dt>Certificate</dt><dd>binds a key to a name; as strong as the weakest CA</dd>
      <dt>Certificate Transparency</dt><dd>public logs of every certificate</dd>
      <dt>TLS 1.3</dt><dd>1 round trip, ephemeral (EC)DHE, AEAD only</dd>
      <dt>TLS 1.0/1.1</dt><dd>deprecated</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-08-signing-and-blinding.md %}">Signing & blinding</a></h3>
    <dl>
      <dt>Code signing</dt><dd>proves who signed, not that it's good</dd>
      <dt>End-to-end messaging</dt><dd>Signal: X3DH/PQXDH + double ratchet</dd>
      <dt>Threshold</dt><dd>k of n parties must cooperate</dd>
      <dt>Blind signature</dt><dd>sign without seeing the message</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/05-09-strength-and-quantum.md %}">Strength & quantum</a></h3>
    <dl>
      <dt>Shor</dt><dd>breaks RSA, DH and elliptic curves</dd>
      <dt>Grover</dt><dd>square-roots brute force; AES and SHA-2 survive</dd>
      <dt>Harvest now, decrypt later</dt><dd>why key exchange moves first</dd>
      <dt>Post-quantum</dt><dd>ML-KEM, ML-DSA, SLH-DSA (FIPS 203/204/205)</dd>
      <dt>Hybrid</dt><dd>X25519 + ML-KEM, on by default in browsers</dd>
    </dl>
  </section>
</div>
