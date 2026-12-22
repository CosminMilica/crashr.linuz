---
title: "Cheat sheet"
order: 6
level: on-call
summary: "Section 12 on one page: response times, load budget, escalation, playbooks and paging hygiene."
topics: ["cheat sheet"]
---

## On-call on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/12-01-life-of-on-call.md %}">Life on-call</a></h3>
    <dl>
      <dt>Ack time</dt><dd>from the SLO: 5 min, 30 min, or a ticket</dd>
      <dt>Downtime</dt><dd><code>(1 - SLO) &times; 90 &times; 1440</code> minutes per 90 days</dd>
      <dt>Primary</dt><dd>takes every page</dd>
      <dt>Secondary</dt><dd>fall-through and non-urgent work</dd>
      <dt>Order</dt><dd>ack, triage, reduce impact, then find the cause</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/12-02-balanced-on-call.md %}">Balanced load</a></h3>
    <dl>
      <dt>Incidents</dt><dd>at most 2 per 12-hour shift, median 0</dd>
      <dt>Shift</dt><dd>12 hours max when pages are frequent</dd>
      <dt>Staffing</dt><dd>8 (one site) or 5 per site (multi-site), plus one spare</dd>
      <dt>Projects</dt><dd>at least half of the time</dd>
      <dt>Trend</dt><dd>21-day trailing average of pages</dd>
      <dt>Pay</dt><dd>time off or money for out-of-hours work</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/12-03-feeling-safe.md %}">Feeling safe</a></h3>
    <dl>
      <dt>Stress</dt><dd>trust data, not the last similar page</dd>
      <dt>Escalate</dt><dd>unbounded time, many teams, or stuck</dd>
      <dt>Playbook</dt><dd>one per paging alert, linked from the alert</dd>
      <dt>Postmortem</dt><dd>blameless, events not people</dd>
      <dt>Practise</dt><dd>game days and shadow shifts</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/12-04-operational-load.md %}">Operational load</a></h3>
    <dl>
      <dt>Overload fix</dt><dd>tune, group, automate, root cause</dd>
      <dt>Fan-out</dt><dd>aim for one page per incident</dd>
      <dt>Pager back</dt><dd>last step, until the bar is met</dd>
      <dt>Underload</dt><dd>every engineer on-call every few months</dd>
      <dt>Drills</dt><dd>role-play past incidents</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _obs/12-05-paging-hygiene.md %}">Paging hygiene</a></h3>
    <dl>
      <dt>Page test</dt><dd>human, now, new information, runbook</dd>
      <dt>New alert</dt><dd>about a week as ticket before it pages</dd>
      <dt>Route</dt><dd><code>matchers: [severity="page"]</code></dd>
      <dt>Work hours</dt><dd><code>active_time_intervals</code></dd>
      <dt>Offline test</dt><dd><code>amtool config routes test</code></dd>
      <dt>Each shift</dt><dd>label pages, write the handoff, set silence expiry</dd>
    </dl>
  </section>
</div>
