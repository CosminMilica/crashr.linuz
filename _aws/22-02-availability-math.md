---
title: "Availability math"
order: 2
level: well-architected
summary: "Turn 'highly available' into a number: nines and downtime budgets, how dependencies in series lower it and redundancy in parallel raises it, and why the target must fit each part of the shop."
topics: ["availability", "nines", "MTBF", "control plane"]
takeaways:
  - "99.9% allows 8 hours 45 minutes of downtime a year, 99.95% allows 4 hours 22 minutes, 99.99% allows 52 minutes."
  - "Hard dependencies in series multiply: three components at 99.9% give about 99.7%, worse than any one of them."
  - "Independent redundant components in parallel multiply the failure rates: two at 99.9% give 99.9999%."
  - "Estimate a dependency with MTBF divided by (MTBF plus MTTR); halving repair time helps as much as doubling time between failures."
  - "Data planes aim higher than control planes, so a recovery that needs a launch or a create call has a weaker base."
---

## Availability is a percentage you can budget

**Availability** is the share of time (or of requests) in which the workload does its agreed job. It is both a measurement and a target. People say "nines": three nines is 99.9%, five nines is 99.999%.

Each target is a **downtime budget** you can spend on deployments, incidents and maintenance:

| Target | Allowed downtime per year | Typical workload at this level |
|---|---|---|
| 99% | 3 days 15 hours | batch jobs, extract and load |
| 99.9% | 8 hours 45 minutes | internal tools |
| 99.95% | 4 hours 22 minutes | web shops and checkout |
| 99.99% | 52 minutes | streaming and live video |
| 99.999% | 5 minutes | payment terminals, telecom |

Two measuring rules matter in practice:

- **Count planned downtime too.** Excluding maintenance windows looks tidy, but your users still wanted the service then.
- **Request-based availability** divides successful responses by valid requests, usually per one or five minutes. A minute with no requests counts as fully available. For an API behind a load balancer this is easier to measure than time, because the load balancer already counts requests and 5xx errors.

## Series and parallel

Draw the request path and ask for each box: "if this fails, does the request fail?"

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 244" role="img" aria-label="Top lane, in series: a load balancer, a container service and a database, each 99.9 percent available, are all needed for a request, so together they give about 99.7 percent. Bottom lane, in parallel: the same component in zone a and zone b, each 99.9 percent, with a load balancer sending traffic to either, together 99.9999 percent.">
    <defs><marker id="a2202-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="60" y="14">in series</text>
    <g class="node node--proc"><rect x="120" y="0" width="160" height="40" rx="8" /><text x="200" y="20">ALB 99.9%</text></g>
    <g class="node node--proc"><rect x="320" y="0" width="160" height="40" rx="8" /><text x="400" y="20">tasks 99.9%</text></g>
    <g class="node node--proc"><rect x="520" y="0" width="160" height="40" rx="8" /><text x="600" y="20">DB 99.9%</text></g>
    <path class="edge" d="M280 20H318" marker-end="url(#a2202-arrow)" />
    <path class="edge" d="M480 20H518" marker-end="url(#a2202-arrow)" />
    <text class="edge-label" x="400" y="62">all three needed: 0.999 x 0.999 x 0.999 = 99.7%</text>
    <text class="edge-label" x="60" y="132">in parallel</text>
    <g class="node node--call"><rect x="120" y="136" width="160" height="40" rx="8" /><text x="200" y="156">traffic split</text></g>
    <g class="node node--ok"><rect x="400" y="116" width="200" height="40" rx="8" /><text x="500" y="136">zone a 99.9%</text></g>
    <g class="node node--ok"><rect x="400" y="176" width="200" height="40" rx="8" /><text x="500" y="196">zone b 99.9%</text></g>
    <path class="edge" d="M280 150L398 136" marker-end="url(#a2202-arrow)" />
    <path class="edge" d="M280 162L398 196" marker-end="url(#a2202-arrow)" />
    <text class="edge-label" x="400" y="238">either is enough: 100% - (0.1% x 0.1%) = 99.9999%</text>
  </svg>
  <figcaption>Hard dependencies in series lower the result; independent copies in parallel raise it</figcaption>
</figure>

