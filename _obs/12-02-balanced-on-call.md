---
title: "Balanced load"
order: 2
level: on-call
summary: "Balance on-call on three axes: how much time, how many incidents per shift, and how it is paid or compensated."
topics: ["pager load", "shift length", "staffing", "compensation"]
takeaways:
  - "Balance on-call three ways: time on the rotation, incidents per shift, and compensation."
  - "Keep real project time, and avoid 24/7 rotations with too few people; the Workbook gives 8 on one site, 5 per site on several."
  - "The target is at most two incidents per 12-hour shift, counted as incidents, not alerts."
  - "Run a new alert as a ticket for about a week before it may page."
  - "Out-of-hours work must be paid or compensated."
---

On-call is sustainable only when it is balanced. There are three things to measure and one to pay for.

## Quantity: time on the rotation

- Keep real project time. The SRE Workbook still states that at least half of an SRE's time goes to project work, so the team can remove the causes of pages.
- A rotation needs enough people. Rough minimums from the Workbook (Google's experience, not a law):

| Setup | Minimum | With a spare for leave and illness |
|---|---|---|
| One site, 24/7 | 8 people | 9 |
| Several sites, each covering its day | 5 per site | 6 per site |

- Small team? Do not run 24/7 with four people. Narrow the hours that really need a page, or share a rotation with a neighbouring team.
- Shifts: 12 hours at most when pages are frequent. Being on-call 24 hours in a row without a break is not sustainable. A week split between a day person and a night person beats one person for seven nights. Shorter blocks (for example 3 days on, 4 off) also work.

## Quality: incidents per shift

An incident is one problem, however many alerts it raised. The Workbook target is at most **two incidents per 12-hour shift**, so there is time to follow up: fix the bug, write the postmortem ([postmortem]({{ site.baseurl }}{% link _srs/18-07-postmortem.md %})). The median should be zero.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 145" role="img" aria-label="Count incidents per shift. If at most two, keep going. If over budget, find the top cause, fix it, and count again.">
    <defs><marker id="o1202-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="186" height="40" rx="8" /><text x="94" y="22">count per shift</text></g>
    <g class="node node--proc"><rect x="257" y="1" width="168" height="40" rx="8" /><text x="341" y="22">over budget?</text></g>
    <g class="node node--ok"><rect x="495" y="1" width="200" height="40" rx="8" /><text x="595" y="22">keep as is</text></g>
    <g class="node node--call"><rect x="257" y="101" width="168" height="40" rx="8" /><text x="341" y="122">top cause</text></g>
    <g class="node node--call"><rect x="495" y="101" width="200" height="40" rx="8" /><text x="595" y="122">fix, then recount</text></g>
    <path class="edge" d="M187 21H257" marker-end="url(#o1202-arrow)" />
    <path class="edge" d="M425 21H495" marker-end="url(#o1202-arrow)" />
    <text class="edge-label" x="460" y="13">no</text>
    <path class="edge" d="M341 41V101" marker-end="url(#o1202-arrow)" />
    <text class="edge-label" x="349" y="76" style="text-anchor:start">yes</text>
    <path class="edge" d="M425 121H495" marker-end="url(#o1202-arrow)" />
  </svg>
  <figcaption>Pager load is a budget: spend it, measure it, and act when it is exceeded</figcaption>
</figure>

Measure it from data, not feelings. Your paging tool is the source of truth for incidents. Prometheus can count alert episodes as a rough trend:

{% raw %}
```yaml
groups:
  - name: pager-budget
    rules:
      - record: oncall:page_episodes:7d
        expr: sum(changes(ALERTS_FOR_STATE{severity="page"}[7d]))
```
{% endraw %}

This counts new firing episodes of alerts that page, not incidents, so use it for the trend only. The Workbook suggests watching a 21-day trailing average at the team meeting, and opening a ticket (not a page) when the load crosses a warning line the team agreed in advance.

## New alerts spend the budget

Before an alert may page, run it in test mode for about a week: label it `severity: ticket` or send it to the author. Look at how often it fired, then decide as a team whether you can afford it. See [testing alerts]({{ site.baseurl }}{% link _obs/09-08-testing-alerts.md %}) and [paging hygiene]({{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %}).

## Compensation

Out-of-hours work must be paid or compensated: time off in lieu, extra pay, or both. Rules differ by country and contract, so ask HR and check local law. A cap on how much one person can earn this way also caps how much on-call they take on, which protects them.

> **Note:** The book also gives a 25% on-call cap and a "6 hours per incident" estimate. The Workbook does not repeat them. Treat them as starting guesses and tune on your own data.

> **Key idea:** balance on-call by time, by incidents per shift (at most two per 12 hours) and by pay; when the numbers slip, fix causes before adding people.
