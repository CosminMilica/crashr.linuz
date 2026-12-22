---
title: "Cheat sheet"
order: 10
level: slos
summary: "Section 2 on one page: SLI, SLO and SLA terms, SLI menu, latency ratios, targets, burn rates and the tools that generate rules."
topics: ["cheat sheet"]
---

## Service level objectives on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-01-sli-slo-sla.md %}">SLI, SLO, SLA</a></h3>
    <dl>
      <dt>SLI</dt><dd>good events / valid events, right now</dd>
      <dt>SLO</dt><dd>SLI target over a window, e.g. 99.9% over 28 days</dd>
      <dt>SLA</dt><dd>an SLO with a price for missing it</dd>
      <dt>Budget</dt><dd><code>1 - target</code>: the share of events allowed to be bad</dd>
      <dt>Owners</dt><dd>engineers: SLI; product and engineering: SLO; business and legal: SLA</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-02-choosing-indicators.md %}">Choosing indicators</a></h3>
    <dl>
      <dt>API, web</dt><dd>availability, latency</dd>
      <dt>Storage</dt><dd>availability, latency, durability</dd>
      <dt>Pipeline</dt><dd>freshness, coverage, throughput</dd>
      <dt>Batch job</dt><dd>freshness of last good run, run time</dd>
      <dt>How many</dt><dd>1 to 3 per user journey, from the user's point of view</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-03-measuring-indicators.md %}">Measuring indicators</a></h3>
    <dl>
      <dt>Specification</dt><dd>the outcome that matters, no tooling</dd>
      <dt>Implementation</dt><dd>the specification plus where you count it</dd>
      <dt>App metrics</dt><dd>cheapest; blind to requests that never arrive</dd>
      <dt>Ingress or load balancer</dt><dd>good default for request SLIs</dd>
      <dt>Probe</dt><dd>scripted paths only</dd>
      <dt>Client telemetry</dt><dd>most accurate, most costly</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-04-percentiles.md %}">Percentiles</a></h3>
    <dl>
      <dt>Mean</dt><dd>hides the slow tail; never an SLI</dd>
      <dt>Latency SLI</dt><dd>requests under the threshold / all requests, from histogram buckets</dd>
      <dt>Avoid</dt><dd>"p99 below X" as an SLO: cannot be summed, no budget</dd>
      <dt>Write down</dt><dd>valid events, good events, point, aggregation, evaluation, window</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-05-defining-objectives.md %}">Defining objectives</a></h3>
    <dl>
      <dt>99.9% / 28 d</dt><dd>40 min 19 s of full outage</dd>
      <dt>99% / 28 d</dt><dd>6 h 43 min</dd>
      <dt>Rolling</dt><dd>for alerting and daily decisions</dd>
      <dt>Calendar</dt><dd>for quarterly reviews and contracts</dd>
      <dt>Count in events</dt><dd>not minutes: busy hours weigh more</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-06-choosing-targets.md %}">Choosing targets</a></h3>
    <dl>
      <dt>Start</dt><dd>from user need, then check history and round down</dd>
      <dt>Chain</dt><dd>multiply the availabilities of hard dependencies in series</dd>
      <dt>Keep it small</dt><dd>one ratio, one window, few SLOs</dd>
      <dt>Far above target</dt><dd>raise it, spend the budget, or retire the SLO</dd>
      <dt>Review</dt><dd>every quarter</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %}">Control loop</a></h3>
    <dl>
      <dt>Loop</dt><dd>measure, compare, decide, act, measure again</dd>
      <dt>Burn rate</dt><dd>error ratio / budget; 1 uses exactly the whole budget by the end of the window</dd>
      <dt>Budget left</dt><dd><code>1 - errors / total / (1 - target)</code> over the window</dd>
      <dt>Policy</dt><dd>budget spent means risky changes stop, reliability work first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-08-agreements.md %}">Agreements</a></h3>
    <dl>
      <dt>Ladder</dt><dd>internal target, then SLO, then SLA: each looser than the last</dd>
      <dt>Clauses</dt><dd>metric, measurement point, exclusions, remedy, claim process</dd>
      <dt>Remedy</dt><dd>usually credits, by availability band</dd>
      <dt>Rule</dt><dd>measure it exactly as the contract states</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/02-09-slos-as-code.md %}">SLOs as code</a></h3>
    <dl>
      <dt><code>sloth generate -i f.yml -o r.yml</code></dt><dd>spec to Prometheus rules</dd>
      <dt><code>promtool check rules r.yml</code></dt><dd>validate the generated rules</dd>
      <dt>Pyrra</dt><dd><code>ServiceLevelObjective</code> objects, UI and operator</dd>
      <dt>OpenSLO</dt><dd>vendor-neutral YAML spec: <code>SLO</code>, <code>SLI</code>, <code>AlertPolicy</code></dd>
      <dt>Grafana SLO</dt><dd>Grafana Cloud app; <code>grafana_slo</code> in Terraform</dd>
    </dl>
  </section>
</div>
