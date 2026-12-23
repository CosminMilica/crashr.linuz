---
title: "Shell & clone"
order: 4
level: backup-restore
summary: "Backing up bigger MySQL servers: the parallel MySQL Shell dump and load utilities, and the clone plugin that copies the InnoDB data directory of a running server."
topics: ["MySQL Shell", "dumpInstance", "loadDump", "clone plugin"]
takeaways:
  - "MySQL Shell dump utilities write chunked, zstd-compressed files with several threads; `loadDump` loads them in parallel."
  - "`loadDump` needs `local_infile` set to `ON` on the target; it keeps a progress file, so an interrupted load resumes."
  - "`dumpInstance` includes accounts and grants, but `loadDump` loads them only with `loadUsers: true`."
  - "The clone plugin copies a running server's InnoDB data: same series only, no binary logs, no configuration."
  - "Neither tool gives point-in-time recovery by itself; keep the binary log from the moment of the copy."
---

## When `mysqldump` stops being enough

`mysqldump` writes one text stream with one thread, and the restore replays it with one thread. At a few hundred gigabytes that means hours of restore, which is an RTO you probably cannot accept. MySQL ships two answers, one logical and one physical. Both are in the official `mysql:8.4` image (MySQL Shell is installed there as `mysqlsh`; the `mysqlbinlog` program, which the next lessons need, is not).

## MySQL Shell dump and load

MySQL Shell has dump utilities that run in parallel and a loader that matches them:

| Utility | Dumps |
|---|---|
| `util.dumpInstance(dir)` | every schema except the system ones, plus accounts and grants |
| `util.dumpSchemas([names], dir)` | the named schemas |
| `util.dumpTables(schema, [tables], dir)` | the named tables |
| `util.loadDump(dir)` | loads any of the above into a server |

You can call them from the JavaScript or Python prompt, or from the command line as `util dump-schemas`, which is what scripts use. Dump the shop with two threads:

```
$ mysqlsh --uri root@localhost -- util dump-schemas shop --outputUrl=/backup/shop-dump --threads=2
Initializing...
Acquiring global read lock
Global read lock acquired
Initializing - done
Gathering information...
1 schemas will be dumped and within them 4 tables, 0 views.
Gathering information - done
All transactions have been started
Locking instance for backup
Global read lock has been released
Writing global DDL files
Writing schema metadata...
Writing DDL...
Writing table metadata...
Running data dump using 2 threads.
Dumping data...
Dumping data - done
...
Schemas dumped: 1
Tables dumped: 4
Uncompressed data size: 1.42 KB
Compressed data size: 788 bytes
Compression ratio: 1.8
Rows written: 53
```

The messages show the same idea as `mysqldump --single-transaction`: a short global read lock so that every worker thread can open a transaction with a consistent snapshot, then the lock is released and the threads read in parallel. The output directory must not exist or must be empty, and it is a folder, not one file:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 232" role="img" aria-label="Parallel dump and load. Four dump threads read table chunks from the server in parallel and write compressed chunk files into a dump directory, next to a DDL file per table and metadata files. Four load threads read the directory, create the tables, then load the chunks in parallel with LOAD DATA LOCAL INFILE into the target server and record progress in a file.">
    <defs><marker id="a1404-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="80" width="120" height="60" rx="8" /><text x="60" y="105">source</text><text x="60" y="125">server</text></g>
    <g class="node node--call"><rect x="170" y="10" width="130" height="40" rx="8" /><text x="235" y="30">thread 1</text></g>
    <g class="node node--call"><rect x="170" y="85" width="130" height="40" rx="8" /><text x="235" y="105">thread 2</text></g>
    <g class="node node--call"><rect x="170" y="160" width="130" height="40" rx="8" /><text x="235" y="180">thread N</text></g>
    <g class="node node--ok"><rect x="350" y="55" width="190" height="100" rx="8" /><text x="445" y="80">dump directory</text><text x="445" y="102">*.sql  DDL</text><text x="445" y="122">*.tsv.zst  rows</text><text x="445" y="142">*.json  metadata</text></g>
    <g class="node node--call"><rect x="590" y="85" width="150" height="40" rx="8" /><text x="665" y="105">loadDump</text></g>
    <g class="node node--proc"><rect x="590" y="170" width="150" height="50" rx="8" /><text x="665" y="190">target</text><text x="665" y="208">server</text></g>
    <path class="edge" d="M120 100L170 30" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M120 110H170" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M120 120L170 180" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M300 30L350 80" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M300 105H350" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M300 180L350 130" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M540 105H590" marker-end="url(#a1404-arrow)" />
    <path class="edge" d="M665 125V170" marker-end="url(#a1404-arrow)" />
    <text class="edge-label" x="712" y="152">load</text>
  </svg>
  <figcaption>Dump threads write chunk files; load threads read them back, many chunks of one table at the same time</figcaption>
</figure>

