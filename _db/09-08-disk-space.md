---
title: "Disk space"
order: 8
level: maintenance
summary: "What fills a database disk in each engine and what keeps it in check: table and index size queries, PostgreSQL WAL held by slots, temp files, MySQL binary logs and how to purge them safely, and log files."
topics: ["pg_wal", "replication slot", "binary log", "PURGE BINARY LOGS"]
takeaways:
  - "The data is rarely what fills the disk: an unused replication slot, an unpurged binary log or a missing log cleanup is."
  - "A slot nobody reads keeps WAL forever: `max_slot_wal_keep_size` is -1 by default, so set a limit and watch `pg_replication_slots`."
  - "Never delete files from `pg_wal` or a binlog by hand; use `PURGE BINARY LOGS` and fix what holds the WAL."
  - "MySQL deletes binary logs after `binlog_expire_logs_seconds` (30 days by default); keep it above the worst replica lag."
  - "`log_temp_files = 0` and `temp_file_limit` show and bound the sort and hash files that big queries write."
---

## Where the space goes

The tables are the part you expect. The parts that surprise people are the files that grow *because of something else*: a standby that went away, a backup job that stopped, a log nobody rotates. Each has one control, and each control is a setting or a statement from earlier sections.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 330" role="img" aria-label="What grows on disk and what controls it. PostgreSQL: base holds tables and indexes, controlled by VACUUM, REPACK and autovacuum; pg_wal holds the write-ahead log, controlled by replication slots, the archiver and max_wal_size; log holds server logs, controlled by rotation and a cleanup job; pgsql_tmp holds sort and hash files, controlled by temp_file_limit and log_temp_files. MySQL: ibd files hold tables and indexes, controlled by OPTIMIZE TABLE; undo files hold old versions, controlled by purge and truncation; binlog files are the binary logs, expired after thirty days by default or purged; error and slow logs are controlled by FLUSH LOGS after a rename.">
    <defs><marker id="a0908-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="45" y="12">PostgreSQL</text>
    <g class="node node--proc"><rect x="0" y="22" width="170" height="52" rx="8" /><text x="85" y="42">base/</text><text x="85" y="62">tables, indexes</text></g>
    <g class="node node--proc"><rect x="191" y="22" width="170" height="52" rx="8" /><text x="276" y="42">pg_wal/</text><text x="276" y="62">write-ahead log</text></g>
    <g class="node node--proc"><rect x="382" y="22" width="170" height="52" rx="8" /><text x="467" y="42">log/</text><text x="467" y="62">server logs</text></g>
    <g class="node node--proc"><rect x="573" y="22" width="170" height="52" rx="8" /><text x="658" y="42">pgsql_tmp/</text><text x="658" y="62">sorts, hashes</text></g>
    <path class="edge" d="M85 74V96" marker-end="url(#a0908-arrow)" />
    <path class="edge" d="M276 74V96" marker-end="url(#a0908-arrow)" />
    <path class="edge" d="M467 74V96" marker-end="url(#a0908-arrow)" />
    <path class="edge" d="M658 74V96" marker-end="url(#a0908-arrow)" />
    <g class="node node--ok"><rect x="0" y="98" width="170" height="52" rx="8" /><text x="85" y="118">VACUUM, REPACK</text><text x="85" y="138">autovacuum</text></g>
    <g class="node node--ok"><rect x="191" y="98" width="170" height="52" rx="8" /><text x="276" y="118">slots, archiver</text><text x="276" y="138">max_wal_size</text></g>
    <g class="node node--ok"><rect x="382" y="98" width="170" height="52" rx="8" /><text x="467" y="118">rotation</text><text x="467" y="138">cleanup job</text></g>
    <g class="node node--ok"><rect x="573" y="98" width="170" height="52" rx="8" /><text x="658" y="118">temp_file_limit</text><text x="658" y="138">log_temp_files</text></g>
    <text class="edge-label" x="30" y="180">MySQL</text>
    <g class="node node--proc"><rect x="0" y="190" width="170" height="52" rx="8" /><text x="85" y="210">*.ibd</text><text x="85" y="230">tables, indexes</text></g>
    <g class="node node--proc"><rect x="191" y="190" width="170" height="52" rx="8" /><text x="276" y="210">undo_00*</text><text x="276" y="230">old versions</text></g>
    <g class="node node--proc"><rect x="382" y="190" width="170" height="52" rx="8" /><text x="467" y="210">binlog.*</text><text x="467" y="230">binary logs</text></g>
    <g class="node node--proc"><rect x="573" y="190" width="170" height="52" rx="8" /><text x="658" y="210">error, slow log</text><text x="658" y="230">text files</text></g>
    <path class="edge" d="M85 242V264" marker-end="url(#a0908-arrow)" />
    <path class="edge" d="M276 242V264" marker-end="url(#a0908-arrow)" />
    <path class="edge" d="M467 242V264" marker-end="url(#a0908-arrow)" />
    <path class="edge" d="M658 242V264" marker-end="url(#a0908-arrow)" />
    <g class="node node--ok"><rect x="0" y="266" width="170" height="52" rx="8" /><text x="85" y="286">OPTIMIZE TABLE</text><text x="85" y="306">rebuild once</text></g>
    <g class="node node--ok"><rect x="191" y="266" width="170" height="52" rx="8" /><text x="276" y="286">purge, truncate</text><text x="276" y="306">undo truncation</text></g>
    <g class="node node--ok"><rect x="382" y="266" width="170" height="52" rx="8" /><text x="467" y="286">expire, PURGE</text><text x="467" y="306">30 days default</text></g>
    <g class="node node--ok"><rect x="573" y="266" width="170" height="52" rx="8" /><text x="658" y="286">FLUSH LOGS</text><text x="658" y="306">after a rename</text></g>
  </svg>
  <figcaption>Every file that grows has an owner setting or statement that stops it</figcaption>
