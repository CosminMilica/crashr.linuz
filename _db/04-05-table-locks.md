---
title: "Table locks"
order: 5
level: transactions
summary: "The table-level locks that every statement takes, why an ALTER TABLE queued behind an idle transaction freezes the table for everyone, PostgreSQL lock modes, MySQL metadata locks, and application-level locks."
topics: ["ACCESS EXCLUSIVE", "metadata lock", "lock queue", "advisory lock"]
takeaways:
  - "Every statement takes a table lock first; most are compatible, but `ALTER TABLE` and `DROP` need the table to themselves."
  - "A waiting `ALTER TABLE` blocks every later query on the table, so one idle transaction can freeze a busy table."
  - "In PostgreSQL only `ACCESS EXCLUSIVE` (most `ALTER TABLE` forms, `TRUNCATE`, `VACUUM FULL`) blocks a plain `SELECT`."
  - "MySQL keeps a metadata lock on each table a transaction touched until it ends; DDL then shows `Waiting for table metadata lock`."
  - "Before DDL on a live table set a short `lock_timeout` (PostgreSQL) or `lock_wait_timeout` (MySQL) and retry."
---

## The lock you do not see

Row locks protect rows. Above them sits a second layer: every statement also locks the **table** (PostgreSQL) or its **metadata** (MySQL) so that nobody drops or reshapes the table while the statement is using it. Normally you never notice, because the locks of ordinary reads and writes are compatible with each other. You notice when a schema change arrives.

## PostgreSQL: eight modes, learn four

PostgreSQL has eight table lock modes, named after the operations that use them. The names are historical: a `ROW EXCLUSIVE` lock is a table lock. What matters is who conflicts with whom.

| Taken by | Mode | Waits for (conflicts with) |
|---|---|---|
| `SELECT` | `ACCESS SHARE` | only `ACCESS EXCLUSIVE` |
| `SELECT ... FOR UPDATE` | `ROW SHARE` | `EXCLUSIVE`, `ACCESS EXCLUSIVE` |
| `INSERT`, `UPDATE`, `DELETE` | `ROW EXCLUSIVE` | `SHARE` and stronger |
| `VACUUM`, `ANALYZE`, `CREATE INDEX CONCURRENTLY` | `SHARE UPDATE EXCLUSIVE` | itself and stronger: no two at once, writes continue |
| `CREATE INDEX` (not concurrent) | `SHARE` | all writes wait, reads continue |
| most `ALTER TABLE`, `DROP TABLE`, `TRUNCATE`, `VACUUM FULL`, `REINDEX` | `ACCESS EXCLUSIVE` | everything, including plain `SELECT` |

Three rules of thumb come out of the table:

- Reads and writes never conflict with each other at table level.
- A non-concurrent `CREATE INDEX` stops all writes for as long as it builds.
- Only `ACCESS EXCLUSIVE` stops reads, and it needs the table completely idle for a moment.

Table locks, like row locks, are held until the end of the transaction. You can see them in `pg_locks`, and you can take one by hand with `LOCK TABLE name IN mode MODE` (rare: reach for a row lock first).

## The queue: why a small ALTER freezes a table

Locks are granted in order. If the lock a statement wants conflicts with one that is held, it waits, and **statements that arrive later queue up behind it, even if they would have been compatible with the holder.** That is how a harmless migration turns into an outage.

Three sessions on the shop:

1. **A** opens a transaction, runs `SELECT count(*) FROM orders;` and then does nothing (a forgotten `psql` window, a stuck job). It holds `ACCESS SHARE`.
2. **B** runs `ALTER TABLE orders ADD COLUMN note text;`. It needs `ACCESS EXCLUSIVE`, which conflicts with A's lock, so it waits.
3. **C** runs `SELECT count(*) FROM orders;`. A plain read, compatible with A, but B is first in the queue and C may not pass it.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 150" role="img" aria-label="Lock queue on the orders table. Session A holds an ACCESS SHARE lock and is idle in transaction. Session B runs ALTER TABLE and waits for ACCESS EXCLUSIVE behind A. Session C runs a SELECT and waits behind B. Everything after A is stuck until A commits.">
    <defs><marker id="a0405-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="30" width="190" height="60" rx="8" /><text x="95" y="54">A: idle in txn</text><text x="95" y="76">holds ACCESS SHARE</text></g>
    <g class="node node--call"><rect x="265" y="30" width="190" height="60" rx="8" /><text x="360" y="54">B: ALTER TABLE</text><text x="360" y="76">wants EXCLUSIVE</text></g>
    <g class="node node--proc"><rect x="530" y="30" width="190" height="60" rx="8" /><text x="625" y="54">C: SELECT</text><text x="625" y="76">wants ACCESS SHARE</text></g>
    <path class="edge" d="M265 60H190" marker-end="url(#a0405-arrow)" />
    <text class="edge-label" x="228" y="50">waits on</text>
    <path class="edge" d="M530 60H455" marker-end="url(#a0405-arrow)" />
    <text class="edge-label" x="493" y="50">waits on</text>
    <text class="edge-label" x="360" y="128">C would be compatible with A, but it queues behind B</text>
  </svg>
  <figcaption>One idle reader plus one schema change stops every other query on the table</figcaption>
</figure>

While that is happening, `pg_stat_activity` and `pg_locks` show the picture (A started first, B one second later, C one second after that):

