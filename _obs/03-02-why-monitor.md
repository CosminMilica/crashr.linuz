---
title: "Why monitor"
order: 2
level: monitoring
summary: "The five jobs monitoring does, what a page really costs, and how much to expect from a monitoring system."
topics: ["alerting", "dashboards", "expectations"]
takeaways:
  - "Monitoring has five jobs (alerting, dashboards, ad hoc analysis, trends, comparison) and no single system need do all five well."
  - "Stale data means late pages; decide your freshness target first, with a scrape every 15 to 60 seconds as the usual range."
  - "Page only for what a human must act on now; odd things go to a dashboard or ticket, and a graph you must watch needs an alert."
  - "Keep paging rules simple enough to explain in a sentence; dependency logic rots as the system changes."
---

## Five jobs, five needs

Monitoring data is not used one way. Each job pulls the design in a different direction.

<figure class="flow" style="--w: 443px">
  <svg viewBox="-2 -2 443 344" role="img" aria-label="Telemetry feeds five uses: alerts, dashboards, ad hoc queries, trends and comparisons, each with its own need.">
    <defs><marker id="o0302-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="144.0" width="105" height="40" rx="8" /><text x="53.5" y="165">telemetry</text></g>
    <g class="node node--ok"><rect x="196" y="0" width="243" height="52" rx="8" /><text x="317.5" y="16.5">alert</text><text x="317.5" y="35.5">fresh, simple, reliable</text></g>
    <g class="node node--ok"><rect x="196" y="72" width="243" height="52" rx="8" /><text x="317.5" y="88.5">dashboard</text><text x="317.5" y="107.5">answers a fixed question</text></g>
    <g class="node node--ok"><rect x="196" y="144" width="243" height="52" rx="8" /><text x="317.5" y="160.5">ad hoc query</text><text x="317.5" y="179.5">detail, any slicing</text></g>
    <g class="node node--ok"><rect x="196" y="216" width="243" height="52" rx="8" /><text x="317.5" y="232.5">trend</text><text x="317.5" y="251.5">months of history</text></g>
    <g class="node node--ok"><rect x="196" y="288" width="243" height="52" rx="8" /><text x="317.5" y="304.5">comparison</text><text x="317.5" y="323.5">same metric, two groups</text></g>
    <path class="edge" d="M106 164H151V26H196" marker-end="url(#o0302-arrow)" />
    <path class="edge" d="M106 164H151V98H196" marker-end="url(#o0302-arrow)" />
    <path class="edge" d="M106 164H151V170H196" marker-end="url(#o0302-arrow)" />
    <path class="edge" d="M106 164H151V242H196" marker-end="url(#o0302-arrow)" />
    <path class="edge" d="M106 164H151V314H196" marker-end="url(#o0302-arrow)" />
  </svg>
  <figcaption>The same data serves different jobs, and each job asks for something different</figcaption>
</figure>

| Job | Question it answers | What it needs most |
|---|---|---|
| Alerting | "Is something broken, or about to be?" | fresh data, very few false alarms |
| Dashboards | "What is the state right now?" | a fixed, readable set of panels |
| Ad hoc analysis | "What else changed when latency jumped?" | detail and flexible slicing |
| Trends | "How fast is the database growing?" | long retention, coarse resolution is fine |
| Comparison | "Is version 2.4 faster than 2.3?" | the same metric across versions or groups |

If one system cannot do all five well, that is normal. Many teams use metrics for the first two, logs and traces for the third, and a long-term store for the rest.

## Speed matters more than you think

Alerts depend on how stale the data is. If a metric reaches you four or five minutes late, the page comes four or five minutes late, and during an incident you may decide a fix "did nothing" simply because the graph has not moved yet. Decide your freshness target first. A scrape every 15 to 60 seconds plus a short rule evaluation is the usual range for a Prometheus-style setup (see [resolution]({{ site.baseurl }}{% link _obs/03-08-resolution.md %})).

## A page is expensive

A page interrupts work, or sleep. Too many of them teach people to skim and ignore, and then the one real page hides in the noise. The rule for the pager:

- Page only for something a human must act on, now.
- Never page because "something looks odd". Put odd things on a dashboard or a ticket.
- Nobody should have to sit watching a screen. If a graph needs watching, it needs an alert.

The on-call side of this is in [balanced on-call]({{ site.baseurl }}{% link _obs/12-02-balanced-on-call.md %}).

## Reasonable expectations

- **Monitoring is engineering work.** Somebody owns it. In small teams that is a part of one person's job, and it shrinks when you reuse shared tooling instead of building your own.
- **Keep paging rules simple.** The book's advice was to avoid "magic" that learns thresholds or guesses causes. Anomaly detection products exist today and are fine for exploring, but a rule that wakes people should still be one you can explain in a sentence.
- **Be careful with dependency logic.** "If the database is slow, do not alert on the website" sounds clever and rots as the system changes. It works for stable cases, such as muting a drained region. Alertmanager's [inhibition rules]({{ site.baseurl }}{% link _obs/09-04-inhibit-and-silence.md %}) are the tool for those.
- **Long horizons can tolerate complexity.** Capacity planning over months can use fancy models; a missed sample hurts nothing. Paging cannot.

> **Note:** the book describes Google's internal monitoring system. Do not copy its setup: use the open tools from sections 7 to 11 and keep the same discipline.

> **Key idea:** monitoring serves five different jobs, but only alerts cost human attention, so keep the paging path small, simple and fresh.
