---
title: "mysqldump"
order: 3
level: backup-restore
summary: "A consistent online MySQL dump with --single-transaction, the binary log position it records, the privileges it needs, what it does not cover, and how to restore it."
topics: ["mysqldump", "single-transaction", "source-data", "privileges"]
takeaways:
  - "`--single-transaction` gives a consistent online dump of InnoDB tables; MyISAM and MEMORY tables are not protected by it."
  - "No `ALTER`, `DROP`, `RENAME` or `TRUNCATE` may run on the dumped tables during the dump, or the contents can be wrong."
  - "`--source-data=2` writes the binary log file and position as a comment: the start point for point-in-time recovery."
  - "Add `--routines --events` (triggers are on by default), or stored code is missing from the backup."
  - "`mysqldump` is single-threaded: fine for gigabytes, the wrong tool for terabytes (MySQL Shell is next)."
---

## The standard command

`mysqldump` is the logical backup tool shipped with MySQL. Like `pg_dump` it is an ordinary client that reads the server and writes SQL. The command you will use for an InnoDB database:

```
$ mysqldump -uroot -p --single-transaction --flush-logs --source-data=2 \
    --routines --events --triggers --databases shop > shop-mon.sql
```

| Option | What it does | Why you want it |
|---|---|---|
| `--single-transaction` | `REPEATABLE READ` plus a consistent snapshot, no table locks | an online, consistent dump of InnoDB |
| `--source-data=2` | writes the binary log position as a commented `CHANGE REPLICATION SOURCE TO`; `1` writes it live | the starting point for point-in-time recovery or a new replica |
| `--flush-logs` | rotates the binary log at the dump | a clean file boundary: the log after the dump starts at a new file |
| `--routines`, `--events` | include stored procedures, functions and events | off by default; without them they are silently missing |
| `--triggers` | include triggers | on by default |
| `--databases a b` | name the schemas, and add `CREATE DATABASE` and `USE` | the dump restores itself, without a database created by hand |
| `--all-databases` | every schema, including the `mysql` system schema (accounts) | a whole-server dump of a small instance |
| `--no-tablespaces` | skip tablespace statements | the dump user lacks the `PROCESS` privilege |
| `--no-data`, `--no-create-info` | only definitions, or only rows | a schema copy for tests |

In MySQL 8.4 the option is called `--source-data`: the old `--master-data` name is gone.

### What `--single-transaction` does

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 120" role="img" aria-label="Steps of a mysqldump with single-transaction and source-data. One: take a global read lock for a moment. Two: start a transaction with a consistent snapshot and read the binary log position. Three: release the lock. Four: read each table from the snapshot while writers continue.">
    <defs><marker id="a1403-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="20" width="160" height="60" rx="8" /><text x="80" y="45">1 read lock</text><text x="80" y="65">writes pause</text></g>
    <g class="node node--proc"><rect x="200" y="20" width="170" height="60" rx="8" /><text x="285" y="45">2 snapshot +</text><text x="285" y="65">binlog position</text></g>
    <g class="node node--ok"><rect x="410" y="20" width="150" height="60" rx="8" /><text x="485" y="45">3 release</text><text x="485" y="65">writes resume</text></g>
    <g class="node node--proc"><rect x="600" y="20" width="160" height="60" rx="8" /><text x="680" y="45">4 read tables</text><text x="680" y="65">from snapshot</text></g>
    <path class="edge" d="M160 50H200" marker-end="url(#a1403-arrow)" />
    <path class="edge" d="M370 50H410" marker-end="url(#a1403-arrow)" />
    <path class="edge" d="M560 50H600" marker-end="url(#a1403-arrow)" />
    <text class="edge-label" x="80" y="108">usually milliseconds</text>
    <text class="edge-label" x="680" y="108">no locks held</text>
  </svg>
  <figcaption>The global read lock exists only to read the binary log position at the same instant as the snapshot</figcaption>
</figure>

If a long update is running when the lock is requested, the dump waits for it, and every new write waits behind the dump's lock request. That stall is the one real cost; start the dump when no long transactions run (see [long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %})).

## What is in the file

```
$ head -26 shop-mon.sql | tail -9
--
-- Position to start replication or point-in-time recovery from
--

-- CHANGE REPLICATION SOURCE TO SOURCE_LOG_FILE='binlog.000003', SOURCE_LOG_POS=158;

--
-- Current Database: `shop`
--
```

