---
title: "Cheat sheet"
order: 7
level: roles
summary: "Roles & responsibilities on one page: shared duty, specialists, starting early, org models, red and blue teams, outside researchers."
topics: ["cheat sheet"]
---

## Roles & responsibilities on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/20-01-shared-duty.md %}">Shared duty</a></h3>
    <dl>
      <dt>everyone</dt><dd>devs, SREs, testers, managers, writers, execs share security and reliability</dd>
      <dt>isolated team</dt><dd>cannot force change, so the same bugs return</dd>
      <dt>car analogy</dt><dd>every part has a safety job; experts guide, they do not do it all</dd>
      <dt>specialist value</dt><dd>another viewpoint, judgment under uncertainty, deep skill</dd>
      <dt>anti-pattern</dt><dd>a sign-off gate that teams route around</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/20-02-specialists.md %}">Specialists</a></h3>
    <dl>
      <dt>touch points</dt><dd>design review, audits, independent test, launch risk call</dd>
      <dt>leave to experts</dt><dd>crypto, custom auth and audit, shared platforms</dd>
      <dt>small org</dt><dd>a generalist covers most needs</dd>
      <dt>growth</dt><dd>new data and products add new specialties</dd>
      <dt>hiring</dt><dd>weigh practice, certificates and degrees together</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/20-03-starting-early.md %}">Starting early</a></h3>
    <dl>
      <dt>triggers</dt><dd>sensitive data, regulation, contracts, a breach (yours or a peer's)</dd>
      <dt>rule</dt><dd>start before the trigger: it is cheaper</dd>
      <dt>balance</dt><dd>availability is security; fit controls to the business</dd>
      <dt>scale</dt><dd>teams propose, a pipeline validates, deploys</dd>
      <dt>stakeholders</dt><dd>board, legal, finance, PR</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/20-04-org-models.md %}">Org models</a></h3>
    <dl>
      <dt>centralized</dt><dd>consistent, but distant and a bottleneck</dd>
      <dt>embedded</dt><dd>close, but uneven and isolated</dd>
      <dt>hybrid</dt><dd>central rules plus a champion per team</dd>
      <dt>reporting line</dt><dd>allied to engineering, independent of launches</dd>
      <dt>intake</dt><dd>guided form that educates and routes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/20-05-red-and-blue.md %}">Red &amp; blue</a></h3>
    <dl>
      <dt>blue</dt><dd>harden, detect, contain, recover</dd>
      <dt>red</dt><dd>goal-driven attack, weeks, safe limits</dd>
      <dt>purple</dt><dd>shared plans, fast detection tuning</dd>
      <dt>not the same</dt><dd>scan = known flaws; pen test = days, one product</dd>
      <dt>setup</dt><dd>buy-in, boundaries, a protocol for when blue detects red</dd>
      <dt>use</dt><dd>learn and teach, no blame</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/20-06-outside-researchers.md %}">Outside researchers</a></h3>
    <dl>
      <dt>VDP</dt><dd>public rules for reporting; start here</dd>
      <dt>bounty</dt><dd>VDP plus rewards; costs staff time</dd>
      <dt>security.txt</dt><dd>one file at <code>/.well-known/</code> for contact and policy</dd>
      <dt>first</dt><dd>fix the easy findings yourself</dd>
      <dt>process</dt><dd>intake, triage, validate, fix, reward, disclose</dd>
      <dt>watch for</dt><dd>volume, low-quality reports, old exploited bugs</dd>
    </dl>
  </section>
</div>
