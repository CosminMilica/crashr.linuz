---
title: "Shards & replicas"
order: 2
level: caching-and-nosql
summary: "How a node-based Valkey or Redis OSS cache is built from replication groups, shards and replicas, the two cluster modes, which endpoint to use, and how to resize it."
topics: ["replication group", "shard", "cluster mode", "endpoints"]
takeaways:
  - "A replication group is one or more shards; each shard is one primary node plus 0 to 5 read replicas."
  - "Cluster mode disabled has one shard (up to 5 replicas); cluster mode enabled spreads 16384 hash slots over up to 500 shards."
  - "Write through the primary endpoint (configuration endpoint in cluster mode); the reader endpoint splits connections, not requests."
  - "Replication is asynchronous, so a replica can return slightly old data; a cache without replicas loses its data when a node dies."
  - "Cluster mode can be switched on later (disabled, then compatible, then enabled) but never switched back."
---

## The pieces

A node-based Valkey or Redis OSS cache is a **replication group**. It holds one or more **shards**, and each shard holds one **primary** node that takes the writes and up to five **replicas** that copy the primary and serve reads. Every node in a group has the same node type, so the same CPU and memory.

Replication is **asynchronous**: the primary answers the client first and ships the change to the replicas after. A replica is normally a few milliseconds behind (the `ReplicationLag` metric shows it), so a read from a replica can return the value from just before your last write. For a cache that is usually fine. For the one read that must see your own write, use the primary.

A shard with no replica has no copy: if its node fails, the data in that shard is gone and the replacement starts empty. That can be acceptable for a throw-away cache, never for one that protects your database from a cold start.

## Two cluster modes

You choose the mode when you create the group.

| | Cluster mode disabled | Cluster mode enabled |
|---|---|---|
| Shards | exactly 1 | 1 to 500 |
| Replicas | 0 to 5 | 0 to 5 per shard |
| Data layout | everything on one primary | keys spread over shards by hash slot |
| Biggest dataset | what one node holds | the sum of the shards |
| Write scaling | bigger node type only | add shards (more primaries) |
| Read scaling | add replicas (max 5) | add replicas and shards |
| Client | any Valkey or Redis client | a cluster-aware client |
| Endpoints | primary endpoint and reader endpoint | one configuration endpoint |
| Multi-AZ | optional, needs at least 1 replica | on by default, failover cannot be turned off |
| Backups | one `.rdb` file | one `.rdb` file per shard |

In cluster mode every key belongs to one of **16384 hash slots**, computed from the key name, and each shard owns a range of slots. A client that knows the slot map sends each command straight to the right primary. Two consequences matter in code:

- A command or script that touches several keys works only if all the keys sit in the **same slot**. Put the shared part in curly braces, a **hash tag**: `{cart:42}:items` and `{cart:42}:total` land in the same slot because only the text inside the braces is hashed.
- Keep keys and traffic spread evenly. One very hot key still lives on one shard, and adding shards does not help it.

