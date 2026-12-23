---
title: "Replica lag"
order: 8
level: replication
summary: "Measure how far a replica is behind in PostgreSQL and MySQL, a heartbeat that works in both, the usual causes and fixes, recovery conflicts, delayed replicas, a failed apply, and the alerts worth having."
topics: ["replay_lag", "Seconds_Behind_Source", "hot_standby_feedback", "heartbeat"]
takeaways:
  - "Lag has three places: sent, received and applied; `replay_lag` and `Executed_Gtid_Set` measure the last one."
  - "`Seconds_Behind_Source` is `NULL` when the SQL thread is stopped, so alert on the thread state and not on a number alone."
  - "A heartbeat row written every second on the primary and read on the replica gives lag in seconds in both engines."
  - "A long query on a PostgreSQL standby makes replay wait for `max_standby_streaming_delay` (30 s) and is then cancelled."
  - "A replica that fails with error 1062 stops applying; fix the row, then `START REPLICA SQL_THREAD` retries the same transaction."
---

## Where a replica is behind

A change passes three points on its way. It is **sent** by the primary, **received** and stored by the replica, and **applied** so that queries see it. Lag can sit between any two of them, and the fix depends on which.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 200" role="img" aria-label="Three points: sent by the primary, received by the replica, applied by the replica. Under them the PostgreSQL measures sent_lsn, write_lag and flush_lag, replay_lag; and the MySQL measures the source gtid_executed, Retrieved_Gtid_Set, Executed_Gtid_Set.">
    <defs><marker id="a1508-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="200" height="44" rx="8" /><text x="100" y="22">sent</text></g>
    <g class="node node--ok"><rect x="260" y="0" width="200" height="44" rx="8" /><text x="360" y="22">received</text></g>
    <g class="node node--ok"><rect x="520" y="0" width="200" height="44" rx="8" /><text x="620" y="22">applied</text></g>
    <path class="edge" d="M200 22H250" marker-end="url(#a1508-arrow)" />
    <path class="edge" d="M460 22H510" marker-end="url(#a1508-arrow)" />
    <text class="edge-label" x="0" y="72" style="text-anchor:start">PostgreSQL</text>
    <g class="node node--muted"><rect x="0" y="80" width="200" height="40" rx="8" /><text x="100" y="100">sent_lsn</text></g>
    <g class="node node--muted"><rect x="260" y="80" width="200" height="40" rx="8" /><text x="360" y="100">write_lag, flush_lag</text></g>
    <g class="node node--muted"><rect x="520" y="80" width="200" height="40" rx="8" /><text x="620" y="100">replay_lag</text></g>
    <text class="edge-label" x="0" y="144" style="text-anchor:start">MySQL</text>
    <g class="node node--muted"><rect x="0" y="152" width="200" height="40" rx="8" /><text x="100" y="172">source gtid_executed</text></g>
    <g class="node node--muted"><rect x="260" y="152" width="200" height="40" rx="8" /><text x="360" y="172">Retrieved_Gtid_Set</text></g>
    <g class="node node--muted"><rect x="520" y="152" width="200" height="40" rx="8" /><text x="620" y="172">Executed_Gtid_Set</text></g>
  </svg>
  <figcaption>Received but not applied means a slow or blocked apply; not received means the network, the link or the primary</figcaption>
</figure>

## PostgreSQL

On the primary, `pg_stat_replication` has the positions (from the Streaming standby lesson) and three time lags, measured as how long ago the standby's progress matched the primary's. Pause replay on the standby, write 200000 rows on the primary, and look:

```
postgres=# SELECT pg_wal_replay_pause();
```

```
postgres=# SELECT application_name, state, pg_wal_lsn_diff(sent_lsn, replay_lsn) AS replay_lag_bytes,
postgres-#        write_lag, flush_lag, replay_lag
postgres-#   FROM pg_stat_replication;
 application_name |   state   | replay_lag_bytes |    write_lag    |    flush_lag    |   replay_lag    
------------------+-----------+------------------+-----------------+-----------------+-----------------
 standby1         | streaming |         16099288 | 00:00:00.000252 | 00:00:00.000253 | 00:00:03.190918
(1 row)
```

The standby received everything (small `write_lag` and `flush_lag`) and applied nothing (16 MB behind). From the standby:

```
postgres=# SELECT pg_last_wal_receive_lsn() AS receive, pg_last_wal_replay_lsn() AS replay,
postgres-#        pg_get_wal_replay_pause_state() AS pause_state,
postgres-#        now() - pg_last_xact_replay_timestamp() AS replay_delay;
  receive   |   replay   | pause_state |  replay_delay  
------------+------------+-------------+----------------
 0/03F80C08 | 0/03026430 | paused      | 00:00:28.82704
(1 row)
```

```
shop=# SELECT count(*) FROM audit_log;
 count 
-------
     3
(1 row)
```

That is a stale read: 200000 rows exist on the primary. After `pg_wal_replay_resume()` the byte lag drops to `0` within seconds.

