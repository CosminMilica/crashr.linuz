---
title: "Static stability"
order: 3
level: well-architected
summary: "Design so a lost Availability Zone needs no new launches: spare capacity per zone, no control plane calls in recovery, quota headroom and small blast radii."
topics: ["multi-AZ", "static stability", "quotas", "cells"]
takeaways:
  - "Static stability means the workload behaves the same in a failure as in normal times: spare capacity already runs in the other zones."
  - "To survive losing one of N zones, each zone must hold 1/(N-1) of peak load: 200% total for 2 zones, 150% for 3."
  - "Recovery that depends on launching instances or editing DNS fails when the control plane is the thing that is hurt."
  - "Keep quota headroom for failover: unterminated resources still count, and the replacements must fit beside them."
  - "A cell is an isolated copy that serves a slice of customers; with 10 cells, one bad deployment touches 10% of requests."
---

## Multi-AZ is the default, not an upgrade

Part of the reliability pillar's answer to "where does it run?" is: in **at least two Availability Zones**, and in a third where the service allows. Zones are close enough for synchronous traffic and separated enough that a power or flood event hits one. A workload in one zone is not highly available, whatever its instance count.

By now most layers have a multi-AZ form in this course:

| Layer | The multi-AZ form | Taught in |
|---|---|---|
| Network | subnets per tier in each zone, one NAT gateway per zone | [Shop network]({{ site.baseurl }}{% link _aws/06-08-shop-network.md %}) |
| Entry point | a load balancer with a node per enabled zone | [Load balancers]({{ site.baseurl }}{% link _aws/08-05-load-balancers.md %}) |
| Compute | an Auto Scaling group or ECS service across zones | [Groups]({{ site.baseurl }}{% link _aws/10-02-groups.md %}) |
| Database | a standby in another zone, synchronous | [Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %}) |
| Cache | a replica in another zone with automatic failover | [Failure & recovery]({{ site.baseurl }}{% link _aws/16-03-failure-and-recovery.md %}) |
| Files | a Regional EFS file system spans zones; an EBS volume lives in one zone | [EFS]({{ site.baseurl }}{% link _aws/14-05-efs.md %}) |

Look for the single-zone survivors: an EBS volume, a NAT gateway for all zones, a one-subnet database subnet group, a cluster with one replica. The Secure & Reliable Systems course has the general principle in [Failure domains]({{ site.baseurl }}{% link _srs/08-06-failure-domains.md %}).

> **Note:** Multi-Region is not the next step after multi-AZ for every workload. The framework lists "a multi-Region design when multi-AZ would meet the need" as an anti-pattern: it adds cost, data-sync problems and drift.

## Static stability: no launches while it hurts

Suppose one zone fails. There are two ways to recover:

- **Reactive**: notice, then launch replacements in the healthy zones. This is *bimodal*: the system behaves one way when healthy and another way (a flurry of API calls, capacity hunting, cold starts) when sick.
- **Static**: capacity is already running in the other zones, the load balancer stops sending traffic to the dead zone, and Auto Scaling replaces the lost instances in the background, with no hurry.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Before: three zones a, b and c each run tasks and each carries a third of the load. After zone b fails: zones a and c are already running enough capacity for half the peak load each, so the load balancer shifts traffic and no new task has to be launched. Auto Scaling replaces the lost tasks in the background.">
    <defs><marker id="a2203-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="40" y="22">normal</text>
    <g class="node node--ok"><rect x="100" y="0" width="190" height="44" rx="8" /><text x="195" y="22">zone a: 1/3 load</text></g>
    <g class="node node--ok"><rect x="320" y="0" width="190" height="44" rx="8" /><text x="415" y="22">zone b: 1/3 load</text></g>
    <g class="node node--ok"><rect x="540" y="0" width="190" height="44" rx="8" /><text x="635" y="22">zone c: 1/3 load</text></g>
    <text class="edge-label" x="40" y="94">zone b lost</text>
    <g class="node node--ok"><rect x="100" y="72" width="190" height="44" rx="8" /><text x="195" y="94">zone a: 1/2 load</text></g>
    <g class="node node--muted"><rect x="320" y="72" width="190" height="44" rx="8" /><text x="415" y="94">zone b: down</text></g>
    <g class="node node--ok"><rect x="540" y="72" width="190" height="44" rx="8" /><text x="635" y="94">zone c: 1/2 load</text></g>
    <path class="edge" d="M320 94H294" marker-end="url(#a2203-arrow)" />
    <path class="edge" d="M510 94H536" marker-end="url(#a2203-arrow)" />
    <text class="edge-label" x="415" y="146">health checks move traffic; nothing is launched</text>
    <g class="node node--call"><rect x="100" y="164" width="630" height="44" rx="8" /><text x="415" y="186">sized so each zone can take 1/2 of peak: 150% of peak in total</text></g>
  </svg>
  <figcaption>With three zones, each zone is sized for half the peak, so the survivors absorb the loss on their own</figcaption>
