---
title: "Multi-AZ"
order: 2
level: rds
summary: "The two Multi-AZ shapes on RDS, a one-standby instance and a three-node cluster with readable standbys: what fails over, how long it takes, how to test it and what clients must do."
topics: ["Multi-AZ", "failover", "standby", "endpoints"]
takeaways:
  - "A Multi-AZ DB instance has one synchronous standby in another AZ that cannot serve reads; failover typically takes 60 to 120 seconds."
  - "A Multi-AZ DB cluster has a writer and two readable standbys in three AZs; failover is typically under 35 seconds."
  - "Test failover on purpose with `reboot-db-instance --force-failover`, and watch the events rather than the AZ field."
  - "Clients must connect by DNS name and re-resolve it: after failover the endpoint points at the old standby's address."
  - "Multi-AZ protects against host and zone failures, not against a bad `DELETE`; that is what backups are for."
---

## Three shapes

Which AZ holds your database matters when a host or a whole zone fails. RDS has three layouts, and a fourth (Aurora) comes in the last module.

| | Single-AZ | Multi-AZ DB instance | Multi-AZ DB cluster |
|---|---|---|---|
| Nodes | 1 | primary plus 1 standby | writer plus 2 readers |
| AZs | 1 | 2 | 3 |
| Replication | none | synchronous, at storage level | semisynchronous: a commit needs one reader to acknowledge |
| Can the standby serve reads? | no standby | **no** | yes, through the reader endpoint |
| Typical failover | none: the instance is out until its host is recovered | 60 to 120 seconds | under 35 seconds |
| Engines | all | the main engines, including PostgreSQL and MySQL | RDS for MySQL and RDS for PostgreSQL only |

Use Single-AZ for development and tests. Use a Multi-AZ instance when you simply want production to survive a failure; it is the form every engine offers. Look at the cluster form when write latency or failover time matters, or when you want two readers without building replicas yourself.

## Multi-AZ DB instance

RDS keeps a **standby** in another AZ and copies every block write to it before the commit returns. The standby is not a second database that you can query: it only waits. You see one endpoint, the primary's.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 262" role="img" aria-label="Multi-AZ DB instance failover in two steps. Before: the app reaches the endpoint, which points to the primary in zone a, with synchronous replication to the standby in zone b. After: the primary in zone a is down and crossed out, the endpoint was switched by a DNS change to zone b, and the old standby is now the primary.">
    <defs><marker id="a1502-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="40" y="12">before</text>
    <g class="node node--proc"><rect x="80" y="0" width="120" height="44" rx="8" /><text x="140" y="22">app</text></g>
    <path class="edge" d="M200 22H284" marker-end="url(#a1502-arrow)" />
    <g class="node node--call"><rect x="286" y="0" width="150" height="44" rx="8" /><text x="361" y="22">endpoint</text></g>
    <path class="edge" d="M436 22H512" marker-end="url(#a1502-arrow)" />
    <g class="node node--ok"><rect x="514" y="0" width="240" height="44" rx="8" /><text x="634" y="22">primary, zone a</text></g>
    <path class="edge" d="M634 44V76" marker-end="url(#a1502-arrow)" />
    <text class="edge-label" x="700" y="64">sync</text>
    <g class="node node--muted"><rect x="514" y="78" width="240" height="44" rx="8" /><text x="634" y="100">standby, zone b</text></g>
    <text class="edge-label" x="40" y="152">after</text>
    <g class="node node--proc"><rect x="80" y="140" width="120" height="44" rx="8" /><text x="140" y="162">app</text></g>
    <path class="edge" d="M200 162H284" marker-end="url(#a1502-arrow)" />
    <g class="node node--call"><rect x="286" y="140" width="150" height="44" rx="8" /><text x="361" y="162">endpoint</text></g>
    <path class="edge" d="M436 162H476L476 218H512" marker-end="url(#a1502-arrow)" />
    <text class="edge-label" x="476" y="132">DNS flips</text>
    <g class="node node--muted"><rect x="514" y="140" width="240" height="44" rx="8" /><text x="634" y="162">old primary: failed</text></g>
    <g class="node node--ok"><rect x="514" y="196" width="240" height="44" rx="8" /><text x="634" y="218">new primary, zone b</text></g>
  </svg>
  <figcaption>The endpoint name stays; its DNS record is moved to the standby's address</figcaption>
</figure>

RDS fails over by itself when:

- the primary host or its storage is unhealthy or unreachable;
- an OS patch needs the primary offline (RDS patches the standby first, promotes it, then patches the old primary, so the interruption is one failover);
- you modify the instance in a way that restarts it, such as a class change;
- you ask for it with a reboot.

The reasons show up in the event log. A failover typically completes in 60 to 120 seconds, longer after large transactions or a long crash recovery.

Costs and side effects: you pay for the standby's instance and storage, and the synchronous copy adds some write and commit latency compared with Single-AZ. For production use `io2` or a fast `gp3` setup; the backup is taken from the standby, so a Multi-AZ primary does not pause I/O during it for MySQL, MariaDB, Oracle and PostgreSQL.

> **Note:** Converting a running Single-AZ instance to Multi-AZ snapshots the volume and builds the standby from it. That avoids downtime, but the new volumes load in the background and write latency rises meanwhile. The docs advise against doing it on a busy production database: create a read replica, make that Multi-AZ, then promote it.

## Multi-AZ DB cluster