| Measure | Where | Notes |
|---|---|---|
| `pg_wal_lsn_diff(sent_lsn, replay_lsn)` | primary | bytes not yet applied; independent of traffic |
| `write_lag`, `flush_lag`, `replay_lag` | primary | time estimates; they show `NULL` after the standby has been idle and caught up for a while |
| `now() - pg_last_xact_replay_timestamp()` | standby | time since the last replayed commit; it grows on an idle primary, so it is only meaningful while writes flow |
| `pg_stat_wal_receiver` | standby | whether the link is up |

## MySQL

`SHOW REPLICA STATUS` has `Seconds_Behind_Source`: the difference between the replica's clock and the source timestamp of the event being applied, `0` when nothing is being applied. It is a rough guide: it is `NULL` when the SQL side is stopped, it jumps with big transactions, and over a slow network it can show `0` while the receiver is behind. The GTID sets are exact. Stop the applier, write on the source, then compare:

```
mysql> STOP REPLICA SQL_THREAD;
mysql> SHOW REPLICA STATUS\G
           Replica_IO_Running: Yes
          Replica_SQL_Running: No
        Seconds_Behind_Source: NULL
           Retrieved_Gtid_Set: 5f364a3c-fed4-11f1-873a-16aae45fd6b8:23-26
            Executed_Gtid_Set: 5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-24,
```

```
mysql> SELECT GTID_SUBTRACT(RECEIVED_TRANSACTION_SET, @@global.gtid_executed) AS pending
    ->   FROM performance_schema.replication_connection_status;
+--------------------------------------------+
| pending                                    |
+--------------------------------------------+
| 5f364a3c-fed4-11f1-873a-16aae45fd6b8:25-26 |
+--------------------------------------------+
```

The replica has two transactions in its relay log that it has not applied. The Performance Schema tables `replication_connection_status` (receiver), `replication_applier_status` and `replication_applier_status_by_worker` (appliers) give the same facts as queries, which is what a monitoring tool reads.

### A heartbeat

For a number that means the same in both engines, write the time on the primary once a second from a scheduled job, and read it on the replica. The lag is the age of what the replica sees, so it never exceeds the real lag by more than the interval:

```
shop=# CREATE TABLE heartbeat (id int PRIMARY KEY, ts timestamptz NOT NULL);
shop=# INSERT INTO heartbeat VALUES (1, now()) ON CONFLICT (id) DO UPDATE SET ts = excluded.ts;
shop=# SELECT now() - ts AS heartbeat_lag FROM heartbeat WHERE id = 1;
```

```
mysql> CREATE TABLE shop.heartbeat (id INT PRIMARY KEY, ts DATETIME(6) NOT NULL);
mysql> INSERT INTO shop.heartbeat VALUES (1, NOW(6)) ON DUPLICATE KEY UPDATE ts = VALUES(ts);
mysql> SELECT TIMESTAMPDIFF(MICROSECOND, ts, NOW(6)) / 1000000 AS heartbeat_lag_s FROM shop.heartbeat WHERE id = 1;
+-----------------+
| heartbeat_lag_s |
+-----------------+
|          2.0699 |
+-----------------+
```

(That reading was taken two seconds after the one write; with the job running it stays near the real lag.) Both servers' clocks must agree, so keep time synchronised on all of them.

## Why replicas fall behind

| Cause | You see | Fix |
|---|---|---|
| one huge transaction (bulk `UPDATE`, big delete) | lag jumps, then falls; in MySQL applied as one unit | batch the change into smaller transactions (see [Long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %})) |
| single-threaded replay (PostgreSQL) or too little concurrency (MySQL) | received is current, applied is not, the replica's CPU or disk is busy | faster storage and CPU on the replica; MySQL: workers (see Semisync & workers) |
| replica weaker than the primary, or busy with reports | high I/O wait on the replica | same hardware class; move reports to their own replica |
| MySQL row-based apply without a usable index | each row event searches the table; a big update on a table with no key takes very long | give every table a primary key |
| a long query on a PostgreSQL standby | replay waits, then the query is cancelled (below) | see below |
| network | `write_lag` high, or not received | bandwidth and latency; compression or a nearer replica |
| a stopped or failed apply | `Replica_SQL_Running: No`, `NULL` lag | read the error (below) |

When a row event updates or deletes a row, the MySQL replica must find it: with a primary key that is an index lookup; with no index it falls back to a hash-based scan of the table, which is far slower. The `sql_require_primary_key` setting from the Configuration section refuses keyless tables for exactly this reason.

### Recovery conflicts on a standby

A standby applies the primary's vacuum cleanup. If a query on the standby still needs rows that cleanup has removed, replay and the query conflict. Replay waits up to `max_standby_streaming_delay` (30 s by default), then the query is cancelled. With the delay at 2 s, a long read and a `DELETE` plus `VACUUM` on the primary:

```
postgres=# SELECT count(*), pg_sleep(20) FROM audit_log;
ERROR:  canceling statement due to conflict with recovery
DETAIL:  User query might have needed to see row versions that must be removed.
```

```
postgres=# SELECT datname, confl_snapshot, confl_lock, confl_bufferpin FROM pg_stat_database_conflicts WHERE datname = 'shop';
 datname | confl_snapshot | confl_lock | confl_bufferpin 
---------+----------------+------------+-----------------
 shop    |              1 |          0 |               0 
(1 row)
```

