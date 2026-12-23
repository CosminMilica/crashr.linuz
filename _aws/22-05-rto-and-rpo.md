---
title: "RTO & RPO"
order: 5
level: well-architected
summary: "Disaster recovery objectives: what counts as a disaster, why high availability is not recovery, RTO and RPO with a timeline, how to set them per part of the shop and which defense covers which failure."
topics: ["RTO", "RPO", "disaster", "recovery objectives"]
takeaways:
  - "RTO is the longest acceptable outage and RPO the longest acceptable data loss, both measured for one disaster."
  - "High availability handles component failures; disaster recovery handles whole-workload loss and needs separate copies in other places."
  - "RTO includes detecting, escalating and declaring the disaster, so a one-hour RTO leaves less than an hour for the restore."
  - "Set objectives per workload tier from business impact; zero is unrealistic, and tighter than the business needs just costs money."
  - "Match the defense to the failure: Multi-AZ for a zone, point-in-time backups for a bad delete, cross-account copies for a stolen account."
---

## A disaster is not an outage

The reliability tools so far (zones, health checks, retries) keep the workload up through **component failures**. A **disaster** is a larger, one-off event that takes the workload or its data away for a while. The framework groups them in three kinds:

| Kind | Examples | Scope can be |
|---|---|---|
| **Natural** | flood, earthquake, fire at a site | local, regional, country-wide or wider |
| **Technical** | power loss, network failure, a failed deployment, a software defect | one host, one zone, one Region |
| **Human** | a wrong command or misconfiguration, an attacker deleting or encrypting data, an insider | anywhere you gave access |

The kind and the reach together pick the defense. A flood at one data center is covered by running in two zones. An attacker who deletes your data is **not**, because the deletion replicates to the other zone in milliseconds; for that you need a copy they cannot reach.

**High availability is not disaster recovery.** Availability looks at the components of one running workload. Disaster recovery looks at whole, separate copies of it. Get your availability right first, because a well-built multi-AZ workload takes many disasters in stride, and then ask which disasters are left.

## Two numbers

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 184" role="img" aria-label="Timeline from left to right. At the left is the last good recovery point, in the middle the disaster, at the right the moment service is restored. The span from the last recovery point to the disaster is the RPO, the data you can lose. The span from the disaster to service restored is the RTO, the time you can be down, and it contains detecting, declaring and recovering.">
    <defs><marker id="a2205-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M0 34H738" marker-end="url(#a2205-arrow)" />
    <text class="edge-label" x="716" y="26">time</text>
    <g class="node node--proc"><rect x="20" y="10" width="190" height="48" rx="8" /><text x="115" y="34">last good copy</text></g>
    <g class="node node--call"><rect x="280" y="10" width="170" height="48" rx="8" /><text x="365" y="34">disaster</text></g>
    <g class="node node--ok"><rect x="520" y="10" width="170" height="48" rx="8" /><text x="605" y="34">service back</text></g>
    <path class="edge" d="M115 80V92H365V80" />
    <text class="edge-label" x="240" y="114">RPO: data lost</text>
    <path class="edge" d="M365 80V92H605V80" />
    <text class="edge-label" x="485" y="114">RTO: time down</text>
    <text class="edge-label" x="485" y="140">detect, escalate, declare, recover</text>
  </svg>
  <figcaption>RPO looks back from the disaster, RTO looks forward from it</figcaption>
</figure>

| | Question | Set by | Moves with |
|---|---|---|---|
| **RPO**, recovery point objective | how old may the newest copy be? | how often you back up or replicate | backup interval, replication lag |
| **RTO**, recovery time objective | how long may the workload stay down? | how much you must rebuild and how automatic it is | detection, runbooks, standing capacity |

RTO is a target for **one** event. **MTTR** (mean time to recover) is an average over many events. They measure the same span, so a history of MTTR numbers helps you judge whether an RTO is realistic.

### The clock starts before the restore

Everything between "something is wrong" and "users are served" counts against RTO:

1. detect the incident, 2. notify the right people, 3. escalate, 4. judge whether it will clear by itself, 5. **declare a disaster**, 6. recover.

With a one-hour RTO, steps 1 to 5 often take a large part of it. If your leaders would not dare to declare a disaster even when the RTO is at risk, the plan is not trusted: fix the plan or the objective. Detection helps from three directions:

