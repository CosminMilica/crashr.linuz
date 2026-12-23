---
title: "Rewrites"
order: 3
level: maintenance
summary: "Giving disk space back after a mass delete or heavy bloat: REPACK and REPACK CONCURRENTLY in PostgreSQL 19 (VACUUM FULL is deprecated), OPTIMIZE TABLE in MySQL, their locks, disk needs and the cheaper alternatives."
topics: ["REPACK", "VACUUM FULL", "OPTIMIZE TABLE", "TRUNCATE"]
takeaways:
  - "Only a rewrite returns space to the OS: `REPACK` in PostgreSQL 19, `OPTIMIZE TABLE` in InnoDB. Plain `VACUUM` and purge do not."
  - "`VACUUM FULL` is deprecated in 19 and now means the same as `REPACK`: an `ACCESS EXCLUSIVE` lock for the whole rewrite."
  - "`REPACK (CONCURRENTLY)` locks the table only for the final swap, but needs a primary key and can fail if DDL runs meanwhile."
  - "A rewrite needs free disk for a full second copy of the table and its indexes; in the test, 60 MB and 11 MB became 6 MB and 1 MB."
  - "If the table will grow back, do not rewrite it: fix autovacuum, or use `TRUNCATE` or drop a partition."
---

## Is a rewrite worth it?

The previous lessons ended with a table whose file is far bigger than its data. A rewrite builds a fresh, compact copy of the table and its indexes and swaps it in. It is expensive: it reads and writes the whole table, needs room for a second copy while it runs, and takes locks. So ask first:

| Situation | Do this |
|---|---|
| the table is updated all day and has 20% free space | nothing; the free space is the steady state and will be reused |
| a mass delete or one-off bulk update left most of the file empty, and the table will not refill | rewrite it |
| you delete old rows by date every night | stop deleting row by row: partition by date and drop old partitions (the Tuning section), or `TRUNCATE` if everything goes |
| dead rows pile up again within days | fix the cause first (autovacuum settings, a long transaction), then rewrite once |
| an index, not the table, is the bloated part | rebuild only the index (the Reindexing lesson) |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 238" role="img" aria-label="Choosing a rewrite. If the free space in the table will not be reused, you rewrite; otherwise leave it alone. In PostgreSQL 19 use REPACK with the CONCURRENTLY option, which locks the table only at the end and needs a primary key, or plain REPACK, which blocks all access while it runs. In MySQL use OPTIMIZE TABLE, an online rebuild with brief locks.">
    <defs><marker id="a0903-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="170" height="40" rx="8" /><text x="85" y="34">leave it alone</text></g>
    <g class="node node--call"><rect x="222" y="10" width="300" height="40" rx="8" /><text x="372" y="34">free space will not be reused?</text></g>
    <path class="edge" d="M222 30H172" marker-end="url(#a0903-arrow)" />
    <text class="edge-label" x="192" y="22">no</text>
    <path class="edge" d="M372 50V84H125V112" marker-end="url(#a0903-arrow)" />
    <path class="edge" d="M372 50V112" marker-end="url(#a0903-arrow)" />
    <path class="edge" d="M372 84H636V112" marker-end="url(#a0903-arrow)" />
    <text class="edge-label" x="388" y="76">yes</text>
    <g class="node node--ok"><rect x="0" y="114" width="250" height="40" rx="8" /><text x="125" y="138">PG: REPACK (CONCURRENTLY)</text></g>
    <g class="node node--proc"><rect x="277" y="114" width="190" height="40" rx="8" /><text x="372" y="138">PG: REPACK</text></g>
    <g class="node node--ok"><rect x="494" y="114" width="250" height="40" rx="8" /><text x="619" y="138">MySQL: OPTIMIZE TABLE</text></g>
    <path class="edge" d="M125 154V184" marker-end="url(#a0903-arrow)" />
    <path class="edge" d="M372 154V184" marker-end="url(#a0903-arrow)" />
    <path class="edge" d="M619 154V184" marker-end="url(#a0903-arrow)" />
    <g class="node node--muted"><rect x="0" y="186" width="250" height="40" rx="8" /><text x="125" y="210">lock only at the swap</text></g>
    <g class="node node--muted"><rect x="277" y="186" width="190" height="40" rx="8" /><text x="372" y="210">blocks all access</text></g>
    <g class="node node--muted"><rect x="494" y="186" width="250" height="40" rx="8" /><text x="619" y="210">online, brief locks</text></g>
  </svg>
  <figcaption>Each option rewrites the table; they differ in how long other sessions are locked out</figcaption>
