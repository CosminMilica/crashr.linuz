---
title: "Tracking outages"
order: 8
level: incidents
summary: "Keep one record per incident and look at all of them together to find trends, why MTTR and other averages mislead, and which numbers to track instead."
topics: ["incident data", "MTTR", "trends", "bad minutes"]
takeaways:
  - "Keep one tagged record per incident: capture everything, group notifications, annotate by those present, then review all together."
  - "Record timestamps for started, detected, declared, mitigated and resolved, since they split an incident into phases."
  - "Count bad minutes (minutes with error ratio above a threshold) and rank noisy alerts with `ALERTS` and `topk`."
  - "MTTR misleads: its definition varies, durations are lopsided, and a few incidents make the mean pure chance."
  - "Track bad minutes, budget spent and time to detect instead, and show individual incidents next to every aggregate."
---

## One record per incident, then look at all of them

A single postmortem teaches you about one failure. A hundred of them, tagged, tell you where the **next** one will come from: the alert that wakes people every week, the service in half of the SEV-2s, the change type behind most outages. The SRE book describes two internal Google tools for this (one collected pager emails, one grouped alerts into incidents and let people annotate them). You cannot install those, but the ideas are what to copy:

1. **Capture everything in one place**: every page, alert and incident, from every team.
2. **Group** many notifications into one incident, so a failing database is one record, not 300 pages.
3. **Annotate** each record with cause and tags, quickly, by the people who were there.
4. **Look at the whole**: sort, count, compare teams and months.

Today the capture part is done by your paging or incident tool and by alert history; the grouping is done by Alertmanager and your incident tool (see [Alertmanager architecture]({{ site.baseurl }}{% link _obs/09-02-alertmanager-architecture.md %})). The annotation part is still a habit, and a small form is enough.

<figure class="flow" style="--w: 734px">
  <svg viewBox="-2 -2 734 74" role="img" aria-label="From alerts to decisions. Alerts and reports are grouped into one record per incident, the record gets tags and timestamps, and a monthly review looks at all records together and fixes the top causes.">
    <defs><marker id="o1408-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 35H181" marker-end="url(#o1408-arrow)" />
    <path class="edge" d="M331 35H371" marker-end="url(#o1408-arrow)" />
    <path class="edge" d="M521 35H561" marker-end="url(#o1408-arrow)" />
    <g class="node node--muted"><rect x="1" y="5" width="140" height="60" rx="8" /><text x="71" y="25">alerts and</text><text x="71" y="45">reports</text></g>
    <g class="node node--proc"><rect x="181" y="5" width="150" height="60" rx="8" /><text x="256" y="25">one record</text><text x="256" y="45">per incident</text></g>
    <g class="node node--proc"><rect x="371" y="5" width="150" height="60" rx="8" /><text x="446" y="25">tags and</text><text x="446" y="45">timestamps</text></g>
    <g class="node node--ok"><rect x="561" y="5" width="170" height="60" rx="8" /><text x="646" y="25">monthly review:</text><text x="646" y="45">fix top causes</text></g>
  </svg>
  <figcaption>Value comes from the last box: a record nobody reviews is only paperwork</figcaption>
</figure>

## What to record

Keep it small enough that people fill it in while the memory is fresh. Timestamps are the most useful fields because they split an incident into phases:

| Field | Example | Why |
|---|---|---|
| Severity and services | SEV-2, checkout, payments | counts by level and by owner |
| **Started** (first user impact, from the SLI) | 14:02 | start of the clock, even if no alert fired |
| **Detected** (first alert or report) | 14:09 | time to detect |
| **Declared**, **mitigated**, **resolved** | 14:12, 14:30, 15:05 | the phases of response |
| Detection source | alert, customer, internal user | are you the first to know? |
| Trigger family and tags | change-induced, config, rollout | trends (see [emergency patterns]({{ site.baseurl }}{% link _obs/14-01-emergency-patterns.md %})) |
| Impact | 70 bad minutes, 35% of budget | comparable across incidents |
| Links | live document, postmortem, action tickets | everything in one click |

Many teams store this in the incident tool or a ticket type with these fields. Use UTC, and never edit history: if a time was wrong, correct it and note it.

## Noisy alerts, from your own metrics

