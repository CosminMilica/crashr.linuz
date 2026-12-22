---
title: "Dashboard design"
order: 5
level: grafana
summary: "Lay out dashboards in levels: RED per service, USE per resource, with links from alerts and drill-downs, and keep the count of dashboards low."
topics: ["design", "RED", "USE", "drill-down"]
takeaways:
  - "A dashboard should answer one question; at 03:00 that is what is broken and where to look next."
  - "Use three levels: overview (is anything on fire), service (RED, dependencies), resource (USE)."
  - "Lay out left to right and general to specific, one row per service in call order; colour only from thresholds."
  - "Link the levels with dashboard links that keep variables and time range, and give every alert a dashboard link."
  - "Delete unused dashboards and generate copies from code instead of editing production in the browser."
---

A dashboard should answer one question. At 03:00 the question is "what is broken, and where do I look next?". Design for that reader.

## Three levels

| Level | Question | Content |
|---|---|---|
| **Overview** | Is anything on fire? | one row per service: request rate, error ratio, p99, plus SLO burn ([SLO control loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %})) |
| **Service** | Which part of this service? | RED for its endpoints, then its dependencies, queue depth, deploy markers |
| **Resource** | Is the machinery healthy? | USE for nodes, pods, pools, disks |

The methods themselves are explained in [golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}) and [RED and USE]({{ site.baseurl }}{% link _obs/03-06-red-and-use.md %}); this module is about how they sit on screen.

<figure class="flow" style="--w: 745px">
  <svg viewBox="-2 -2 745 46" role="img" aria-label="A drill-down path: a RED alert opens the overview, then a service dashboard, then the USE panels of one resource, then logs and traces of the cause.">
    <defs><marker id="o1005-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="73" height="40" rx="8" /><text x="37.5" y="21">Alert</text></g>
    <g class="node node--proc"><rect x="134" y="1" width="100" height="40" rx="8" /><text x="184" y="21">Overview</text></g>
    <g class="node node--proc"><rect x="298" y="1" width="91" height="40" rx="8" /><text x="343.5" y="21">Service</text></g>
    <g class="node node--proc"><rect x="453" y="1" width="100" height="40" rx="8" /><text x="503" y="21">Resource</text></g>
    <g class="node node--ok"><rect x="613" y="1" width="127" height="40" rx="8" /><text x="676.5" y="21">Logs/traces</text></g>
    <path class="edge" d="M74 21H134" marker-end="url(#o1005-arrow)" />
    <text class="edge-label" x="104" y="13">link</text>
    <path class="edge" d="M234 21H298" marker-end="url(#o1005-arrow)" />
    <text class="edge-label" x="266" y="13">drill</text>
    <path class="edge" d="M389 21H453" marker-end="url(#o1005-arrow)" />
    <text class="edge-label" x="421" y="13">drill</text>
    <path class="edge" d="M553 21H613" marker-end="url(#o1005-arrow)" />
    <text class="edge-label" x="583" y="13">open</text>
  </svg>
  <figcaption>One click per level, from symptom to cause</figcaption>
</figure>

## Layout rules

- **Left to right, top to bottom, general to specific.** The first screen answers the question without scrolling.
- **One row per service, in call order.** Rate and errors on the left, duration on the right. The first red row is your suspect or points to it.
- **Same scale for same things.** Show CPU as a percentage of the limit, not as cores, so machines compare.
- **Colour means state.** Green, orange and red come only from thresholds. Do not use red for a series name.
- **Do not mix magnitudes.** A service with 5 requests per second drowns next to one with 5000; split the dashboard or use a variable.
- **Name every panel by what it shows,** with the unit and the window: `p99 latency, 5m`. Add a short description for the non-obvious ones.
- **Use annotations** for deploys and alert state changes, so a step in a graph has a reason next to it.

## Wire the levels together

- Alert rules link to the dashboard that explains them ([Grafana alerting]({{ site.baseurl }}{% link _obs/10-07-grafana-alerting.md %})): an alert without a link wastes the first five minutes.
- **Dashboard links** carry the variables and the time range to the next level (`keepTime` and `includeVars` options).
- **Data links** on a table row or a series open the service dashboard for that row.
- The latency panel has exemplars, so one click goes from a spike to a trace; log panels use the same label names as metrics ([correlation]({{ site.baseurl }}{% link _obs/11-08-correlation.md %})).

## Keep the count down

| Smell | Fix |
|---|---|
| one copy of the dashboard per environment | a data source variable or a `cluster` variable |
| a dashboard nobody opened in 90 days | delete it (13 lets you restore deleted ones) |
| panels with 40 lines | aggregate or use `topk` |
| edits in the browser on production | as code, review in Git ([dashboards as code]({{ site.baseurl }}{% link _obs/10-06-dashboards-as-code.md %})) |
| every team invents its own layout | a template dashboard, or generate them from code |

Grafana's own guidance describes a maturity ladder: no strategy, then methodical dashboards (variables, hierarchy, links), then optimized use (reviewed, generated from code, no browser edits). Aim for the top step.

> **Note:** a dashboard is not an alert. Nobody watches it. Page from [SLO burn rates]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}) and use the dashboard to find the cause.

> **Key idea:** build three levels (overview, service, resource), link them with variables and time range, colour only by thresholds, and delete or generate dashboards instead of letting copies pile up.
