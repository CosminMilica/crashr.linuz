---
title: "Cheat sheet"
order: 7
level: risk-budgets
summary: "Section 1 on one page: nines, availability formulas, error budget maths and the policy skeleton."
topics: ["cheat sheet"]
---

## Risk and error budgets on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/01-01-what-is-sre.md %}">What is SRE</a></h3>
    <dl>
      <dt>Idea</dt><dd>run operations as a software problem</dd>
      <dt>Toil</dt><dd>manual, repetitive work that grows with the service</dd>
      <dt>Cap</dt><dd>keep ops work at or below about 50% of team time</dd>
      <dt>Measure</dt><dd>count tickets, pages and hours per week</dd>
      <dt>Overflow</dt><dd>push excess ops work back to the dev team</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}">Cost of nines</a></h3>
    <dl>
      <dt>Formula</dt><dd><code>(1 - target) x period</code> = allowed downtime</dd>
      <dt>99.9%</dt><dd>43.2 min per 30 days, 8.76 h per year</dd>
      <dt>99.99%</dt><dd>4.3 min per 30 days, 52.6 min per year</dd>
      <dt>Each nine</dt><dd>10x less downtime, much more cost</dd>
      <dt>Target</dt><dd>lowest one your users will not notice, never 100%</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/01-03-measuring-availability.md %}">Measuring availability</a></h3>
    <dl>
      <dt>Time-based</dt><dd>uptime / total time; blind to partial failure</dd>
      <dt>Request-based</dt><dd>good requests / valid requests</dd>
      <dt>Valid</dt><dd>real user calls; no probes, load tests, client <code>4xx</code></dd>
      <dt>Rollup</dt><dd>add counts, then divide; never average ratios</dd>
      <dt>PromQL</dt><dd><code>sum(rate(req{code!~"5.."}[28d])) / sum(rate(req[28d]))</code></dd>
      <dt>Silence</dt><dd>zero traffic gives <code>NaN</code>; add a probe</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/01-04-risk-tolerance.md %}">Risk tolerance</a></h3>
    <dl>
      <dt>Ask</dt><dd>user needs, revenue, free or paid, competitors</dd>
      <dt>Dependencies</dt><dd>serial hard deps multiply: 99.95% x 99.95% = 99.90%</dd>
      <dt>Fix</dt><dd>make deps soft: cache, fallback, degrade</dd>
      <dt>Tiers</dt><dd>few classes with target and response each</dd>
      <dt>Infra</dt><dd>offer service classes (low latency vs bulk)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/01-05-error-budgets.md %}">Error budgets</a></h3>
    <dl>
      <dt>Budget</dt><dd><code>1 - SLO</code></dd>
      <dt>Example</dt><dd>99.9% of 20M requests = 20,000 bad allowed</dd>
      <dt>Incident cost</dt><dd>bad requests / budget = % of window</dd>
      <dt>Window</dt><dd>4 weeks rolling is a good default</dd>
      <dt>Remaining</dt><dd><code>1 - (1 - sli) / (1 - slo)</code></dd>
      <dt>Rule</dt><dd>budget left: ship; budget gone: reliability first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/01-06-error-budget-policy.md %}">Budget policy</a></h3>
    <dl>
      <dt>Signers</dt><dd>product, development, SRE</dd>
      <dt>Steps</dt><dd>under 50%, 50-75%, 75-100%, over 100% spent</dd>
      <dt>Freeze</dt><dd>all but security and outage fixes</dd>
      <dt>Postmortem</dt><dd>one incident over 20% of budget</dd>
      <dt>Exceptions</dt><dd>shared platform outages, out-of-scope traffic</dd>
      <dt>Disputes</dt><dd>named escalation owner decides</dd>
    </dl>
  </section>
</div>
