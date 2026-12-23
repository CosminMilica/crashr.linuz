---
title: "Connections"
order: 5
level: tuning
summary: "Why more connections are not faster, how to size max_connections, what PgBouncer's pool modes and limits do, MySQL's thread cache, and how parallel query uses extra workers."
topics: ["max_connections", "PgBouncer", "thread_cache_size", "parallel query"]
takeaways:
  - "Throughput peaked at 32 clients on 14 CPUs (33,682 tps); at 512 clients it fell to 15,869 tps and latency rose from 0.95 to 32 ms."
  - "Opening a connection per transaction cut a select-only test from 104,451 tps to 2,112 tps, which is why pools exist."
  - "A server that hits `max_connections` answers `sorry, too many clients already` (PostgreSQL) or `ERROR 1040` (MySQL)."
  - "PgBouncer's `transaction` mode returns the server connection after each transaction, but breaks `SET`, `LISTEN` and session advisory locks."
  - "Parallel query used 2 workers by default and cut a 4,000,000-row aggregate from about 600 ms to 273 ms, at the price of extra processes and `work_mem` each."
---

## A connection is a process

In PostgreSQL every connection is a separate server process. In MySQL every connection is a thread (the default `one-thread-per-connection` handling). Either way, a connection costs memory and a slot in the scheduler even when idle, and when many of them are active at once they compete for CPUs, locks and the cache. More connections raise the number of things in flight, not the number of things the hardware can finish.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 194" role="img" aria-label="Without a pooler, 500 application connections go straight to the database, which has 14 CPUs. With a pooler, the same 500 client connections end at the pooler, which keeps about 20 server connections open to the database.">
    <defs><marker id="a1305-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="190" height="40" rx="8" /><text x="95" y="20">app: 500 conns</text></g>
    <g class="node node--call"><rect x="400" y="0" width="340" height="40" rx="8" /><text x="570" y="20">database: 500 backends</text></g>
    <path class="edge" d="M190 20H398" marker-end="url(#a1305-head)" />
    <text class="edge-label" x="294" y="12">500 connections</text>
    <g class="node node--proc"><rect x="0" y="110" width="190" height="40" rx="8" /><text x="95" y="130">app: 500 conns</text></g>
    <g class="node node--ok"><rect x="270" y="110" width="170" height="40" rx="8" /><text x="355" y="130">pooler</text></g>
    <g class="node node--ok"><rect x="520" y="110" width="220" height="40" rx="8" /><text x="630" y="130">database: 20</text></g>
    <path class="edge" d="M190 130H268" marker-end="url(#a1305-head)" />
    <path class="edge" d="M440 130H518" marker-end="url(#a1305-head)" />
    <text class="edge-label" x="229" y="172">500</text>
    <text class="edge-label" x="479" y="172">20 server connections</text>
  </svg>
  <figcaption>A pooler accepts many cheap client connections and shares a few expensive server connections between them</figcaption>
</figure>

### What the lab measured

The lab server had 14 CPUs. `pgbench` (the default write transaction, scale 10, 15 s) with the number of clients stepped up, `max_connections = 1100`:

| Clients | tps | average latency |
|---|---|---|
| 8 | 15,607 | 0.51 ms |
| 32 | 33,682 | 0.95 ms |
| 128 | 27,147 | 4.7 ms |
| 512 | 15,869 | 32 ms |

Throughput climbs until the CPUs are busy, then falls, and the latency of every statement grows because requests queue. 512 clients did less work than 32, and each one waited 30 times longer. The best number of active connections is a small multiple of the cores (here between 8 and 128), and it depends on how much the transactions wait on I/O. Find it with a test like this one; do not guess it.

Connecting is also expensive. The read-only test (`-S`, 8 clients, 10 s) once with persistent connections and once with `-C`, which opens a new connection for every transaction:

```
$ pgbench -U postgres -S -c 8 -j 4 -T 10 postgres      # tps = 104450.66, latency 0.077 ms
$ pgbench -U postgres -S -C -c 8 -j 4 -T 10 postgres   # tps = 2112.21 (including reconnection times), latency 3.788 ms
```

