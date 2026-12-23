---
title: "Long transactions"
order: 8
level: transactions
summary: "Why one old transaction hurts PostgreSQL and InnoDB even when it holds no lock on your table: dead tuples that VACUUM cannot remove, a growing history list, and how to find, limit and avoid long transactions."
topics: ["dead tuples", "history list length", "idle in transaction", "batching"]
takeaways:
  - "An open transaction pins its snapshot, so cleanup cannot remove any row version newer than it, in any table."
  - "PostgreSQL shows it as `dead but not yet removable` in `VACUUM VERBOSE`; InnoDB as a rising `History list length`."
  - "Look for the oldest `xact_start` in `pg_stat_activity` and the oldest `trx_started` in `information_schema.innodb_trx`."
  - "Backups with a consistent snapshot, `pg_dump` and `mysqldump --single-transaction`, are long transactions on purpose."
  - "Delete or update big sets in batches of a few thousand rows, committing each, instead of one huge transaction."
---

## The cost of being old

The earlier lessons showed that an open transaction holds locks. This lesson is about a quieter cost that exists **even when the transaction holds no lock at all**: it holds a **snapshot**. As long as it lives, the server must keep every row version that the snapshot might still need, in every table, including tables it never touched. One forgotten `BEGIN; SELECT ...` in a `psql` window can slowly make a whole database bigger and slower.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 190" role="img" aria-label="Cleanup horizon. A long transaction opened early stays open. Many short updates after it create old row versions. Cleanup, VACUUM or purge, can only remove versions older than the oldest open snapshot, so every version created after the long transaction started is kept until it ends.">
    <defs><marker id="a0408-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="10" width="720" height="40" rx="8" /><text x="360" y="34">long transaction: BEGIN ... still open, snapshot pinned</text></g>
    <g class="node node--ok"><rect x="0" y="80" width="130" height="40" rx="8" /><text x="65" y="104">removable</text></g>
    <g class="node node--muted"><rect x="190" y="80" width="100" height="40" rx="8" /><text x="240" y="104">kept</text></g>
    <g class="node node--muted"><rect x="310" y="80" width="100" height="40" rx="8" /><text x="360" y="104">kept</text></g>
    <g class="node node--muted"><rect x="430" y="80" width="100" height="40" rx="8" /><text x="480" y="104">kept</text></g>
    <g class="node node--muted"><rect x="550" y="80" width="100" height="40" rx="8" /><text x="600" y="104">kept</text></g>
    <path class="edge" d="M160 150H700" marker-end="url(#a0408-arrow)" />
    <text class="edge-label" x="260" y="172">older versions</text>
    <text class="edge-label" x="600" y="172">newer versions: time</text>
    <path class="edge" d="M160 150V122" marker-end="url(#a0408-arrow)" />
    <text class="edge-label" x="210" y="140">horizon</text>
  </svg>
  <figcaption>Cleanup stops at the oldest open snapshot; everything changed after it must be kept</figcaption>
</figure>

## PostgreSQL: dead tuples that cannot be removed

Session A opens a Repeatable Read transaction and reads one table. Meanwhile another session updates every row of `order_items` twice and runs `VACUUM`:

```
shop=# VACUUM (VERBOSE) order_items;
...
tuples: 0 removed, 75 remain, 50 are dead but not yet removable
removable cutoff: 986, which was 2 XIDs old when operation ended
...
```

`dead but not yet removable` is the line to remember: 50 dead versions exist, and vacuum may not touch them because session A's snapshot could still want them. A look at `pg_stat_activity` names the culprit through its `backend_xmin`, the oldest transaction id the session can still see. The `active` row is the session running the `VACUUM`; the idle one is the culprit, and its `xmin_age` shows how many transactions have started since:

```
 pid |        state        | backend_xmin | xmin_age | in_xact 
-----+---------------------+--------------+----------+---------
 647 | active              |          988 |        0 | t
 646 | idle in transaction |          986 |        2 | t
```

After session A commits, the same `VACUUM` reports:

```
tuples: 50 removed, 25 remain, 0 are dead but not yet removable
```

On this tiny table that is 50 rows. On a busy table a transaction open for an hour means an hour of dead rows that autovacuum runs again and again without success, tables and indexes that grow, slower scans and, in the extreme, the wraparound risk that the Maintenance section covers. Two more things hold the cleanup horizon back in PostgreSQL: a replication slot nobody reads, and a standby with `hot_standby_feedback` that runs a long query. The Replication section covers both.

## InnoDB: history list length

