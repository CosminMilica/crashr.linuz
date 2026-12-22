---
title: "Easier troubleshooting"
order: 6
level: troubleshooting
summary: "Build the evidence in before the outage: shared ids, the same names everywhere, version and change markers, linked runbooks."
topics: ["correlation", "trace id", "conventions", "runbooks"]
takeaways:
  - "One id that follows a request across logs, metrics and traces saves more time than any dashboard."
  - "Put `trace_id` and `span_id` on every log line, propagate `traceparent` across every boundary, and show the id to users."
  - "Agree on names once (`service.name`, `service.version`, `deployment.environment.name`) and enforce them in the Collector."
  - "Standardise the service board first row, deploy annotations, and alert links to a dashboard and runbook."
  - "Add debug-on-demand: a log-level switch with expiry, tail sampling for errors, profiles and synthetic probes."
---

## Prepare the path

Every hop in the previous modules worked only because somebody configured it earlier. A system that is easy to troubleshoot is built that way. The work is mostly small and boring, and it pays off during the first incident.

<figure class="flow" style="--w: 708px">
  <svg viewBox="-2 -2 708 56" role="img" aria-label="One identifier links the steps: the error page shows the trace id, the support ticket contains it, the trace opens in Tempo, and the logs of that request are found by the same id.">
    <defs><marker id="o1306-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 26H190" marker-end="url(#o1306-arrow)" />
    <path class="edge" d="M368 26H407" marker-end="url(#o1306-arrow)" />
    <path class="edge" d="M504 26H543" marker-end="url(#o1306-arrow)" />
    <g class="node node--proc"><rect x="1" y="1" width="150" height="50" rx="8" /><text x="76" y="20">error page</text><text x="76" y="40">shows trace id</text></g>
    <g class="node node--proc"><rect x="191" y="1" width="177" height="50" rx="8" /><text x="279.5" y="20">ticket</text><text x="279.5" y="40">contains trace id</text></g>
    <g class="node node--proc"><rect x="408" y="1" width="96" height="50" rx="8" /><text x="456" y="20">trace</text><text x="456" y="40">in Tempo</text></g>
    <g class="node node--ok"><rect x="544" y="1" width="159" height="50" rx="8" /><text x="623.5" y="20">logs</text><text x="623.5" y="40">of that request</text></g>
  </svg>
  <figcaption>A trace id that reaches the user also reaches you, and then every signal is one lookup away</figcaption>
</figure>

## Ids that travel

One identifier that follows a request across signals saves more time than any dashboard:

| Rule | How |
|---|---|
| Every log line carries `trace_id` and `span_id` | use the logs bridge of the OTel SDK, see the [logs bridge]({{ site.baseurl }}{% link _obs/05-05-logs-bridge.md %}) |
| Context crosses every boundary | propagate `traceparent` through HTTP, queues and jobs; see [context propagation]({{ site.baseurl }}{% link _obs/04-05-context-propagation.md %}) |
| The user can see an id | put the trace id or a request id in the response header and on the error page |
| The id is searchable | one click from a log line to its trace, and from a trace to its logs |

Do not put user ids or card data into ids or labels. Log content has its own rules: see [useful logs]({{ site.baseurl }}{% link _srs/15-04-useful-logs.md %}) and [privacy in logs]({{ site.baseurl }}{% link _srs/15-06-privacy-in-logs.md %}).

## The same names everywhere

If one service calls the label `service`, another `app` and a third `svc`, every query needs a special case. Agree on names once and enforce them in the Collector (see [OTTL transform]({{ site.baseurl }}{% link _obs/06-05-ottl-transform.md %})) or in the platform. The OpenTelemetry resource attributes give you the set:

```bash
OTEL_RESOURCE_ATTRIBUTES=service.name=checkout,service.version=2.31.0,deployment.environment.name=prod
```

With these three, every metric, span and log can be filtered by service, release and environment, and "errors by version" works for every team. Add the same to alerts, so one label set leads from the alert to the dashboard variable.

## Dashboards and alerts that explain themselves

| Item | What to standardise |
|---|---|
| Service board | the same first row for every service: rate, errors, duration, and an SLO burn panel |
| Annotations | deploys, flag changes and config changes drawn on the board |
| Alert annotations | `summary` with numbers, `dashboard` and `runbook` links (see [triage]({{ site.baseurl }}{% link _obs/13-02-triage.md %})) |
| Runbook | for each page: the first three checks and the safe mitigations |
| Ownership | who is on call for each service and each dependency |

A runbook is not a script to follow blindly. It records what past responders learned, so a new person starts on the right panel.

## Debug on demand

- A runtime switch for log verbosity per pod, with an expiry.
- Sampling that keeps all errors and slow traces ([tail sampling]({{ site.baseurl }}{% link _obs/06-04-core-processors.md %})).
- Profiles available for each service, as in [continuous profiling]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}).
- A synthetic probe on each critical journey, so the failure has a reproducible request.
- Practice: run a game day with a seeded fault, as in [when stuck]({{ site.baseurl }}{% link _srs/15-02-when-stuck.md %}).

> **Note:** each addition costs money and review time. Sample the volume, keep labels bounded and spend where an incident has shown you the gap.

> **Key idea:** make troubleshooting cheap before you need it: one id on every signal, the same names in every service, version and change markers on the boards, and alerts that link to a dashboard and a runbook.
