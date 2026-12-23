---
title: "Undo & recovery"
order: 8
level: storage-internals
summary: "InnoDB undo logs and purge, how big transactions grow the undo files, why rollback is slow in InnoDB and instant in PostgreSQL, a real InnoDB crash recovery, and a map of what fills the disk in each engine."
topics: ["undo log", "purge", "crash recovery", "disk usage"]
takeaways:
  - "InnoDB changes rows in place and keeps older versions as undo records, reached through the roll pointer stored in the row."
  - "Undo grows with the size of a transaction and does not shrink at once: undo files are truncated only past `innodb_max_undo_log_size`."
  - "Rollback is instant in PostgreSQL but takes about as long as the work in InnoDB, because the undo records are applied."
  - "InnoDB crash recovery replays redo first, then rolls back unfinished transactions from the undo log in the background."
  - "Never delete redo, undo or `ibdata1` files by hand; `innodb_force_recovery` is only for dumping data out of a damaged instance."
---

## Old versions in the undo log

PostgreSQL keeps the history of a row in the table. InnoDB keeps only the newest version in the clustered index and puts the history somewhere else. Before a row is changed in place, InnoDB writes an **undo record** that says how to get the old contents back. The row keeps a 7-byte roll pointer (`DB_ROLL_PTR`, from the last lesson) to the newest undo record, and each undo record points to the one before it.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 150" role="img" aria-label="The clustered index record holds the newest row version, quantity 4 written by the newest transaction. Its roll pointer leads to an undo record that restores quantity 3 from the previous transaction, which points to an older undo record that restores quantity 2. A reader with an old snapshot follows the chain until it reaches a version it may see.">
    <defs><marker id="a0808-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="110" y="10">clustered index leaf page</text>
    <g class="node node--ok"><rect x="0" y="24" width="220" height="56" rx="8" /><text x="110" y="42">quantity 4</text><text x="110" y="64">newest transaction</text></g>
    <path class="edge" d="M220 52H275" marker-end="url(#a0808-arrow)" />
    <text class="edge-label" x="500" y="10">undo tablespace</text>
    <g class="node node--muted"><rect x="285" y="24" width="210" height="56" rx="8" /><text x="390" y="42">undo: quantity 3</text><text x="390" y="64">previous transaction</text></g>
    <path class="edge" d="M495 52H530" marker-end="url(#a0808-arrow)" />
    <g class="node node--muted"><rect x="540" y="24" width="208" height="56" rx="8" /><text x="644" y="42">undo: quantity 2</text><text x="644" y="64">one before that</text></g>
    <g class="node node--call"><rect x="0" y="108" width="748" height="36" rx="8" /><text x="374" y="126">an old snapshot walks the chain until it finds a version it may see</text></g>
  </svg>
  <figcaption>The table always holds the newest version; older ones are rebuilt on demand from the chain</figcaption>
</figure>

The undo log serves two purposes:

- **Rollback.** `ROLLBACK` applies the transaction's undo records backwards.
- **Consistent reads.** A snapshot that must not see a newer change rebuilds the older row from the chain (the Snapshots lesson of the Transactions section shows the SQL side).

Undo records live in **rollback segments** inside **undo tablespaces**. A new instance has two, the files `undo_001` and `undo_002` of 16 MB, and up to 127 can exist (`CREATE UNDO TABLESPACE`). Each tablespace and the temporary tablespace hold up to 128 rollback segments (`innodb_rollback_segments`), and each segment has a number of slots that depends on the page size. Those numbers decide how many read-write transactions can run at once, about 260,000 with the defaults, so you only meet the limit with a very large number of concurrent writers.

Two kinds of undo are distinguished:

| Kind | Written by | Can be discarded |
|---|---|---|
| insert undo | `INSERT` (a new row has no older version to rebuild) | at commit |
| update undo | `UPDATE` and `DELETE` | only after no snapshot can need it |

A `DELETE` does not remove the row: it **delete-marks** it and writes undo. The **purge** threads (`innodb_purge_threads`) remove delete-marked rows and index entries, and free the undo records, once no open snapshot is older than the change. A secondary index entry is never edited either: an update of an indexed column delete-marks the old entry and inserts a new one. If purge cannot keep up, for example because a transaction has been open for hours, the count of unpurged changes (the **history list length**) grows; the "Long transactions" lesson of the Transactions section shows it and the Maintenance section covers purge lag.

## A big transaction, in numbers

Undo is the price of one transaction's size. Update 300,000 rows in one transaction, look at the undo files while it is still open, and roll it back:

