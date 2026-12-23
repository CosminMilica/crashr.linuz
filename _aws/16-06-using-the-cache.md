---
title: "Using the cache"
order: 6
level: caching-and-nosql
summary: "How the application connects (endpoint, TLS, sign-in, pool, timeouts, retries) and the caching patterns that go on top: cache-aside, write-through, TTLs and stampedes."
topics: ["redis-py", "cache-aside", "write-through", "TTL"]
takeaways:
  - "Create one client per process and reuse its connections; opening a connection per request wastes CPU on the node."
  - "Set short connect timeouts, a command timeout, and retries with exponential backoff and jitter; a failover lasts seconds."
  - "Cache-aside: read the cache, on a miss read the database and `SET` with a TTL; the shop must work if the cache is down."
  - "On writes, change the database first, then update or delete the key; add random jitter to TTLs so keys do not expire together."
  - "Never run `KEYS` or `SMEMBERS` on big data; use `SCAN` and `SSCAN`, and keep key names prefixed and versioned."
---

## Connecting

Whatever the language, the client needs the same six things:

| Setting | Value for the shop |
|---|---|
| address | the primary endpoint (mode disabled), the configuration endpoint (mode enabled) or the serverless cache name, port 6379 |
| TLS | on, with certificate verification left on |
| sign-in | the RBAC user and password (or an IAM token) from the environment, never from the code |
| connect timeout | short, for example 100 to 200 ms: fail fast when a node is gone |
| command timeout | a few hundred milliseconds to a second for simple commands; higher for scripts, transactions and large values |
| retries | a few, with exponential backoff and jitter, on connection and timeout errors |

A mode-enabled group needs a **cluster-aware client** (it reads the slot map, follows the redirections `MOVED` and `ASK`, and rediscovers after a failover). Start discovery from the configuration endpoint so that the load is spread over all nodes, and make the client back off between discovery attempts: many clients that all rediscover at the same moment can overload a cluster.

The pool matters as much as the settings. Creating a TCP and TLS connection costs far more than a `GET`, and the engine serves clients one at a time, so many idle or churning connections slow everybody down. A node accepts up to 65,000 connections, but your application should use a few per process: **create the client once at startup**, share it, and cap the pool size. On node-based clusters you can also set the parameter `timeout` in the parameter group so that the server closes connections that stay idle.

```python
import os

import redis
from redis.backoff import ExponentialBackoff
from redis.exceptions import BusyLoadingError, ConnectionError, TimeoutError
from redis.retry import Retry

cache = redis.Redis(
    host=os.environ["CACHE_HOST"],
    port=6379,
    ssl=True,
    username=os.environ["CACHE_USER"],
    password=os.environ["CACHE_PASSWORD"],
    socket_connect_timeout=0.2,
    socket_timeout=0.5,
    retry=Retry(ExponentialBackoff(cap=1, base=0.05), 3),
    retry_on_error=[BusyLoadingError, ConnectionError, TimeoutError],
    health_check_interval=30,
    decode_responses=True,
)
```

This is redis-py (`valkey-py` and Valkey GLIDE take the same ideas). For a cluster-mode group, swap the class and add reads from replicas if stale reads are fine:

```python
from redis.cluster import RedisCluster

cache = RedisCluster(
    host=os.environ["CACHE_HOST"],
    port=6379,
    ssl=True,
    username=os.environ["CACHE_USER"],
    password=os.environ["CACHE_PASSWORD"],
    socket_connect_timeout=0.2,
    socket_timeout=0.5,
    read_from_replicas=True,
    decode_responses=True,
)
```

On a serverless cache the same client works against the one address, and reads that tolerate stale data can use port 6380 with a client that issues `READONLY`, which keeps them in the client's own AZ. Test a new setup by hand from a host in the VPC before you blame the code:

```
valkey-cli -h shop-cache.abc123.ng.0001.euc1.cache.amazonaws.com --tls --user shop-api --askpass -p 6379
```

`--askpass` prompts for the password, so it stays out of the shell history and the process list. Add `-c` when you point it at a configuration endpoint.

## Cache-aside