Write the two values down or, better, make your backup script copy that line into its log or a sidecar file. Without it you cannot say where in the binary log to start replaying. The rest is what you would expect: `DROP TABLE IF EXISTS` and `CREATE TABLE` per table, then multi-row `INSERT` statements:

```
$ grep -n "^INSERT" shop-mon.sql | cut -c1-110
56:INSERT INTO `customers` VALUES (1,'ana.pop@example.com','Ana Pop','RO','2026-01-05 08:30:00'),(2,'ben...
87:INSERT INTO `order_items` VALUES (1,1,1,79.90),(1,2,1,24.50),(2,4,1,219.00),(2,5,2,7.90),(3,3,1,3...
```

Four tables, four `INSERT` statements: rows are batched, which is why a dump loads much faster than one statement per row. The header turns off `UNIQUE_CHECKS` and `FOREIGN_KEY_CHECKS` for the load and puts them back at the end, and sets the time zone to `+00:00` so `TIMESTAMP` columns survive a move between servers.

## Restoring

Feed the file to the `mysql` client. The `--databases` form includes `CREATE DATABASE`, so nothing has to exist first:

```
$ mysql -uroot -p < shop-mon.sql
```

Dumps also stream: `mysqldump ... | mysql -h other-host ...` copies a database to another server with no file in between. Restoring replays every statement, builds every index and takes a binary log entry for each change, so it is slow on big data and the log it writes can be large. A restore into a server that must not produce binary log (a fresh replica, a test restore) can run with `SET sql_log_bin = 0` in the session.

## The limits you must know

- **Only InnoDB is consistent.** The snapshot covers transactional tables. A MyISAM or MEMORY table in the same dump can change under it.
- **DDL breaks the snapshot.** The manual lists `ALTER TABLE`, `CREATE TABLE`, `DROP TABLE`, `RENAME TABLE` and `TRUNCATE TABLE`: a consistent read is not isolated from them, so a table touched by one during the dump can come out wrong or make the dump fail. Pause migrations while it runs, or check the dump's exit code and log.
- **Single thread, text output.** There is no parallelism and no compression of its own (pipe through `gzip` or `zstd`). Past a few tens of gigabytes the restore time becomes your RTO problem.
- **Not dumped by default:** `performance_schema`, `sys` (name them to include), `information_schema`, and the contents of the log tables.
- **Stored code and events** only with `--routines` and `--events`.

### Privileges

A dedicated backup account needs less than `root`:

| Privilege | Needed for |
|---|---|
| `SELECT` on dumped tables | the data |
| `SHOW VIEW` | views |
| `TRIGGER` | triggers |
| `EVENT` | events (`--events`) |
| `PROCESS` | tablespace information, unless you pass `--no-tablespaces` |
| `RELOAD` or `FLUSH_TABLES` | `--source-data` and `--flush-logs` |
| `REPLICATION CLIENT` | `--source-data` (it runs `SHOW BINARY LOG STATUS`) |
| `LOCK TABLES` | only when you do not use `--single-transaction` |

Leave a privilege out and the error tells you which one:

```
$ mysqldump -ubk -px --single-transaction shop > /dev/null
mysqldump: Error: 'Access denied; you need (at least one of) the PROCESS privilege(s) for this operation' when trying to dump tablespaces
$ mysqldump -ubk -px --single-transaction --source-data=2 shop > /dev/null
mysqldump: Couldn't execute 'FLUSH /*!40101 LOCAL */ TABLES': Access denied; you need (at least one of) the RELOAD or FLUSH_TABLES privilege(s) for this operation (1227)
```

The first error is printed and the dump carries on without tablespace data; the second one stops it. The [standard set of users]({{ site.baseurl }}{% link _db/07-07-standard-set.md %}) leaves the backup login to this section: create it with exactly these grants rather than reusing `root`, and keep its password in an option file. The PostgreSQL counterpart is in the policy lesson.

### GTIDs

On a server with `gtid_mode=ON`, `mysqldump` adds a `SET @@GLOBAL.GTID_PURGED` statement by default (`--set-gtid-purged=AUTO`), which makes the restored server remember what the dump already contains. Loading such a dump into a server that has its own GTID history fails; pass `--set-gtid-purged=OFF` when you only want the data.

> **Key idea:** `mysqldump --single-transaction --source-data=2 --routines --events` is a consistent online dump with the binary log position written inside it; it is single-threaded, InnoDB-only for consistency, and must not overlap with DDL.
