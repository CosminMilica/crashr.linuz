---
title: "SLI, SLO, SLA"
order: 1
level: slos
summary: "Three terms, three jobs: the measurement, the target for it, and the contract with consequences."
topics: ["SLI", "SLO", "SLA", "ratio"]
takeaways:
  - "SLI is how well it works now, SLO is how good it must be, SLA is what you owe if it is not; miss it and nobody pays means SLO."
  - "An SLI is `good events / valid events`; health checks and malformed requests are usually not valid."
  - "An SLO is a target plus a window, such as 99.9% over a rolling 28 days; \"the site should be fast\" is not one."
  - "\"We violated the SLA\" usually means \"we missed the SLO\"; a real SLA breach is a contract matter."
---

## Three terms, three jobs

People use "SLA" for all three. Keep them apart, because each one answers a different question and belongs to a different owner.

| Term | Full name | Answers | Owner | Example for a `checkout` service |
|---|---|---|---|---|
| **SLI** | service level indicator | "How well is it working right now?" | engineers | share of checkout requests that succeed |
| **SLO** | service level objective | "How good must it be?" | product and engineering | 99.9% of them succeed over 28 days |
| **SLA** | service level agreement | "What do we owe if it is not?" | business and legal | below 99.5%, the customer gets a credit |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 114" role="img" aria-label="The SLI is measured from the running service. It is compared with the SLO, the target. If the SLO is missed badly enough, the SLA attaches a penalty. Each step adds a stricter consequence.">
    <defs><marker id="o0201-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 50H296" marker-end="url(#o0201-arrow)" />
    <path class="edge" d="M466 50H591" marker-end="url(#o0201-arrow)" />
    <text class="edge-label" x="233" y="38">vs target</text>
    <text class="edge-label" x="528" y="38">plus penalty</text>
    <g class="node node--proc"><rect x="1" y="20" width="170" height="60" rx="8" /><text x="86" y="40">SLI</text><text x="86" y="62">what you measure</text></g>
    <g class="node node--call"><rect x="296" y="20" width="170" height="60" rx="8" /><text x="381" y="40">SLO</text><text x="381" y="62">what you aim for</text></g>
    <g class="node node--muted"><rect x="591" y="20" width="170" height="60" rx="8" /><text x="676" y="40">SLA</text><text x="676" y="62">what you promise</text></g>
  </svg>
  <figcaption>Measure, compare with a target, and (only for a contract) pay when the target is missed</figcaption>
</figure>

A quick test to tell an SLO from an SLA: ask "what happens when we miss it?". If nobody has to pay, refund or sign anything, it is an SLO.

> **Note:** "We violated the SLA" almost always means "we missed the SLO". A real SLA breach is a contract matter. Use the right word in incident reports, or the wrong people get nervous.

## An SLI is a ratio of good events

The 2016 book lists many shapes of SLI: averages, rates, percentiles, throughput. The SRE Workbook (2018) narrows this to one shape, and it is the one tools use today:

```
SLI = good events / valid events        (0% = nothing works, 100% = nothing is broken)
```

- **Valid events** are the requests (or items, or minutes) that should count. Health checks and malformed requests usually do not.
- **Good events** are the valid ones that met the quality bar: no server error, answered within a threshold, data fresh enough.

Every SLI in this section has this form, so one set of queries, dashboards and alerts works for all of them. The next modules show how to pick the events ([indicators]({{ site.baseurl }}{% link _obs/02-02-choosing-indicators.md %})), where to count them ([measuring]({{ site.baseurl }}{% link _obs/02-03-measuring-indicators.md %})) and why latency becomes "share faster than X" rather than an average ([percentiles]({{ site.baseurl }}{% link _obs/02-04-percentiles.md %})).

## An SLO is a target plus a window

An SLO adds two things to the SLI: the **target** and the **window** it is judged over.

```
99.9% of valid checkout requests succeed, measured over a rolling 28 days
```

A sentence like "the site should be fast" is not an SLO: it has no target and no window. The number also gives you the **error budget**, `100% - target`, which is how much failure you may spend. That idea has its own module: [error budgets]({{ site.baseurl }}{% link _obs/01-05-error-budgets.md %}).

## Why bother

| Without them | With them |
|---|---|
| "Is the service slow?" is an opinion | the answer is a number everybody can read |
| Users guess how reliable you are, and depend on that guess | the expectation is written down |
| Every alert looks equally urgent | urgency follows from budget burn |
| The only safe goal is "never fail" | you can decide how much risk is acceptable (see [the cost of nines]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %})) |

> **Key idea:** An SLI measures good events over valid events, an SLO is a target for that ratio over a window, and an SLA is only an SLO with a contract and a penalty attached.
