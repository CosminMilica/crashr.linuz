---
title: "Cheat sheet"
order: 8
level: designing-for-change
summary: "Designing for change on one page: traits of a change, change-friendly architecture, speeds, zero-days, posture rollouts, long hauls and surprises."
topics: ["cheat sheet"]
---

## Designing for change on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-01-kinds-of-change.md %}">Kinds of change</a></h3>
    <dl>
      <dt>five kinds</dt><dd>incident, new vulnerability, feature, posture, external demand</dd>
      <dt>incremental</dt><dd>small, no unrelated refactoring</dd>
      <dt>documented</dt><dd>the how <strong>and</strong> the why, scope, contacts</dd>
      <dt>tested</dt><dd>unit and integration tests, plus review</dd>
      <dt>isolated</dt><dd>behind a flag; flag off means no change</dd>
      <dt>qualified, staged</dt><dd>normal stages, then a canary with metrics</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-02-change-friendly-design.md %}">Change-friendly design</a></h3>
    <dl>
      <dt>stay current</dt><dd>small bumps beat big merges under pressure</dd>
      <dt>rebuild often</dt><dd>a patch only arrives with a rebuild</dd>
      <dt>release often</dt><dd>small releases, automated tests decide</dd>
      <dt>containers</dt><dd>patch the image, not the host; query by digest</dd>
      <dt>image age</dt><dd>alert on old images, admit only recent ones</dd>
      <dt>shared edge</dt><dd>data plane vs control plane: fix once, cover all</dd>
      <dt>caution</dt><dd>more services means more to patch: keep them simple</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-03-speed-of-change.md %}">Speed of change</a></h3>
    <dl>
      <dt>severity</dt><dd>critical, exploited and applicable: all three, or no rush</dd>
      <dt>dependencies</dt><dd>vendors, other teams, clients first</dd>
      <dt>sensitivity</dt><dd>urgent or optional; freeze periods</dd>
      <dt>deadline</dt><dd>compliance date, end of support, embargo</dd>
      <dt>embargo</dt><dd>prepare, do not patch early, plan for a leak</dd>
      <dt>horizons</dt><dd>hours to days, weeks to months, years</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-04-zero-days.md %}">Zero-days</a></h3>
    <dl>
      <dt>triage</dt><dd>severity, are we affected, exploited?</dd>
      <dt>verify</dt><dd>test the patch; a failed exploit is not proof</dd>
      <dt>mitigate</dt><dd>cut access when no patch exists</dd>
      <dt>roll out</dt><dd>staged, in hours or days, not skipped</dd>
      <dt>track</dt><dd>list the stragglers and outliers</dd>
      <dt>inventory</dt><dd>"where do we run it?" must be a query (Log4Shell)</dd>
      <dt>top hits first</dt><dd>old known-exploited bugs hurt more than new headlines</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-05-posture-changes.md %}">Posture changes</a></h3>
    <dl>
      <dt>by group</dt><dd>phase by who is affected, not by percent</dd>
      <dt>start</dt><dd>easy for buy-in, hard to find bugs early</dd>
      <dt>dogfood</dt><dd>the team making the change lives it first</dd>
      <dt>ramp</dt><dd>optional, audit, warn, enforce, retire</dd>
      <dt>feedback</dt><dd>tell non-compliant users within minutes</dd>
      <dt>strong sign-in</dt><dd>passkeys or security keys beat one-time codes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-06-long-haul.md %}">The long haul</a></h3>
    <dl>
      <dt>measure</dt><dd>automatic checks, with coverage like tests</dd>
      <dt>document</dt><dd>keep plan and status current for handover</dd>
      <dt>self-service</dt><dd>teams apply the change and the check</dd>
      <dt>incentives</dt><dd>tie it to a benefit each group wants</dd>
      <dt>the tail</dt><dd>80 to 90 percent can be a win</dd>
      <dt>crypto agility</dt><dd>plan for post-quantum and short certificates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/07-07-when-plans-change.md %}">When plans change</a></h3>
    <dl>
      <dt>speed up</dt><dd>reorder, restrict access, still stage</dd>
      <dt>slow down</dt><dd>pause, then roll back, debug, retry</dd>
      <dt>embargo leaks</dt><dd>have a plan for each stage</dd>
      <dt>scope grows</dt><dd>Heartbleed: patch, then rotate keys</dd>
      <dt>practise</dt><dd>rotate keys and secrets regularly</dd>
      <dt>communicate</dt><dd>keep a channel to users, inside and out</dd>
    </dl>
  </section>
</div>
