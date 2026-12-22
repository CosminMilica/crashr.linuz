---
title: "Measuring indicators"
order: 3
level: slos
summary: "Where to count: one SLI specification can have several implementations, each trading accuracy, coverage and cost."
topics: ["SLI specification", "implementation", "client side", "probes"]
takeaways:
  - "Write the SLI specification in user terms first, then pick an implementation by quality, coverage and cost."
  - "Load balancer metrics see requests that never reach the app; a blackbox probe is the only way to see an outage with no traffic."
  - "Prefer the request-based form for request-driven SLOs and use the probe as a cross-check; name one official source of truth."
  - "A `200` with an error page in the body is a failure; measure where the user request enters, because retries hide failures."
---

## Specification first, implementation second

Split every SLI in two, as the SRE Workbook suggests:

| Part | Says | Example |
|---|---|---|
| **Specification** | what outcome matters, with no word about tooling | "share of checkout requests answered without error in under 300 ms" |
| **Implementation** | specification plus a way to measure it | "from the load balancer's request counters" |

The same specification can be implemented in several ways. You compare the implementations on three axes:

- **Quality**: how closely the number follows what the user felt.
- **Coverage**: how many users and requests it sees.
- **Cost**: effort to build, run and store it.

## Where you can count

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 184" role="img" aria-label="A request travels from the user's browser through a load balancer to the application and on to a database. Below each hop sits the measurement it offers: client-side telemetry sees the real experience, load balancer metrics see every request that arrived, application metrics see what the code did, and a synthetic probe sees a scripted request from outside.">
    <defs><marker id="o0203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H226" marker-end="url(#o0203-arrow)" />
    <path class="edge" d="M376 40H451" marker-end="url(#o0203-arrow)" />
    <path class="edge" d="M601 40H651" marker-end="url(#o0203-arrow)" />
    <path class="edge" d="M76 70V112" marker-end="url(#o0203-arrow)" />
    <path class="edge" d="M301 70V112" marker-end="url(#o0203-arrow)" />
    <path class="edge" d="M526 70V112" marker-end="url(#o0203-arrow)" />
    <g class="node node--proc"><rect x="1" y="10" width="150" height="60" rx="8" /><text x="76" y="45">browser</text></g>
    <g class="node node--proc"><rect x="226" y="10" width="150" height="60" rx="8" /><text x="301" y="45">load balancer</text></g>
    <g class="node node--proc"><rect x="451" y="10" width="150" height="60" rx="8" /><text x="526" y="45">application</text></g>
    <g class="node node--muted"><rect x="651" y="10" width="110" height="60" rx="8" /><text x="706" y="45">database</text></g>
    <g class="node node--ok"><rect x="1" y="114" width="150" height="64" rx="8" /><text x="76" y="136">client-side</text><text x="76" y="158">telemetry</text></g>
    <g class="node node--call"><rect x="226" y="114" width="150" height="64" rx="8" /><text x="301" y="136">LB metrics</text><text x="301" y="158">or logs</text></g>
    <g class="node node--call"><rect x="451" y="114" width="150" height="64" rx="8" /><text x="526" y="136">app metrics</text><text x="526" y="158">(server side)</text></g>
  </svg>
  <figcaption>The further left you count, the closer to the user, and the more it costs to collect and the noisier it gets</figcaption>
</figure>

| Implementation | Quality | Coverage | Cost | Blind spot |
|---|---|---|---|---|
| Application metrics (counters, histograms) | medium | all requests that reach the code | lowest | requests that never arrive; slow network; crashed pods |
| Load balancer or ingress metrics and logs | good | all requests that arrive | low | what happens after the first hop; CDN and DNS |
| Synthetic probe from outside (blackbox) | medium | only the scripted path | medium | real traffic; rare paths; low frequency |
| Client-side telemetry (browser or app) | best | users who run your script | highest | ad blockers; script failures; privacy limits |

Most teams start with the load balancer or the application and add a probe for the path that earns money. A probe is also the only way to see a total outage on a service with no traffic. See [black-box vs white-box]({{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %}).

## Same specification, two implementations

Specification: "share of checkout requests answered without a server error."

```
# request-based, from the application's counter
sum(rate(http_requests_total{job="checkout", code!~"5.."}[5m]))
/
sum(rate(http_requests_total{job="checkout"}[5m]))

# time-based, from a blackbox probe that runs every 15 s
avg_over_time(probe_success{job="checkout-probe"}[28d])
```

They answer slightly different questions. The first counts requests, so a busy hour weighs more than a quiet night. The second counts probe results, so every minute weighs the same. Prefer the request-based form for SLOs of request-driven services; use the probe as a cross-check and for low-traffic paths.

> **Note:** Pick **one** point as the source of truth and write it in the SLO document. Two numbers for "availability" will disagree, and the argument about which one is right costs more than any outage.

## Practical rules

- Measure on the **success side too**: if the counter disappears (a deploy renames it), the ratio disappears. Alert on absent series ([simple rules]({{ site.baseurl }}{% link _obs/03-10-simple-rules.md %})).
- Count what the user sees: a request that returns `200` with an error page in the body is a failure. Fix the status code or add a log field to count it.
- Keep SLI queries simple. If a metric does not describe the user experience, change the instrumentation rather than writing a clever query.
- Retries hide failures. Measure at the point where the user's request enters, not at the retrying caller.
- Check the SLI against reality: do the dips match tickets and incidents? If not, the implementation is wrong.

> **Key idea:** Write the SLI specification in user terms, then choose the implementation that gives the best mix of quality, coverage and cost, and name one measurement point as the official source.
