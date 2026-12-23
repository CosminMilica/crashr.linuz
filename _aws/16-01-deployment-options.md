---
title: "Deployment options"
order: 1
level: caching-and-nosql
summary: "What ElastiCache is, which engine to pick (Valkey, Redis OSS, Memcached), and how to choose between a serverless cache and a node-based cluster."
topics: ["ElastiCache", "Valkey", "serverless", "node-based"]
takeaways:
  - "A cache is never the source of truth: the shop must still work, only slower, when it is empty."
  - "Pick Valkey for new work; Redis OSS stops at 7.1 on ElastiCache, and Memcached has no replication or backups."
  - "Serverless is the default advice: no sizing, three AZs, TLS always on, billed per GB-hour and per ECPU."
  - "Node-based wins when traffic is steady and memory stays above roughly 55% to 80% used, or you need parameter groups."
  - "In the API and CLI a cluster is a replication group and a shard is a node group."
---

## What you run it for

**Amazon ElastiCache** runs in-memory data stores for you. Reads from memory take well under a millisecond, so you put the data the shop reads again and again in front of the slow or expensive thing: product pages in front of the database, login sessions that every web task must share, rate limit counters, short-lived locks.

The one rule: **a cache is not the source of truth.** Anything in it can disappear (a node is replaced, memory fills, you flush it), and the shop must keep working, only slower, when the cache is empty. If you need the data to survive, it belongs in the database. The Valkey durability option exists for some cases, but you should still design the cache as disposable.

## Three engines

| Engine | What it is | Use it when |
|---|---|---|
| **Valkey** | open source fork of Redis, same commands and clients, backed by AWS | the default for every new cache; priced lower than Redis OSS |
| **Redis OSS** | the older engine; ElastiCache supports versions up to 7.1 | you already run it and have not moved yet |
| **Memcached** | a plain multi-threaded key-value cache, no replication, no backups, an upgrade starts with a cold cache | a very simple cache that must use many CPU cores |

The rest of this section is about **Valkey and Redis OSS**, which behave the same on ElastiCache: the same replication groups, the same parameters and the same clients. Where something is Valkey only, the text says so.

## Serverless or node-based

ElastiCache has two ways to run the same engines.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 216" role="img" aria-label="A decision flow for choosing ElastiCache. Start with a new cache. First question: does it need durability, Global Datastore or parameter groups? If yes, choose a node-based cluster. If no, second question: will traffic be steady with memory above about 55 to 80 percent used? If yes, choose a node-based cluster; if no, choose a serverless cache.">
    <defs><marker id="a1601-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="70" width="140" height="56" rx="8" /><text x="70" y="98">new cache</text></g>
    <g class="node node--call"><rect x="190" y="0" width="300" height="80" rx="8" /><text x="340" y="20">needs durability, Global</text><text x="340" y="40">Datastore or tuning with</text><text x="340" y="60">parameter groups?</text></g>
    <g class="node node--call"><rect x="190" y="120" width="300" height="80" rx="8" /><text x="340" y="150">traffic steady, memory above</text><text x="340" y="170">about 55% to 80% used?</text></g>
    <g class="node node--proc"><rect x="544" y="12" width="200" height="56" rx="8" /><text x="644" y="40">node-based cluster</text></g>
    <g class="node node--ok"><rect x="544" y="148" width="200" height="56" rx="8" /><text x="644" y="176">serverless cache</text></g>
    <path class="edge" d="M140 88L190 50" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M140 108L190 150" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M490 30H544" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M340 80V120" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M490 140H516V54H544" marker-end="url(#a1601-arrow)" />
    <path class="edge" d="M490 176H544" marker-end="url(#a1601-arrow)" />
    <text class="edge-label" x="500" y="22" style="text-anchor:start">yes</text>
    <text class="edge-label" x="352" y="104" style="text-anchor:start">no</text>
    <text class="edge-label" x="524" y="112" style="text-anchor:start">yes</text>
    <text class="edge-label" x="500" y="168" style="text-anchor:start">no</text>
  </svg>
  <figcaption>A yes to either question points to node-based; serverless is the default when both answers are no</figcaption>
</figure>

