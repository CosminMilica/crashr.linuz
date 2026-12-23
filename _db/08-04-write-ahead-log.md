---
title: "Write-ahead log"
order: 4
level: storage-internals
summary: "The PostgreSQL WAL: log first, data later; reading the records of one transaction, LSNs and segment files, what a commit waits for, full-page images, and why pg_wal must never be cleaned by hand."
topics: ["WAL", "LSN", "pg_walinspect", "full_page_writes"]
takeaways:
  - "Changes are logged in the WAL before the data page may be written; COMMIT returns after its WAL records are flushed to disk."
  - "An LSN is a byte position in the WAL, so subtracting two LSNs gives the bytes of WAL between them."
  - "WAL lives in 16 MB segment files in `pg_wal`; archiving, replication slots and `wal_keep_size` decide how long they stay."
  - "Never delete files from `pg_wal` to free space: crash recovery needs them, and the right fix is to find what holds them."
  - "The first change to a page after a checkpoint logs the whole page, which protects against torn writes but inflates WAL."
---

## Log first, data later

The data files are not written when you commit. They are written later, in the background, in big batches, because writing random 8 kB pages for every transaction would make every commit slow. That creates a problem: if the server dies after a commit but before the page reaches the disk, the change would be lost.

The answer is the **write-ahead log** (WAL): a sequential record of every change, written *before* the change may reach a data file. The rule has two halves:

1. A modified page may be written to its data file only after the log records describing the change are safely on disk.
2. `COMMIT` returns to the client only after the log records of the transaction, including its commit record, are flushed to disk.

A sequential append plus one flush is much cheaper than flushing every changed data page. After a crash the server replays the log and the data files catch up (the next lesson shows it). The same log is what streaming replication and point-in-time recovery read, which is why backups and replicas depend on it.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 176" role="img" aria-label="Path of a change. The backend changes the page in shared buffers, which is a memory copy, and writes a record to the WAL buffers. At COMMIT the WAL buffers are flushed with fsync to the WAL segment files in pg_wal. Later, the checkpointer and background writer write the dirty page from shared buffers to the data files.">
    <defs><marker id="a0804-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="62" width="150" height="44" rx="8" /><text x="75" y="84">backend</text></g>
    <g class="node node--proc"><rect x="270" y="0" width="190" height="44" rx="8" /><text x="365" y="22">shared buffers</text></g>
    <g class="node node--call"><rect x="270" y="124" width="190" height="44" rx="8" /><text x="365" y="146">WAL buffers</text></g>
    <g class="node node--muted"><rect x="580" y="0" width="168" height="44" rx="8" /><text x="664" y="22">data files</text></g>
    <g class="node node--ok"><rect x="580" y="124" width="168" height="44" rx="8" /><text x="664" y="146">pg_wal</text></g>
    <path class="edge" d="M150 76H210V22H260" marker-end="url(#a0804-arrow)" />
    <path class="edge" d="M150 92H210V146H260" marker-end="url(#a0804-arrow)" />
    <text class="edge-label" x="206" y="14">1 change page</text>
    <text class="edge-label" x="206" y="166">2 log it</text>
    <path class="edge" d="M460 22H570" marker-end="url(#a0804-arrow)" />
    <text class="edge-label" x="515" y="14">later</text>
    <path class="edge" d="M460 146H570" marker-end="url(#a0804-arrow)" />
    <text class="edge-label" x="515" y="138">fsync</text>
  </svg>
  <figcaption>The commit waits for the bottom path only; the top path (checkpointer and background writer) runs on its own schedule</figcaption>
</figure>

## One transaction in the log

The `pg_walinspect` extension decodes WAL records with SQL (superuser, or a role that has been granted access). Take the position before and after a small transaction and list what lies in between:

