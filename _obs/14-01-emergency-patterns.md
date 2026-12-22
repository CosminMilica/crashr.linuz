---
title: "Emergency patterns"
order: 1
level: incidents
summary: "Three families of self-inflicted emergencies (tests, changes, automation), the telemetry that shows each one early, and why every one of them has a solution."
topics: ["incidents", "change management", "canary", "blast radius"]
takeaways:
  - "Most emergencies are self-inflicted: tests, changes or automation that did more than intended, and each is a missing guard rail."
  - "For changes, let a small slice go first and compare metrics split by `version` against the rest in the same minute."
  - "A ratio of small numbers is noisy; require a minimum request count or a longer `for:` before comparing."
  - "Guard automation with dry run by default, empty filter means nothing, a rate limit and a capacity floor."
  - "Alert on the rate of a `targets_changed_total` counter, and search old postmortems for similar incidents."
---

## Most emergencies are ours

When you read incident reports, the same shape keeps coming back: nobody attacked the system and no disk failed. A person or a program **changed something**, and the change was bigger, faster or wider than anyone expected. The SRE book groups these into three families. The names are old; the patterns are still the ones you will meet.

| Family | What goes wrong | Typical trigger |
|---|---|---|
| **Test-induced** | A test or a script touches real state, or a test only passes on the data it was written for | a cleanup job pointed at the wrong environment; a load test sent to production |
| **Change-induced** | A release or config change behaves differently at full scale | a new version, a feature flag, a schema change, a certificate or quota edit |
| **Process-induced** | Automation does exactly what it was told, to far too many targets | a drain, restart or delete job whose filter came back empty or matched everything |

The first lesson is about blame: these are not failures of one careless person. Each one is a missing **guard rail**: a limit, a dry run, a slice of traffic. This module shows the telemetry that makes each pattern visible, and the guard that shrinks it.

## Change-induced: compare a slice with the rest

Most outages start within minutes of a change. So make every change reach a small slice first and let the metrics decide. Gradual rollout tools do this for you: see [Flagger]({{ site.baseurl }}{% link _gitops/10-06-flagger.md %}) and [canary and promote]({{ site.baseurl }}{% link _cicd/14-05-canary-and-promote.md %}). What you add on the observability side is a metric **split by version**, so the new code can be compared with the old code in the same minute.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 164" role="img" aria-label="A safe change path. Ship the change to a canary slice, compare the slice with the rest of the traffic. If the slice is the same, promote the change. If it is worse, roll back.">
    <defs><marker id="o1401-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 35H171" marker-end="url(#o1401-arrow)" />
    <path class="edge" d="M321 35H361" marker-end="url(#o1401-arrow)" />
    <path class="edge" d="M521 35H591" marker-end="url(#o1401-arrow)" />
    <path class="edge" d="M441 60V110" marker-end="url(#o1401-arrow)" />
    <text class="edge-label" x="556" y="25">same</text>
    <text class="edge-label" x="475" y="92">worse</text>
    <g class="node node--proc"><rect x="1" y="10" width="130" height="50" rx="8" /><text x="66" y="35">ship change</text></g>
    <g class="node node--proc"><rect x="171" y="10" width="150" height="50" rx="8" /><text x="246" y="35">canary slice</text></g>
    <g class="node node--call"><rect x="361" y="10" width="160" height="50" rx="8" /><text x="441" y="35">compare slices</text></g>
    <g class="node node--ok"><rect x="591" y="10" width="110" height="50" rx="8" /><text x="646" y="35">promote</text></g>
    <g class="node node--muted"><rect x="361" y="110" width="160" height="50" rx="8" /><text x="441" y="135">roll back</text></g>
  </svg>
  <figcaption>The decision is made by comparing two groups of pods at the same time, not by comparing today with yesterday</figcaption>
</figure>

This rule file assumes your scrape config copies the app version into a `version` label (for example from a pod label with relabeling). It was checked with `promtool check rules` and a unit test:

```yaml
groups:
  - name: checkout-version-compare
    rules:
      - record: checkout:error_ratio:rate5m_by_version
        expr: |
          sum by (version)
            (rate(http_server_request_duration_seconds_count{job="checkout", http_response_status_code=~"5.."}[5m]))
          /
          sum by (version)
            (rate(http_server_request_duration_seconds_count{job="checkout"}[5m]))
      - alert: CheckoutNewVersionWorse
        expr: |
          checkout:error_ratio:rate5m_by_version{version="v2"}
            > on() 2 * checkout:error_ratio:rate5m_by_version{version="v1"}
        for: 5m
        labels:
          severity: page
        annotations:
          summary: "The new checkout version fails more than twice as often as the old one"
```

The metric name is what OpenTelemetry's `http.server.request.duration` becomes in Prometheus (see [OTLP ingestion]({{ site.baseurl }}{% link _obs/07-10-otlp-ingestion.md %})). Also draw every deploy as an **annotation** on your dashboards, so the first question in any incident, "what changed?", is answered by looking at the graph.

> **Note:** A ratio of two small numbers is noisy. If the canary gets 5% of 20 requests a minute, one error is a 100% error rate. Require a minimum request count or a longer `for:` before the comparison can fire.

## Test-induced and process-induced: shrink the blast radius

You cannot look at a metric to prevent these; they are over in minutes. The guards are in the design, and telemetry tells you the guard worked or failed:

| Guard | What it does | Telemetry to watch |
|---|---|---|
| **Dry run by default** | the script prints what it would touch; a flag makes it real | the count of targets in the log line before the first action |
| **Empty means nothing** | an empty filter or list selects zero targets, never "all" | an alert when a job's target count is larger than a sane cap |
| **Rate limit** | at most N targets per minute, with a pause to look | targets changed per minute, as a counter |
| **Capacity floor** | refuse to remove a target if it takes the pool under a minimum | healthy targets versus the floor |
| **Separate environments** | test credentials cannot reach production data | auth failures from the test identity, which should be zero in production |
| **Kill switch** | one command stops all automation | who pressed it and when, in the incident timeline |

Add a counter to any automation that removes or restarts things (`jobs_targets_changed_total`) and alert on its **rate**. A drain that suddenly touches 40 nodes a minute instead of 2 is an incident you can catch while it is still 5% done.

## Every problem has a solution

Nothing in these three families is mysterious, and that is the point. After each one, ask the questions in order:

1. Which guard was missing, and what is the cheapest version of it?
2. Which graph would have shown it in the first five minutes, and was it on a dashboard anyone looks at?
3. Has a **similar** incident happened before? Search the old postmortems before you write the new one.

Keep past reports in one searchable place and tag them by family. A team that can say "this is a change-induced one, like the last two" knows which mitigation to try first: roll back. How to build that library is in [tracking outages]({{ site.baseurl }}{% link _obs/14-08-tracking-outages.md %}).

> **Key idea:** Self-inflicted emergencies come as tests, changes and automation that did more than intended; make every change small first, compare it with the rest, and cap what any automation can touch.