```
mysql> SELECT tablespace_name, total_extents * extent_size AS bytes
    -> FROM information_schema.files WHERE file_type = 'UNDO LOG';
+-----------------+----------+
| TABLESPACE_NAME | bytes    |
+-----------------+----------+
| innodb_undo_001 | 16777216 |
| innodb_undo_002 | 16777216 |
+-----------------+----------+

mysql> BEGIN;
mysql> UPDATE events SET payload = CONCAT(payload, 'x') WHERE id <= 300000;
mysql> SELECT trx_id, trx_state, trx_rows_modified FROM information_schema.innodb_trx;
+--------+-----------+-------------------+
| trx_id | trx_state | trx_rows_modified |
+--------+-----------+-------------------+
|   1886 | RUNNING   |            300000 |
+--------+-----------+-------------------+

mysql> SELECT tablespace_name, total_extents * extent_size AS bytes
    -> FROM information_schema.files WHERE file_type = 'UNDO LOG';
+-----------------+----------+
| TABLESPACE_NAME | bytes    |
+-----------------+----------+
| innodb_undo_001 | 16777216 |
| innodb_undo_002 | 83886080 |
+-----------------+----------+

mysql> SELECT now(6) AS started;
+----------------------------+
| started                    |
+----------------------------+
| 2026-12-23 12:35:12.565628 |
+----------------------------+

mysql> ROLLBACK;
mysql> SELECT now(6) AS finished;
+----------------------------+
| finished                   |
+----------------------------+
| 2026-12-23 12:35:13.131192 |
+----------------------------+
```

The undo file grew from 16 MB to 80 MB for one transaction, and the rollback took about 0.57 seconds, the same order as the update itself, because every undo record had to be applied. And after the rollback the file is still 80 MB:

```
$ ls -l /var/lib/mysql/undo_001 /var/lib/mysql/undo_002
-rw-r----- 1 mysql mysql 16777216 Dec 23 12:35 /var/lib/mysql/undo_001
-rw-r----- 1 mysql mysql 83886080 Dec 23 12:35 /var/lib/mysql/undo_002
```

The space inside is free for new undo, but it is not returned to the file system. An undo tablespace is marked for truncation only when it grows past `innodb_max_undo_log_size` (1 GiB by default) with `innodb_undo_log_truncate` on (also the default), which needs at least two undo tablespaces, so an 80 MB tablespace stays. The operator rule is that **one giant transaction can permanently enlarge the undo files**, and the cure is to run bulk changes in batches (the lesson on long transactions in the Transactions section shows the pattern).

The same statement in PostgreSQL, on the same 300,000 rows:

```
shop=# \timing on
Timing is on.
shop=# SELECT pg_size_pretty(pg_relation_size('events')) AS before_size, count(*) FROM events;
 before_size | count
-------------+--------
 63 MB       | 300000
(1 row)

Time: 61.758 ms
shop=# BEGIN;
BEGIN
Time: 0.069 ms
shop=*# UPDATE events SET payload = payload || 'x';
UPDATE 300000
Time: 758.849 ms
shop=*# ROLLBACK;
ROLLBACK
Time: 0.106 ms
shop=# SELECT pg_size_pretty(pg_relation_size('events')) AS after_size;
 after_size
------------
 128 MB
(1 row)

Time: 0.378 ms
```

The update took about as long as in InnoDB, but the rollback took a tenth of a millisecond, because PostgreSQL only marks the transaction aborted. The cost moved: the table doubled to 128 MB with 300,000 dead versions that `VACUUM` must now clean up. Summing up the two designs:

| | PostgreSQL | InnoDB |
|---|---|---|
| a large update leaves | new row versions in the table and the indexes | undo records in the undo tablespaces |
| `ROLLBACK` of it | instant | as long as the work itself |
| the cleanup that follows | `VACUUM` | purge |
| the space is paid in | the table files (needs a rewrite to return it) | the undo files (truncated only above the limit) |
| watch | dead tuples, table size | history list length, undo file sizes |

## InnoDB crash recovery

InnoDB recovery has two phases where PostgreSQL has one: **roll forward** with redo, then **roll back** what never committed with undo.

To see it, run a second `mysqld` with its own data directory, put a committed row and an open transaction (5,000 uncommitted inserts) behind the last checkpoint, and kill the process:

```
$ mysqld --initialize-insecure --user=mysql --datadir=/tmp/m1
$ mysqld --user=mysql --datadir=/tmp/m1 --port=3307 --mysqlx=OFF --socket=/tmp/m1.sock --log-error-verbosity=3 &
mysql> SET SESSION cte_max_recursion_depth = 100000;
mysql> CREATE DATABASE d;
mysql> CREATE TABLE d.t (id int PRIMARY KEY, v varchar(40)) ENGINE=InnoDB;
mysql> INSERT INTO d.t SELECT seq, md5(seq) FROM
    ->   (WITH RECURSIVE n (seq) AS (SELECT 1 UNION ALL SELECT seq + 1 FROM n WHERE seq < 20000) SELECT seq FROM n) x;
mysql> INSERT INTO d.t VALUES (100001, 'committed before crash');
```

A second session opens a transaction and inserts 5,000 rows that it never commits, then the process is killed:

```
mysql> BEGIN;
mysql> INSERT INTO d.t SELECT seq + 200000, 'never committed' FROM
    ->   (WITH RECURSIVE n (seq) AS (SELECT 1 UNION ALL SELECT seq + 1 FROM n WHERE seq < 5000) SELECT seq FROM n) y;
$ kill -9 <pid of that mysqld>
```

