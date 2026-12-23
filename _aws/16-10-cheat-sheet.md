---
title: "Cheat sheet"
order: 10
level: caching-and-nosql
summary: "Section 16 on one page: ElastiCache deployment, shards, failover, memory, access, client code, and DynamoDB keys, capacity and operations."
topics: ["cheat sheet"]
---

## ElastiCache & DynamoDB on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-01-deployment-options.md %}">Deployment</a></h3>
    <dl>
      <dt>engine</dt><dd>Valkey for new caches; Redis OSS up to 7.1; Memcached has no replicas or backups</dd>
      <dt>serverless</dt><dd>no sizing, 3 AZs, TLS always on; ports 6379 and 6380 (reads)</dd>
      <dt>node-based</dt><dd>parameter groups, Global Datastore, durability; billed per node-hour</dd>
      <dt>names</dt><dd>cluster = replication group, shard = node group</dd>
      <dt>cap the bill</dt><dd><code>--cache-usage-limits</code> on a serverless cache</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-02-shards-and-replicas.md %}">Shards &amp; replicas</a></h3>
    <dl>
      <dt>mode disabled</dt><dd>1 shard, up to 5 replicas; primary and reader endpoints</dd>
      <dt>mode enabled</dt><dd>up to 500 shards over 16384 slots; configuration endpoint</dd>
      <dt>hash tag</dt><dd><code>{cart:42}:items</code> keeps keys in one slot</dd>
      <dt>build</dt><dd><code>create-replication-group</code>, then <code>wait replication-group-available</code></dd>
      <dt>resize</dt><dd><code>increase-replica-count</code>, <code>modify-replication-group-shard-configuration</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-03-failure-and-recovery.md %}">Failure &amp; recovery</a></h3>
    <dl>
      <dt>Multi-AZ</dt><dd>needs a replica in another AZ; least-lag replica is promoted; endpoint name stays</dd>
      <dt>rehearse</dt><dd><code>test-failover</code> (15 shards per 24 h), then <code>describe-events</code></dd>
      <dt>snapshots</dt><dd>daily, 1 to 35 days; take them from a replica</dd>
      <dt>restore</dt><dd>always a new cache: <code>create-replication-group --snapshot-name</code></dd>
      <dt>durability</dt><dd>Valkey 9.0+, node-based: sync log or up to 10 s of async loss</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-04-memory-and-eviction.md %}">Memory &amp; eviction</a></h3>
    <dl>
      <dt>maxmemory</dt><dd>node memory minus a reserve (25% by default, never lower)</dd>
      <dt>cache policy</dt><dd><code>allkeys-lru</code>; the default policy only evicts keys with a TTL</dd>
      <dt>watch</dt><dd>memory use %, <code>Evictions</code>, engine CPU</dd>
      <dt>also</dt><dd>connections, replication lag, swap, keys with TTL</dd>
      <dt>serverless</dt><dd>fixed policy: give every key a TTL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-05-access-and-encryption.md %}">Access &amp; encryption</a></h3>
    <dl>
      <dt>network</dt><dd>port 6379 from the app's security group only</dd>
      <dt>TLS</dt><dd>existing group: <code>preferred</code>, move clients, then <code>required</code></dd>
      <dt>sign-in</dt><dd>RBAC user with an access string; AUTH token is one shared secret</dd>
      <dt>IAM</dt><dd><code>elasticache:Connect</code>; token 15 min, connection 12 h</dd>
      <dt>at rest</dt><dd>choose at creation; serverless always on</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-06-using-the-cache.md %}">Using the cache</a></h3>
    <dl>
      <dt>client</dt><dd>one per process; connect timeout about 200 ms; retries with backoff and jitter</dd>
      <dt>pattern</dt><dd>cache-aside: <code>GET</code>, on a miss read the database, <code>SET</code> with TTL</dd>
      <dt>write</dt><dd>database first, then <code>DEL</code> or <code>SET</code> the key</dd>
      <dt>TTL</dt><dd>add random jitter so keys do not expire together</dd>
      <dt>never</dt><dd><code>KEYS</code> and <code>SMEMBERS</code> on big data: use <code>SCAN</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-07-tables-and-keys.md %}">Tables &amp; keys</a></h3>
    <dl>
      <dt>key</dt><dd>partition key, or partition plus sort key; fixed at creation</dd>
      <dt>limits</dt><dd>item 400 KB; per partition 3,000 read and 1,000 write units a second</dd>
      <dt>read</dt><dd><code>GetItem</code> by key, <code>Query</code> within a partition, <code>Scan</code> as a last resort</dd>
      <dt>consistency</dt><dd>eventual by default; <code>ConsistentRead</code> not on a GSI</dd>
      <dt>indexes</dt><dd>GSI: 20 per table, any time; LSI: 5, at creation only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-08-capacity.md %}">Capacity</a></h3>
    <dl>
      <dt>on-demand</dt><dd>default; pay per request; up to double the last peak at once</dd>
      <dt>provisioned</dt><dd>units per second billed hourly; auto scaling at about 70%</dd>
      <dt>units</dt><dd>read: 4 KB strong (half if eventual); write: 1 KB; transactions double</dd>
      <dt>throttling</dt><dd>hot key, GSI write limit, steep ramp; SDK retries with backoff</dd>
      <dt>alarm</dt><dd><code>ThrottledRequests</code>, <code>WriteThrottleEvents</code>, <code>SystemErrors</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/16-09-operating-dynamodb.md %}">Operating DynamoDB</a></h3>
    <dl>
      <dt>TTL</dt><dd>Number attribute in epoch seconds; deleted days late, so filter in reads</dd>
      <dt>streams</dt><dd>24 hours, ordered per item; Lambda consumer is at least once</dd>
      <dt>PITR</dt><dd><code>update-continuous-backups</code>; 1 to 35 days; restores to a new table</dd>
      <dt>not restored</dt><dd>auto scaling, IAM policies and alarms: keep them in code</dd>
      <dt>global tables</dt><dd>MREC (default, last writer wins) or MRSC; the app fails over</dd>
    </dl>
  </section>
</div>