InnoDB keeps its old versions in the undo log, and purge removes them only when no read view needs them. The count of undo records waiting for purge is the **history list length**. It is in `SHOW ENGINE INNODB STATUS` (under TRANSACTIONS) and in `information_schema.innodb_metrics`.

Session A starts a snapshot (`START TRANSACTION WITH CONSISTENT SNAPSHOT`) and waits. Another session runs 300 single-statement updates:

```
mysql> SELECT name, count FROM information_schema.innodb_metrics WHERE name = 'trx_rseg_history_len';
+----------------------+-------+
| name                 | count |
+----------------------+-------+
| trx_rseg_history_len |   300 |
+----------------------+-------+
```

After A commits, purge catches up and the value drops back to 0. (With default settings the number falls in steps rather than at once, because InnoDB frees undo pages only every 128 purge iterations. To watch the drop immediately on a test server, set `innodb_purge_rseg_truncate_frequency` to 1.) A history list that keeps rising for hours, or that is in the millions, says that either purge cannot keep up with the write rate or something old is open. Reads of recently changed rows become slower, and the undo tablespaces grow.

## Finding the old ones

```sql
-- PostgreSQL: oldest transactions first
SELECT pid, usename, state,
       now() - xact_start  AS xact_age,
       now() - state_change AS idle_for,
       left(query, 40)     AS last_query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL AND pid <> pg_backend_pid()
ORDER BY xact_start;
```

```
 pid | usename  |        state        |    xact_age     |    idle_for     |                last_query                
-----+----------+---------------------+-----------------+-----------------+------------------------------------------
 750 | postgres | idle in transaction | 00:00:02.008105 | 00:00:02.006757 | UPDATE orders SET status = 'paid' WHERE 
```

```sql
-- MySQL: oldest transactions first
SELECT trx_mysql_thread_id AS thread, trx_state, trx_started,
       TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS age_s,
       trx_rows_modified, trx_rows_locked
FROM information_schema.innodb_trx
ORDER BY trx_started;
```

| What you see | Meaning | Usual action |
|---|---|---|
| `idle in transaction` (PostgreSQL) or `Sleep` with a transaction (MySQL), for minutes | the application opened a transaction and stopped talking | find the code; set an idle timeout; terminate if it blocks |
| `active` for a long time, rows modified is large | a big batch job or a slow statement | check it is expected; split into batches |
| an old transaction with a consistent snapshot from a backup tool | `pg_dump`, `mysqldump --single-transaction` | expected; schedule it away from heavy write hours; see the Backups section |

Alerts on "oldest transaction age" and "idle in transaction count" are among the most useful database alerts; the Monitoring section shows how to export them.

## Keeping transactions short

| Cause | Fix |
|---|---|
| the application calls an external service between `BEGIN` and `COMMIT` | do the call first, then open the transaction, write, commit |
| a framework opens a transaction at the start of a request | open it late, or use autocommit for read-only handlers |
| a worker pool opens a transaction per job and the job stalls | idle timeout on the role (`idle_in_transaction_session_timeout`) so a stuck worker is disconnected |
| one statement changes millions of rows | batch it |
| a shell session was left open | a role-level timeout also covers humans; use `BEGIN READ ONLY` for looking around |

Batching bounds the size of each transaction, so locks, undo and cleanup stay small. The pattern is the same in both engines: take a limited set, delete or update it, commit, and repeat until nothing changes.

```sql
-- PostgreSQL: delete old rows from a log table, 1000 at a time
DELETE FROM audit_log
WHERE id IN (SELECT id FROM audit_log
             WHERE created_at < now() - interval '60 minutes'
             ORDER BY id LIMIT 1000);
```

```sql
-- MySQL: the same, using DELETE ... ORDER BY ... LIMIT
DELETE FROM audit_log
WHERE created_at < NOW() - INTERVAL 60 MINUTE
ORDER BY created_at LIMIT 1000;
```

A script runs the statement until it reports `DELETE 0` (PostgreSQL) or zero affected rows (MySQL), pausing briefly between rounds so that replicas can keep up. On a test log table of 5000 rows, each round removed exactly 1000. For regular retention of dated data the Tuning section shows partitioning, where an old partition is dropped in one quick step instead of deleted row by row.

> **Note:** Do not put a plain `statement_timeout` on a batch job to "make it safe": a statement killed at the limit rolls back everything it did. Make the unit of work small instead.

> **Key idea:** A transaction that stays open pins its snapshot and stops VACUUM and purge from cleaning anything newer, so find old transactions regularly, cap idle ones with timeouts, and do big changes in small committed batches.
