---
title: "Postmortems"
order: 6
level: incidents
summary: "When to write a postmortem, what goes in it for a reliability incident (impact from your SLI, a timeline from your graphs) and how to write action items that get done."
topics: ["postmortem", "action items", "impact", "timeline"]
takeaways:
  - "Agree on triggers in advance (SEV-1 or SEV-2, data loss, manual intervention, found by customers), or the postmortem gets skipped."
  - "Make impact a number from your SLI, such as the share of the error budget spent, and save the graph, since raw metrics expire."
  - "Keep apart the trigger, the conditions that made it dangerous, and the mitigation; \"human error\" ends the thinking too early."
  - "Type each action as detect, mitigate or prevent, with one owner, one ticket and a due date."
  - "Prefer few actions that remove a class of problem, and reward closing them, not just writing the report."
---

## Why write it down

A postmortem is a written record of one incident: what happened, how big it was, what people did, why it happened and what will change. It turns a stressful evening into something the whole organization can learn from. The security-flavoured version, with its questions about attackers and evidence, is in [postmortem]({{ site.baseurl }}{% link _srs/18-07-postmortem.md %}); here the focus is a reliability incident where your **telemetry supplies half the content**.

## Triggers: decide in advance

If writing one is optional, it will be skipped when everyone is tired. Agree on triggers before the first incident. A practical list:

- user-visible downtime or degradation above a set size (for example, any SEV-1 or SEV-2 from [declaring incidents]({{ site.baseurl }}{% link _obs/14-04-declaring-incidents.md %}))
- any loss of data
- an on-call engineer had to intervene by hand: rollback, failover, manual scaling
- resolution took longer than your target, or the problem was found by customers before your alerts
- the error budget was exhausted (see [error budget policy]({{ site.baseurl }}{% link _obs/01-06-error-budget-policy.md %}))
- anybody on the team asks for one

PagerDuty's public process and Atlassian's handbook both make the review mandatory for their top two severities and optional below that, and both put a time limit on holding the review meeting (days, not weeks). Near-misses, where the guard worked this time, are good candidates too.

<figure class="flow" style="--w: 754px">
  <svg viewBox="-2 -2 754 74" role="img" aria-label="Postmortem workflow in five steps: the incident is resolved, a draft is written starting with the timeline, a review meeting is held, actions go into the tracker, then the postmortem is published and shared.">
    <defs><marker id="o1406-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 35H141" marker-end="url(#o1406-arrow)" />
    <path class="edge" d="M287 35H327" marker-end="url(#o1406-arrow)" />
    <path class="edge" d="M437 35H477" marker-end="url(#o1406-arrow)" />
    <path class="edge" d="M602 35H642" marker-end="url(#o1406-arrow)" />
    <g class="node node--proc"><rect x="1" y="5" width="100" height="60" rx="8" /><text x="51" y="25">incident</text><text x="51" y="45">resolved</text></g>
    <g class="node node--proc"><rect x="141" y="5" width="146" height="60" rx="8" /><text x="214" y="25">draft:</text><text x="214" y="45">timeline first</text></g>
    <g class="node node--call"><rect x="327" y="5" width="110" height="60" rx="8" /><text x="382" y="25">review</text><text x="382" y="45">meeting</text></g>
    <g class="node node--proc"><rect x="477" y="5" width="125" height="60" rx="8" /><text x="539" y="25">actions in</text><text x="539" y="45">the tracker</text></g>
    <g class="node node--ok"><rect x="642" y="5" width="108" height="60" rx="8" /><text x="696" y="25">publish,</text><text x="696" y="45">share</text></g>
  </svg>
  <figcaption>Start the draft while memory and chat history are fresh; the timeline is the part everyone can agree on first</figcaption>
</figure>

## What goes in it

| Section | Content | Where the data comes from |
|---|---|---|
| **Summary** | three sentences: what, how long, how big | the rest of the document |
| **Impact** | users affected, failed requests, minutes of degradation, error budget spent, money if known | your SLIs and recording rules |
| **Timeline** | UTC times of first symptom, alert, declaration, each change, mitigation, resolution | live document, annotations, alert history |
| **Detection** | how it was found, and how long after it began | alert vs customer report |
| **Trigger and contributing factors** | what started it, and the conditions that let it hurt | traces, diffs, logs |
| **Response** | what went well, what went badly, where you got lucky | the responders |
| **Action items** | typed, owned, tracked | the review meeting |

Make the impact a **number from your SLI**, not a feeling. For an incident that lasted 95 minutes and ended at Unix time 1767000000, this query (checked for syntax with `promtool`) gives the share of the 28-day error budget it spent, for a 99.9% SLO:

```
sum(increase(http_requests_total{job="checkout", code=~"5.."}[95m] @ 1767000000))
/
(sum(increase(http_requests_total{job="checkout"}[28d] @ 1767000000)) * (1 - 0.999))
```

A result of 0.35 means 35% of the budget is gone. The `@` modifier pins the evaluation time, so the number does not change tomorrow. Put the **result and the graph** in the document: raw metrics are deleted after their retention period, and a link to a dashboard from two years ago shows nothing. Save a PNG or a Grafana snapshot of the key panels with the postmortem.

## Trigger versus contributing factors

Keep apart three things that are often mixed up: the **trigger** (the event that started it: a release, a traffic spike), the **conditions** that made the trigger dangerous (no canary, missing limit, an alert that never fired), and the **mitigation** (what stopped the damage). Writing "human error" in any of these boxes ends the thinking too early. See [blameless culture]({{ site.baseurl }}{% link _obs/14-07-blameless-culture.md %}). Techniques like asking "why" five times help, but one linear chain hides parallel causes; list every factor you find.

## Action items that get done

Most postmortems fail after the meeting: a list of vague wishes nobody owns. The Workbook's template types each action as **detect**, **mitigate** or **prevent**, which forces a useful question: did we find out late, hurt for too long, or let it happen?

| Weak | Strong |
|---|---|
| "Improve alerting" | "Add a burn-rate alert on checkout error ratio; owner: Carla; due: 2027-01-20; ticket CHK-412" |
| "Be more careful with config changes" | "Roll config out to 5% of pods first and compare error ratio before the rest (type: prevent)" |
| "Add documentation" | "Add a runbook step for rollback; link it from the alert (type: mitigate)" |

Four habits:

- Each action has **one owner, one ticket and a date**. Put them in the team's normal backlog, not in a separate list.
- Prefer **few** actions that remove a class of problem over many that fix one instance.
- Give the important ones a **deadline policy**. Atlassian tracks priority actions against a 4 or 8 week objective with reports to managers; pick a number and review overdue items regularly.
- Reward closing actions, not only writing the document. Otherwise you collect reports and repeat incidents.

Quick wins and long-term bets are sorted in the security postmortem module, [action items]({{ site.baseurl }}{% link _srs/18-07-postmortem.md %}); the same split works here.

> **Key idea:** Set the postmortem triggers in advance, fill the document with numbers and graphs from your SLIs, and end with a few typed action items that each have an owner, a ticket and a due date.