</figure>

The price is spare capacity. The more zones you use, the less you carry:

| Zones | Each zone must hold | Total capacity vs peak |
|---|---|---|
| 2 | 100% of peak | 200% |
| 3 | 50% of peak | 150% |
| 4 | 33% of peak | 133% |

Use the table to decide, per layer, whether static stability is worth its cost. The framework's compute guidance is blunt: static stability for compute gives the highest reliability, and it is cheaper than it sounds once you use three zones. For a low-value internal tool, relying on Auto Scaling to catch up is a fair, written-down choice.

The same pattern applies to **configuration and caches**. A statically stable service refreshes its settings on a fixed schedule and keeps the last good value when a refresh fails, instead of triggering a full reload on every error. Likewise do not let clients bypass your cache when it fails: the sudden load on the database turns a small fault into a large one.

## Keep the control plane out of the recovery path

During a regional or zonal impairment, the **control plane** (the APIs that create and change resources) is the part most likely to be slow, throttled or unavailable, while running resources keep working. List the actions in your failover runbook and mark which are control plane:

| If the runbook says | It depends on the control plane because | Prefer |
|---|---|---|
| "scale the group up" | launching instances needs placement, network interfaces and capacity | capacity already running (static stability) |
| "change the DNS record to the standby" | record edits go through the Route 53 control plane, which is in one Region | health-check based failover, or Application Recovery Controller routing controls |
| "create the load balancer in the second Region" | a create call | create it before the event and rehearse |
| "add nodes to the Kubernetes cluster" | node launch is control plane; adding pods is data plane | over-provisioned nodes, scale only pods |
| "promote the replica" | an RDS API call | know it is needed, test it, and script it |

For zone-level problems, Application Recovery Controller **zonal shift** moves load balancer or Auto Scaling traffic away from one zone, and **zonal autoshift** lets AWS do that for you when it sees a zone in trouble. You still need the other zones to have the capacity from the table above.

## Quotas are part of the design

Failing over means running more of something in a place that already runs something. Check two things:

- **The replacement fits beside the original.** Resources that are unreachable but not terminated still count against a quota. If the group is at 90% of its instance quota, a replacement set will not launch.
- **The recovery location has the same limits.** Quotas are per Region and per account, and a second Region starts with the defaults.

Treat quota headroom like a capacity number: set it from the failover scenario, not from today's usage, and watch it with an alarm. [ARNs & quotas]({{ site.baseurl }}{% link _aws/01-08-arns-and-quotas.md %}) shows how to read and raise limits; ask for the increase in the recovery Region before you need it.

## Limit the blast radius

Failures that spread cause the worst outages. Two tools keep them small:

- **Accounts and Regions as walls.** A bad credential, a runaway script or a mistaken delete in one account cannot reach another by default ([Why many accounts]({{ site.baseurl }}{% link _aws/05-01-why-many-accounts.md %}) explains it).
- **Cells (bulkheads).** Run several isolated copies of the whole stack, each serving a slice of customers chosen by a key such as the customer ID, behind a thin router. A bad deployment or a poison request reaches one cell. With 10 cells, one failure leaves 90% of requests untouched, and you deploy to one cell first.

Cells share nothing except the router. If they share a database, they share its failures. The Secure & Reliable Systems course covers the same idea as [Compartments]({{ site.baseurl }}{% link _srs/08-04-compartments.md %}).

## Review questions

| Question | Healthy answer |
|---|---|
| Does any production layer run in one zone? | no, or it is documented and recoverable by script |
| What happens if zone b disappears right now? | traffic moves; nothing needs to launch |
| Which runbook steps are create or modify calls? | few, and each was rehearsed |
| What is the instance quota headroom in each Region we use? | enough for the failover set, alarmed |
| What is the largest slice one bad deployment can hit? | one cell, one zone or one percentage, not everyone |

> **Key idea:** Size each zone to carry the load if its neighbours fail, keep recovery on the data plane, leave quota room for the replacements, and cut the system into small independent slices so one failure stays small.