```
shop=# CREATE EXTENSION pg_walinspect;
shop=# SELECT pg_current_wal_lsn() AS before \gset
shop=# BEGIN;
shop=*# INSERT INTO customers (email, name, country) VALUES ('ioana.dima@example.com', 'Ioana Dima', 'RO');
shop=*# UPDATE products SET price = 25.50 WHERE sku = 'MS-002';
shop=*# COMMIT;
shop=# SELECT pg_current_wal_lsn() AS after \gset
shop=# SELECT start_lsn, xid, resource_manager AS rmgr, record_type, record_length AS len, fpi_length AS fpi
shop-#   FROM pg_get_wal_records_info(:'before', :'after');
 start_lsn  | xid |    rmgr     |   record_type   | len  | fpi
------------+-----+-------------+-----------------+------+------
 0/0E3B1CC8 |   0 | XLOG        | FPI_FOR_HINT    | 8233 | 8184
 0/0E3B3D10 |   0 | Heap2       | PRUNE_ON_ACCESS |   82 |    0
 0/0E3B3D68 | 698 | Sequence    | LOG             |   99 |    0
 0/0E3B3DD0 | 698 | Heap        | INSERT          |  111 |    0
 0/0E3B3E40 | 698 | Btree       | INSERT_LEAF     |   64 |    0
 0/0E3B3E80 | 698 | Btree       | INSERT_LEAF     |   80 |    0
 0/0E3B3ED0 | 698 | Heap        | HOT_UPDATE      |   71 |    0
 0/0E3B3F18 | 698 | Transaction | COMMIT          |   34 |    0
(8 rows)
```

(`\gset` is a `psql` command that stores a result in a variable; `:'before'` pastes it back as a quoted value.)

Read the rows as a story. Transaction 698 wrote a log record for the new identity value (`Sequence`), for the new row in the table (`Heap INSERT`), for one entry in each of the two indexes of `customers` (the primary key and the unique email, the two `Btree INSERT_LEAF` records), for the price change (`HOT_UPDATE`, the cheap kind from the last lesson) and finally a `COMMIT` record. The first two records have `xid` 0: they are housekeeping that happened on the way (a full-page image and a page cleanup), not part of the transaction. Each record is small, tens to a hundred bytes, and describes the *change*, not the whole page.

The log position is a **log sequence number** (LSN), a byte offset that only grows. Two LSNs can be subtracted:

```
shop=# SELECT :'after'::pg_lsn - :'before'::pg_lsn AS wal_bytes;
 wal_bytes
-----------
      8824
(1 row)
```

8824 bytes, of which 8233 are the full-page image in the first record. The same arithmetic on two readings of `pg_current_wal_lsn()` is the standard way to measure how fast a server generates WAL, and the difference between a primary's LSN and a standby's replay LSN is the replication lag in bytes.

## Segment files

The log is stored in files of 16 MB in `pg_wal` (the size is chosen at `initdb --wal-segsize`). An LSN maps to a file name and an offset in it:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>00000001</code><small>timeline</small></span>
    <span class="part part--2"><code>00000000</code><small>high 32 bits of the LSN</small></span>
    <span class="part part--3"><code>0000000E</code><small>segment number</small></span>
  </div>
  <figcaption>The file that holds LSN 0/0E3B3F18 is 00000001000000000000000E; names increase forever and never wrap in practice</figcaption>
</figure>

```
shop=# SELECT * FROM pg_walfile_name_offset(pg_current_wal_lsn());
        file_name         | file_offset
--------------------------+-------------
 00000001000000000000000E |     3882816
(1 row)

shop=# SELECT name, size FROM pg_ls_waldir();
           name           |   size
--------------------------+----------
 00000001000000000000000F | 16777216
 00000001000000000000000E | 16777216
 00000001000000000000000D | 16777216
 00000001000000000000000C | 16777216
 00000001000000000000000B | 16777216
 00000001000000000000000A | 16777216
 000000010000000000000009 | 16777216
 000000010000000000000008 | 16777216
(8 rows)
```

The timeline number changes after a point-in-time recovery or a failover (the High availability section explains why). Files are always full size from the moment they are created. Segments that are no longer needed are **recycled**: renamed to become future segments, or removed. A segment is still needed while any of these holds it:

| What keeps WAL | Why | Where to look |
|---|---|---|
| the last checkpoint and everything after it | crash recovery starts there | `pg_control_checkpoint()` |
| archiving is behind or failing | a segment cannot be recycled before it is archived | `pg_stat_archiver` (Backups section) |
| a standby or replication slot has not consumed it | the slot promises to keep what the consumer needs | `pg_replication_slots` (Replication section) |
| `wal_keep_size` | a fixed amount kept for standbys without slots | setting |
| a burst above `max_wal_size` | removed again at the next checkpoints | next lesson |

> **Note:** When the `pg_wal` volume is full, the server stops: it cannot log, so it cannot commit. The tempting fix is to delete old segment files. **Do not.** A segment that looks old may be the one crash recovery starts from, or the one a standby still needs, and removing it can leave a cluster that does not start. Find out what holds the WAL (a dead replication slot is the usual cause, a failing archive command the second), fix that, and add space if you must. Alerts on the volume (the Monitoring section) come first.

## What a commit waits for