</figure>

## PostgreSQL: REPACK

PostgreSQL 19 has a new command, `REPACK`, that replaces `VACUUM FULL` and `CLUSTER` (the old commands still work). It writes the live rows of a table into a new file, builds new indexes, swaps the files and deletes the old ones. Test it on the half-empty table from the first lesson: 500000 rows loaded, then nine in ten deleted, then a plain `VACUUM`:

```
shop=# SELECT pg_size_pretty(pg_table_size('order_events')) AS table_size,
shop-#        pg_size_pretty(pg_indexes_size('order_events')) AS index_size;
 table_size | index_size 
------------+------------
 60 MB      | 11 MB
shop=# SELECT tuple_count, pg_size_pretty(free_space) AS free, round(free_percent) AS free_pct
shop-# FROM pgstattuple('order_events');
 tuple_count | free  | free_pct 
-------------+-------+----------
       50000 | 52 MB |       87
shop=# REPACK (VERBOSE) order_events;
INFO:  repacking "public.order_events" in physical order
INFO:  "public.order_events": found 0 removable, 50000 nonremovable row versions in 7693 pages
REPACK
shop=# SELECT pg_size_pretty(pg_table_size('order_events')) AS table_size,
shop-#        pg_size_pretty(pg_indexes_size('order_events')) AS index_size;
 table_size | index_size 
------------+------------
 6168 kB    | 1112 kB
```

The index shrank by the same factor because a new one was built from scratch.

### Locks and room

| | `REPACK` | `REPACK (CONCURRENTLY)` | `VACUUM FULL` |
|---|---|---|---|
| lock while it runs | `ACCESS EXCLUSIVE`: no reads, no writes | `SHARE UPDATE EXCLUSIVE`; `ACCESS EXCLUSIVE` only for the final swap | same as `REPACK` |
| changes made meanwhile | cannot happen | captured by logical decoding and applied before the swap | cannot happen |
| extra disk | table plus indexes, as a second copy | the same, plus the captured changes on disk | same as `REPACK` |
| works on | any table, and `USING INDEX` to sort the rows physically | tables with a primary key (or a replica identity index) that are logged and not partitioned | any table |

Rules for the concurrent form, all from the documentation:

- The table needs a primary key or an index used as replica identity. Without it:

  ```
  ERROR:  cannot execute REPACK (CONCURRENTLY) on relation "no_pk"
  DETAIL:  Relation "no_pk" has no identity index.
  ```
- It cannot run on unlogged or partitioned tables, materialized views, system catalogs or inside a transaction block.
- It uses a replication slot per run, taken from `max_repack_replication_slots` (default 5, set at server start).
- It is not MVCC-safe: a snapshot older than the rewrite sees the table empty afterwards. Do not start it while long reports or a `pg_dump` run on that table.
- It can fail if another session changes the table's definition meanwhile, and if more than about 104 million rows are changed during the run.
- An **invalid index** on the table blocks any `REPACK`. Fix it first (the Reindexing lesson):

  ```
  ERROR:  cannot execute REPACK on relation "order_events"
  DETAIL:  An invalid index cannot be processed correctly: "order_events_dup_ccnew".
  HINT:  Use DROP INDEX or REINDEX.
  ```

Other facts that matter in practice:

- While it works, `REPACK` counts as one long transaction, so on a very big table it holds back vacuum in all other tables. Watch `pg_stat_activity.backend_xid` for the session.
- Give the session a big `maintenance_work_mem` (never more than the RAM you can spare) before you start; the sort and index builds use it.
- Run `ANALYZE` afterwards so the planner sees the new layout; `REPACK (ANALYZE)` does both in one command.
- Progress is in `pg_stat_progress_repack`.
- It is the wrong tool against wraparound: use `VACUUM` for that (the Wraparound lesson). `VACUUM FULL` there is even dangerous because it needs a new transaction id.
- `REPACK USING INDEX name` also **clusters**: it orders the rows like the index, which helps range scans of that key. It is a one-time ordering; later writes do not keep it.