| Setting (standby) | Effect | Trade-off |
|---|---|---|
| `max_standby_streaming_delay` | longer: queries survive, replay waits (more lag); `-1` waits forever | lag against cancelled reports |
| `hot_standby_feedback = on` | the standby tells the primary which rows it still needs, so vacuum keeps them | no cancellations, but dead rows pile up on the **primary** while a long query runs |

A dedicated reporting standby with a long delay, and a read-scaling standby with the default, is a common split.

## Lag on purpose

A replica that applies after a delay is a safety net against a bad deploy or a dropped table: you have minutes to stop it before the damage arrives. PostgreSQL: `recovery_min_apply_delay = '20s'` on the standby (reloaded without a restart). MySQL: `CHANGE REPLICATION SOURCE TO SOURCE_DELAY = 20` while the replica is stopped.

```
mysql> SHOW REPLICA STATUS\G
        Seconds_Behind_Source: 5
                    SQL_Delay: 20
          SQL_Remaining_Delay: 16
    Replica_SQL_Running_State: Waiting until SOURCE_DELAY seconds after source executed event
```

The row written on the source was invisible on the replica for the whole 20 seconds, and then appeared. A delayed copy is not a backup, and it counts as lag in every alert, so keep it out of the normal alert group.

## When the apply stops

Not every failure is slowness. A row that already exists on the replica (here created by hand) makes the apply fail with a duplicate key when the same row arrives from the source:

```
mysql> SHOW REPLICA STATUS\G
           Replica_IO_Running: Yes
          Replica_SQL_Running: No
               Last_SQL_Errno: 1062
        Seconds_Behind_Source: NULL
```

The error text is in the Performance Schema, with the GTID of the transaction that failed:

```
mysql> SELECT WORKER_ID, SERVICE_STATE, LAST_ERROR_NUMBER, LAST_ERROR_MESSAGE
    ->   FROM performance_schema.replication_applier_status_by_worker WHERE LAST_ERROR_NUMBER <> 0\G
         WORKER_ID: 1
     SERVICE_STATE: OFF
 LAST_ERROR_NUMBER: 1062
LAST_ERROR_MESSAGE: Worker 1 failed executing transaction '5f364a3c-fed4-11f1-873a-16aae45fd6b8:27' at source log binlog.000002, end_log_pos 9371; Could not execute Write_rows event on table shop.customers; Duplicate entry '100' for key 'customers.PRIMARY', Error_code: 1062; handler error HA_ERR_FOUND_DUPP_KEY; the event's source log binlog.000002, end_log_pos 9371
```

Work out why the replica differs from the source before you touch anything. Here the stray row is removed (without logging it, so it does not become an errant transaction) and the failed transaction is retried:

```
mysql> SET GLOBAL super_read_only = OFF;
mysql> SET SESSION sql_log_bin = 0;
mysql> DELETE FROM shop.customers WHERE id = 100;
mysql> SET GLOBAL super_read_only = ON;
mysql> START REPLICA SQL_THREAD;
```

The replica then reports `Replica_SQL_Running: Yes`, `Last_SQL_Errno: 0` and `Seconds_Behind_Source: 0`, and the source's row is there. When the data on the replica is right and the transaction should simply be dropped, commit an empty transaction with its GTID on the replica and start again:

```
SET GTID_NEXT='5f364a3c-fed4-11f1-873a-16aae45fd6b8:27';
BEGIN;
COMMIT;
SET GTID_NEXT='AUTOMATIC';
```

Skipping hides a difference between the servers: use it only when you know what differs. Never use `replica_skip_errors` as a habit; it makes the replica ignore a whole class of errors and drift quietly. PostgreSQL has no skip for physical standbys, because they cannot diverge: a standby that fails is rebuilt. Logical subscriptions stop on a conflict, as shown in the Logical replication lesson.

## What to alert on

| Signal | Alert when |
|---|---|
| PostgreSQL: standbys in `pg_stat_replication` | fewer rows than the number of standbys |
| `replay_lag` or bytes behind | above what readers tolerate, for several minutes |
| `pg_replication_slots`: `active`, `wal_status` | an inactive slot, or any status except `reserved` |
| sessions waiting on `SyncRep` | any, if you use synchronous commit |
| MySQL: `Replica_IO_Running`, `Replica_SQL_Running` | either is not `Yes` |
| `Seconds_Behind_Source` or heartbeat lag | above the limit, or `NULL` |
| `Rpl_semi_sync_source_status` | `OFF` while semisync is expected |
| GTID sets | a GTID with the replica's own UUID |

Alert on conditions that need a person, and page only when action is needed now; the Observability course covers how to write such rules ([Alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %})). The Monitoring section shows how the exporters expose these values. Switching to a replica when the primary is gone is the High availability section.

> **Key idea:** measure lag at the point where it sits (received against applied), watch the thread and slot states and not just a number, use a heartbeat for a comparable figure, and treat a stopped apply as a data question that you answer before you skip or restart anything.