```
 pid |        state        | wait_event_type | wait_event | blocked_by |                  query                   
-----+---------------------+-----------------+------------+------------+------------------------------------------
 552 | active              | Lock            | relation   | {553}      | SELECT count(*) FROM orders;
 553 | active              | Lock            | relation   | {555}      | ALTER TABLE orders ADD COLUMN note text;
 555 | idle in transaction | Client          | ClientRead | {}         | SELECT count(*) FROM orders;

 pid |        mode         | granted 
-----+---------------------+---------
 555 | AccessShareLock     | t
 552 | AccessShareLock     | f
 553 | AccessExclusiveLock | f
```

The plain `SELECT` of session C waited for about 3 seconds even though nobody was writing. The query shown for the idle session is the **last** statement it ran, which is a hint to look at who it is, not what is running. Fix: end the transaction of A (or `SELECT pg_terminate_backend(555)`), and B and C continue at once.

## MySQL: metadata locks

MySQL's table-level protection is the **metadata lock** (MDL). Every statement takes an MDL on each table it uses, and, important, **a transaction keeps its metadata locks until it ends**, also for plain `SELECT`s. DDL needs an exclusive MDL, so it waits for every transaction that has touched the table, and then queues everyone behind it, exactly as in PostgreSQL. Same experiment, MySQL:

```
mysql> SELECT id, command, time, state, LEFT(info, 45) AS info FROM information_schema.processlist WHERE db = 'shop' ORDER BY id;
+----+---------+------+---------------------------------+-----------------------------------------------+
| id | command | time | state                           | info                                          |
+----+---------+------+---------------------------------+-----------------------------------------------+
| 61 | Sleep   |    3 |                                 | NULL                                          |
| 63 | Query   |    2 | Waiting for table metadata lock | ALTER TABLE orders ADD COLUMN note VARCHAR(10 |
| 64 | Query   |    1 | Waiting for table metadata lock | SELECT COUNT(*) FROM orders                   |
+----+---------+------+---------------------------------+-----------------------------------------------+
```

Thread 61 is the sleeping transaction. The state **`Waiting for table metadata lock`** is the sign you look for. `performance_schema.metadata_locks` lists the granted and pending locks, and the `sys` schema has a ready-made view:

```
mysql> SELECT waiting_pid, waiting_query, blocking_pid, sql_kill_blocking_connection FROM sys.schema_table_lock_waits;
+-------------+-------------------------------------------------+--------------+------------------------------+
| waiting_pid | waiting_query                                   | blocking_pid | sql_kill_blocking_connection |
+-------------+-------------------------------------------------+--------------+------------------------------+
|          71 | ALTER TABLE orders ADD COLUMN note VARCHAR(100) |           73 | KILL 73                      |
|          72 | SELECT COUNT(*) FROM orders                     |           73 | KILL 73                      |
+-------------+-------------------------------------------------+--------------+------------------------------+
```

(The view also lists the waiting `ALTER` as a blocker of the `SELECT`; the output above is trimmed to the rows that point at the idle transaction.) Many online DDL operations in InnoDB also need a brief exclusive MDL at the start and at the end, so even a "non-blocking" `ALTER` can stall for a moment behind an open transaction.

> **Note:** The default `lock_wait_timeout`, the time a statement waits for a metadata lock, is **31536000 seconds: one year**. A blocked `ALTER TABLE` really will wait that long unless you lower it. `innodb_lock_wait_timeout` (50 seconds) is a different setting and applies to row locks.

## Running DDL safely on a live table

The cure is the same on both engines: never let DDL wait for a long time, and retry instead.

| | PostgreSQL | MySQL |
|---|---|---|
| limit the wait | `SET lock_timeout = '2s';` (or `SET LOCAL` inside a transaction) | `SET SESSION lock_wait_timeout = 2;` |
| error when it expires | `ERROR:  canceling statement due to lock timeout` | `ERROR 1205 (HY000): Lock wait timeout exceeded; try restarting transaction` |
| find the blocker first | `pg_stat_activity` where `state = 'idle in transaction'` | `information_schema.innodb_trx`, `sys.schema_table_lock_waits` |

```
shop=# SET lock_timeout = '2s';
SET
shop=# ALTER TABLE orders ADD COLUMN note text;
ERROR:  canceling statement due to lock timeout
```

A migration script then waits a few seconds, tries again, and gives up after a few attempts, instead of silently blocking production. The safe forms of the individual changes (concurrent index builds, `NOT VALID` constraints, INSTANT and INPLACE algorithms) are the topic of the Upgrades & migrations section.

## Locks the application picks

Sometimes the thing to protect is not a row or a table but a **job**: only one nightly report generator at a time, only one instance migrating data. Both engines offer named locks that mean whatever you decide:

| | PostgreSQL | MySQL |
|---|---|---|
| take a lock on a number | `pg_advisory_lock(42)` (until session ends), `pg_advisory_xact_lock(42)` (until transaction ends) | `GET_LOCK('nightly-report', timeout)` |
| try without waiting | `pg_try_advisory_lock(42)` returns `t` or `f` | timeout `0` returns `1` or `0` |
| release | `pg_advisory_unlock(42)` | `RELEASE_LOCK('nightly-report')` |

With A holding it, a second session's `SELECT pg_try_advisory_xact_lock(42);` returns `f`, and `SELECT GET_LOCK('nightly-report', 0);` returns `0`. The server does not enforce anything: all your programs must agree to ask. The locks vanish when the session ends, so a crashed worker releases its lock. Behind a connection pool that reuses sessions, prefer the transaction-level form in PostgreSQL.

MySQL also has `LOCK TABLES`. Avoid it on InnoDB tables: it takes whole-table locks that row locking exists to avoid.

> **Key idea:** DDL needs the table to itself, so it queues behind every open transaction and everything else queues behind it; set a short lock timeout, look for idle transactions first, and retry.
