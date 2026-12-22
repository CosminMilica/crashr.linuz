---
title: "Vocabulary"
order: 1
level: monitoring
summary: "The words used in the rest of the course: monitoring, dashboards, alerts, root cause, observability and the four signals."
topics: ["monitoring", "observability", "signals", "alerts"]
takeaways:
  - "Monitoring answers questions you planned; observability lets you slice by a field you never planned for, during the incident."
  - "Metrics are cheap numbers for trends and alerts, logs record one event, traces follow one request, profiles show hot functions."
  - "Metric cost grows with label combinations; log and trace cost grows with traffic, and traces are usually sampled."
  - "An alert is a page (wake someone), a ticket (this week) or an email; black box tests from outside, white box is self-reported."
---

Every team uses these words a little differently. Fix them once here and the later modules stay short. The ideas come from the SRE book (2016); the signals and tools are today's.

## Monitoring and observability

| Word | Meaning here |
|---|---|
| **Monitoring** | collecting, aggregating and showing numbers about a system over time: requests, errors, durations, restarts |
| **Telemetry** | the data a system emits about itself |
| **Instrumentation** | the code (yours, a library, or an agent) that emits telemetry |
| **Observability** | how well you can answer new questions about a system from the outside, without shipping new code first |

Monitoring answers questions you thought of in advance: "is the error rate above 2%?". Observability is about the questions you did not think of: "why are only users on the new mobile app slow?". You need both. Monitoring tells you something is wrong, rich telemetry lets you find out why.

> **Note:** the vendor word "observability" is often just "monitoring, but more expensive". The useful test is simple: can you slice by a field you never planned for, during the incident?

## The four signals

<figure class="flow" style="--w: 458px">
  <svg viewBox="-2 -2 458 224" role="img" aria-label="A service emits four kinds of signal: metrics, logs, traces and profiles.">
    <defs><marker id="o0301-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="90.0" width="87" height="40" rx="8" /><text x="44.5" y="111">service</text></g>
    <g class="node node--ok"><rect x="178" y="0" width="276" height="40" rx="8" /><text x="316" y="21">metrics: how much, how often</text></g>
    <g class="node node--ok"><rect x="178" y="60" width="276" height="40" rx="8" /><text x="316" y="81">logs: what happened</text></g>
    <g class="node node--ok"><rect x="178" y="120" width="276" height="40" rx="8" /><text x="316" y="141">traces: where the time went</text></g>
    <g class="node node--ok"><rect x="178" y="180" width="276" height="40" rx="8" /><text x="316" y="201">profiles: which code is hot</text></g>
    <path class="edge" d="M88 110H133V20H178" marker-end="url(#o0301-arrow)" />
    <path class="edge" d="M88 110H133V80H178" marker-end="url(#o0301-arrow)" />
    <path class="edge" d="M88 110H133V140H178" marker-end="url(#o0301-arrow)" />
    <path class="edge" d="M88 110H133V200H178" marker-end="url(#o0301-arrow)" />
  </svg>
  <figcaption>One service, four signals: each answers a different question</figcaption>
</figure>

| Signal | Best at | Cost shape |
|---|---|---|
| Metrics | trends, alerts, dashboards: cheap numbers over time | grows with the number of label combinations |
| Logs | the exact record of one event | grows with traffic and verbosity |
| Traces | the path and timing of one request across services | grows with traffic, usually sampled |
| Profiles | which function burns CPU or memory | small, continuous, sampled |

The OpenTelemetry project calls logs, metrics and traces the core signals, and profiles are the newest one. Section 4 shows how to emit them, [metrics]({{ site.baseurl }}{% link _obs/04-03-metrics-model.md %}) first.

## Terms from the SRE book

| Term | Today's meaning |
|---|---|
| **White-box monitoring** | based on what the service reports about itself: metrics, logs, internal endpoints |
| **Black-box monitoring** | testing from outside, the way a user would |
| **Dashboard** | a prebuilt page that answers one question about a service |
| **Alert** | a message meant for a human: a **page** (wake someone), a **ticket** (look this week) or an email |
| **Root cause** | a defect that, once fixed, stops this failure from repeating in the same way. An incident can have several |
| **Node** | one running kernel: a server, a VM or a container |
| **Push** | any change to running software or its configuration. Today you say *release*, *deploy* or *change* |

Two of these get their own modules: [black and white box]({{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %}) and the difference between [symptoms and causes]({{ site.baseurl }}{% link _obs/03-03-symptoms-vs-causes.md %}).

## Where the numbers become goals

Raw numbers are not goals. A **service level indicator (SLI)** is a measurement chosen to reflect user happiness, and a **service level objective (SLO)** is the target for it. They are covered in [SLIs and SLOs]({{ site.baseurl }}{% link _obs/02-01-sli-slo-sla.md %}). Monitoring is what produces the numbers those goals are built on.

> **Key idea:** monitoring answers the questions you planned, observability lets you ask the ones you did not; use metrics to notice, and logs, traces and profiles to explain.
