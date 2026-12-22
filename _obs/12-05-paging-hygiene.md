---
title: "Paging hygiene"
order: 5
level: on-call
summary: "Today's practice: stop alert fatigue, review every page, hand off cleanly, route by time, and pick on-call tooling by function."
topics: ["alert fatigue", "handoff", "follow the sun", "tooling"]
takeaways:
  - "Ask of every page: must a human act now, does it link a runbook, is it new information, has it led to nothing three times."
  - "Page once per layer of the stack; keep internal-cause alerts as dashboards and tickets."
  - "Route by severity: pages to the on-call tool, tickets in work hours, and a page inhibits its own tickets."
  - "Label each page when closing it, write a handoff note, and hold a weekly review that enforces the budget."
  - "Silences are loans: give an expiry and a reason, and page yourself end to end once a quarter."
---

This module is about the daily habits that keep a pager worth answering. The book's chapter is about the principles; here is how teams do it now.

## Every page is actionable

Alert fatigue means people stop trusting pages, so the real one is missed. The Prometheus guidance is short: alert on symptoms near the user, link to dashboards, allow slack for blips, and do not page where there is nothing to do ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})). Add these checks for each page:

| Question | If the answer is no |
|---|---|
| Does a human have to act now? | Automate it, or make it a ticket |
| Does the alert say what to do (runbook link)? | Write the playbook before enabling the page |
| Is it new information? | Group, or inhibit, so one incident means one page |
| Has it paged and led to nothing three times? | Delete it or demote it |

Page once for each layer of the stack. If the user-facing latency alert fires, a slower database behind it does not need its own page. Keep alerts on internal causes as dashboards and tickets.

## Route by urgency and time

Severity decides whether a person is woken up. An Alertmanager sketch: pages go to the on-call tool, tickets only during work hours, and a page mutes its own tickets.

```yaml
route:
  receiver: ticket-queue
  group_by: [alertname, service]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: [severity="page"]
      receiver: pager
      repeat_interval: 1h
    - matchers: [severity="ticket"]
      receiver: ticket-queue
      repeat_interval: 24h
      active_time_intervals: [work-hours]
inhibit_rules:
  - source_matchers: [severity="page"]
    target_matchers: [severity="ticket"]
    equal: [service]
time_intervals:
  - name: work-hours
    time_intervals:
      - weekdays: ["monday:friday"]
        times:
          - start_time: "09:00"
            end_time: "17:00"
```

Test the route offline: `amtool config routes test --config.file=alertmanager.yml severity=page service=checkout` prints `pager`. Details in [routing tree]({{ site.baseurl }}{% link _obs/09-03-routing-tree.md %}).

## Review every shift

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 145" role="img" aria-label="Shift loop: read the handoff, take the pager, mark each page useful or noisy, write the handoff, review the noisy ones weekly.">
    <defs><marker id="o1205-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="150" height="40" rx="8" /><text x="76" y="22">read handoff</text></g>
    <g class="node node--call"><rect x="201" y="1" width="150" height="40" rx="8" /><text x="276" y="22">carry pager</text></g>
    <g class="node node--proc"><rect x="401" y="1" width="150" height="40" rx="8" /><text x="476" y="22">label pages</text></g>
    <g class="node node--proc"><rect x="601" y="1" width="96" height="40" rx="8" /><text x="649" y="22">handoff</text></g>
    <g class="node node--ok"><rect x="201" y="101" width="350" height="40" rx="8" /><text x="376" y="122">weekly review: fix the noisy ones</text></g>
    <path class="edge" d="M151 21H201" marker-end="url(#o1205-arrow)" />
    <path class="edge" d="M351 21H401" marker-end="url(#o1205-arrow)" />
    <path class="edge" d="M551 21H601" marker-end="url(#o1205-arrow)" />
    <path class="edge" d="M476 41V101" marker-end="url(#o1205-arrow)" />
  </svg>
  <figcaption>One loop per shift; the review is where noise is removed</figcaption>
</figure>

- **Label each page** when you close it: useful, noisy, wrong, or duplicate. Add the bug or ticket link. Teammates should comment when a handoff is thin, kindly.
- **Handoff note** at the end of the shift: open incidents, silences you set and when they expire, flaky alerts, risky changes coming, what you would check first. Keep it in a fixed place and a fixed shape.
- **Weekly review** of pages: top causes, anything noisy, new alerts on trial. This is where the pager budget gets enforced ([balanced load]({{ site.baseurl }}{% link _obs/12-02-balanced-on-call.md %})).
- **Silences are loans.** Set an expiry, name the reason, list them in the handoff.

## Follow the sun, or not

Two sites that each cover their daylight avoid night shifts, at the cost of handoff overhead and a bigger team. A single site can split the day into 12-hour halves. If you cannot afford either, reduce what may page at night and accept a longer ticket queue in the morning. Whatever you pick, define quiet hours, swap rules and a cover plan for illness ahead of time.

## Tooling, by function

Whichever product you use, look for these functions:

- Schedules with rotations, overrides and time zones.
- Escalation policies with timeouts and a last-resort contact.
- Integrations with Alertmanager (or your alert source) and chat.
- Grouping and deduplication of alerts into one incident.
- Mobile push, SMS and phone calls, with a fallback if one channel fails.
- A timeline of who was paged, who acknowledged and what changed, for the postmortem.
- Exportable data on page counts, so you can chart the budget.

Options include self-hosted or hosted products, and each observability suite has one (for example Grafana IRM, a paid Grafana Cloud add-on). Grafana OnCall OSS was archived on 2026-03-24, so check a project's maintenance state before you build on it. Whatever you choose, page yourself end to end once a quarter, including a test of the alerting pipeline itself: monitoring that is down is silent.

> **Key idea:** a pager stays trustworthy when every page is actionable and labelled afterwards, handoffs are written, and the weekly review turns noise into fixes.
