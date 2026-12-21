---
title: "Cheat sheet"
order: 7
level: protocols
summary: "Section 4 on one page: notation, freshness, relays, broken assumptions, key distribution and Kerberos."
topics: ["cheat sheet"]
---

## Protocols on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/04-01-replay.md %}">Protocols &amp; replay</a></h3>
    <dl>
      <dt>protocol</dt><dd>rules principals follow to build trust over a channel</dd>
      <dt>A → B : M</dt><dd>A sends M to B, as the designer intends</dd>
      <dt>{X}K</dt><dd>X encrypted under key K, its parts bound together</dd>
      <dt>threat model</dt><dd>is it realistic, and does the protocol handle it?</dd>
      <dt>replay</dt><dd>record a valid message, send it again later</dd>
      <dt>fixed code</dt><dd>longer doesn't help; it must change every time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}">Challenge &amp; response</a></h3>
    <dl>
      <dt>nonce</dt><dd>number used once: random, counter, challenge or timestamp</dd>
      <dt>key diversification</dt><dd>K<sub>T</sub> = {T}K<sub>M</sub>: a broken token clones only itself</dd>
      <dt>jam and replay</dt><dd>keep an unused rolling code for later</dd>
      <dt>BORA</dt><dd>one master key in every car: break once, run anywhere</dd>
      <dt>relay</dt><dd>a valid answer from a key that is far away</dd>
      <dt>distance bounding</dt><dd>time of flight (UWB) proves the key is near</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/04-03-relays.md %}">Relays &amp; reflections</a></h3>
    <dl>
      <dt>middleperson</dt><dd>relays challenges to an honest party who answers</dd>
      <dt>real-time phishing</dt><dd>relays SMS, app and push codes; steals the session</dd>
      <dt>FIDO2 / passkeys</dt><dd>signature bound to the site's origin: no relay</dd>
      <dt>push fatigue</dt><dd>spam approvals until a yes; use number matching</dd>
      <dt>reflection</dt><dd>bounce a challenge to a peer; fix: names in {B, N}K</dd>
      <dt>own messages</dt><dd>recognize your own challenge coming back</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/04-04-broken-assumptions.md %}">Broken assumptions</a></h3>
    <dl>
      <dt>manipulation</dt><dd>change content: extra pulses, ABAB tokens, replayed commands</dd>
      <dt>environment change</dt><dd>secret stripe data, in clear, through shop terminals</dd>
      <dt>chosen protocol</dt><dd>new protocol tricks your key into signing for the target</dd>
      <dt>one key, one job</dt><dd>never reuse keys across protocols (DROWN)</dd>
      <dt>bootstrapping</dt><dd>SMS codes inherit the phone company's weaknesses</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/04-05-key-distribution.md %}">Key distribution</a></h3>
    <dl>
      <dt>TOFU</dt><dd>trust the first key: SSH host keys, pairing</dd>
      <dt>duckling</dt><dd>imprints on first key; reset is death and rebirth</dd>
      <dt>trusted third party</dt><dd>Sam gives Alice and Bob each a copy of K<sub>AB</sub></dd>
      <dt>Needham-Schroeder</dt><dd>1978, nonces; Bob can't tell K<sub>AB</sub> is fresh</dd>
      <dt>revocation</dt><dd>without expiry, old keys work forever</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/04-06-kerberos.md %}">Kerberos &amp; beyond</a></h3>
    <dl>
      <dt>AS / TGS</dt><dd>log in once for a TGT, then get service tickets</dd>
      <dt>timestamps</dt><dd>fix revocation, need clocks within ~5 min</dd>
      <dt>Kerberoasting</dt><dd>crack service tickets offline; use long random keys</dd>
      <dt>golden / silver</dt><dd>forged TGT with <code>krbtgt</code> key / forged service ticket</dd>
      <dt>OAuth / OIDC</dt><dd>delegation / login; code flow with PKCE</dd>
      <dt>formal methods</dt><dd>BAN, model checkers, Tamarin; bugs hide outside the model</dd>
    </dl>
  </section>
</div>