</figure>

## Finding the big things

Start with sizes, in both engines. In PostgreSQL:

```
shop=# SELECT pg_size_pretty(pg_database_size('shop')) AS shop_size;
 shop_size 
-----------
 28 MB
shop=# SELECT relname, pg_size_pretty(pg_total_relation_size(oid)) AS total,
shop-#        pg_size_pretty(pg_relation_size(oid)) AS heap,
shop-#        pg_size_pretty(pg_indexes_size(oid)) AS indexes
shop-# FROM pg_class WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace
shop-# ORDER BY pg_total_relation_size(oid) DESC LIMIT 3;
   relname    | total |    heap    | indexes 
--------------+-------+------------+---------
 order_events | 20 MB | 19 MB      | 880 kB
 ledger_cold  | 80 kB | 40 kB      | 0 bytes
 products     | 48 kB | 8192 bytes | 32 kB
```

`pg_total_relation_size` is table, indexes and TOAST together, which is what the disk holds. In MySQL, `information_schema.tables` gives the same picture:

```
mysql> SELECT table_schema, ROUND(SUM(data_length + index_length)/1024/1024) AS mb
    -> FROM information_schema.tables GROUP BY table_schema ORDER BY mb DESC LIMIT 3;
+--------------------+------+
| TABLE_SCHEMA       | mb   |
+--------------------+------+
| shop               |   29 |
| mysql              |    8 |
| information_schema |    0 |
+--------------------+------+
```

(Recall from the first lesson that these figures come from a cache: set `information_schema_stats_expiry = 0` in the session for fresh numbers.) When the sums do not add up to the disk usage, the rest is in the files below. On a full disk, check them in this order, from the OS: `du -sh` on the data directory's top-level folders, then the log directory, then any backup or archive directories on the same volume.

## PostgreSQL: the write-ahead log

`pg_wal/` holds the log that makes crash recovery possible. Normally it stays within `max_wal_size` (1 GB by default, a soft target that the checkpoint schedule respects) and settles at a steady number of 16 MB files, which are recycled, not deleted. It grows beyond that only when something **needs older WAL**:

| What holds WAL | How to see it | Fix |
|---|---|---|
| a **replication slot** whose consumer is gone or slow | `pg_replication_slots`: `active = f`, `wal_status`, growing distance from `restart_lsn` | bring the consumer back, or `pg_drop_replication_slot()`; limit the damage with `max_slot_wal_keep_size` |
| a failing **archive command** | `pg_stat_archiver.failed_count` rising, errors in the log | fix the destination; PostgreSQL keeps every segment it has not archived |
| `wal_keep_size` set high for standbys | the setting itself (0 by default) | lower it, or use slots with a cap |
| a very large `max_wal_size` | the setting | it only delays checkpoints; it is not a leak |

A slot is created to demonstrate. Nobody reads it, and 400000 rows are inserted:

```
shop=# SELECT pg_create_physical_replication_slot('forgotten_standby', true);
shop=# INSERT INTO order_events (order_id, kind, note)
shop-# SELECT 1 + g % 14, 'x', repeat('y', 80) FROM generate_series(1, 400000) g;
INSERT 0 400000
shop=# CHECKPOINT;
shop=# SELECT slot_name, active, wal_status,
shop-#        pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
shop-# FROM pg_replication_slots;
     slot_name     | active | wal_status | retained 
-------------------+--------+------------+----------
 forgotten_standby | f      | reserved   | 156 MB
```

The slot pins 156 MB of WAL and every further write adds to it. `max_slot_wal_keep_size` (default -1, unlimited) caps this: past the limit the WAL is released and the standby using the slot may have to be rebuilt, which is better than a full disk on the primary. Set it on every primary that uses slots, with room for the longest outage you accept, and graph the retained size; the Replication section covers slots in depth.

