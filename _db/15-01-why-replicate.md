---
title: "Why replicate"
order: 1
level: replication
summary: "What replication is for and what it is not: primary and replica, the change stream in each engine, physical against logical copies, asynchronous against synchronous commits, and stale reads."
topics: ["replication", "WAL", "binary log", "asynchronous"]
takeaways:
  - "Replication copies the change stream (WAL in PostgreSQL, binary log in MySQL) to other servers; it is not a backup."
  - "A `DROP TABLE` or a bad `UPDATE` reaches every replica within milliseconds, so keep real backups as well."
  - "Replication is asynchronous by default: a commit returns before any replica has the data, so a crash can lose the last commits."
  - "A replica scales reads, not writes: every replica still applies every write of the primary."
  - "Reads from a replica can be stale; code that reads its own write must use the primary or wait for the replica."
---

## What replication does

**Replication** keeps one or more copies of a database up to date by sending them every change as it happens. One server takes the writes. The others receive the changes and apply them.

| | PostgreSQL | MySQL |
|---|---|---|
| server that takes the writes | **primary** | **source** |
| server that applies the changes | **standby** (physical) or **subscriber** (logical) | **replica** |
| what travels | the write-ahead log (WAL) | the binary log |
| built in | yes | yes |

The WAL and the binary log are the same logs you met in [Write-ahead log]({{ site.baseurl }}{% link _db/08-04-write-ahead-log.md %}) and [Buffer pool and redo]({{ site.baseurl }}{% link _db/08-07-buffer-pool-and-redo.md %}): replication reads what the server writes anyway. Older documents say master and slave; the 8.4 statements and variables use source and replica.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 204" role="img" aria-label="An application sends writes to the primary and reads to a replica. The primary sends a stream of changes to replica 1 and to a reporting copy. Replica 1 serves the reads, the reporting copy serves reports and backups.">
    <defs><marker id="a1501-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="78" width="130" height="44" rx="8" /><text x="65" y="100">application</text></g>
    <g class="node node--proc"><rect x="230" y="10" width="150" height="44" rx="8" /><text x="305" y="32">primary</text></g>
    <g class="node node--ok"><rect x="230" y="146" width="150" height="44" rx="8" /><text x="305" y="168">replica 1</text></g>
    <g class="node node--ok"><rect x="505" y="146" width="190" height="44" rx="8" /><text x="600" y="168">reporting copy</text></g>
    <path class="edge" d="M65 78V32H220" marker-end="url(#a1501-arrow)" />
    <path class="edge" d="M65 122V168H220" marker-end="url(#a1501-arrow)" />
    <path class="edge" d="M305 54V136" marker-end="url(#a1501-arrow)" />
    <path class="edge" d="M380 32H600V136" marker-end="url(#a1501-arrow)" />
    <text class="edge-label" x="140" y="26">writes</text>
    <text class="edge-label" x="140" y="188">reads</text>
    <text class="edge-label" x="315" y="100" style="text-anchor:start">changes</text>
    <text class="edge-label" x="500" y="24">changes</text>
  </svg>
  <figcaption>One writer, several readers: every copy receives the same stream of changes</figcaption>
</figure>

## What it is for

| Goal | How replication helps | Limit |
|---|---|---|
| **Availability** | a copy is already running and nearly current, so you can promote it if the primary dies | the switch itself is the High availability section; replication alone does not move anyone |
| **Read scaling** | send reports and read-only pages to replicas | writes still all go to one server, and each replica replays all of them |
| **Work off the primary** | run backups, heavy reports and exports on a copy | the copy lags a little, and a long query on it has its own side effects (see Replica lag) |
| **Upgrades and moves** | a copy on a new version or in a new place, switched over later | physical copies need the same major version; logical copies do not |
| **Distance** | a copy near readers in another region | the farther away, the larger the lag, and synchronous commits get slow |

Replication is **not a backup.** It copies mistakes as faithfully as it copies data: a `DROP TABLE`, a `DELETE` without `WHERE` or a bad deploy reaches every replica in milliseconds. You still need dumps, base backups and point-in-time recovery, which are the Backups section. A deliberately delayed replica (see Replica lag) gives you a few minutes of grace, and that is all.

## Physical and logical copies

PostgreSQL offers two ways to copy, MySQL has one that comes in formats.

| | PostgreSQL streaming (physical) | PostgreSQL logical | MySQL binary log |
|---|---|---|---|
| **what is sent** | WAL records: changes to 8 kB pages | decoded row changes of chosen tables | events: row images by default, or SQL statements |
| **what is copied** | the whole cluster, byte for byte | the tables you publish | the whole server, with optional filters |
| **the copy** | read-only while it follows (a hot standby) | a normal writable database | read-only only if you set it so |
| **other major version** | no, same major version | yes | a newer replica can follow an older source; the reverse is not supported |
| **schema changes** | come along | not copied, you apply them by hand | statements come along |
| **typical use** | high availability, read replicas | upgrades, partial copies, feeding other systems | everything |

The lessons Streaming standby, Slots & sync, Logical replication and Binary log build each of them on real servers.

## Asynchronous or synchronous

By default replication is **asynchronous**: the primary commits, tells the client "done", and sends the change on in the background. That is fast, and it has a price.

| Mode | A commit returns when | If the primary dies right then | Cost |
|---|---|---|---|
| asynchronous (default in both) | the primary has the change on its own disk | the last commits may exist only on the dead server | none |
| semi- or synchronous | at least one replica confirms it has received (or even applied) the change | the confirmed commits exist on another server too | every commit waits for a network round trip, and a missing replica can stall writes |

PostgreSQL's synchronous commit has several levels and is shown in Slots & sync; MySQL's semisynchronous plugin is in Semisync & workers. Choose by what a lost second of commits costs: for a shop, losing the last order confirmation matters more than losing a page view counter.

> **Note:** A replica can be seconds behind. Code that writes an order and then reads it back from a replica may not find it. Send reads that must see the writer's own changes to the primary, or make the session wait until the replica has caught up. Anything you show as "just saved" belongs on the primary.

## The lab

The examples in this section run on throwaway containers on one private Docker network, built from the `postgres:19` and `mysql:8.4` images, with the `shop` database from [The shop schema]({{ site.baseurl }}{% link _db/01-06-the-shop-schema.md %}). Hosts are named after their role: `pg-primary` and `pg-standby` are a PostgreSQL pair, `my-source` and `my-replica` a MySQL pair, and `pg-pub` and `pg-sub` a second PostgreSQL pair for logical replication.

Failover, promotion and Group Replication are the High availability section. This section stops at building the copy and watching it.

> **Key idea:** replication ships the server's own change log to other servers, which gives you spare readers and a head start on failover, but it is asynchronous unless you pay for more, it copies your mistakes too, and it never replaces a backup.
