---
title: "Cheat sheet"
order: 8
level: adversaries
summary: "Section 2 on one page: motives, profiles, crime and AI, insiders, threat intelligence, kill chains and TTPs, and risk calls."
topics: ["cheat sheet"]
---

## Adversaries on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-01-motives.md %}">Motives</a></h3>
    <dl>
      <dt>Eight motives</dt><dd>fun, fame, activism, money, coercion, manipulation, espionage, destruction</dd>
      <dt>Mixed motives</dt><dd>one actor often has several; do not file by one label</dd>
      <dt>Shape of attack</dt><dd>the motive decides the action and how loud it is</dd>
      <dt>Quiet ones</dt><dd>espionage and manipulation may show no symptoms</dd>
      <dt>Design question</dt><dd>who would want what is here, and why?</dd>
      <dt>Overlap</dt><dd>wipers and floods look like reliability events</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-02-profiles.md %}">Attacker profiles</a></h3>
    <dl>
      <dt>Hobbyists</dt><dd>curious; allies if you listen</dd>
      <dt>Researchers</dt><dd>follow disclosure norms; give them a route (security.txt, policy)</dd>
      <dt>Governments</dt><dd>deep pockets, patience; take the long view, protect crown jewels</dd>
      <dt>You may be a target</dt><dd>for your data, your customers or your position</dd>
      <dt>Activists</dt><dd>loud and public; patch, protect DNS, floods, backups</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-03-crime-and-machines.md %}">Crime &amp; machines</a></h3>
    <dl>
      <dt>Cheapest path</dt><dd>criminals move on if you cost more than you pay</dd>
      <dt>Supply chain</dt><dd>stealers, access brokers, ransomware crews</dd>
      <dt>Double extortion</dt><dd>data theft plus encryption; backups cover only one</dd>
      <dt>Social engineering</dt><dd>still the lowest bar and the most common</dd>
      <dt>AI</dt><dd>better lures, faster tooling; call back, second approver, rate limits</dd>
      <dt>Design for automation</dt><dd>safe defaults, pipelines, fast detection</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-04-insiders.md %}">Insiders</a></h3>
    <dl>
      <dt>Three causes</dt><dd>mistake, bad intent, taken-over account</dd>
      <dt>Three circles</dt><dd>first-party, third-party, related (home)</dd>
      <dt>Same access</dt><dd>whatever you grant, a thief gets too</dd>
      <dt>Brainstorm</dt><dd>role x motive x action x target</dd>
      <dt>Controls</dt><dd>least privilege, two-party approval, audit, tested recovery</dd>
      <dt>Config checks</dt><dd>automated guards catch the stray typo</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-05-threat-intel.md %}">Threat intelligence</a></h3>
    <dl>
      <dt>Three forms</dt><dd>reports, indicators (IOCs), malware analysis</dd>
      <dt>Formats</dt><dd>STIX and TAXII; YARA and Sigma rules</dd>
      <dt>Patch first</dt><dd>the known-exploited list</dd>
      <dt>Pyramid of Pain</dt><dd>hashes and IPs are cheap to change, behaviour is not</dd>
      <dt>Own data</dt><dd>your logs and incident reviews are the best feed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-06-kill-chains-and-ttps.md %}">Kill chains &amp; TTPs</a></h3>
    <dl>
      <dt>Five stages</dt><dd>recon, entry, lateral movement, persistence, goals</dd>
      <dt>Every stage</dt><dd>is a place to detect or stop</dd>
      <dt>Entry</dt><dd>passkeys or security keys resist phishing</dd>
      <dt>TTPs</dt><dd>tactic (goal), technique (way), procedure (exact steps)</dd>
      <dt>ATT&amp;CK</dt><dd>14 enterprise tactics; map detections, test, read reports</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/02-07-risk-calls.md %}">Risk calls</a></h3>
    <dl>
      <dt>Target unknown</dt><dd>you may hold a key, a pipeline or customers</dd>
      <dt>Simple wins</dt><dd>attackers take the cheapest way in</dd>
      <dt>Don't underestimate</dt><dd>rich attackers pay for rare attacks</dd>
      <dt>Attribution</dt><dd>hard; defend against behaviour, not names</dd>
      <dt>Order</dt><dd>basics, supply chain, then layers and detection</dd>
      <dt>Goal</dt><dd>raise the cost, raise the chance of being caught</dd>
    </dl>
  </section>
</div>