The default AWS guidance is to use cluster mode enabled for new caches: it scales further, and a serverless cache is always in this mode, so a client written for one works with the other. Mode disabled is simpler for old applications whose client library cannot speak the cluster protocol.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 232" role="img" aria-label="Two layouts side by side. Cluster mode disabled: a primary endpoint points to one primary node, a reader endpoint points to two replicas, and the primary copies to both replicas. Cluster mode enabled: one configuration endpoint points to three shards, each with a primary that owns a range of hash slots and a replica. The ranges are 0 to 5461, 5462 to 10922 and 10923 to 16383.">
    <defs><marker id="a1602-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="135" y="8">cluster mode disabled</text>
    <text class="edge-label" x="518" y="8">cluster mode enabled</text>
    <g class="node node--call"><rect x="0" y="24" width="120" height="48" rx="8" /><text x="60" y="40">primary</text><text x="60" y="58">endpoint</text></g>
    <g class="node node--call"><rect x="150" y="24" width="120" height="48" rx="8" /><text x="210" y="40">reader</text><text x="210" y="58">endpoint</text></g>
    <g class="node node--proc"><rect x="0" y="110" width="120" height="44" rx="8" /><text x="60" y="132">primary</text></g>
    <g class="node node--muted"><rect x="150" y="110" width="120" height="44" rx="8" /><text x="210" y="132">replica 1</text></g>
    <g class="node node--muted"><rect x="150" y="172" width="120" height="44" rx="8" /><text x="210" y="194">replica 2</text></g>
    <path class="edge" d="M60 72V110" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M210 72V110" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M120 132H150" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M60 154V194H150" marker-end="url(#a1602-arrow)" />
    <g class="node node--call"><rect x="413" y="24" width="210" height="48" rx="8" /><text x="518" y="48">configuration endpoint</text></g>
    <g class="node node--proc"><rect x="330" y="110" width="112" height="52" rx="8" /><text x="386" y="127">primary</text><text x="386" y="146">0-5461</text></g>
    <g class="node node--proc"><rect x="462" y="110" width="112" height="52" rx="8" /><text x="518" y="127">primary</text><text x="518" y="146">5462-10922</text></g>
    <g class="node node--proc"><rect x="594" y="110" width="112" height="52" rx="8" /><text x="650" y="127">primary</text><text x="650" y="146">10923-16383</text></g>
    <g class="node node--muted"><rect x="330" y="186" width="112" height="40" rx="8" /><text x="386" y="206">replica</text></g>
    <g class="node node--muted"><rect x="462" y="186" width="112" height="40" rx="8" /><text x="518" y="206">replica</text></g>
    <g class="node node--muted"><rect x="594" y="186" width="112" height="40" rx="8" /><text x="650" y="206">replica</text></g>
    <path class="edge" d="M450 72L386 110" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M518 72V110" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M586 72L650 110" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M386 162V186" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M518 162V186" marker-end="url(#a1602-arrow)" />
    <path class="edge" d="M650 162V186" marker-end="url(#a1602-arrow)" />
  </svg>
  <figcaption>The same nodes in the two modes: in cluster mode the keyspace is cut into slot ranges, one range per shard</figcaption>
</figure>

## Which endpoint

| Cluster | Write with | Read with |
|---|---|---|
| mode disabled | the **primary endpoint**; it always points at the current primary | the **reader endpoint**, or the node endpoints |
| mode enabled | the **configuration endpoint** with a cluster-aware client | the same, with the client set to read from replicas |
| a single node | the node endpoint | the node endpoint |

The reader endpoint shares **connections**, not requests, among the replicas: a client that opens one long connection stays on one replica. Do not send all reads to a single replica, because reads fail while that node is being replaced; spread them over at least two replicas, or one replica plus the primary. A cluster-aware client starts from the configuration endpoint and learns the whole slot map, so use that name and not a list of node addresses you copied by hand: nodes get replaced, the configuration endpoint stays.

## Creating a group

Cluster mode disabled, one primary and two replicas in three AZs (`--num-cache-clusters` counts all nodes, so 3):

```
aws elasticache create-replication-group \
  --replication-group-id shop-cache \
  --replication-group-description "Shop cache" \
  --engine valkey \
  --engine-version 8.2 \
  --cache-node-type cache.r7g.large \
  --num-cache-clusters 3 \
  --automatic-failover-enabled \
  --multi-az-enabled \
  --cache-subnet-group-name shop-cache-subnets \
  --security-group-ids sg-0abc123def456789a \
  --cache-parameter-group-name shop-valkey8 \
  --transit-encryption-enabled \
  --at-rest-encryption-enabled

aws elasticache wait replication-group-available --replication-group-id shop-cache
```

Cluster mode enabled, three shards with two replicas each: replace `--num-cache-clusters` with the shard layout and use a parameter group that has `cluster-enabled` set to `yes` (the default `default.valkey8.cluster.on` does):

```
  --num-node-groups 3 \
  --replicas-per-node-group 2 \
  --cache-parameter-group-name default.valkey8.cluster.on
```

Read the addresses from the group:

```
aws elasticache describe-replication-groups \
  --replication-group-id shop-cache \
  --query 'ReplicationGroups[0].NodeGroups[0].[PrimaryEndpoint.Address,ReaderEndpoint.Address]'

aws elasticache describe-replication-groups \
  --replication-group-id shop-cache \
  --query 'ReplicationGroups[0].ConfigurationEndpoint.Address'
```

The first query is for a mode-disabled group, the second for a mode-enabled one. The default node-based port is 6379.

## Changing the shape

| You want | Mode disabled | Mode enabled |
|---|---|---|
| more read capacity | add replicas (max 5) | add replicas, or shards |
| more write capacity | a larger node type | add shards (online resharding) |
| more memory | a larger node type | add shards, or a larger node type |
| less capacity | fewer replicas, smaller node type | remove shards, smaller node type |

```
aws elasticache increase-replica-count \
  --replication-group-id shop-cache \
  --new-replica-count 3 \
  --apply-immediately

aws elasticache modify-replication-group-shard-configuration \
  --replication-group-id shop-cache \
  --node-group-count 4 \
  --apply-immediately
```

The first adds a replica (the group needs a free IP address in the subnet group for each new node). The second is online resharding for a mode-enabled group: slots move to the new shard while the cache keeps serving, with some performance loss because moving data is compute-heavy. Scale in only after you check that the remaining shards have room for the data. Changing the node type (`modify-replication-group --cache-node-type`) builds new nodes and swaps them in, and keeps the cache online when automatic failover is on.

Switching an existing mode-disabled group to cluster mode is a two-step change with `modify-replication-group --cluster-mode`: first `compatible` (the client may use either protocol while you move it to the configuration endpoint), then `enabled`. It needs Valkey 7.2 or newer, automatic failover and at least one replica, the keys must be in database 0, and the endpoints change at the end. It **cannot be reverted**.

> **Key idea:** a replication group is shards of one primary plus replicas; prefer cluster mode enabled, keep at least one replica per shard, write through the primary or configuration endpoint, and treat replica reads as slightly stale.