Prometheus keeps a synthetic `ALERTS` series for every firing alert, so you can rank alerts by how long they fire, which usually exposes the worst pager noise. A recording rule keeps the cost low (all rules were checked with `promtool check rules`; the bad-minute logic also has a `promtool test rules` unit test):

```yaml
groups:
  - name: incident-metrics
    rules:
      - record: checkout:sli_error:ratio_rate5m
        expr: |
          sum(rate(http_requests_total{job="checkout", code=~"5.."}[5m]))
          /
          sum(rate(http_requests_total{job="checkout"}[5m]))
      - record: checkout:bad_minute:bool
        expr: checkout:sli_error:ratio_rate5m > bool 0.02
      - record: checkout:bad_minutes:sum28d
        expr: sum_over_time(checkout:bad_minute:bool[28d])
      - record: alerts:firing_minutes:count7d
        expr: sum by (alertname) (count_over_time(ALERTS{alertstate="firing"}[7d:1m]))
```

`checkout:bad_minute:bool` is 1 for each minute the error ratio is above 2% and 0 otherwise. Its 28-day sum is a count of **bad minutes**: a direct, user-centred number that needs no human input. A dashboard `topk(10, alerts:firing_minutes:count7d)` lists the ten loudest alerts. Pages per shift and their effect on people are in [balanced on-call]({{ site.baseurl }}{% link _obs/12-02-balanced-on-call.md %}).

> **Note:** `ALERTS` only exists while Prometheus evaluates the rule and keeps the series only as long as Prometheus retains data. For longer history, copy incident records into your incident tool, or keep recording rules in long-term storage (see [remote write and Mimir]({{ site.baseurl }}{% link _obs/07-11-agent-and-remote-write.md %})).

## Why MTTR misleads

The most quoted incident number is **MTTR**, the mean time to recover. It is easy to compute and it is a poor guide. Three problems:

- **It is not one number.** The R can mean repair, recover, resolve or respond, and each measures something different. Atlassian's guide on common metrics says so in its own words. Agree on one definition before you chart it.
- **Incident durations are lopsided.** Most incidents end quickly, a few drag on, and one or two are disasters. In that shape the mean is pulled around by single events, and the median is only a little better.
- **You have few incidents.** A year may hold 50 or 100. In a published analysis by a Google SRE (see the sources below), simulations on real incident data gave this result: even when a change really shortened every incident by 10%, the measured mean got *worse* in roughly 2 of 5 trials for two of the three data sets. When nothing changed at all, the mean often showed an "improvement" of half an hour by chance. A product you bought or a process you changed can look like a success or a failure without having done anything.

The report's conclusion is that MTTx statistics should not be a default for judging reliability trends or the effect of a change. This is one Google SRE's argument, widely cited since. The older practice of putting an MTTR target on a team's dashboard rests on a statistical assumption that does not hold.

## What to track instead

Ask a narrower question and measure exactly that:

| Question | Track | Notes |
|---|---|---|
| Is reliability getting better for users? | SLO attainment, error budget spent, **bad minutes** per month | direct reliability indicators; see [SLOs]({{ site.baseurl }}{% link _obs/02-05-defining-objectives.md %}) |
| Do we hear about it first? | share of incidents found by an alert vs by a customer; **time to detect** | one phase, easy to improve and to measure |
| Is the response faster? | one phase at a time (time to declare, to mitigate) | show every incident as a dot, plus median and 90th percentile, not only a mean |
| Do the same things repeat? | incidents per trigger family and per service; repeat rate | from tags |
| Do we fix what we learn? | share of postmortem actions closed by their due date | from the tracker |
| Is the load sustainable? | pages per on-call shift | see [balanced on-call]({{ site.baseurl }}{% link _obs/12-02-balanced-on-call.md %}) |

Two habits make any of them safer: show **individual incidents next to every aggregate**, and read a sample of incidents by hand. A change that cuts the median time to mitigate from 40 minutes to 25 is real if you can see it in a dozen incidents you also understand.

Sources: the Google SRE report "Incident Metrics in SRE" (sre.google, 2021) for the statistics, and the Atlassian pages on incident metrics and postmortems for common definitions.

> **Key idea:** Keep one tagged record per incident and review them together, but do not trust MTTR or other averages of a few lopsided durations; track user-centred numbers (bad minutes, budget spent) and single phases like time to detect.
