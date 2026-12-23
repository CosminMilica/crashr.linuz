---
title: "Failure & recovery"
order: 3
level: caching-and-nosql
summary: "What happens when a cache node or an AZ fails, how Multi-AZ failover works and how to test it, and how backups, restores and durability protect the data."
topics: ["Multi-AZ", "automatic failover", "test-failover", "snapshots"]
takeaways:
  - "Multi-AZ needs at least one replica in another AZ; the replica with the least lag is promoted and writes resume in seconds."
  - "The endpoint name does not change on failover, but connections break: clients must reconnect and retry."
  - "Without Multi-AZ a lost primary is rebuilt, which takes longer, and a group with no replica starts again empty."
  - "`test-failover` rehearses this (15 shards per 24 hours); it is a test tool, not a way to fix a sick node."
  - "Daily snapshots keep up to 35 days; a restore always builds a new cache, and snapshots from a replica spare the primary."
---

## What can fail

A cache is a set of servers, so servers fail, and AWS also replaces them on purpose during maintenance. The question is how long writes stop and how much data survives.

| Failure | Multi-AZ on (replicas in other AZs) | No replica, or Multi-AZ off |
|---|---|---|
| one replica | replaced in its AZ, the others carry the reads | same |
| the primary | the replica with the **least replication lag** becomes primary; writes resume in seconds | a new primary is built; a longer interruption, and empty if there was no replica |
| primary and some replicas | the best surviving replica is promoted, all lost nodes are rebuilt in their AZs | as above |
| a whole AZ | the nodes there are replaced, replicas elsewhere are promoted | the data in that AZ is gone |
| every node | all nodes are rebuilt and the cache starts cold; restore a snapshot to avoid that | same |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 252" role="img" aria-label="A failover in three AZs. Before: the primary in AZ a fails, replica 1 sits in AZ b, replica 2 in AZ c. After: AZ a holds a new replica, replica 1 in AZ b is the new primary, replica 2 in AZ c follows it. The primary endpoint name now resolves to the AZ b node.">
    <defs><marker id="a1603-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="48" style="text-anchor:start">before</text>
    <text class="edge-label" x="0" y="188" style="text-anchor:start">after</text>
    <g class="node node--call"><rect x="90" y="20" width="190" height="56" rx="8" /><text x="185" y="38">AZ a</text><text x="185" y="60">primary fails</text></g>
    <g class="node node--muted"><rect x="310" y="20" width="190" height="56" rx="8" /><text x="405" y="38">AZ b</text><text x="405" y="60">replica 1</text></g>
    <g class="node node--muted"><rect x="530" y="20" width="190" height="56" rx="8" /><text x="625" y="38">AZ c</text><text x="625" y="60">replica 2</text></g>
    <g class="node node--proc"><rect x="90" y="160" width="190" height="56" rx="8" /><text x="185" y="178">AZ a</text><text x="185" y="200">new replica</text></g>
    <g class="node node--ok"><rect x="310" y="160" width="190" height="56" rx="8" /><text x="405" y="178">AZ b</text><text x="405" y="200">new primary</text></g>
    <g class="node node--muted"><rect x="530" y="160" width="190" height="56" rx="8" /><text x="625" y="178">AZ c</text><text x="625" y="200">replica 2</text></g>
    <path class="edge" d="M185 76V160" marker-end="url(#a1603-arrow)" />
    <path class="edge" d="M405 76V160" marker-end="url(#a1603-arrow)" />
    <path class="edge" d="M625 76V160" marker-end="url(#a1603-arrow)" />
    <text class="edge-label" x="195" y="122" style="text-anchor:start">rebuilt</text>
    <text class="edge-label" x="415" y="122" style="text-anchor:start">promoted</text>
    <text class="edge-label" x="635" y="122" style="text-anchor:start">resyncs</text>
    <text class="edge-label" x="372" y="244">the primary endpoint name now resolves to the AZ b node</text>
  </svg>
  <figcaption>On failover the replacement is built in the AZ of the failed node, so the spread over AZs is restored</figcaption>
</figure>

## Multi-AZ failover

**Multi-AZ** is the setting that makes this work. It spreads the replicas over different AZs and turns on **automatic failover**. It needs at least one replica in an AZ other than the primary's. In cluster mode enabled it is on by default (and failover cannot be disabled); in mode disabled you switch it on:

```
aws elasticache modify-replication-group \
  --replication-group-id shop-cache \
  --automatic-failover-enabled \
  --multi-az-enabled \
  --apply-immediately
```

What your application sees during a failover:

