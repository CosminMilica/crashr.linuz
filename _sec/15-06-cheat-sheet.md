---
title: "Cheat sheet"
order: 6
level: nuclear-command
summary: "Section 15 on one page: authorisation, codes, shared control, PALs, verification and failure modes."
topics: ["cheat sheet"]
---

## Nuclear command on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/15-01-guarding-the-bomb.md %}">Guarding the bomb</a></h3>
    <dl>
      <dt>Stakes</dt><dd>unauthorised use or proliferation; worst-case harm</dd>
      <dt>Nonproliferation</dt><dd>mostly cultural, backed by the NPT and IAEA inspections</dd>
      <dt>Spin-offs</dt><dd>tamper sensing, iris recognition, auth codes, secret sharing</dd>
      <dt>Arms control</dt><dd>INF gone 2019; New START expired Feb 2026; Russia de-ratified the CTBT 2023</dd>
      <dt>Minot 2007</dt><dd>five checkers all skipped: checks are not independent</dd>
      <dt>Paper licence</dt><dd>a credential nobody verifies can be edited</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/15-02-who-may-arm.md %}">Who may arm</a></h3>
    <dl>
      <dt>B-59, 1962</dt><dd>launch needed three officers; one refused</dd>
      <dt>NSAM 160</dt><dd>positive control by technical means, even over allies</dd>
      <dt>Environment</dt><dd>arm only after sensing the unique flight environment</dd>
      <dt>Batch codes</dt><dd>arm chosen groups, not all or nothing</dd>
      <dt>A, E, I</dt><dd>authorization + environment + intent, all required</dd>
      <dt>Intent</dt><dd>a unique signal: use-control code, two keys turned</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/15-03-codes-and-quorums.md %}">Codes &amp; quorums</a></h3>
    <dl>
      <dt>Auth code</dt><dd>one-time keyed tag; secure against unlimited computing</dd>
      <dt>Impersonation</dt><dd>forge a message from nothing</dd>
      <dt>Substitution</dt><dd>turn one valid message into another; bound both separately</dd>
      <dt>One-wayness</dt><dd>weapon code derived from the top code, never back</dd>
      <dt>k-of-n</dt><dd>any <code>k</code> shares rebuild the secret, <code>k − 1</code> reveal nothing</dd>
      <dt>Weighted rule</dt><dd>line inside a plane: 2 ministers, 3 generals, or 1 + 2</dd>
      <dt>Delegation</dt><dd>never let both shares end up in one pair of hands</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/15-04-pals-and-treaties.md %}">PALs &amp; treaties</a></h3>
    <dl>
      <dt>PAL</dt><dd>coded lock inside the weapon; enable and authorize codes</dd>
      <dt>Layers</dt><dd>guards, two-person rule, containers, PAL, safe design</dd>
      <dt>Last resort</dt><dd>tampering disables the weapon; wipe the code first</dd>
      <dt>Assurance goal</dt><dd>no detonation without the code, even with drawings and a lab</dd>
      <dt>Key born inside</dt><dd>generated after both sides seal the sensor: no repudiation</dd>
      <dt>Cut and choose</dt><dd>builder makes several, the other side opens a random few</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/15-05-failures-and-openness.md %}">Failures &amp; openness</a></h3>
    <dl>
      <dt>Accidents</dt><dd>Chernobyl, Fukushima; decaying sites, occupied Zaporizhzhia</dd>
      <dt>Soft links</dt><dd>warning, analysts, comms, power: not hardened like the weapon</dd>
      <dt>Petrov 1983</dt><dd>a human judged five missiles a false alarm</dd>
      <dt>AI</dt><dd>US and China (2024): humans keep control of nuclear use decisions</dd>
      <dt>Subliminal channel</dt><dd>random signature values can leak bits; use a signature with no free choices</dd>
      <dt>Kerckhoffs</dt><dd>publish the design, keep the keys</dd>
    </dl>
  </section>
</div>
