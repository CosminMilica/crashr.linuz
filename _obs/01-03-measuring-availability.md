---
title: "Measuring availability"
order: 3
level: risk-budgets
summary: "Two ways to count availability, by time or by requests, why the request-based one wins, and the PromQL to compute it."
topics: ["availability", "request-based", "SLI", "PromQL"]
takeaways:
  - "Time-based availability fails on partial outages, ignores traffic volume and needs an arbitrary up/down threshold."
  - "Request-based availability is `good / valid requests`: decide what is valid and good, and measure at the load balancer."
  - "Combine regions by adding counts first and then dividing; averaging percentages overweights the quiet region."
  - "If the service is fully down the ratio is `NaN`, not 0%, so add a black-box probe."
---

## Time-based availability

The simple definition is uptime over total time:

```
availability = uptime / (uptime + downtime)
```

It is easy to explain and easy to put in a contract. It has three problems:

- **Is it "up" or "down"?** A service that fails 30% of requests is neither. You need a threshold, and every threshold is arbitrary.
- **Nobody is awake at 03:00.** Ten minutes down at night and ten minutes down at noon count the same, but users do not.
- **It ignores scale.** A global service is rarely fully down. A bad region or one tenant breaks it for some users while the probe says "up".

## Request-based availability

Count what users send, not what the clock says:

```
availability = good requests / valid requests
```

<figure class="flow" style="--w: 634px">
  <svg viewBox="-2 -2 634 154" role="img" aria-label="Valid requests are split into good responses and bad responses. The availability ratio is the good responses divided by all valid requests.">
    <defs><marker id="o0103-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H231" marker-end="url(#o0103-arrow)" />
    <path class="edge" d="M411 40H491" marker-end="url(#o0103-arrow)" />
    <path class="edge" d="M86 65V105H231" marker-end="url(#o0103-arrow)" />
    <text class="edge-label" x="201" y="28">good</text>
    <text class="edge-label" x="451" y="28">ratio</text>
    <text class="edge-label" x="160" y="125">bad</text>
    <g class="node node--proc"><rect x="1" y="15" width="170" height="50" rx="8" /><text x="86" y="40">Valid requests</text></g>
    <g class="node node--ok"><rect x="231" y="15" width="180" height="50" rx="8" /><text x="321" y="40">Good responses</text></g>
    <g class="node node--proc"><rect x="491" y="15" width="138" height="50" rx="8" /><text x="560" y="40">SLI in %</text></g>
    <g class="node node--call"><rect x="231" y="85" width="180" height="50" rx="8" /><text x="321" y="110">Bad responses</text></g>
  </svg>
  <figcaption>Every valid request is either good or bad; the SLI is the good share</figcaption>
</figure>

Three decisions turn that into a real SLI:

| Decision | Example for a "checkout" API |
|---|---|
| What is **valid**? | Count real user calls. Leave out health checks, load tests and `4xx` caused by the client |
| What is **good**? | Status below 500 **and** answered within 400 ms |
| Where do you measure? | At the load balancer or ingress: it sees requests that never reach the app |

Request-based numbers weigh busy hours more, scale to partial failures, and give an **error budget in requests**, which the next modules use. The general SLI/SLO vocabulary is in [SLI, SLO and SLA]({{ site.baseurl }}{% link _obs/02-01-sli-slo-sla.md %}).

## Compute it in Prometheus

With a standard HTTP counter, the availability over four weeks is:

```promql
sum(rate(http_requests_total{job="checkout", code!~"5.."}[28d]))
/
sum(rate(http_requests_total{job="checkout"}[28d]))
```

A `[28d]` range is expensive to evaluate on every dashboard refresh. Record a short-window ratio and aggregate it instead:

```yaml
groups:
  - name: checkout-sli
    rules:
      - record: job:http_requests:rate5m
        expr: sum by (job) (rate(http_requests_total[5m]))
      - record: job:http_errors:rate5m
        expr: sum by (job) (rate(http_requests_total{code=~"5.."}[5m]))
      - record: job:http_availability:ratio_rate5m
        expr: 1 - (job:http_errors:rate5m / job:http_requests:rate5m)
```

## Aggregate across a fleet

Several regions or services roll up into one number only by **adding counts first**, then dividing. Averaging percentages gives a quiet region the same weight as a busy one.

| Region | Valid | Good | Ratio |
|---|---|---|---|
| eu | 9,000,000 | 8,991,000 | 99.90% |
| us | 1,000,000 | 990,000 | 99.00% |
| **Total** | 10,000,000 | 9,981,000 | **99.81%** |

The average of the two ratios is 99.45%, which overstates the damage in the small region.

> **Note:** If the service is completely down, `rate` of the counter is 0 and the ratio is `NaN`, not 0%. Add a black-box probe (see [black-box and white-box]({{ site.baseurl }}{% link _obs/03-04-black-and-white-box.md %})) so total silence still counts as an outage.

> **Key idea:** Count good requests over valid requests rather than minutes of uptime, and add counts before dividing when you combine regions.
