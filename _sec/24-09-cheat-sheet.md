---
title: "Cheat sheet"
order: 9
level: copyright-drm
summary: "Section 24 on one page: software licensing, free software, pay-TV, DVD and Blu-ray, streaming DRM, games and P2P, watermarks, policy and accessory control."
topics: ["cheat sheet"]
---

## Copyright & DRM on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-01-software-licensing.md %}">Software licensing</a></h3>
    <dl>
      <dt>Local checks</dt><dd>get patched out with a debugger</dd>
      <dt>Out of reach</dt><dd>dongle, server or cloud keeps vital code away</dd>
      <dt>Endgame</dt><dd>subscriptions and software as a service</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-02-free-software-free-culture.md %}">Free software</a></h3>
    <dl>
      <dt>Open licences</dt><dd>permission in advance (GPL, BSD, Creative Commons)</dd>
      <dt>Weak points</dt><dd>unpaid maintainers, trusted contributors (xz)</dd>
      <dt>Relicensing</dt><dd>source-available moves, then forks</dd>
      <dt>New question</dt><dd>training AI on everything</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-03-pay-tv.md %}">Books, music, pay-TV</a></h3>
    <dl>
      <dt>Architecture</dt><dd>smartcard releases control words to a descrambler</dd>
      <dt>EMM / ECM</dt><dd>entitlement and control messages from the operator</dd>
      <dt>Split</dt><dd>cheap replaceable card, expensive fixed hardware</dd>
      <dt>Lesson</dt><dd>reordering a redundant signal is not encryption</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-04-breaking-pay-tv-and-dvd.md %}">Breaking pay-TV and DVD</a></h3>
    <dl>
      <dt>Attacks</dt><dd>card sharing, blocking messages, cloned cards</dd>
      <dt>DVD CSS</dt><dd>weak, globally shared secret: broken for good</dd>
      <dt>AACS</dt><dd>revocation tree: cut off one leaked player</dd>
      <dt>What worked</dt><dd>replaceable code, revocation, fast response, law</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-05-streaming-drm.md %}">Streaming DRM</a></h3>
    <dl>
      <dt>Flow</dt><dd>browser (EME) → CDM → licence server → key</dd>
      <dt>Levels</dt><dd>hardware-backed (Widevine L1) vs software (L3)</dd>
      <dt>Output</dt><dd>HDCP protects the link to the display</dd>
      <dt>Obfuscation</dt><dd>white-box crypto only buys time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-06-games-and-sharing.md %}">Games & sharing</a></h3>
    <dl>
      <dt>Games</dt><dd>trust the server, not the client</dd>
      <dt>Anti-cheat</dt><dd>kernel drivers: power and risk</dd>
      <dt>P2P</dt><dd>the index gets sued first</dd>
      <dt>Hardware IP</dt><dd>factory overbuild, counterfeit chips</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-07-marks-and-watermarks.md %}">Marks & watermarks</a></h3>
    <dl>
      <dt>Hiding a mark</dt><dd>easy; surviving a skilled attacker is not</dd>
      <dt>Fingerprinting</dt><dd>trace which copy leaked</dd>
      <dt>Recognition</dt><dd>matching known works beat invisible ink</dd>
      <dt>AI provenance</dt><dd>C2PA signatures, SynthID watermarks</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/24-08-policy-and-accessories.md %}">Policy & accessories</a></h3>
    <dl>
      <dt>Anti-circumvention</dt><dd>DMCA section 1201 backs DRM with law</dd>
      <dt>Takedown</dt><dd>DMCA notice-and-takedown, EU upload filters</dd>
      <dt>Accessory control</dt><dd>printers, tractors, cars, parts pairing</dd>
      <dt>Correction</dt><dd>competition and right-to-repair law</dd>
    </dl>
  </section>
</div>