- **Your own monitoring**, with alarms on user-visible symptoms (checkout success rate, not CPU).
- **The AWS Health Dashboard**, which lists events that affect your account and keeps a log of the last 90 days.
- **Deep health checks** that exercise real functionality using several signals. If you automate failover from them, be careful: failing over when nothing was wrong is itself an outage, and recovery is never instant.

## Setting objectives

Objectives come from business impact, not from what AWS makes easy. For each workload, ask what an hour, a day and a week of downtime cost (revenue, trust, a missed obligation), and what each hour of lost data costs. Group workloads into tiers so that similar ones share a strategy, tooling and tests.

| Tier | Typical content | Shape of the objectives |
|---|---|---|
| critical | checkout, payments, order data | tight RPO and RTO, tested often |
| high | catalog, customer accounts | moderate |
| medium | internal admin tools | hours to a day |
| low | reports, dev and test | rebuild from code |

Write the numbers down per part. These are the shop's own choices, used again in the review at the end of this section:

| Part of the shop | RPO | RTO | Reason |
|---|---|---|---|
| order data (database) | 15 minutes | 4 hours | lost orders cost money and trust |
| product images (S3) | 1 hour | 8 hours | pages work without pictures for a while |
| checkout API (containers) | not applicable (stateless) | 4 hours | rebuilt from code and images |
| order jobs (queue) | minutes of backlog may be lost | 8 hours | orders are in the database; jobs can be re-queued |
| reports and admin | 24 hours | 24 hours | daily recovery is enough |

Mistakes the framework warns about:

- **No objectives**, or arbitrary ones nobody checked against the business.
- **Zero** for RTO or RPO. Near zero is possible with active/active designs and a lot of cost, but zero is not.
- **Tighter than the business needs**, which forces a costly, complex design.
- **Incompatible with a dependency**: a one-hour RTO on top of a service that recovers in a day.
- **Forgetting rules**: regulation may fix where data may live or how long you keep it.

Availability targets and recovery objectives are separate. Availability is an average over time; the objectives apply to one disaster. Give each its own number.

## Which defense covers which failure

| What goes wrong | Typical reach | Defense | Taught in |
|---|---|---|---|
| an instance or task dies | one host | health checks and replacement | [Health & replacement]({{ site.baseurl }}{% link _aws/10-03-health-checks.md %}) |
| a zone is lost | one zone | spare capacity in other zones, a Multi-AZ database | [Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %}) |
| someone runs a bad `DELETE` or overwrites data | the data, everywhere | point-in-time restore, versioning | [Backups]({{ site.baseurl }}{% link _aws/15-04-backups.md %}), [Versioning]({{ site.baseurl }}{% link _aws/13-03-versioning.md %}) |
| the Region is impaired | one Region | a copy in another Region | [Replication]({{ site.baseurl }}{% link _aws/13-08-replication.md %}), [Read replicas]({{ site.baseurl }}{% link _aws/15-03-read-replicas.md %}) |
| an account is compromised | everything in it | copies in another account, with a locked vault | [Vaults & restores]({{ site.baseurl }}{% link _aws/14-08-vaults-and-restores.md %}) |
| ransomware or an attacker's deletes | data you can reach | immutable backups, separate credentials | [Vaults & restores]({{ site.baseurl }}{% link _aws/14-08-vaults-and-restores.md %}) |

Notice the pattern: the further the disaster reaches, the further the recovery copy must live from it, in place, account and credentials. **Replication copies mistakes too**: a corrupted row replicates in seconds. Point-in-time backups are the answer to "undo", replicas the answer to "continue elsewhere", and you usually need both.

The Secure & Reliable Systems course covers the people side of the same questions: [Disasters]({{ site.baseurl }}{% link _srs/16-01-what-is-a-disaster.md %}) and [Risk analysis]({{ site.baseurl }}{% link _srs/16-02-risk-analysis.md %}).

> **Note:** Think of the recovery Region as a different **failure domain**, not as a bigger copy. If it shares a credential, a pipeline or a quota pool with production, one mistake can still reach both.

> **Key idea:** Write an RPO and an RTO for each part of the shop from business impact, remember that detection and declaration eat into the RTO, and put each recovery copy far enough away, in place, account and credentials, that the disaster cannot reach it.