| | Serverless cache | Node-based cluster |
|---|---|---|
| You choose | a name (and optional usage limits) | engine, node type, shards, replicas, AZ placement |
| Capacity | scales on its own, up and down | you resize it, optionally with Auto Scaling |
| Cluster mode | always enabled, so the client must speak the cluster protocol | enabled or disabled |
| Availability | data in three AZs, always on | single AZ or Multi-AZ, your choice |
| Encryption in transit | always on, TLS required | optional |
| Encryption at rest | always on | optional (default on for Valkey) |
| Access control | RBAC users and user groups (a user has a password or uses IAM) | RBAC, or one shared AUTH token |
| Endpoints | one address, topology changes hidden from clients | a configuration endpoint or primary and reader endpoints |
| Tuning | none: Valkey settings are fixed | custom parameter groups |
| Billing | per GB-hour of data stored and per ElastiCache Processing Unit (ECPU, roughly 1 per KB transferred per request) | per node-hour, used or not |
| Only here | public endpoint (Valkey 9.0 and later) | Global Datastore, data tiering, durability (Valkey 9.0 and later) |

Serverless is the recommended start: you skip capacity planning, and a small or spiky cache costs less than the smallest nodes. A node-based cluster is cheaper when the traffic is predictable and the memory stays well used, because you pay for the nodes whether or not they are busy. The break-even depends on the node family and the number of AZs (about 55% average memory use on `r8g` nodes and about 80% on `m8g` and `t4g` nodes for a three-AZ setup). Read your own number from the `DatabaseMemoryUsagePercentage` metric, and count cross-AZ data transfer on the node-based side. Reserved nodes lower the node price for a stable fleet.

> **Note:** A serverless cache for Redis OSS or Memcached meters at least 1 GB, while Valkey meters from 100 MB. For a small cache, Valkey is also the cheaper engine.

## Names that differ

The console, the API and the CLI use different words for the same things. You will meet both in this section.

| Console word | API and CLI word | Meaning |
|---|---|---|
| cluster (Valkey, Redis OSS) | replication group | the whole cache: one or more shards |
| shard | node group | one primary node plus its replicas |
| node | cache cluster (one per node) | one server running the engine |

The unfamiliar part is the last row: in a replication group every node is also listed as a "cache cluster" with an id like `shop-cache-001`. Commands such as `describe-replication-groups` and `modify-replication-group` take the **replication group** id.

## Creating a serverless cache

A cache lives in your VPC, in subnets you name, behind a security group. The shop's cache keeps sessions and product pages:

```
aws elasticache create-serverless-cache \
  --serverless-cache-name shop-cache \
  --engine valkey \
  --subnet-ids subnet-0abc123def456789a subnet-0abc123def456789b \
  --security-group-ids sg-0abc123def456789a \
  --cache-usage-limits 'DataStorage={Maximum=10,Unit=GB},ECPUPerSecond={Maximum=50000}'
```

`--cache-usage-limits` is optional and caps the data size and the request rate, so a bug cannot run up the bill. At the data maximum, keys that have a TTL are evicted (least recently used first) and writes fail with an out-of-memory error if none can be evicted; at the ECPU maximum, requests are throttled. Alarm at about 75% of each maximum. Check the result with `describe-serverless-caches`:

```
aws elasticache describe-serverless-caches \
  --serverless-cache-name shop-cache \
  --query 'ServerlessCaches[0].[Status,Endpoint.Address,ReaderEndpoint.Address]' \
  --output text
```

A serverless cache has one DNS name and two ports. Port 6379 is the primary endpoint for writes and consistent reads. Port 6380 is the read-optimized endpoint: it sends reads to a replica in the client's own AZ when it can, which lowers latency but may return slightly stale data. The security group must allow both ports from your clients.

## Node-based clusters

A node-based cluster adds three things you manage:

- a **subnet group**, which tells ElastiCache which subnets (usually private ones, in two or three AZs) it may place nodes in;
- a **parameter group**, the engine settings. The default groups cannot be changed, so you create your own group for a given engine family (such as `valkey8`) when you want to change anything, for example the eviction policy or `reserved-memory-percent`;
- a **maintenance window**, the weekly hour in which patches and replacements happen.

```
aws elasticache create-cache-subnet-group \
  --cache-subnet-group-name shop-cache-subnets \
  --cache-subnet-group-description "Private subnets for the shop cache" \
  --subnet-ids subnet-0abc123def456789a subnet-0abc123def456789b

aws elasticache create-cache-parameter-group \
  --cache-parameter-group-name shop-valkey8 \
  --cache-parameter-group-family valkey8 \
  --description "Shop cache settings"
```

A subnet group needs enough free IP addresses in its subnets: every node takes one, and a scale-out or a node replacement needs spare addresses. The next module builds the replication group itself.

> **Key idea:** start with a serverless Valkey cache and move to node-based nodes only for steady, well-used memory or features serverless lacks; either way treat the cache as disposable and keep the real data in the database.