The pattern most applications use is **cache-aside**, also called lazy loading: the application owns the logic and the cache only holds copies.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 222" role="img" aria-label="A sequence for cache-aside on a miss. The shop-api asks the cache with GET and receives a miss. It reads the row from the database, then writes the value to the cache with SET and a TTL of 300 seconds. On a hit the sequence stops after step 2.">
    <defs><marker id="a1606-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="15" y="0" width="150" height="36" rx="8" /><text x="90" y="18">shop-api</text></g>
    <g class="node node--call"><rect x="295" y="0" width="150" height="36" rx="8" /><text x="370" y="18">cache</text></g>
    <g class="node node--muted"><rect x="575" y="0" width="150" height="36" rx="8" /><text x="650" y="18">database</text></g>
    <path class="edge" style="stroke-dasharray:4 4;opacity:.45" d="M90 36V216" />
    <path class="edge" style="stroke-dasharray:4 4;opacity:.45" d="M370 36V216" />
    <path class="edge" style="stroke-dasharray:4 4;opacity:.45" d="M650 36V216" />
    <path class="edge" d="M90 66H370" marker-end="url(#a1606-arrow)" />
    <path class="edge" d="M370 98H90" marker-end="url(#a1606-arrow)" />
    <path class="edge" d="M90 130H650" marker-end="url(#a1606-arrow)" />
    <path class="edge" d="M650 162H90" marker-end="url(#a1606-arrow)" />
    <path class="edge" d="M90 194H370" marker-end="url(#a1606-arrow)" />
    <text class="edge-label" x="230" y="58">1 GET shop:product:42</text>
    <text class="edge-label" x="230" y="90">2 hit: value, miss: nil</text>
    <text class="edge-label" x="510" y="122">3 miss only: SELECT</text>
    <text class="edge-label" x="510" y="154">4 row</text>
    <text class="edge-label" x="230" y="186">5 SET ... EX 300</text>
  </svg>
  <figcaption>A hit costs one round trip to the cache; a miss costs the database read and one more write</figcaption>
</figure>

```python
import json
import random

import redis

PRODUCT_TTL = 300


def get_product(product_id, load_from_db):
    key = f"shop:product:{product_id}"
    try:
        cached = cache.get(key)
        if cached is not None:
            return json.loads(cached)
    except redis.RedisError:
        pass
    product = load_from_db(product_id)
    try:
        cache.set(key, json.dumps(product), ex=PRODUCT_TTL + random.randint(0, 60))
    except redis.RedisError:
        pass
    return product
```

Two details make this safe. Every cache call is wrapped, so that a cache that is down, slow or mid-failover turns into a database read instead of an error page. And the `SET` carries a TTL with a random extra of up to a minute, so that a thousand keys loaded together do not all expire in the same second.

Strengths: only data that is asked for gets cached, and an empty cache after a node loss just means slower requests. Weaknesses: the first request after a miss pays three trips, and the copy can be stale until the TTL ends or the key is removed.

## Keeping it fresh

| Pattern | On a database write | Cost | Use it when |
|---|---|---|---|
| **TTL only** | nothing; the copy expires | none | a little staleness is fine (catalog pages, counters for dashboards) |
| **Invalidate** | write the database, then `DEL` the key; the next read refills it | an extra miss | the usual choice for data a user just changed |
| **Write-through** | write the database, then `SET` the new value in the cache | two writes per update, and keys that nobody reads | the data is read soon and often after a change |
| **Write-through plus TTL** | same, with an expiry on each write | as above, bounded | the common combination: fresh data, and rarely read keys go away |

```python
def save_product(product_id, fields, write_to_db):
    write_to_db(product_id, fields)
    try:
        cache.delete(f"shop:product:{product_id}")
    except redis.RedisError:
        pass
```

Order matters: **database first, cache second**. If the cache step fails, the TTL is the safety net that ends the stale copy. Write-through has one more weakness: a new empty node misses the data until it is written again, so combine it with cache-aside reads.

Things that do not belong in a cache: reads that must see their own write inside a transaction, and anything that needs strong consistency. The cache can also lie for a moment after a replica read.

## Habits that keep the node healthy

- **Name keys with a prefix and a version**: `shop:product:v2:42`. A new prefix is a clean way to retire a bad format without flushing the cache.
- **Use `SCAN`, not `KEYS`**, and `SSCAN` instead of `SMEMBERS` on big sets: the engine is single-threaded and one slow command stalls every client.
- **Expect a stampede.** When a hot key expires, hundreds of requests can miss together and hit the database. Jittered TTLs help; for the hottest keys let only one request refill the value, using `SET key value NX EX 10` as a short lock while the others briefly wait or serve the old copy.
- **Avoid giant values and long Lua scripts.** Keep values small, and declare every key a script touches so it stays in one slot.
- **Watch hit rate, not just hits.** A cache with a falling hit rate and rising `Evictions` is too small or has the wrong TTLs (see the memory module).

> **Key idea:** build one shared client with short timeouts, backoff retries and TLS; read cache-aside with a jittered TTL, write the database first and then delete or update the key, and make every cache call fail soft.
