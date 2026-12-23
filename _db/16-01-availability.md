---
title: "Availability"
order: 1
level: high-availability
summary: "What high availability promises and what it does not: nines, RPO and RTO, failover versus switchover, and why a standby is not a backup."
topics: ["RTO", "RPO", "failover", "switchover"]
takeaways:
  - "99.9% allows about 8.8 hours of downtime a year, 99.99% about 53 minutes and 99.999% about 5 minutes."
  - "RTO is how long you may be down; RPO is how much committed data you may lose. Asynchronous replication means RPO above zero."
  - "A switchover is planned and loses nothing; a failover is a reaction to a dead primary and can lose the last commits."
  - "A standby copies a `DROP TABLE` within milliseconds, so high availability is never a backup."
  - "Automatic failover needs a majority vote, which is why a cluster has three voters, not two."
---

## What you are buying

High availability (HA) means the database keeps answering when one machine, disk, rack or zone dies. You get it by keeping more than one copy of the data on different machines and by having a way to switch to a healthy copy fast. The copies are made by replication, which the Replication section sets up; this section is about what happens when the primary stops.

Availability is usually quoted as a percentage of a year:

| Target | Downtime allowed per year | Per month (30 days) |
|---|---|---|
| 99% | about 3.7 days | about 7.2 hours |
| 99.9% | about 8.8 hours | about 43 minutes |
| 99.99% | about 53 minutes | about 4.3 minutes |
| 99.999% | about 5 minutes | about 26 seconds |

Read the last two rows against the time a failover takes. A manual failover that needs a person to wake up, log in and decide will not fit into 53 minutes if it happens twice a year. A target is only real when the failover steps, automatic or manual, have been timed.

## RTO and RPO

Two numbers turn "highly available" into something you can test.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="A timeline of a primary failure. The last commit that reached the standby marks the start of the lost data window, then the primary dies, the failure is detected, a standby is promoted, clients are rerouted and service is back. The span from the last replicated commit to the failure is the RPO. The span from the failure to service back is the RTO.">
    <defs><marker id="a1601-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="50" width="120" height="30" rx="6" /><text x="60" y="65">last copied</text></g>
    <g class="node node--call"><rect x="156" y="50" width="120" height="30" rx="6" /><text x="216" y="65">primary dies</text></g>
    <g class="node node--proc"><rect x="312" y="50" width="120" height="30" rx="6" /><text x="372" y="65">detected</text></g>
    <g class="node node--proc"><rect x="468" y="50" width="120" height="30" rx="6" /><text x="528" y="65">promoted</text></g>
    <g class="node node--proc"><rect x="624" y="50" width="120" height="30" rx="6" /><text x="684" y="65">rerouted</text></g>
    <path class="edge" d="M120 65H156" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M276 65H312" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M432 65H468" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M588 65H624" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M60 98V118H216V98" />
    <text class="edge-label" x="138" y="138">RPO: data you lose</text>
    <path class="edge" d="M216 98V148H684V98" />
    <text class="edge-label" x="450" y="130">RTO: time you are down</text>
  </svg>
  <figcaption>RPO is measured backwards from the failure, RTO forwards to the moment clients work again</figcaption>
</figure>

| Term | Question it answers | What sets it |
|---|---|---|
| **RPO** (recovery point objective) | how many committed transactions may I lose? | the replication mode: asynchronous means a gap, synchronous can mean none |
| **RTO** (recovery time objective) | how long may I be unavailable? | detection time, the promotion itself, and how clients find the new primary |

Both are decisions with a price. Synchronous replication lowers the RPO but makes every commit wait for a second machine. Fast detection lowers the RTO but raises the chance of a failover caused by a short network hiccup. Write the two numbers down before you pick tools.

## Failover and switchover

Two words that people mix up:

| | Switchover | Failover |
|---|---|---|
| Trigger | you, on purpose | a failure |
| Old primary | stopped cleanly first | dead, unknown or cut off |
| Data loss | none: the standby gets every record | possible under asynchronous replication |
| Typical use | maintenance, upgrades, a drill | a real outage |

Do switchovers regularly. They keep the standby and the procedure honest, and they let you patch each machine in turn. The PostgreSQL documentation says the same: switching roles on a schedule is also a test that the failover mechanism works when you need it.

After either one you run with one machine fewer. The documentation calls this a degenerate state: until the old primary is rebuilt or rewound as a standby, one more failure means an outage. Rebuilding the redundancy is part of the failover job, not an afterthought.

## What HA does not protect against

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Human and application mistakes</span><span class="stack-mode">backups, not HA</span></div>
    <ul><li>A <code>DELETE</code> without <code>WHERE</code>, a bad migration or a dropped table is replicated to every standby in milliseconds. Only a backup with point-in-time recovery brings the data back.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Corruption and bugs</span><span class="stack-mode">backups, checks</span></div>
    <ul><li>Replication copies what the primary wrote, including a bad page or a wrong result. Standbys share the software version and often the same bug.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Machine, disk, zone failure</span><span class="stack-mode">this is what HA covers</span></div>
    <ul><li>The primary is gone; a copy elsewhere takes over. Put the copies in different failure domains: other host, other rack, other availability zone.</li></ul>
  </div>
</figure>

Keep a tested backup next to every HA setup. The Backups and PITR section covers it.

## Why three, not two

Deciding that the primary is dead is a vote. With two machines, a machine that cannot reach the other cannot tell "the other died" from "the cable broke", and if both promote themselves you have two primaries (split brain, see the Rewind module). The fix is a **majority**: act only when more than half of the voters agree.

| Voters | Votes needed to act | Failures you can lose |
|---|---|---|
| 2 | both | none |
| 3 | two | one |
| 4 | three | one |
| 5 | three | two |

Two voters tolerate nothing, so the smallest useful number is three. The voters need not all hold data. PostgreSQL tools keep their vote in a small separate store, and the PostgreSQL documentation also describes a lighter "witness" machine. MySQL Group Replication and InnoDB Cluster vote among the database members themselves, so the three members are three full copies.

## Managed services

On AWS, a Multi-AZ RDS instance keeps a synchronous standby in another zone and fails over for you; see [Multi-AZ]({{ site.baseurl }}{% link _aws/15-02-multi-az.md %}). Aurora keeps its storage in several zones and replaces the writer quickly; see [Aurora]({{ site.baseurl }}{% link _aws/15-09-aurora.md %}). You still choose the targets, test the application's reconnect and keep backups.

> **Key idea:** HA answers "what if a machine dies", with a majority vote and a promoted copy; set RTO and RPO first, expect a gap under asynchronous replication, and never treat a standby as a backup.
