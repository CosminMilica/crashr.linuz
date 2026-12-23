---
title: "Memory & eviction"
order: 4
level: caching-and-nosql
summary: "How a node's memory is split, what happens when it fills up (eviction policies and out-of-memory errors), and the CloudWatch metrics that tell you before it hurts."
topics: ["maxmemory", "eviction", "reserved memory", "CloudWatch"]
takeaways:
  - "`maxmemory` is the node memory minus `reserved-memory-percent` (default 25%); never lower that reserve."
  - "The default policy `volatile-lru` evicts only keys that have a TTL: with no TTLs, a full cache returns out-of-memory errors."
  - "For a pure cache use `allkeys-lru` or `allkeys-lfu`; `noeviction` makes writes fail when memory is full."
  - "Alarm on `DatabaseMemoryUsagePercentage`, `Evictions`, `EngineCPUUtilization`, `ReplicationLag` and `CurrConnections`."
  - "A serverless cache cannot change its policy: give every key a TTL or writes fail at the storage limit."
---

## How a node's memory is used

All the data lives in RAM, so memory is the resource that runs out first. A node-based cache does not let the engine take all of the node's memory. ElastiCache keeps a share back for things that are not your data:

- output buffers for replicas that are catching up,
- memory lost to fragmentation,
- the extra memory a background save needs while the engine keeps taking writes.

The share is the parameter **`reserved-memory-percent`**, **25%** by default. The limit the engine enforces, **`maxmemory`**, is the node memory minus that reserve: a node with 13.5 GB and a 25% reserve gets about 10.1 GB for keys.

| Node | Reserve | Why |
|---|---|---|
| most nodes | 25% (default) | do not lower it: less reserve can mean lost data during upgrades and failovers |
| small node types | 30% | the small sizes are sized for light work without replication |
| micro node types | 50% | same reason |
| any, if forked saves cause latency | higher | if the free memory is too small for a normal forked save, ElastiCache falls back to a forkless save that is slower for clients; a bigger reserve keeps the fast save |

The default parameter groups cannot be edited, so you change the reserve in your own group, and then attach it:

```
aws elasticache modify-cache-parameter-group \
  --cache-parameter-group-name shop-valkey8 \
  --parameter-name-values "ParameterName=reserved-memory-percent,ParameterValue=30"

aws elasticache modify-replication-group \
  --replication-group-id shop-cache \
  --cache-parameter-group-name shop-valkey8 \
  --apply-immediately
```

## When memory is full

