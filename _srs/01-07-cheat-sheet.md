---
title: "Cheat sheet"
order: 7
level: intersection
summary: "Security meets reliability on one page: the two risks, the shared triad, the common traits, and the lifecycle habits."
topics: ["cheat sheet"]
---

## Security meets reliability on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/01-01-power-drill.md %}">The power drill</a></h3>
    <dl>
      <dt>trigger</dt><dd>a reliability fault: overload, no load shedding</dd>
      <dt>amplifier</dt><dd>security measures on the recovery path</dd>
      <dt>circular dependency</dt><dd>the safe code lived in the dead service</dd>
      <dt>backup</dt><dd>a replica with the same flaw fails the same way</dd>
      <dt>habit</dt><dd>start from zero with every tool down, then rehearse it</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/01-02-two-risks.md %}">Two kinds of risk</a></h3>
    <dl>
      <dt>reliability</dt><dd>assume things fail by chance; spread the risk</dd>
      <dt>security</dt><dd>assume someone aims at the weak spot; shrink the surface</dd>
      <dt>fail open</dt><dd>safe for people, open to attackers</dd>
      <dt>fail secure</dt><dd>closed to attackers, can trap people</dd>
      <dt>redundancy</dt><dd>more paths, more to attack: protect each equally</dd>
      <dt>incident size</dt><dd>reliability: many eyes; security: need to know</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/01-03-same-triad.md %}">One triad, two views</a></h3>
    <dl>
      <dt>confidentiality</dt><dd>misdelivered message or an attacker reading</dd>
      <dt>integrity</dt><dd>a bit flip or a malicious edit; checksums catch both</dd>
      <dt>availability</dt><dd>overload or DDoS</dd>
      <dt>same spike</dt><dd>crowd, client bug or attack: look the same</dd>
      <dt>first move</dt><dd>rate limits, priorities, retries with backoff</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/01-04-invisible-goals.md %}">Invisible goals</a></h3>
    <dl>
      <dt>emergent</dt><dd>from the whole system, so design in early and keep testing</dd>
      <dt>invisible</dt><dd>quiet looks like waste: report on good days</dd>
      <dt>reliability metric</dt><dd>SLOs and error budgets</dd>
      <dt>security evidence</dt><dd>design review and adversarial testing</dd>
      <dt>simplicity</dt><dd>fewer entry points, easier to fix at 3 a.m.</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/01-05-change-and-resilience.md %}">Change &amp; resilience</a></h3>
    <dl>
      <dt>tipping point</dt><dd>a tiny change plus accumulated complexity</dd>
      <dt>degrade</dt><dd>shed load or make requests cheaper</dd>
      <dt>blast radius</dt><dd>scope credentials to a region or service</dd>
      <dt>defense in depth</dt><dd>stack independent layers, such as app-level encryption</dd>
      <dt>least privilege</dt><dd>minimum access now, a second approver for risky acts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/01-06-build-detect-recover.md %}">Build, detect, recover</a></h3>
    <dl>
      <dt>before prod</dt><dd>review, shared frameworks, fuzz and load tests, canaries</dd>
      <dt>logs</dt><dd>enough to detect; no secrets or personal data</dd>
      <dt>crisis</dt><dd>chain of command, playbooks, handovers, drills</dd>
      <dt>patch speed</dt><dd>fast closes holes but risks bugs: a business decision</dd>
      <dt>backstop</dt><dd>known desired state, never roll back to a vulnerable version</dd>
    </dl>
  </section>
</div>
