---
title: "Semisync & workers"
order: 7
level: replication
summary: "Two ways to change MySQL's replication trade-offs: semisynchronous commits that wait for a replica to receive the change, and multi-threaded appliers; with the PostgreSQL equivalents."
topics: ["semisynchronous", "rpl_semi_sync_source_timeout", "replica_parallel_workers", "LOGICAL_CLOCK"]
takeaways:
  - "Semisync makes a commit wait until one replica has received the change, not applied it, so a confirmed commit lives on two servers."
  - "After `rpl_semi_sync_source_timeout` (10000 ms) the source silently falls back to asynchronous and `Rpl_semi_sync_source_status` goes `OFF`."
  - "Install `rpl_semi_sync_source` and `rpl_semi_sync_replica`, enable both sides, then restart the replica's I/O thread."
  - "`replica_parallel_workers` is 4 by default, and `replica_preserve_commit_order` keeps the replica's commit order equal to the source's."
  - "PostgreSQL physical replay is single-threaded; the parallel apply setting is for logical subscriptions."
---

## Semisynchronous replication

Asynchronous replication can lose the last commits when the source dies. **Semisynchronous** replication closes most of that gap: the source holds each commit until at least one replica confirms that it has **received and logged** the events. It does not wait for the replica to apply them. If the source dies after the confirmation, the change exists in a relay log on another server.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 150" role="img" aria-label="Semisynchronous commit. The source flushes the transaction to its binary log, sends it to the replica, which writes it to its relay log and sends an acknowledgement. Meanwhile the source waits. After the acknowledgement the source commits in InnoDB and only then replies OK to the client.">
    <defs><marker id="a1507-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="150" height="44" rx="8" /><text x="75" y="22">binlog flush</text></g>
    <g class="node node--call"><rect x="198" y="0" width="150" height="44" rx="8" /><text x="273" y="22">wait for ack</text></g>
    <g class="node node--proc"><rect x="396" y="0" width="150" height="44" rx="8" /><text x="471" y="22">InnoDB commit</text></g>
    <g class="node node--ok"><rect x="594" y="0" width="150" height="44" rx="8" /><text x="669" y="22">OK to client</text></g>
    <g class="node node--ok"><rect x="50" y="100" width="240" height="44" rx="8" /><text x="170" y="122">replica: relay log</text></g>
    <path class="edge" d="M150 22H188" marker-end="url(#a1507-arrow)" />
    <path class="edge" d="M348 22H386" marker-end="url(#a1507-arrow)" />
    <path class="edge" d="M546 22H584" marker-end="url(#a1507-arrow)" />
    <path class="edge" d="M75 44V90" marker-end="url(#a1507-arrow)" />
    <path class="edge" d="M250 100V54" marker-end="url(#a1507-arrow)" />
    <text class="edge-label" x="85" y="74" style="text-anchor:start">send</text>
    <text class="edge-label" x="260" y="82" style="text-anchor:start">ack</text>
  </svg>
  <figcaption>With the default wait point (AFTER_SYNC) no session can see the transaction until a replica has it</figcaption>
</figure>

The feature is a pair of plugins, one for the source and one for each replica, off until you load and enable them. Replication must already work, and they work only on the default channel.

```
mysql> INSTALL PLUGIN rpl_semi_sync_source SONAME 'semisync_source.so';
mysql> SET GLOBAL rpl_semi_sync_source_enabled = 1;
```

```
mysql> SET GLOBAL super_read_only = OFF;
mysql> INSTALL PLUGIN rpl_semi_sync_replica SONAME 'semisync_replica.so';
mysql> SET GLOBAL rpl_semi_sync_replica_enabled = 1;
mysql> SET GLOBAL super_read_only = ON;
mysql> STOP REPLICA IO_THREAD;
mysql> START REPLICA IO_THREAD;
```

The I/O thread must reconnect to announce that it is semisynchronous. Check both sides:

```
mysql> SELECT PLUGIN_NAME, PLUGIN_STATUS FROM INFORMATION_SCHEMA.PLUGINS WHERE PLUGIN_NAME LIKE '%semi%';
+----------------------+---------------+
| PLUGIN_NAME          | PLUGIN_STATUS |
+----------------------+---------------+
| rpl_semi_sync_source | ACTIVE        |
+----------------------+---------------+
mysql> SHOW STATUS WHERE Variable_name IN ('Rpl_semi_sync_source_status','Rpl_semi_sync_source_clients','Rpl_semi_sync_source_yes_tx','Rpl_semi_sync_source_no_tx');
+------------------------------+-------+
| Variable_name                | Value |
+------------------------------+-------+
| Rpl_semi_sync_source_clients | 1     |
| Rpl_semi_sync_source_no_tx   | 0     |
| Rpl_semi_sync_source_status  | ON    |
| Rpl_semi_sync_source_yes_tx  | 1     |
+------------------------------+-------+
```

To keep it across restarts, load the plugins from the option file and set the variables there. This pair of files passed `mysqld --validate-config`:

```
[mysqld]
plugin-load-add = semisync_source.so
rpl-semi-sync-source-enabled = ON
rpl-semi-sync-source-timeout = 5000
```

```
[mysqld]
plugin-load-add = semisync_replica.so
rpl-semi-sync-replica-enabled = ON
```