At `COMMIT`, the backend writes its WAL records to the file and asks the operating system to flush them (`fsync` or the platform's equivalent, chosen by `wal_sync_method`). Only when the disk acknowledges does the client get `COMMIT`. That wait is the floor of your commit latency, which is why WAL on slow or network storage hurts every write. The file system and its caches are the subject of the [Latency & caching]({{ site.baseurl }}{% link _perf/08-03-latency-and-caching.md %}) lesson in the performance course.

Because the log is sequential and many transactions can share one flush ("group commit"), the cost per commit goes down under load.

The wait can be relaxed per session or per transaction with `synchronous_commit`:

| `synchronous_commit` | Commit returns when | Risk |
|---|---|---|
| `on` (default) | the WAL is flushed locally | none for a server crash |
| `off` | immediately, before the flush | a crash loses the last few transactions (the window is up to about three times `wal_writer_delay`), but the database stays consistent |
| `remote_write`, `remote_apply`, `local` | variants that also wait for, or skip, standbys | the Replication section covers them |

`off` is data loss, never corruption, and fine for data you can rebuild, such as event counters. **`fsync = off` is different: a crash can corrupt the whole cluster.** Never use it on a database you want to keep. The Tuning section weighs the durability trade-offs of both engines side by side.

Settings that decide this lesson, as this server reports them:

```
shop=# SELECT name, setting, unit FROM pg_settings
shop-#  WHERE name IN ('wal_level','synchronous_commit','full_page_writes','wal_buffers','wal_compression','wal_sync_method','fsync')
shop-#  ORDER BY 1;
        name        |  setting  | unit
--------------------+-----------+------
 fsync              | on        |
 full_page_writes   | on        |
 synchronous_commit | on        |
 wal_buffers        | 512       | 8kB
 wal_compression    | off       |
 wal_level          | replica   |
 wal_sync_method    | fdatasync |
(7 rows)
```

`wal_level` decides how much detail goes into the log: `replica` (the default) is enough for archiving and streaming replication, `logical` adds what logical replication needs, and `minimal` is for servers with neither. `wal_buffers` is the memory area in front of the file, 512 pages of 8 kB, 4 MB here.

## Full-page images

One risk is left that small change records cannot cover: a page is 8 kB, but a disk writes in smaller sectors. A power cut in the middle of a page write can leave half old and half new data, a **torn page**, and replaying "change this row" on a torn page cannot repair it. PostgreSQL solves it by logging the **complete page** the first time it changes after a checkpoint (`full_page_writes = on`). Crash recovery then restores the page image first and applies the later small records on top.

Force a checkpoint and change the same row twice:

```
shop=# CHECKPOINT;
shop=# SELECT pg_current_wal_lsn() AS before \gset
shop=# UPDATE products SET price = 26.00 WHERE sku = 'MS-002';
shop=# UPDATE products SET price = 26.50 WHERE sku = 'MS-002';
shop=# SELECT pg_current_wal_lsn() AS after \gset
shop=# SELECT start_lsn, resource_manager AS rmgr, record_type, record_length AS len, fpi_length AS fpi
shop-#   FROM pg_get_wal_records_info(:'before', :'after');
 start_lsn  |    rmgr     | record_type  | len | fpi
------------+-------------+--------------+-----+-----
 0/0E3B40C0 | XLOG        | FPI_FOR_HINT | 625 | 576
 0/0E3B4338 | Heap        | HOT_UPDATE   |  74 |   0
 0/0E3B4388 | Transaction | COMMIT       |  34 |   0
 0/0E3B43B0 | Heap        | HOT_UPDATE   |  76 |   0
 0/0E3B4400 | Transaction | COMMIT       |  34 |   0
(5 rows)
```

The first touch after the checkpoint logs a page image (576 bytes: the unused middle of the page is left out); the second update of the same page logs only the small change record. The consequences are practical:

- **WAL volume spikes right after every checkpoint**, because many pages are touched for the first time. More frequent checkpoints mean more full-page images.
- `wal_compression` compresses these images and can cut WAL volume noticeably, for a little CPU.
- File systems that never write partial pages (ZFS is the documented example) let you turn `full_page_writes` off; do it only if you are sure of the storage.

MySQL solves the same torn-page problem with a different mechanism, the doublewrite buffer, described in the InnoDB lessons of this section.

> **Key idea:** WAL turns a random-write problem into a sequential one: log the change, flush at commit, write the pages later. That makes commits fast and crashes survivable, and it makes `pg_wal` the one directory you must watch, size, and never clean by hand.