Never remove files from `pg_wal` by hand, not even when the disk is full: the server needs them for crash recovery and the damage can be permanent. A filled WAL disk can end in a server panic and shutdown; a filled data disk only stops writes, without corruption. Do not wait until 100% (some file systems get slow near full): put an alert at 80%.

## PostgreSQL: temporary files

A sort or hash that does not fit in `work_mem` spills to files under `base/pgsql_tmp`. They disappear when the query ends, but a few large queries at once can fill a small volume. Two settings help: `log_temp_files` logs each file above a size (default -1 is off; 0 logs all) and `temp_file_limit` cancels a query that exceeds a per-process total (default -1, no limit).

```
shop=# SET log_temp_files = 0;
shop=# SET work_mem = '1MB';
shop=# SELECT count(*) FROM (SELECT * FROM order_events ORDER BY note, id) s;
LOG:  temporary file: path "base/pgsql_tmp/pgsql_tmp609.0", size 12861440
LOG:  temporary file: path "base/pgsql_tmp/pgsql_tmp608.0", size 14098432
...
shop=# SELECT datname, temp_files, pg_size_pretty(temp_bytes) AS temp_size
shop-# FROM pg_stat_database WHERE datname = 'shop';
 datname | temp_files | temp_size 
---------+------------+-----------
 shop    |         49 | 133 MB
```

`pg_stat_database.temp_bytes` is cumulative; graph its rate. A steady stream of temp files points at a query that needs an index or more `work_mem` (the Tuning and Query plans sections).

## MySQL: binary logs

Binary logging is on by default in 8.4, and the logs are the biggest uncontrolled file group on a MySQL server. They are needed for replicas and point-in-time recovery, and removed by time:

| Variable | Default | Meaning |
|---|---|---|
| `binlog_expire_logs_seconds` | 2592000 (30 days) | files older than this are removed at startup and whenever the log is flushed or rotated |
| `binlog_expire_logs_auto_purge` | `ON` | turns the automatic removal on or off |
| `max_binlog_size` | 1 GiB | the log rotates to a new file at this size |

Set the retention to the longest of: your point-in-time recovery window, and the worst time a replica can be away, plus margin. Then keep it in `my.cnf` or with `SET PERSIST`. To free space now, rotate and purge, never delete files with `rm`:

```
mysql> SHOW BINARY LOGS;
+---------------+-----------+-----------+
| Log_name      | File_size | Encrypted |
+---------------+-----------+-----------+
| binlog.000001 |   2981297 | No        |
| binlog.000002 | 233093648 | No        |
+---------------+-----------+-----------+
mysql> FLUSH BINARY LOGS;
mysql> PURGE BINARY LOGS TO 'binlog.000003';
mysql> SHOW BINARY LOGS;
+---------------+-----------+-----------+
| Log_name      | File_size | Encrypted |
+---------------+-----------+-----------+
| binlog.000003 |       158 | No        |
+---------------+-----------+-----------+
```

`PURGE BINARY LOGS BEFORE 'YYYY-MM-DD hh:mm:ss'` removes by date and needs the `BINLOG_ADMIN` privilege. On a source with replicas, purge in this order:

1. On each replica run `SHOW REPLICA STATUS` and note the file it is reading.
2. On the source run `SHOW BINARY LOGS`.
3. The oldest file any replica still reads is your limit; if all are up to date it is the last file.
4. Back up the files you are going to remove, if you need them for recovery.
5. Purge up to, not including, that file.

A running replica's file is never deleted, but a replica that is **disconnected** and has not yet read a purged file cannot catch up and must be rebuilt. Setting `binlog_expire_logs_seconds` high enough is the safe form of the same rule.

## Logs and the rest

Server logs are the easy part and they are covered in [PostgreSQL logs]({{ site.baseurl }}{% link _db/06-06-postgresql-logs.md %}) and [MySQL error log]({{ site.baseurl }}{% link _db/06-07-mysql-error-log.md %}): name them so they overwrite or let `logrotate` delete them. The same applies to the MySQL slow query log: rename the file, then `FLUSH SLOW LOGS` (or `mysqladmin flush-logs slow`). Plain `FLUSH LOGS` flushes every log type, and also starts a new binary log file. Other places that grow and are easy to forget:

- **Backups and WAL archives** on the same volume as the data. A full backup directory has stopped many databases. Keep them elsewhere and expire them by a policy (the Backups section).
- **Core files and heap dumps** in the data directory after a crash.
- **Tablespace and temp directories**: MySQL writes temporary tables and online DDL sort files to `tmpdir` (or `innodb_tmpdir`), and an online rebuild such as `OPTIMIZE TABLE` fails when that directory fills up.
- **Old data directories** left by a major upgrade (the Upgrades section).

> **Key idea:** When a database disk fills, look first at what holds files back: replication slots and archiving in PostgreSQL, the binlog expiry in MySQL, then logs and temp files; set the limits before you need them and never delete WAL or binlog files by hand.