When a write would pass `maxmemory`, the engine consults the **eviction policy**, `maxmemory-policy`. The policy decides which keys may be removed to make room.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 258" role="img" aria-label="The write path when memory is limited. A write arrives. If used memory is below maxmemory the value is stored. If not, the engine looks for a key it may evict under the policy. If it finds one it evicts it and stores the new value; if no key is evictable the client gets an out-of-memory error.">
    <defs><marker id="a1604-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="62" width="130" height="56" rx="8" /><text x="65" y="80">write</text><text x="65" y="102">arrives</text></g>
    <g class="node node--call"><rect x="175" y="50" width="190" height="80" rx="8" /><text x="270" y="78">used memory</text><text x="270" y="102">below maxmemory?</text></g>
    <g class="node node--ok"><rect x="430" y="0" width="140" height="48" rx="8" /><text x="500" y="24">stored</text></g>
    <g class="node node--call"><rect x="395" y="102" width="190" height="80" rx="8" /><text x="490" y="130">evictable key</text><text x="490" y="154">under the policy?</text></g>
    <g class="node node--ok"><rect x="616" y="114" width="128" height="56" rx="8" /><text x="680" y="132">evict a key</text><text x="680" y="154">then store</text></g>
    <g class="node node--call"><rect x="395" y="206" width="190" height="48" rx="8" /><text x="490" y="230">OOM error</text></g>
    <path class="edge" d="M130 90H175" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M365 70L430 28" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M365 110L395 128" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M585 142H616" marker-end="url(#a1604-arrow)" />
    <path class="edge" d="M490 182V206" marker-end="url(#a1604-arrow)" />
    <text class="edge-label" x="380" y="40" style="text-anchor:start">yes</text>
    <text class="edge-label" x="372" y="150" style="text-anchor:start">no</text>
    <text class="edge-label" x="587" y="132" style="text-anchor:start">yes</text>
    <text class="edge-label" x="500" y="198" style="text-anchor:start">no</text>
  </svg>
  <figcaption>Each eviction raises the Evictions metric; an out-of-memory error means the policy found nothing it may remove</figcaption>
</figure>

| Policy | Removes | Pick it when |
|---|---|---|
| `noeviction` | nothing: writes fail with an out-of-memory error | the data must never be dropped silently (not a cache) |
| `volatile-lru` | keys **with a TTL**, least recently used first | the **default** in ElastiCache's default groups; the cache holds a mix of expiring and permanent keys |
| `volatile-lfu` | keys with a TTL, least frequently used first | the same, with a hot set that is used often |
| `volatile-ttl` | keys with a TTL, soonest expiry first | you want near-expiry keys to go first |
| `volatile-random` | random keys with a TTL | rarely |
| `allkeys-lru` | any key, least recently used first | a **pure cache**: the usual choice |
| `allkeys-lfu` | any key, least frequently used first | a pure cache with a stable hot set |
| `allkeys-random` | any random key | rarely |

The classic trap is the default. With `volatile-lru`, a key without a TTL is never evicted. If the application forgets to set a TTL, the cache fills with permanent keys and then every write fails, even though the cache "should" evict. Compare `CurrItems` with `CurrVolatileItems`: they should be close for a cache. Keep one purpose per cache: a session store that must not lose logins should not share memory with a product cache that you let LRU evict.

```
aws elasticache modify-cache-parameter-group \
  --cache-parameter-group-name shop-valkey8 \
  --parameter-name-values "ParameterName=maxmemory-policy,ParameterValue=allkeys-lru"
```

The policy changes take effect immediately on a group that already uses the parameter group. **A serverless cache has no parameter groups.** Its policy is fixed at `volatile-lru`, so every key you write needs a TTL, and when a usage maximum is reached only keys with a TTL are evicted.

> **Note:** Evictions are not failures. A cache that is working hard evicts constantly and has a high hit rate. What hurts is a **rising** eviction count together with a falling hit rate: the working set no longer fits.

## What to watch

ElastiCache publishes metrics to the `AWS/ElastiCache` namespace. Every node reports for itself: the dimension is `CacheClusterId`, with values like `shop-cache-001` (mode disabled) or `shop-cache-0001-001` (mode enabled, shard 1 node 1). A serverless cache uses a dimension called `clusterId`, set to the cache name, and reports at cache level.

| Metric | Meaning | Look at it when |
|---|---|---|
| `DatabaseMemoryUsagePercentage` | used memory as a share of `maxmemory` (node-based) | always; the capacity number; also the input for the serverless versus node cost check |
| `Evictions` | keys removed because of `maxmemory` | the rate rises, or the hit rate falls |
| `CacheHits`, `CacheMisses` | key lookups that found or missed a value | you want the hit rate: hits divided by hits plus misses (serverless gives `CacheHitRate`) |
| `FreeableMemory`, `SwapUsage` | free host memory and swap; under about 100 MB free, or swap above free memory, means pressure | slow nodes, failed saves |
| `EngineCPUUtilization` | load of the single engine thread | alarm on this; on nodes with 4 vCPUs or more `CPUUtilization` also counts the I/O threads and misleads |
| `CurrConnections`, `NewConnections` | open and newly opened clients (a node accepts up to 65,000) | a rising count points at an application that does not reuse connections |
| `ReplicationLag` | how far a replica is behind | stale reads, or before you promote a replica yourself |
| `MemoryFragmentationRatio` | allocated memory against data; stay above 1.0 | memory use looks high with little data |
| `SaveInProgress` | 1 while a background save runs | latency spikes at backup time |
| `TrafficManagementActive` | 1 when the node is shedding load it cannot process | the node is too small for the workload |
| `CurrItems`, `CurrVolatileItems` | keys, and keys with a TTL | check the TTL habit |

On a serverless cache the sizing metrics become `BytesUsedForCache` (data) and `ElastiCacheProcessingUnits` (requests), plus `ThrottledCmds` when it cannot scale fast enough.

CPU on the engine thread is the second limit after memory. The engine runs commands one at a time on one thread, so a node can show 25% total CPU on a four-core machine while its engine thread is already full. If reads cause the load, add replicas. If writes do, a larger node (mode disabled) or more shards (mode enabled) is the way.

One alarm per node on memory, using the CloudWatch tooling covered in the CloudWatch section:

```
aws cloudwatch put-metric-alarm \
  --alarm-name shop-cache-001-memory-high \
  --namespace AWS/ElastiCache \
  --metric-name DatabaseMemoryUsagePercentage \
  --dimensions Name=CacheClusterId,Value=shop-cache-001 \
  --statistic Average \
  --period 300 \
  --evaluation-periods 3 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --alarm-actions arn:aws:sns:eu-central-1:123456789012:shop-alerts
```

Create the alarm for every node: after a failover a replica becomes the primary and carries the same memory load. Pick the threshold from your own baseline, and alarm on `Evictions` with a threshold that suits the application: for a cache that is meant to evict, a trend matters more than one number.

> **Key idea:** `maxmemory` is node memory minus a 25% reserve; set `allkeys-lru` for a pure cache, give keys TTLs, and alarm on memory use, evictions, engine CPU and connections before the first out-of-memory error.
