---
title: "Cheat sheet"
order: 6
level: design-tradeoffs
summary: "Design trade-offs on one page: requirements, design-doc questions, the payment chain, paved roads and velocity."
topics: ["cheat sheet", "trade-offs"]
---

## Design trade-offs on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/04-01-emergent-properties.md %}">Emergent properties</a></h3>
    <dl>
      <dt>Feature</dt><dd>story, one code path, one test</dd>
      <dt>Property</dt><dd>reliability and security emerge from design, no single module</dd>
      <dt>Reliability inputs</dt><dd>decomposition, dependencies, release and test flow, monitoring</dd>
      <dt>Security inputs</dt><dd>trust boundaries, platforms, reviews, audit logs</dd>
      <dt>Retrofit</dt><dd>costly, risky, often under incident pressure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/04-02-design-questions.md %}">Design questions</a></h3>
    <dl>
      <dt>Template</dt><dd>scale, redundancy, dependencies, integrity, SLOs, security</dd>
      <dt>Quiet dependencies</dt><dd>DNS, time, identity; no cycles</dd>
      <dt>Nothing to say?</dt><dd>write "none" and why</dd>
      <dt>Review</dt><dd>early, with security and ops people</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/04-03-payment-chain.md %}">Payment chain</a></h3>
    <dl>
      <dt>Best data protection</dt><dd>do not hold it</dd>
      <dt>Outsourcing</dt><dd>trades data risk for a dependency risk</dd>
      <dt>Failover and queues</dt><dd>cost complexity, rarely used code, stored data</dd>
      <dt>Vendor code</dt><dd>sandbox, pin, CSP, prefer open protocols</dd>
      <dt>Tokens</dt><dd>queue tokens and ids, make retries idempotent</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/04-04-paved-road.md %}">Paved road</a></h3>
    <dl>
      <dt>Idea</dt><dd>a shared framework where the safe way is the easy way</dd>
      <dt>Conformance checks</dt><dd>remove whole bug classes in CI</dd>
      <dt>Cheaper review</dt><dd>green build covers the framework's classes</dd>
      <dt>Fix spread</dt><dd>patch once, every app gets it on rebuild</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _srs/04-05-velocity.md %}">Velocity</a></h3>
    <dl>
      <dt>Initial vs sustained</dt><dd>shortcuts speed the demo, slow every release after</dd>
      <dt>Invest early</dt><dd>tests, reliable CI/CD, staged rollout, flags</dd>
      <dt>Late tests</dt><dd>pin today's bugs as expected behaviour</dd>
      <dt>Amortize</dt><dd>shared frameworks and pipelines</dd>
      <dt>Rule</dt><dd>once live, security and reliability are not optional</dd>
    </dl>
  </section>
</div>
