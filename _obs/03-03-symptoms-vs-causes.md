---
title: "Symptoms and causes"
order: 3
level: monitoring
summary: "Separate what is broken (symptom) from why (cause), and page on the first while dashboards explain the second."
topics: ["symptoms", "causes", "alerting", "triage"]
takeaways:
  - "A symptom is what a user can feel; a cause is the reason inside your system, often several steps down."
  - "Alert on symptoms and diagnose with causes: symptom alerts have few false positives and catch causes you never listed."
  - "Cause alerts like \"disk 85% full\" belong on a dashboard or ticket, unless they forecast a future symptom."
  - "Each team pages on its own symptoms; a neighbour's symptom is your cause, so show it on your dashboard."
  - "Land the on-call person on a dashboard listing usual causes: releases, dependency errors, saturation, restarts."
---

Good monitoring answers two questions in order:

1. **What is broken?** This is the **symptom**: something a user or a caller can feel.
2. **Why?** This is the **cause**: a reason inside your system, often several steps down.

This split is one of the strongest rules for keeping alerts quiet and useful.

## Examples

| Symptom (what users feel) | Possible causes (why) |
|---|---|
| checkout returns errors | the payment provider times out; the DB refuses connections; a bad release |
| search is slow | a full cache; one overloaded shard; a lost packet path between two zones |
| the mobile app shows old prices | a stuck consumer; a cache that never expires; a deploy that skipped one region |
| other tenants can read an account | a release dropped an access check |

The same symptom has many causes. The same cause (a full disk) can produce many symptoms. That is why alerting on every cause is a losing game: the list never ends and most items never hurt anyone.

## Page on symptoms

<figure class="flow" style="--w: 630px">
  <svg viewBox="-2 -2 630 125" role="img" aria-label="A chain of events: disk full leads to DB stalls, then API 500 errors, then checkout fails. The first two are causes shown on dashboards, the last two are symptoms that alert.">
    <defs><marker id="o0303-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="1" width="105" height="40" rx="8" /><text x="53.5" y="22">disk full</text></g>
    <g class="node node--muted"><rect x="162" y="1" width="105" height="40" rx="8" /><text x="214.5" y="22">DB stalls</text></g>
    <g class="node node--proc"><rect x="323" y="1" width="96" height="40" rx="8" /><text x="371" y="22">API 500s</text></g>
    <g class="node node--call"><rect x="475" y="1" width="150" height="40" rx="8" /><text x="550" y="22">checkout fails</text></g>
    <g class="node node--muted"><rect x="1" y="81" width="266" height="40" rx="8" /><text x="134" y="102">causes: dashboards</text></g>
    <g class="node node--call"><rect x="323" y="81" width="302" height="40" rx="8" /><text x="474" y="102">symptoms: alerts</text></g>
    <path class="edge" d="M106 21H162" marker-end="url(#o0303-arrow)" />
    <path class="edge" d="M267 21H323" marker-end="url(#o0303-arrow)" />
    <path class="edge" d="M419 21H475" marker-end="url(#o0303-arrow)" />
  </svg>
  <figcaption>One failure chain: the left side explains, the right side is what users feel</figcaption>
</figure>

A rule of thumb from the Grafana guidance: *alert on symptoms, diagnose with causes*. A symptom alert fires only when users are, or soon will be, affected. A cause alert such as "disk is 85% full" may fire hours before anything breaks, or for something nobody cares about.

| | Symptom alert | Cause alert |
|---|---|---|
| Fires when | users are affected | a component looks unhealthy |
| False positives | few | many |
| Coverage | catches causes you never listed | only the causes you thought of |
| Best destination | pager | dashboard, or a ticket if action is needed soon |

There are honest exceptions. "Disk will be full in six hours" is a cause, but it is actionable and it predicts a future symptom, so it deserves a ticket (the [golden signals]({{ site.baseurl }}{% link _obs/03-05-golden-signals.md %}) module shows the query).

## One person's symptom is another's cause

In a layered system the line moves. Slow database reads are a **symptom** for the team that runs the database and a **cause** for the team that runs the website. So each team should page on its own symptoms, measured at the edge of what it owns, and use the neighbour's signals as causes on its dashboards.

## Causes belong on the path from the alert

When a symptom alert fires, the on-call person should land on a dashboard that lists the usual causes in order: recent releases, dependency errors, saturation, restarts. This is the start of the [troubleshooting loop]({{ site.baseurl }}{% link _obs/13-03-examine.md %}). Alerts built directly from user-facing objectives are covered in [burn-rate alerts]({{ site.baseurl }}{% link _obs/09-07-burn-rate-alerts.md %}).

> **Key idea:** page on what is broken, keep why on the dashboard behind the page, and remember that each team's symptoms are its neighbours' causes.