| Variable (source) | Default | Meaning |
|---|---|---|
| `rpl_semi_sync_source_timeout` | `10000` ms | how long a commit waits for an acknowledgement before giving up |
| `rpl_semi_sync_source_wait_for_replica_count` | `1` | how many replicas must acknowledge |
| `rpl_semi_sync_source_wait_no_replica` | `ON` | keep waiting until the timeout even if no semisync replica is connected |
| `rpl_semi_sync_source_wait_point` | `AFTER_SYNC` | wait after the log flush and before the engine commit, so nobody sees an unconfirmed commit |

### The silent fallback

Semisync is a promise with an escape hatch. Stop the replica's I/O thread and commit with the timeout lowered to 3 seconds:

```
mysql> SELECT NOW(6) AS t0;
+----------------------------+
| t0                         |
+----------------------------+
| 2026-12-23 13:28:26.128787 |
+----------------------------+
mysql> INSERT INTO shop.audit_log (note) VALUES ("semi 2");
mysql> SELECT NOW(6) AS t1;
+----------------------------+
| t1                         |
+----------------------------+
| 2026-12-23 13:28:29.129665 |
+----------------------------+
```

The insert took three seconds, succeeded, and the source dropped to asynchronous mode:

```
+------------------------------+-------+
| Variable_name                | Value |
+------------------------------+-------+
| Rpl_semi_sync_source_clients | 0     |
| Rpl_semi_sync_source_no_tx   | 1     |
| Rpl_semi_sync_source_status  | OFF   |
| Rpl_semi_sync_source_yes_tx  | 1     |
+------------------------------+-------+
```

Nothing is reported to the client. When the replica returns, the source switches `Rpl_semi_sync_source_status` back to `ON` by itself. So the guarantee holds only while the status is `ON`: alert on `Rpl_semi_sync_source_status = OFF` and on `Rpl_semi_sync_source_clients` dropping below the number of replicas. The documentation adds a rule for failover: a source that was semisynchronous and crashed may hold commits that no replica acknowledged, so do not put it back as a source; rebuild it (the High availability section covers the switch).

Compared with PostgreSQL's `synchronous_standby_names` (see Slots & sync): PostgreSQL blocks the writes until a standby answers, and you decide to give up; MySQL gives up on its own after the timeout.

| | PostgreSQL | MySQL semisync |
|---|---|---|
| waits for | write, flush or replay on the standby, by setting | receipt and log write on the replica |
| when no standby answers | writes hang until you intervene | falls back to asynchronous after the timeout |
| choose which replicas count | names, `FIRST`/`ANY` | any replicas, a count |
| per transaction | `SET LOCAL synchronous_commit` | no |

## Parallel appliers

A busy source commits many transactions at once on many connections. A replica that applied them with a single thread would fall behind. MySQL's replica therefore has a coordinator thread that reads the relay log and hands whole transactions to **worker** threads.

```
mysql> SELECT @@replica_parallel_workers, @@replica_parallel_type, @@replica_preserve_commit_order;
+----------------------------+-------------------------+---------------------------------+
| @@replica_parallel_workers | @@replica_parallel_type | @@replica_preserve_commit_order |
+----------------------------+-------------------------+---------------------------------+
|                          4 | LOGICAL_CLOCK           |                               1 |
+----------------------------+-------------------------+---------------------------------+
```

| Setting | Default | Meaning |
|---|---|---|
| `replica_parallel_workers` | `4` | number of applier threads; `0` means single-threaded applying |
| `replica_parallel_type` | `LOGICAL_CLOCK` | transactions that committed together on the source may run together; the alternative `DATABASE` parallelizes by schema |
| `replica_preserve_commit_order` | `ON` | the workers commit in the source's order, so the replica never shows a state the source never had |
| `replica_pending_jobs_size_max` | 128 MB | memory for queued events; a transaction larger than this waits for empty queues |

Each worker has a row in the Performance Schema:

```
mysql> SELECT WORKER_ID, SERVICE_STATE, LAST_APPLIED_TRANSACTION, LAST_ERROR_NUMBER
    ->   FROM performance_schema.replication_applier_status_by_worker;
+-----------+---------------+--------------------------+-------------------+
| WORKER_ID | SERVICE_STATE | LAST_APPLIED_TRANSACTION | LAST_ERROR_NUMBER |
+-----------+---------------+--------------------------+-------------------+
|         1 | ON            |                          |                 0 |
|         2 | ON            |                          |                 0 |
|         3 | ON            |                          |                 0 |
|         4 | ON            |                          |                 0 |
+-----------+---------------+--------------------------+-------------------+
```

More workers help when the source runs many concurrent writers. They do not help a single connection that writes one big transaction at a time, because one transaction is applied by one worker. If many workers sit idle while the replica lags, look at the source's concurrency, not the setting.

PostgreSQL differs:

| | PostgreSQL | MySQL |
|---|---|---|
| physical copy | one startup process replays the WAL; `recovery_prefetch` (default `try`) reads ahead to hide disk waits | not applicable |
| logical copy | one apply worker per subscription; large in-progress transactions can use parallel apply workers (`streaming = parallel`, `max_parallel_apply_workers_per_subscription` is 2) | `replica_parallel_workers` |

A standby's replay speed therefore follows one CPU and its disk: the standby needs storage as fast as the primary's and, for write-heavy systems, a fast core.

> **Key idea:** semisync makes a commit wait for one replica to receive it, but only while the plugin reports `ON`, because after the timeout it quietly turns asynchronous; and a replica applies in parallel only as far as the source's own concurrency, with its default four workers and commit order preserved.
