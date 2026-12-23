---
title: "Buffer pool & redo"
order: 7
level: storage-internals
summary: "InnoDB's memory and log path: the buffer pool and its LRU, dirty pages and checkpoints, the redo log files and their capacity, commit durability, the doublewrite buffer, and a reading guide to SHOW ENGINE INNODB STATUS."
topics: ["buffer pool", "redo log", "doublewrite", "innodb_redo_log_capacity"]
takeaways:
  - "InnoDB changes pages in the buffer pool and writes a redo record; the redo log is flushed at commit and the pages later."
  - "Redo is kept in 32 files in `#innodb_redo` sharing `innodb_redo_log_capacity` (100 MB by default); the log is circular."
  - "When redo used (`Innodb_redo_log_logical_size`) nears the capacity, InnoDB flushes dirty pages harder and writes stall."
  - "The doublewrite files protect against torn 16 KB pages, like PostgreSQL's full-page images, and the redo log is not the binary log."
  - "`Innodb_buffer_pool_reads` over `Innodb_buffer_pool_read_requests` gives the miss ratio; `SHOW ENGINE INNODB STATUS` has the LOG section."
---

## The same idea, other names

InnoDB solves the problem of the last two lessons in the same way as PostgreSQL: change pages in memory, write a sequential log at commit, write the pages later. Only the names and some details differ.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 176" role="img" aria-label="Path of a change in InnoDB. The client change goes to a page in the buffer pool, and a redo record goes to the log buffer. At commit the log buffer is flushed to the redo log files in the #innodb_redo directory. In the background the dirty page is flushed from the buffer pool through the doublewrite files to the tablespace files.">
    <defs><marker id="a0807-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="64" width="110" height="44" rx="8" /><text x="55" y="86">client</text></g>
    <g class="node node--proc"><rect x="190" y="0" width="170" height="44" rx="8" /><text x="275" y="22">buffer pool</text></g>
    <g class="node node--call"><rect x="190" y="128" width="170" height="44" rx="8" /><text x="275" y="150">log buffer</text></g>
    <g class="node node--muted"><rect x="410" y="0" width="150" height="44" rx="8" /><text x="485" y="22">doublewrite</text></g>
    <g class="node node--muted"><rect x="610" y="0" width="138" height="44" rx="8" /><text x="679" y="22">.ibd files</text></g>
    <g class="node node--ok"><rect x="410" y="128" width="338" height="44" rx="8" /><text x="579" y="150">#innodb_redo (fsync)</text></g>
    <path class="edge" d="M110 78H150V22H180" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M110 94H150V150H180" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M360 22H400" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M560 22H600" marker-end="url(#a0807-arrow)" />
    <path class="edge" d="M360 150H400" marker-end="url(#a0807-arrow)" />
  </svg>
  <figcaption>The top row is the data path, done in the background; the bottom row is what a commit waits for</figcaption>
</figure>

| PostgreSQL | InnoDB | Same job |
|---|---|---|
| `shared_buffers` | buffer pool | page cache inside the server |
| WAL buffers | log buffer | memory in front of the log file |
| `pg_wal` segment files | `#innodb_redo` files | the sequential log |
| checkpoint | checkpoint | bound the log needed for recovery |
| full-page images in WAL | doublewrite buffer | survive a torn page write |
| WAL records replayed by recovery | redo records replayed by recovery | roll forward |

The settings of this server for what follows:

```
mysql> SELECT @@innodb_buffer_pool_size / 1024 / 1024 AS pool_mb, @@innodb_buffer_pool_instances AS instances,
    ->        @@innodb_old_blocks_pct AS old_pct, @@innodb_redo_log_capacity / 1024 / 1024 AS redo_mb,
    ->        @@innodb_log_buffer_size / 1024 / 1024 AS log_buffer_mb, @@innodb_flush_log_at_trx_commit AS flush_at_commit,
    ->        @@innodb_doublewrite AS doublewrite, @@innodb_flush_method AS flush_method;
+--------------+-----------+---------+--------------+---------------+-----------------+-------------+--------------+
| pool_mb      | instances | old_pct | redo_mb      | log_buffer_mb | flush_at_commit | doublewrite | flush_method |
+--------------+-----------+---------+--------------+---------------+-----------------+-------------+--------------+
| 128.00000000 |         1 |      37 | 100.00000000 |   64.00000000 |               1 | ON          | O_DIRECT     |
+--------------+-----------+---------+--------------+---------------+-----------------+-------------+--------------+
```

## The buffer pool

The buffer pool caches table and index pages (16 KB each) in memory. A page that is not there is read from the `.ibd` file first. By default it is 128 MB, which is a placeholder for any real server; sizing it is the first job of the Tuning section.

The pool is managed as a list in two parts: the *young* head holds recently used pages, and the *old* tail (37% by default, `innodb_old_blocks_pct`) holds the rest. A page read from disk is inserted at the **midpoint**, the head of the old part, and moves to the young part only when it is used again. This protects the cache from a big scan, such as a `mysqldump` or a `SELECT` without `WHERE`: it passes through the old part and leaves, instead of pushing out everything hot.

Two counters tell you how well the pool works:

```
mysql> SHOW STATUS WHERE variable_name IN ('Innodb_buffer_pool_pages_total', 'Innodb_buffer_pool_pages_data',
    ->   'Innodb_buffer_pool_pages_dirty', 'Innodb_buffer_pool_read_requests', 'Innodb_buffer_pool_reads');
+----------------------------------+---------+
| Variable_name                    | Value   |
+----------------------------------+---------+
| Innodb_buffer_pool_pages_data    | 7168    |
| Innodb_buffer_pool_pages_dirty   | 0       |
| Innodb_buffer_pool_pages_total   | 8192    |
| Innodb_buffer_pool_read_requests | 8802345 |
| Innodb_buffer_pool_reads         | 2519    |
+----------------------------------+---------+
```

`read_requests` counts all logical reads, `reads` the ones that had to go to disk. Their ratio, here 2519 / 8,802,345, is a 99.97% hit rate. Watch `reads` per second over time rather than the lifetime ratio: a database that is slow because the working set no longer fits shows a rising `Innodb_buffer_pool_reads` rate. `pages_dirty` are pages changed in memory and not yet written to the tablespace.

A **dirty page** is written by background flushing, and also when a checkpoint needs its log space back. A change to a secondary index page that is not in memory could be parked in the **change buffer** (a part of the pool, `innodb_change_buffer_max_size`, 25%, which is also saved in the system tablespace), to be merged when the page is read later. In 8.4 this is off by default (`innodb_change_buffering` is `none`), so you will rarely meet it.

## The redo log

Every change to a page produces a **redo record**, appended to the log buffer (64 MB here) and from there to the redo files. The log is circular and bounded: the oldest part is released as the **checkpoint** advances, that is, as the pages it describes are flushed. The files:

```
$ ls /var/lib/mysql/#innodb_redo
#ib_redo129  #ib_redo130  #ib_redo131  ... #ib_redo155  #ib_redo156_tmp  #ib_redo157_tmp  ... #ib_redo160_tmp
```

InnoDB keeps 32 files, each 1/32 of `innodb_redo_log_capacity` (100 MB by default, so 3.2 MB here). The **ordinary** files (129 to 155 in this listing, 27 of them) are in use, and the **spare** ones (`_tmp`) wait for their turn; the numbers keep growing as files are recycled. Each file covers a range of log sequence numbers (LSN), the same kind of byte position as in PostgreSQL:

```
mysql> SELECT file_id, file_name, start_lsn, end_lsn, size_in_bytes, is_full
    -> FROM performance_schema.innodb_redo_log_files ORDER BY file_id LIMIT 3;
+---------+----------------------------+-----------+-----------+---------------+---------+
| file_id | file_name                  | start_lsn | end_lsn   | size_in_bytes | is_full |
+---------+----------------------------+-----------+-----------+---------------+---------+
|     129 | ./#innodb_redo/#ib_redo129 | 422451200 | 425725952 |       3276800 |       1 |
|     130 | ./#innodb_redo/#ib_redo130 | 425725952 | 429000704 |       3276800 |       1 |
|     131 | ./#innodb_redo/#ib_redo131 | 429000704 | 432275456 |       3276800 |       1 |
+---------+----------------------------+-----------+-----------+---------------+---------+
```

The status variables show where the log stands. This is a bulk insert of 300,000 rows, read right after it and then twenty seconds later:

```
mysql> SELECT variable_name, variable_value FROM performance_schema.global_status
    -> WHERE variable_name IN ('Innodb_redo_log_current_lsn', 'Innodb_redo_log_flushed_to_disk_lsn', 'Innodb_redo_log_checkpoint_lsn',
    ->   'Innodb_redo_log_logical_size', 'Innodb_redo_log_capacity_resized', 'Innodb_buffer_pool_pages_dirty') ORDER BY 1;
+-------------------------------------+----------------+
| variable_name                       | variable_value |
+-------------------------------------+----------------+
| Innodb_buffer_pool_pages_dirty      | 2619           |
| Innodb_redo_log_capacity_resized    | 104857600      |
| Innodb_redo_log_checkpoint_lsn      | 459325079      |
| Innodb_redo_log_current_lsn         | 508823704      |
| Innodb_redo_log_flushed_to_disk_lsn | 508823704      |
| Innodb_redo_log_logical_size        | 49499136       |
+-------------------------------------+----------------+

(20 seconds later)
+--------------------------------+----------------+
| variable_name                  | variable_value |
+--------------------------------+----------------+
| Innodb_buffer_pool_pages_dirty | 0              |
| Innodb_redo_log_checkpoint_lsn | 508829565      |
| Innodb_redo_log_current_lsn    | 508829565      |
| Innodb_redo_log_logical_size   | 512            |
+--------------------------------+----------------+
```

`current_lsn` minus `checkpoint_lsn` is the redo that crash recovery would have to replay, 49.5 MB at the first reading and 47% of the capacity. As the background flush wrote the dirty pages, the checkpoint caught up and `logical_size` fell back to the 512-byte minimum. **Redo in use is the number to watch**: compare `Innodb_redo_log_logical_size` with `Innodb_redo_log_capacity_resized`.

If the log fills faster than pages can be flushed, InnoDB flushes more aggressively as it approaches the capacity, and finally makes transactions wait for space. That is the InnoDB form of PostgreSQL's too-frequent checkpoints, and the cure is the same: more capacity. The capacity can be changed while the server runs:

```
mysql> SET GLOBAL innodb_redo_log_capacity = 209715200;
mysql> SHOW STATUS LIKE 'Innodb_redo_log_capacity_resized';
+----------------------------------+-----------+
| Variable_name                    | Value     |
+----------------------------------+-----------+
| Innodb_redo_log_capacity_resized | 209715200 |
+----------------------------------+-----------+
```

The old setting `innodb_log_file_size` times `innodb_log_files_in_group` still works when `innodb_redo_log_capacity` is not set, but it is the legacy form.

> **Note:** **The redo log is not the binary log.** Redo belongs to InnoDB, records page changes, is circular and exists for crash recovery. The binary log belongs to the MySQL server, records logical changes of committed transactions, is not circular, and is what replication and point-in-time recovery read. Binary logs are on by default in 8.4 and expire after 30 days (`binlog_expire_logs_seconds` is 2592000); after the three bulk loads of 300,000 rows made for this section, `binlog.000002` was already about 167 MB. Redo size is bounded by configuration; binary log size is bounded only by how fast you purge it.

## What a commit waits for

At commit InnoDB writes the transaction's redo to the log file and, depending on `innodb_flush_log_at_trx_commit`, flushes it:

| Value | At commit | A server or OS crash can lose |
|---|---|---|
| `1` (default) | redo written and flushed to disk | nothing committed |
| `2` | redo written to the file (the OS cache), flushed about once per second | up to about a second of commits on an OS crash or power loss |
| `0` | redo written and flushed about once per second | up to about a second of commits, even on a `mysqld` crash |

InnoDB's own recovery works with every value: transactions are either applied whole or not at all. With binary logging on, durable replication needs `sync_binlog = 1` as well (the default here); the Tuning section works through the combinations, and a long transaction with a huge redo volume is one more reason to keep transactions short. `innodb_flush_method` (`O_DIRECT` here) controls whether data files bypass the operating system's page cache; the redo log still goes through `fsync` as in the [Latency & caching]({{ site.baseurl }}{% link _perf/08-03-latency-and-caching.md %}) lesson.

## The doublewrite buffer

Redo records describe changes to a page, and like PostgreSQL's small WAL records they cannot repair a page whose write was interrupted halfway. InnoDB's answer is the **doublewrite buffer**: before dirty pages are written to their place in the `.ibd` files, they are first written, as one big sequential chunk with a single `fsync`, to the doublewrite files. If a crash tears a page in its real place, recovery finds an intact copy in the doublewrite files.

```
$ ls -l /var/lib/mysql/#ib_16384_*
-rw-r----- 1 mysql mysql  4194304 Dec 23 12:35 /var/lib/mysql/#ib_16384_0.dblwr
-rw-r----- 1 mysql mysql 12582912 Dec 23 12:35 /var/lib/mysql/#ib_16384_1.dblwr

mysql> SHOW STATUS LIKE 'Innodb_dblwr%';
+----------------------------+-------+
| Variable_name              | Value |
+----------------------------+-------+
| Innodb_dblwr_pages_written | 27345 |
| Innodb_dblwr_writes        | 239   |
+----------------------------+-------+
```

Two files by default, one for pages flushed from the flush list and one for pages flushed from the LRU list (the name carries the page size, 16384). About 114 pages go out per write operation. This does not double the I/O, because the first write is large and sequential. `innodb_doublewrite = ON` is the default and the safe setting; `DETECT_ONLY` only detects torn pages, and `OFF` should be left to benchmarks. On storage that guarantees atomic 16 KB writes it is unnecessary, but only the storage vendor can promise that.

## Reading SHOW ENGINE INNODB STATUS

`SHOW ENGINE INNODB STATUS\G` prints a long report. The two sections of this lesson, trimmed (taken on an idle server, so every LSN is the same):

```
---
LOG
---
Log sequence number          508829565
Log buffer assigned up to    508829565
Log buffer completed up to   508829565
Log written up to            508829565
Log flushed up to            508829565
Added dirty pages up to      508829565
Pages flushed up to          508829565
Last checkpoint at           508829565
Log minimum file id is       129
Log maximum file id is       155
----------------------
BUFFER POOL AND MEMORY
----------------------
Buffer pool size   8192
Free buffers       1024
Database pages     7168
Old database pages 2626
Modified db pages  0
Pages made young 800, not young 1173922
Buffer pool hit rate 1000 / 1000, young-making rate 0 / 1000 not 1 / 1000
```

| Line | Reading |
|---|---|
| `Log sequence number` vs `Last checkpoint at` | the difference is the redo that recovery would replay |
| `Log flushed up to` behind `Log sequence number` | redo is written but not yet flushed to disk |
| `Buffer pool size` / `Free buffers` | in pages of 16 KB; no free buffers is normal on a warm server |
| `Modified db pages` | dirty pages not yet flushed |
| `Pages made young` / `not young` | pages promoted to the young part of the list, and pages that stayed in the old part; a huge `not young` after a scan is the midpoint rule at work |
| `Buffer pool hit rate 1000 / 1000` | cache hits per thousand reads in the last interval |

The full report, with its transaction and semaphore sections, is the subject of the Monitoring section.

> **Key idea:** InnoDB writes redo at commit and flushes pages later, with the buffer pool as cache and the doublewrite files as protection against torn pages. The two numbers that matter are the buffer pool miss rate and how much of the redo capacity is in use; both are visible in status variables you can alert on.