Fifty times fewer transactions, because each one paid for a connection and a backend start. Applications that connect for every request, such as old scripts or serverless functions, have this cost without knowing it.

## max_connections

| | PostgreSQL | MySQL |
|---|---|---|
| setting | `max_connections` | `max_connections` |
| default | 100 | 151 |
| reserved | `superuser_reserved_connections` (3) | one extra connection for an account with `CONNECTION_ADMIN` or `SUPER` |
| change | restart | `SET GLOBAL`, no restart |
| error when full | `FATAL: sorry, too many clients already` | `ERROR 1040 (HY000): Too many connections` |
| see usage | `SELECT count(*) FROM pg_stat_activity;` | `SHOW GLOBAL STATUS LIKE 'Max_used_connections';` |

Both errors came from the lab: `pgbench -c 120` against a default PostgreSQL printed `pgbench: error: connection to server on socket ... failed: FATAL:  sorry, too many clients already`, and a MySQL server set to `max_connections = 2` answered a third client with `ERROR 1040 (HY000): Too many connections`.

Raising the limit is the common first reaction and the wrong one. Each allowed connection can use memory (the previous lesson's `work_mem` times nodes), so a higher limit also raises the worst case. Treat the limit as protection against a flood, set it to the number of connections you really need plus some room for admin and monitoring, and put a pool in front when applications need more. The PostgreSQL manual says the same: where memory is tight, reduce `max_connections` and use external connection pooling.

## PgBouncer

PgBouncer is the usual pooler for PostgreSQL: a small proxy that speaks the PostgreSQL protocol, takes many client connections and reuses a few server connections. It needs about 2 kB per client connection, can be reconfigured online and restarted without dropping clients. It has three pool modes, and the choice decides what your application may do:

| `pool_mode` | The server connection is given back | Breaks |
|---|---|---|
| `session` (default) | when the client disconnects | nothing; it only saves connection setup |
| `transaction` | when the transaction ends | `SET` and `RESET`, `LISTEN`, `WITH HOLD` cursors, `PREPARE`, session advisory locks, `PRESERVE ROWS` temp tables, `LOAD` |
| `statement` | after each statement | everything that needs more than one statement in a transaction |

`transaction` mode is what multiplies capacity, and it works only if the application cooperates. Protocol-level prepared statements, which most drivers use, work when you set `max_prepared_statements` to a non-zero value. `SET` does not: use `SET LOCAL` inside the transaction, or set the value on the role as in the Reload or restart lesson. The documented list of features per mode is on PgBouncer's features page; read it before choosing `transaction` for an application you do not own.

A small configuration (not run in the lab, built from the PgBouncer documentation):

```
[databases]
shop = host=10.0.1.20 port=5432 dbname=shop

[pgbouncer]
listen_addr = 10.0.1.30
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 20
reserve_pool_size = 5
max_prepared_statements = 100
admin_users = pgbouncer_admin
```

```
"shop_app" "SCRAM-SHA-256$4096:...:...:..."
```

| Setting | Default | What it does |
|---|---|---|
| `max_client_conn` | 100 | how many client connections it accepts; raise the file descriptor limit with it |
| `default_pool_size` | 20 | server connections per user and database pair |
| `min_pool_size` | 0 | keeps this many connections warm |
| `reserve_pool_size`, `reserve_pool_timeout` | 0, 5 s | extra connections for a pool whose clients waited too long |
| `max_db_connections` | 0 (no limit) | a cap on server connections per database, across users |
| `query_wait_timeout` | 120 s | a client queued longer than this is disconnected |
| `server_reset_query` | `DISCARD ALL` | cleans the session when a connection is returned (not used in `transaction` mode) |
| `auth_type` | `md5` | set `scram-sha-256` to match the server (the Users & access section) |

The size of the pool is arithmetic. A pool exists for each (database, user) pair, so the servers see up to `default_pool_size` times the number of pairs, plus the reserve. That number, plus what other clients use directly (admin, replication, monitoring), must stay below the server's `max_connections`. With 20 as the default pool size, one database and two users, that is 40, far below 500 clients.

Watch the pooler through its console database (`pgbouncer`), as an `admin_users` or `stats_users` account:

```
SHOW POOLS;
```

| Column | Meaning |
|---|---|
| `cl_active`, `cl_waiting` | clients linked to a server connection, and clients that sent a query and wait for one |
| `sv_active`, `sv_idle` | server connections in use and ready |
| `maxwait` | seconds the oldest waiting client has waited; if it grows, the pool is too small or the queries too slow |

Alert on `cl_waiting` above 0 for more than a short time. Other console commands: `SHOW STATS`, `RELOAD` (apply a changed `pgbouncer.ini` online), `PAUSE` and `RESUME` (hold clients while you restart the database).

> **Note:** A pooler hides who connected. Server-side views (`pg_stat_activity`, the log's `%u`) show the pooler's user, and per-client `pg_hba.conf` rules see the pooler's address. Make the pooler authenticate clients itself, and give each application its own pooler user so you can still tell them apart.

## MySQL: the thread cache and proxies

MySQL creates a thread for each connection, and `thread_cache_size` keeps finished threads for reuse. The server decides its own value by default (`-1`, which was 9 on the lab server). The check is the difference between connections and threads created. The lab opened 1,000 short connections in a row:

| `thread_cache_size` | `Threads_created` before | after |
|---|---|---|
| 0 | 9 | 1,010 |
| 9 | 1,011 | 1,011 |

With no cache every connection built a thread (1,001 new ones). With the cache none were needed. A server that takes hundreds of new connections per second should have a cache large enough that `Threads_created` almost stops growing.

Pooling for MySQL is done in the application's own pool, or in a proxy such as MySQL Router or ProxySQL, which can also route reads to replicas (the Replication and High availability sections). The community server has no built-in thread pool: the thread pool plugin belongs to MySQL Enterprise Edition.

## Parallel query

One query can use several worker processes (PostgreSQL) so a big scan or aggregate finishes sooner. It is meant for reports and large scans on a few sessions, not for OLTP with thousands of short queries.

| Setting | Default | Meaning |
|---|---|---|
| `max_parallel_workers_per_gather` | 2 | workers one query node may start; 0 turns parallel query off |
| `max_parallel_workers` | 8 | all parallel workers in the server at once |
| `max_worker_processes` | 8 | every background worker (parallel ones, logical replication and extensions); restart |
| `min_parallel_table_scan_size` | 8 MB | smaller tables are not scanned in parallel |
| `max_parallel_maintenance_workers` | 2 | workers for `CREATE INDEX` and similar |

On the 4,000,000-row `pgbench_accounts` the lab ran `SELECT bid, count(*), avg(abalance) FROM pgbench_accounts GROUP BY bid`:

| `max_parallel_workers_per_gather` | Plan | Time |
|---|---|---|
| 0 | `HashAggregate` over `Seq Scan` | 646 ms and 580 ms |
| 2 (default) | `Gather Merge`, `Workers Planned: 2`, `Workers Launched: 2` | 274 ms and 273 ms |
| 6 allowed | `Workers Planned: 4`, `Workers Launched: 4` | 164 ms |

The planner decided on 4 workers although 6 were allowed, because it picks the number from the table size. Check `Workers Launched` next to `Workers Planned` in `EXPLAIN ANALYZE`: if fewer start, the server ran out of `max_parallel_workers`.

The costs are real. Each worker is a process and applies `work_mem` for itself, so a parallel query with 4 workers can use five times the memory, and a server full of busy parallel queries runs out of workers and CPU for everyone else. Keep the default for mixed workloads, and raise it only for a reporting role (`ALTER ROLE shop_report SET max_parallel_workers_per_gather = 4;`).

MySQL has no parallel execution of ordinary `SELECT` statements. InnoDB can read a clustered index in parallel (`innodb_parallel_read_threads`, a session variable that defaults to the number of logical processors divided by 8, at least 4), which helps `CHECK TABLE` and some scans of the primary key, but not secondary index scans.

> **Key idea:** A server does its best work with a small number of active connections: cap `max_connections`, let a pooler absorb the rest, and use parallel workers only where a few big queries run alone.