```
$ ls /backup/shop-dump
@.done.json
@.json
@.post.sql
@.sql
shop.json
shop.sql
shop@customers.json
shop@customers.sql
shop@customers@@0.tsv.zst
shop@customers@@0.tsv.zst.idx
...
```

Defaults worth knowing: `threads` is 4, `compression` is `zstd;level=1`, tables are split into chunks of about 64 MB (`bytesPerChunk`; a table without a primary key or unique index cannot be split and is dumped by one thread), `consistent` is true, and `users` (dumpInstance only) is true. `checksum: true` adds a checksum of the data to the dump for the load to verify. `dumpInstance` and `dumpSchemas` can write straight to S3 with the `s3BucketName` option instead of a directory.

### Loading

```
$ mysqlsh --uri root@localhost -- util load-dump /backup/shop-dump --threads=2
Loading DDL and Data from '/backup/shop-dump' using 2 threads.
Opening dump...
Opening dump - done
Target is MySQL 8.4.13. Dump was produced from MySQL 8.4.13
Scanning metadata...
...
Loading data...
Starting data load
...
4 chunks (53 rows, 1.42 KB) for 4 tables in 1 schemas were loaded in 0 sec (avg throughput 1.42 KB/s, 53.00 rows/s)
5 DDL files were executed in 0 sec.
0 warnings were reported during the load.
```

The data goes in with `LOAD DATA LOCAL INFILE`, so the target needs `local_infile` on. Without it the loader refuses before it touches anything:

```
ERROR: The 'local_infile' global system variable must be set to ON in the target server, after the server is verified to be trusted.
ERROR: local_infile disabled in server
```

Set it with `SET GLOBAL local_infile = ON` for the load and turn it off again afterwards: the setting lets a client send files to the server (and a hostile server ask a client for files), so you do not leave it on.

| `loadDump` option | Does | Default |
|---|---|---|
| `threads` | parallel loaders | 4 |
| `loadUsers` | also create the accounts and grants in the dump | `false` |
| `includeSchemas`, `excludeTables`, ... | load a part of the dump | everything |
| `checksum` | verify loaded data against the dump's checksums | `false` |
| `ignoreExistingObjects` | skip objects that already exist | `false` (it aborts) |
| `progressFile`, `resetProgress` | where progress is kept; start over | `load-progress.<uuid>.progress` in the dump |

The progress file records every finished step. If the load is interrupted, run the same command again and it continues: finished tables are skipped and half-loaded chunks are loaded again. Add `checksum: true` on dump and load to prove the rows arrived intact. A dump with `checksum` verifies like this:

```
Verifying checksum information - done
...
3 checksums were verified in 0 sec.
```

## The clone plugin

Cloning is physical and lives inside the server. It copies the InnoDB data of a running instance, consistently, either into a local directory or into another server over the network.

```
mysql> INSTALL PLUGIN clone SONAME 'mysql_clone.so';
mysql> CLONE LOCAL DATA DIRECTORY = '/backup/clone1';
mysql> SELECT ID, STATE, SOURCE, DESTINATION FROM performance_schema.clone_status;
+------+-----------+----------------+-----------------+
| ID   | STATE     | SOURCE         | DESTINATION     |
+------+-----------+----------------+-----------------+
|    1 | Completed | LOCAL INSTANCE | /backup/clone1/ |
+------+-----------+----------------+-----------------+
```

The target directory must not exist, and its parent must be writable by the operating system user that runs `mysqld`. The result is a complete data directory:

```
$ ls /backup/clone1
#clone
#innodb_redo
ib_buffer_pool
ibdata1
mysql
mysql.ibd
shop
sys
undo_001
undo_002
```

To use it, start a server on that directory. In a container that is one flag:

```
$ docker run -d -v backup:/backup -e MYSQL_ROOT_PASSWORD=pw mysql:8.4 --datadir=/backup/clone1
$ mysql -uroot -p -e "select count(*) from shop.orders"
count(*)
14
```

A remote clone (`CLONE INSTANCE FROM` a donor server) does the same over the network into an empty recipient, which is how you build a replica without a dump; the recipient restarts when it finishes, which needs a supervisor process (systemd, or `mysqld_safe`) to bring it back.

| Clone limit | Meaning for you |
|---|---|
| same series only | 8.4.x to 8.4.y works, 8.0 to 8.4 does not |
| InnoDB only | MyISAM and CSV tables arrive as empty tables |
| no binary logs | for point-in-time recovery you keep the binary log yourself |
| no configuration | the clone does not carry `my.cnf` or persisted settings; version them separately |
| one instance at a time | no multi-instance clone |

Clone makes a quick copy for new replicas, for a restore drill, or for a copy taken just before a risky change. For a long-term archive, a dump or a file-level backup is still the right object to keep. MySQL Enterprise Backup (a commercial product) covers incremental physical backups; it is outside this course.

> **Key idea:** For big MySQL data use `util.dumpInstance` and `loadDump` (parallel, chunked, resumable, `local_infile` on the target) or the clone plugin (a physical copy of InnoDB data); both give one moment in time, so keep the binary log for anything newer.
