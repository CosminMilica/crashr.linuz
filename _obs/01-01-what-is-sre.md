---
title: "What is SRE"
order: 1
level: risk-budgets
summary: "Site reliability engineering in one page: operations done as software engineering, the cap on manual work, and the tenets every SRE team covers."
topics: ["SRE", "toil", "ops cap", "tenets"]
takeaways:
  - "SRE means treating operations as a software problem: if you do the same fix a third time, write it as code."
  - "Toil is manual, repetitive work that grows with the service and teaches you nothing; cap it (50% is the classic limit)."
  - "You can only defend a cap you measure, so count tickets, pages and hours per week."
  - "Postmortems and capacity reviews are deliberate overhead, not toil; toil is the part a script could do."
---

## Two ways to run a service

| | Classic sysadmin model | SRE model |
|---|---|---|
| Who runs it | A separate operations team | Engineers who write software to run it |
| How it scales | Add people as the service grows | Add automation; the team grows slowly |
| Release attitude | Ops resists change, dev pushes it | Both sides share one reliability number |
| Typical failure | Dev and ops fight over every launch | The team drowns in manual tickets |

SRE means: **treat operations as a software problem**. If a human does the same fix a third time, you write the fix as code.

## The cap on manual work

Manual, repetitive work that grows with the service is called **toil**. It teaches you nothing and has no lasting value. An SRE team limits it so that engineering always has room.

<figure class="flow" style="--w: 746px">
  <svg viewBox="-2 -2 746 194" role="img" aria-label="Incoming work is split. Operations work such as pages and tickets is capped at fifty percent of the team's time. The rest goes to engineering projects that remove future work. Operations work above the cap is handed back to the development team.">
    <defs><marker id="o0101-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 65H241" marker-end="url(#o0101-arrow)" />
    <path class="edge" d="M431 65H501" marker-end="url(#o0101-arrow)" />
    <path class="edge" d="M336 90V140" marker-end="url(#o0101-arrow)" />
    <text class="edge-label" x="206" y="53">split</text>
    <text class="edge-label" x="466" y="53">rest</text>
    <text class="edge-label" x="390" y="120">over cap</text>
    <g class="node node--muted"><rect x="1" y="40" width="170" height="50" rx="8" /><text x="86" y="65">Incoming work</text></g>
    <g class="node node--call"><rect x="241" y="40" width="190" height="50" rx="8" /><text x="336" y="65">Ops work: max 50%</text></g>
    <g class="node node--ok"><rect x="501" y="40" width="240" height="50" rx="8" /><text x="621" y="65">Engineering: min 50%</text></g>
    <g class="node node--muted"><rect x="241" y="140" width="190" height="50" rx="8" /><text x="336" y="165">Back to dev team</text></g>
  </svg>
  <figcaption>The cap is a feedback loop: when manual work overflows, it is pushed back instead of absorbed</figcaption>
</figure>

The exact number is a team choice, 50% is the classic one. What matters is that you **measure** it. Count tickets, pages and hours per week; a team that cannot show the number cannot defend it.

> **Note:** Not all operational work is toil. A postmortem you write or a capacity review you plan is overhead you do on purpose. Toil is the part a script could do.

## What an SRE team covers

| Area | The question it answers |
|---|---|
| Availability | Is the service up for users, and how do we know? |
| Latency and performance | Is it fast enough, at the percentiles users feel? |
| Efficiency | Do we use CPU, memory and money well? |
| Change management | Can we ship often and roll back quickly? |
| Monitoring | Will we learn about a problem before users tell us? |
| Emergency response | Is there an on-call rota, a runbook and a way to learn afterwards? |
| Capacity planning | Will it still hold at next quarter's traffic? |

This course follows the same list: SLOs, then telemetry (OpenTelemetry, Prometheus, Grafana), then on-call and troubleshooting.

## SRE today

The 2016 book describes the model as practised at one company with its own internal tools. The ideas spread; the shapes changed:

- **SRE and DevOps** overlap heavily. A common view is that SRE is one concrete way to do DevOps, with numbers (SLOs) in place of slogans.
- **Platform engineering** teams now build the shared paths (deploy, observe, scale) so product teams can run their own services.
- Teams are often small: an embedded SRE, a consulting group that reviews launches, or "you build it, you run it" with an SLO and an on-call rota.

You do not need a job title. You need the habits: measure reliability, automate repeated work, share the pager.

> **Key idea:** SRE replaces manual operations with software and a measurable reliability target, and it protects engineering time by capping toil.
