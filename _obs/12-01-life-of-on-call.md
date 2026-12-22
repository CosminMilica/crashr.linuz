---
title: "Life on-call"
order: 1
level: on-call
summary: "What being on-call means: a promise to respond within a time, a primary and a secondary, and a response time that follows from the SLO."
topics: ["on-call", "response time", "primary and secondary"]
takeaways:
  - "On-call is a promise to respond to production within an agreed time, backed by a device that is always on and charged."
  - "Response time follows the SLO: allowed downtime is `(1 - SLO) × 90 × 24 × 60` minutes over 90 days."
  - "A 5-minute ack on a 99% service is wasted effort, while 30 minutes on a 99.99% service eats the budget."
  - "If an alert honestly belongs to the ticket class, it should not page."
  - "Write down primary, secondary and each escalation timeout in the schedule tool, not in people's heads."
---

Being on-call means one thing: for a set period, you can respond to production problems within an agreed time. Everything else in this section protects that promise and the person who keeps it.

## The promise

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 145" role="img" aria-label="A page goes to the primary. If the primary acknowledges, they triage and mitigate. If not within the ack timeout, the page goes to the secondary, and then to the team lead.">
    <defs><marker id="o1201-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="1" width="96" height="40" rx="8" /><text x="49" y="22">page</text></g>
    <g class="node node--proc"><rect x="170" y="1" width="114" height="40" rx="8" /><text x="227" y="22">primary</text></g>
    <g class="node node--ok"><rect x="400" y="1" width="150" height="40" rx="8" /><text x="475" y="22">ack + triage</text></g>
    <g class="node node--ok"><rect x="600" y="1" width="96" height="40" rx="8" /><text x="648" y="22">mitigate</text></g>
    <g class="node node--muted"><rect x="170" y="101" width="114" height="40" rx="8" /><text x="227" y="122">secondary</text></g>
    <g class="node node--muted"><rect x="400" y="101" width="150" height="40" rx="8" /><text x="475" y="122">team lead</text></g>
    <path class="edge" d="M97 21H170" marker-end="url(#o1201-arrow)" />
    <path class="edge" d="M284 21H400" marker-end="url(#o1201-arrow)" />
    <text class="edge-label" x="342" y="13">ack</text>
    <path class="edge" d="M550 21H600" marker-end="url(#o1201-arrow)" />
    <path class="edge" d="M227 41V101" marker-end="url(#o1201-arrow)" />
    <text class="edge-label" x="235" y="76" style="text-anchor:start">no ack</text>
    <path class="edge" d="M284 121H400" marker-end="url(#o1201-arrow)" />
    <text class="edge-label" x="342" y="113">no ack</text>
  </svg>
  <figcaption>An escalation policy: each step has a timeout, the last step is a human with authority</figcaption>
</figure>

The on-call engineer:

- Receives pages on a device that is always on and always charged.
- Acknowledges fast, so the system knows someone is on it.
- Triages, then reduces user impact first and finds the cause second ([triage]({{ site.baseurl }}{% link _obs/13-02-triage.md %}), [incident triage]({{ site.baseurl }}{% link _srs/17-01-triage.md %})).
- Escalates when the problem is bigger than one person ([feeling safe]({{ site.baseurl }}{% link _obs/12-03-feeling-safe.md %})).
- Handles non-urgent work (tickets, releases to vet) in office hours, and does not do it instead of a page.

## Response time follows the SLO

The response time is not a mood. It follows from how much downtime the objective allows. For a 90-day window:

| SLO | Allowed downtime | Response time that makes sense |
|---|---|---|
| 99.99% | about 13 minutes | minutes, laptop at hand |
| 99.9% | about 2 hours | tens of minutes |
| 99% | about 22 hours | a work-hours ticket may do |

Do the arithmetic yourself: `(1 - SLO) × 90 × 24 × 60` minutes. A 5-minute ack on a 99% service is wasted effort. A 30-minute ack on a 99.99% service eats the whole budget in one incident ([SLO control loop]({{ site.baseurl }}{% link _obs/02-07-slo-control-loop.md %})).

The SRE Workbook gives three typical response classes:

| Class | Response | What it asks of the person |
|---|---|---|
| Revenue-impacting outage | 5 minutes | stay at a laptop, cannot travel, coordinate with secondary |
| Important but slower system | 30 minutes | a short errand is fine |
| Non-urgent fault | ticket, work hours | nothing out of hours |

Ask for every paging alert which class it belongs to. If the honest answer is "ticket", it should not page ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})).

## Primary and secondary

- **Primary** takes every page.
- **Secondary** is the fall-through when the primary misses a page, or the person who takes the non-urgent work so the primary can focus. Teams split the duties in different ways; write yours down.
- Two small teams can be each other's secondary and skip a dedicated rotation.
- Make the order of the escalation, and the timeout of each step, part of the schedule tool, not tribal knowledge.

> **Note:** The book gives these times (5 and 30 minutes) and the Workbook repeats them as examples, not rules. Choose yours from your SLO and your users.

> **Key idea:** on-call is a promise to respond within a time that comes from the SLO, backed by a secondary and an escalation path, so one missed page is never the end of the line.
