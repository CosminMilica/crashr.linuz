---
title: "Defining objectives"
order: 5
level: slos
summary: "An SLO is a ratio held over a window. Rolling vs calendar windows, and how the target turns into an error budget you can count."
topics: ["SLO", "window", "rolling", "error budget"]
takeaways:
  - "An SLO is `SLI >= target` over a window, and the budget is `1 - target`."
  - "Over 28 days, 99.9% means about 40 minutes down, or 2,400 bad requests out of 2,400,000."
  - "A rolling window forgets bad days gradually; a calendar window resets on a fixed date and suits reports and contracts."
  - "Default to a rolling window of whole weeks (28 days) so every window has the same number of weekends."
  - "`Occurrences` counts good over all requests; `Timeslices` counts minutes that met a threshold, for probes and low traffic."
---

## The shape of an SLO

```
SLO:   SLI >= target   over a window
e.g.   good checkout requests / valid checkout requests >= 99.9%   over the last 28 days
```

Everything else is detail on one of those three parts. The SLI is defined in the previous modules; here we fix the **target** and the **window**, and look at what the pair gives you.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Events from the last 28 days are counted as good over valid. The ratio is compared with the 99.9 percent objective. If it is at or above, the service is inside its budget. If below, the budget is spent and the error budget policy applies.">
    <defs><marker id="o0205-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 50H286" marker-end="url(#o0205-arrow)" />
    <path class="edge" d="M456 50H523V30H591" marker-end="url(#o0205-arrow)" />
    <path class="edge" d="M456 50H523V90H591" marker-end="url(#o0205-arrow)" />
    <text class="edge-label" x="243" y="38">ratio</text>
    <text class="edge-label" x="560" y="24">yes</text>
    <text class="edge-label" x="560" y="112">no</text>
    <g class="node node--proc"><rect x="1" y="20" width="200" height="60" rx="8" /><text x="101" y="40">last 28 days:</text><text x="101" y="62">good / valid</text></g>
    <g class="node node--call"><rect x="286" y="20" width="170" height="60" rx="8" /><text x="371" y="40">at least</text><text x="371" y="62">99.9% ?</text></g>
    <g class="node node--ok"><rect x="591" y="10" width="170" height="40" rx="8" /><text x="676" y="30">inside budget</text></g>
    <g class="node node--muted"><rect x="591" y="70" width="170" height="40" rx="8" /><text x="676" y="90">budget spent</text></g>
  </svg>
  <figcaption>One comparison, evaluated all the time; the window slides forward with every scrape</figcaption>
</figure>

## From target to budget

The **error budget** is `1 - target`: the share of valid events allowed to be bad. Over a 28-day window:

| Target | Budget | Same as time down (28 d) | Of 2,400,000 requests |
|---|---|---|---|
| 99% | 1% | 6 h 43 min | 24,000 bad |
| 99.9% | 0.1% | 40 min 19 s | 2,400 bad |
| 99.95% | 0.05% | 20 min 10 s | 1,200 bad |
| 99.99% | 0.01% | about 4 min | 240 bad |

An outage that fails 1,200 of those requests has used half of a 99.9% budget. Counting in events, not minutes, is why request-based SLIs are fairer: a failed night costs less than a failed lunch hour. The cost of each extra nine is in [cost of nines]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}).

## Rolling or calendar window

| | Rolling (last 28 days) | Calendar (this quarter) |
|---|---|---|
| Matches | user memory: a bad day does not vanish on the 1st | business planning and reports |
| Budget | recovers gradually as bad days age out | resets to full on a fixed date |
| Weak point | no natural date to review | early in the period, one incident can use everything; late, you can only guess the traffic left |
| Good for | alerting and day-to-day decisions | quarterly reviews, contracts |

The Workbook's default advice is a **rolling window of whole weeks** (4 weeks = 28 days), so every window holds the same number of weekends, and weekly and quarterly summaries on top. Many tools default to 30 days; Sloth, for instance, ships rule sets for 28 and 30 days. Both are fine if you pick one and keep it.

A shorter window reacts faster and forgets sooner. A longer one is steadier and suits strategic questions. Do not put several windows on one SLO for the same audience.

## Budgeting methods

How you count "events" has a name in the OpenSLO spec ([SLOs as code]({{ site.baseurl }}{% link _obs/02-09-slos-as-code.md %})):

| Method | Counts | Use for |
|---|---|---|
| `Occurrences` | good requests over all requests | request-driven services (the default here) |
| `Timeslices` | minutes (slices) that met a threshold, over all slices | probes, low traffic, "was it up this minute?" |

> **Note:** Multiple targets for one SLI are allowed, for example "90% under 300 ms and 99% under 1 s". They give a latency SLO a shape without a percentile. Keep it to two.

> **Key idea:** An SLO is a ratio target held over a window, and the budget is whatever is left of 100% after the target; use a rolling window of whole weeks unless a calendar report forces another.