- **The name does not change.** The primary endpoint (or the configuration endpoint) is a DNS name, and ElastiCache moves it to the promoted node. Nobody edits a config file.
- **Open connections break.** The client gets errors or timeouts for a few seconds and must open new connections, which resolve the name again. Use a client with retries and backoff (the client module covers it).
- **Reads from a replica endpoint** also move: the reader endpoint is updated, but a connection that points at one node address you stored yourself has to be changed.
- **Planned replacements** during maintenance and self-service updates keep serving writes for cluster mode enabled, and for mode disabled with Multi-AZ on engine 5.0.6 or newer. Older engines show a short write gap from the DNS change.

Without Multi-AZ the same failure is a rebuild: ElastiCache takes the primary offline, builds a new one and, if a replica exists, syncs it from the replica. That works, but the outage is longer and replicas may all sit in one AZ.

### Rehearse it

A failover you have never tried is a guess. Trigger one on a test group (or a quiet moment of a real one) and watch your application:

```
aws elasticache test-failover \
  --replication-group-id shop-cache \
  --node-group-id 0001

aws elasticache describe-events \
  --source-type replication-group \
  --source-identifier shop-cache \
  --duration 60
```

The node group id is the shard id (`0001` for the only shard of a mode-disabled group). The events appear in this order: the test API was called, the failover completed for the cache cluster and for the replication group, then the node recovery starts and finishes. You may fail over up to 15 shards in any rolling 24 hours. This is a test: AWS can block it during large events, and it is not the tool for fixing a node that misbehaves.

> **Note:** A group with one node has nothing to promote. Its failure means a rebuilt, empty cache. The same is true of a shard with no replica in a cluster-mode group.

## Backups

A **snapshot** is a copy of the data (a Valkey `.rdb` file per shard) kept in S3 and managed by ElastiCache. You can then build a new cache from it.

| | Automatic | Manual |
|---|---|---|
| when | daily, in the backup window you set (or one ElastiCache picks) | when you ask, and at deletion if you request a final one |
| kept | the retention you set: 1 to 35 days, and `0` turns it off | until you delete it |
| limits | none you need to track | per 24 hours: 24 per serverless cache, 20 per node of a cluster |
| extra | copy or export to your own S3 bucket | same |

```
aws elasticache modify-replication-group \
  --replication-group-id shop-cache \
  --snapshot-retention-limit 7 \
  --snapshot-window 02:00-03:00 \
  --apply-immediately

aws elasticache create-snapshot \
  --cache-cluster-id shop-cache-002 \
  --snapshot-name shop-cache-before-upgrade
```

The second command names a **replica** (`shop-cache-002`) on purpose. Writing a snapshot makes the engine do extra work and needs spare memory, so take backups from a replica and the primary keeps its full speed. A serverless cache has no such cost: its backups do not affect performance, and you use `create-serverless-cache-snapshot` and the `--snapshot-retention-limit` and `--daily-snapshot-time` options of `create-serverless-cache`.

On a node-based cluster a snapshot starts a background save that needs memory beyond the data: updates made during the save are held aside. Keep the `reserved-memory-percent` reserve (the memory module explains it) and watch `SaveInProgress`, which is 1 during a save, when you chase a latency spike at night. If there is not enough free memory for a classic forked save, ElastiCache switches to a lighter forkless save, which uses less memory but can add client latency.

### Restore

A restore **never overwrites** a cache. It builds a new cache loaded from the snapshot, with a new name and new endpoints. For the shop, that is also the safest way to try a fix or to look at old data.

```
aws elasticache create-replication-group \
  --replication-group-id shop-cache-restored \
  --replication-group-description "Restored from snapshot" \
  --snapshot-name shop-cache-before-upgrade \
  --cache-node-type cache.r7g.large \
  --cache-subnet-group-name shop-cache-subnets \
  --security-group-ids sg-0abc123def456789a
```

When you delete a replication group, ask for a final snapshot of its primary: `delete-replication-group --replication-group-id shop-cache --final-snapshot-identifier shop-cache-final`. Check that a manual snapshot is `available` before you delete anything it protects.

Know what a snapshot is worth for a cache: the data in it is as old as the last backup. It is good for avoiding a long cold start, not for point-in-time recovery.

## When the cache is more than a cache

If the data in the cache must survive a failover, node-based clusters on **Valkey 9.0 or newer** offer **durability**: every write goes to a Multi-AZ transactional log. With synchronous writes an acknowledged write is never lost, at single-digit millisecond write latency. With asynchronous writes the latency stays low, but up to the last 10 seconds of acknowledged writes can be lost, and clients must retry writes that are rejected while the log catches up. Durability is for node-based clusters only.

For a second Region, **Global Datastore** (node-based clusters) replicates a cluster to read-only secondary clusters in other Regions for low-latency reads and for disaster recovery.

> **Key idea:** turn Multi-AZ on with at least one replica per shard, make the client retry through a failover, rehearse it with `test-failover`, and keep daily snapshots from a replica as the way back from a total loss.