A typical window for a table without a primary key is the quiet hour with plain `REPACK`; for a table with one, run `REPACK (CONCURRENTLY, ANALYZE) tablename` at any time of day, as long as there is room for the second copy.

> **Note:** `REPACK` is new in PostgreSQL 19. On version 18 and older the tools are `VACUUM FULL` and `CLUSTER` (both take `ACCESS EXCLUSIVE`) and the third-party `pg_repack` extension for online rewrites.

## Cheaper than a rewrite

- **`TRUNCATE`** removes all rows at once and gives the disk space back immediately, with no vacuum. It takes `ACCESS EXCLUSIVE` briefly and is not MVCC-safe for older snapshots. Use it for staging and queue tables that are emptied as a whole.
- **Drop partitions.** Old data in a partitioned table goes away with `DROP TABLE partition`, which is instant and leaves nothing to clean.
- **Trailing pages.** A plain `VACUUM` cuts off empty pages at the end of the table. `ALTER TABLE ... SET (vacuum_truncate = off)` (or `VACUUM (TRUNCATE off)`) switches that off for tables where the exclusive lock it needs is a problem.

## MySQL: OPTIMIZE TABLE

For an InnoDB table `OPTIMIZE TABLE` is an alias for `ALTER TABLE ... FORCE`: it rebuilds the table and its indexes, refreshes the statistics and releases unused space to the operating system. The message may look like an error but is not:

```
mysql> OPTIMIZE TABLE order_events;
+-------------------+----------+----------+-------------------------------------------------------------------+
| Table             | Op       | Msg_type | Msg_text                                                          |
+-------------------+----------+----------+-------------------------------------------------------------------+
| shop.order_events | optimize | note     | Table does not support optimize, doing recreate + analyze instead |
| shop.order_events | optimize | status   | OK                                                                |
+-------------------+----------+----------+-------------------------------------------------------------------+
```

On the table from the first lesson (500000 rows, then 90% deleted) the file size went from 80 MB to 14 MB:

```
mysql> SELECT name, ROUND(file_size/1024/1024) AS file_mb FROM information_schema.innodb_tablespaces
    -> WHERE name = 'shop/order_events';
+-------------------+---------+
| name              | file_mb |
+-------------------+---------+
| shop/order_events |      14 |
+-------------------+---------+
```

| Fact | Detail |
|---|---|
| lock | online DDL: the table is rebuilt in place; an exclusive lock is held only briefly at the start and the end, so reads and writes continue |
| exceptions | tables with `FULLTEXT` indexes, the `old_alter_table` setting and `--skip-new` use the slower table copy |
| disk | a second copy of the table is built, so keep free space about equal to the table |
| file per table | space goes back to the OS only if `innodb_file_per_table` is on (the default); tables in the system tablespace never shrink |
| replication | the statement is written to the binary log and runs on every replica; `OPTIMIZE NO_WRITE_TO_BINLOG TABLE` (or `LOCAL`) keeps it on one server and needs the `OPTIMIZE_LOCAL_TABLE` privilege |
| waits | like any online DDL it waits for older transactions on the table; use `lock_wait_timeout` so it does not queue behind them (see Table locks) |

InnoDB does not fragment like older engines, and pages are kept about 93% full on purpose, so a regular scheduled `OPTIMIZE` is not needed. Use it after a mass delete, or when `data_free` for a large table is a big share of the total, as the previous lesson measured. The `mysqlcheck --optimize` program (the Reindexing lesson) just sends this statement for you.

> **Key idea:** Only a rewrite returns disk to the operating system: use `REPACK (CONCURRENTLY)` or `OPTIMIZE TABLE` once, after a mass delete, check disk room first, and prefer `TRUNCATE` or dropping partitions when you can.