| Layout | Rule | Result |
|---|---|---|
| **Series** (hard dependency) | multiply the availabilities | lower than the weakest part |
| **Parallel** (independent copies) | 100% minus the product of the failure rates | far higher than one copy |
| **Soft dependency** | the caller works around the failure | does not count against you |

Parallel only works when the copies **fail independently**. Two tasks in one zone share the zone. Two instances on one database share the database. That is why the unit of redundancy on AWS is the Availability Zone, and why a database behind both zones is still a series link.

A hard-dependency list for the shop's checkout shows where to look:

| Dependency | Hard or soft | Action |
|---|---|---|
| load balancer, tasks, database | hard | spread across zones; accept the multiplied number |
| image bucket | soft if pages still render without pictures | design the page for it |
| cache | soft if the code falls back to the database | see [Failing gracefully]({{ site.baseurl }}{% link _aws/22-04-failing-gracefully.md %}) |
| payment provider | hard for paying, soft for browsing | decide what browsing shows when it is down |

## When no published number exists

AWS publishes availability design goals for many services. For your own parts, or a third party, estimate from history:

availability = MTBF / (MTBF + MTTR)

**MTBF** is the mean time between failures, **MTTR** the mean time to recover. A component that fails about once a month (720 hours) and takes an hour to fix is 720 / 721, about 99.86%. The formula shows two levers: fail less often, or recover faster. Recovery speed is usually cheaper to improve, which is why the rest of this section is about detection, automation and rehearsal.

A small script keeps the arithmetic honest. It does pure math and calls nothing:

```python
MINUTES_PER_YEAR = 365 * 24 * 60


def budget_minutes(availability):
    return (1 - availability) * MINUTES_PER_YEAR


def in_series(*parts):
    total = 1.0
    for p in parts:
        total *= p
    return total


def in_parallel(*parts):
    failing = 1.0
    for p in parts:
        failing *= 1 - p
    return 1 - failing


def from_mtbf(mtbf_hours, mttr_hours):
    return mtbf_hours / (mtbf_hours + mttr_hours)


print(round(budget_minutes(0.9995)))
print(round(in_series(0.999, 0.999, 0.999), 5))
print(round(in_parallel(0.999, 0.999), 6))
print(round(from_mtbf(720, 1), 5))
```

```
263
0.997
0.999999
0.99861
```

The first line is the 99.95% row of the table in minutes (the table rounds down to 4 hours 22).

## A higher target is a different way of working

Every extra nine costs more than the last one:

- **More testing**: failure scenarios, load, rollbacks and data migrations all have to meet the same bar.
- **More automation**: recovery from every failure kind must not wait for a person.
- **Slower change**: at very high targets you deploy more carefully and innovate less quickly.
- **Fewer dependencies**: fewer services have been built to that standard, so you pick narrower, purpose-built ones.

So find the target the business needs before you design. Also split it: parts of one application often need different numbers. Taking an order and showing a product page need high availability. The nightly sales report does not. Writing the number per part lets you spend where it matters. The Observability course goes further on this trade in [Cost of nines]({{ site.baseurl }}{% link _obs/01-02-cost-of-nines.md %}).

## Data plane and control plane

AWS splits most services in two:

| Plane | Does | Examples |
|---|---|---|
| **Data plane** | the real-time work | running EC2 instances, RDS reads and writes, DynamoDB reads and writes, answering a DNS query |
| **Control plane** | creating and changing resources | launching an instance, creating a database, changing table settings, editing a DNS record |

Data planes are built to higher availability goals than control planes. The consequence for your design: **a recovery that needs a control plane call to succeed is weaker than one that only uses what is already running.** [Static stability]({{ site.baseurl }}{% link _aws/22-03-static-stability.md %}) turns this into design rules. [DNS failover]({{ site.baseurl }}{% link _aws/08-04-dns-failover.md %}) made the same point for Route 53: health checks and answers are data plane, record edits are control plane.

> **Note:** Do not publish a number you cannot measure. If your monitoring cannot say how many requests failed last month, start there: an availability target is a promise about a measurement.

> **Key idea:** Draw the request path, multiply the hard dependencies in series, spread independent copies in parallel, set the target per part of the application, and prefer recoveries that use only the data plane.