Starting it again and reading the log (shortened to the recovery lines):

```
[InnoDB] The latest found checkpoint is at lsn = 18851361 in redo log file ./#innodb_redo/#ib_redo5.
[InnoDB] Log scan progressed past the checkpoint LSN 18851361.
[InnoDB] Database was not shutdown normally!
[InnoDB] Starting crash recovery.
[InnoDB] Doing recovery: scanned up to log sequence number 21351552
[InnoDB] Applying a batch of 229 redo log records ...
[InnoDB] Apply batch completed!
[InnoDB] Using undo tablespace './undo_001'.
[InnoDB] Using undo tablespace './undo_002'.
[InnoDB] Transaction ID: 1302 found for resurrecting inserts
[InnoDB] Resurrected 1 transactions doing inserts.
[InnoDB] 1 transaction(s) which must be rolled back or cleaned up in total 5000 row operations to undo
[InnoDB] 8.4.13 started; log sequence number 21351888
[InnoDB] Starting in background the rollback of uncommitted transactions
[InnoDB] Rolling back trx with id 1302, 5000 rows to undo
[InnoDB] Rollback of non-prepared transactions completed
[Server] ready for connections. Version: '8.4.13'  socket: '/tmp/m1.sock'  port: 3307
```

```
mysql> SELECT count(*) FROM d.t;
+----------+
| count(*) |
+----------+
|    20001 |
+----------+
```

| Phase | Log lines | What it does |
|---|---|---|
| find the start | latest checkpoint at lsn ... | read the checkpoint LSN from the redo files |
| roll forward | applying a batch of 229 redo log records | replay redo over the data files, before any connection is accepted |
| find the unfinished | undo tablespaces, "resurrected 1 transactions" | rebuild the list of transactions that were open from the undo logs |
| roll back | rolling back trx 1302, 5000 rows to undo | applied by a background thread |

The 20,001 rows are the 20,000 loaded before and the one committed row; the 5,000 uncommitted rows are gone. The rollback runs in a background thread, so after a crash with a big open transaction it can still be going on while the server already accepts connections; here it finished first. For a huge unfinished transaction this phase can take a long time (the manual says three or four times as long as the transaction had been running), and it cannot be cancelled, which is one more reason to avoid giant transactions. The time to *roll forward* depends on the redo since the last checkpoint, bounded by the capacity you set in the last lesson.

Operator rules for crashes:

- Restart the server and read the error log. Recovery is automatic and needs no command.
- **Do not remove redo, undo or `ibdata1` files** to "speed up" or "fix" a start. The manual allows removing the redo files only after a clean shutdown (`innodb_fast_shutdown` 0 or 1), never after a crash.
- If the server cannot start because of damaged pages, `innodb_force_recovery` (values 1 to 6) starts it in a degraded mode, with each higher value skipping more of the recovery work, so that you can dump data and rebuild. It is a last resort for rescuing data, not a way to run.
- A clean shutdown is `SHUTDOWN` or `systemctl stop`. `innodb_fast_shutdown` 1 (the default) skips the purge and change buffer merge; 0 does them first, which takes longer and is the usual choice before a major upgrade.

## Where the disk goes

The last map of the section: when a volume fills, look where each engine writes.

| What | PostgreSQL | MySQL / InnoDB |
|---|---|---|
| table and index data | `base/<db oid>/<filenode>` files; `pg_total_relation_size()` | `<schema>/<table>.ibd` files; `data_length + index_length` after `ANALYZE TABLE` |
| big values | the TOAST table; `pg_table_size()` | overflow pages inside the `.ibd` file |
| dead and old versions | dead tuples in tables and indexes until `VACUUM` | undo in `undo_00N`, delete-marked rows until purge |
| crash-safety log | `pg_wal`, 16 MB segments, grows with archiving or slot trouble | `#innodb_redo`, fixed by `innodb_redo_log_capacity` |
| torn-page protection | full-page images inside the WAL | doublewrite files, 16 MB in total here |
| replication and PITR log | the same WAL, archived | binary logs `binlog.NNNNNN`, grow until `binlog_expire_logs_seconds` |
| system files | `pg_xact`, `global`, small | `ibdata1`, `mysql.ibd`, `ibtmp1` |
| space that is free but not returned | pages freed by `VACUUM` | free extents in `.ibd` files and undo files |

The usual suspects when a database disk fills up, most likely first: the binary logs or WAL (an unconsumed slot, a failing archive, no expiry), then dead space after a mass update or delete, then a runaway table. The Monitoring section sets the alerts and the Maintenance section covers the cleanup.

> **Key idea:** InnoDB keeps the newest row in the tree and the past in undo; that makes rollback and crash cleanup slow where PostgreSQL's are instant, and it makes undo, not the table, the place where a huge transaction leaves its mark. Know which files each engine fills, never delete the ones that make crashes survivable, and keep transactions small.