A **Multi-AZ DB cluster** is a different object: a writer and two readers in three AZs, each with its own storage, replicated with the engine's own replication. A commit returns once one reader has the change, so you get low write latency without waiting for both. Both readers serve queries, and one of them takes over when the writer fails, chosen by who holds the most recent change record.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 214" role="img" aria-label="A Multi-AZ DB cluster in three zones. The app sends writes to the cluster endpoint, which reaches the writer in zone a, and reads to the reader endpoint, which reaches the readers in zones b and c. The writer replicates to both readers; one acknowledgement is enough for a commit.">
    <defs><marker id="a1502b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="78" width="110" height="44" rx="8" /><text x="55" y="100">app</text></g>
    <path class="edge" d="M110 90H174" marker-end="url(#a1502b-arrow)" />
    <path class="edge" d="M110 110L174 150" marker-end="url(#a1502b-arrow)" />
    <text class="edge-label" x="144" y="76">writes</text>
    <text class="edge-label" x="130" y="160">reads</text>
    <g class="node node--call"><rect x="176" y="68" width="170" height="40" rx="8" /><text x="261" y="88">cluster endpoint</text></g>
    <g class="node node--call"><rect x="176" y="136" width="170" height="40" rx="8" /><text x="261" y="156">reader endpoint</text></g>
    <path class="edge" d="M346 88H430" marker-end="url(#a1502b-arrow)" />
    <path class="edge" d="M346 156L430 110" marker-end="url(#a1502b-arrow)" />
    <path class="edge" d="M346 156L430 186" marker-end="url(#a1502b-arrow)" />
    <g class="node node--ok"><rect x="432" y="0" width="266" height="40" rx="8" /><text x="565" y="20">writer, zone a</text></g>
    <g class="node node--proc"><rect x="432" y="80" width="266" height="40" rx="8" /><text x="565" y="100">reader, zone b</text></g>
    <g class="node node--proc"><rect x="432" y="166" width="266" height="40" rx="8" /><text x="565" y="186">reader, zone c</text></g>
    <path class="edge" d="M565 40V80" marker-end="url(#a1502b-arrow)" />
    <path class="edge" d="M670 40V166" marker-end="url(#a1502b-arrow)" />
  </svg>
  <figcaption>The writer sends each change to both readers and waits for one acknowledgement</figcaption>
</figure>

Things that differ from a plain instance:

- **Three endpoints**: cluster (writer), reader (balances connections across the two readers) and per-instance. Use the cluster endpoint for writes and the reader endpoint for reports.
- **Limited classes**: only classes with local NVMe storage (names with a `d`, such as `db.m6gd` and `db.r8gd`) are supported.
- **Fewer features**: no storage autoscaling (grow it by hand), no stop and start, no option groups, no cross-Region automated backups, no snapshot copy, and only MySQL and PostgreSQL as engines.
- Keep a primary key on every MySQL table: the docs warn that tables without one cause replication errors.
- **RDS Proxy** works with it and can cut a minor-upgrade outage to about a second (the access module).

## Test the failover

An untested failover is a rumour. Rehearse it in staging, with the real application, before production needs it:

```
aws rds reboot-db-instance --db-instance-identifier shop-staging-db --force-failover
aws rds describe-events --source-type db-instance --source-identifier shop-staging-db --duration 30
aws rds wait db-instance-available --db-instance-identifier shop-staging-db
```

For a cluster use `aws rds failover-db-cluster --db-cluster-identifier shop-staging-cluster`. Stop or drain transactions first; the docs recommend it to avoid losing in-flight work.

Watch for these:

| Signal | Meaning |
|---|---|
| event `Multi-AZ instance failover started` | the switch began |
| event `Multi-AZ instance failover completed` | the real "done" signal |
| status back to `available` | RDS can accept changes again; the AZ shown in the console may lag several minutes, so do not use it to decide |
| app errors for 1 to 2 minutes, then recovery | normal; connections are dropped and must be reopened |

A reboot with `--force-failover` needs a Multi-AZ deployment; on a Single-AZ instance it is only a restart.

## What clients must do

The failover works by changing a DNS record, so the client side matters as much as the database side:

- Connect by the endpoint name, never an address.
- Keep DNS caching short. In a JVM, the default can be "forever" on some setups; set `networkaddress.cache.ttl` to 60 or lower. Other runtimes and connection pools can cache as well.
- Treat connection errors as retryable: a pool should drop dead connections and reconnect, and the application should retry idempotent work with a backoff (see [errors and retries]({{ site.baseurl }}{% link _aws/02-07-errors-and-retries.md %}) for the pattern).
- Consider RDS Proxy, which holds client connections open and moves its own connections to the new primary without waiting for DNS.

## What Multi-AZ is not

| Misunderstanding | Reality |
|---|---|
| "it is a backup" | a `DROP TABLE` or a bad `UPDATE` is copied to the standby at once; recovery needs point-in-time restore |
| "I can read from the standby" | not on a Multi-AZ instance; use a read replica or the cluster form |
| "it covers a Region outage" | all copies are in one Region; cross-Region needs a replica or copied backups |
| "no more downtime" | engine version upgrades still take both nodes down together; blue/green deployments are the fix (Upgrades module) |

> **Key idea:** Multi-AZ keeps a synchronous copy in another zone and switches the DNS name when the primary fails, in 60 to 120 seconds for an instance and under 35 for a cluster; rehearse it, make clients re-resolve and retry, and remember that it is availability, not backup.
