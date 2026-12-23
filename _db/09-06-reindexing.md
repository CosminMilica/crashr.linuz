---
title: "Reindexing"
order: 6
level: maintenance
summary: "Measuring index bloat, rebuilding PostgreSQL indexes without blocking writes (REINDEX CONCURRENTLY, reindexdb), what a failed run leaves behind, integrity checks with amcheck, and CHECK TABLE and mysqlcheck in MySQL."
topics: ["REINDEX CONCURRENTLY", "pgstatindex", "amcheck", "CHECK TABLE"]
takeaways:
  - "`pgstatindex` shows `avg_leaf_density`: a new B-tree is about 90, and a value of 19 meant the index was mostly empty space."
  - "`REINDEX INDEX CONCURRENTLY` rebuilt that 2952 kB index to 312 kB without blocking writes; plain `REINDEX` blocks them."
  - "A failed concurrent build leaves an invalid index named `..._ccnew`; list `pg_index` where `indisvalid` is false and drop it."
  - "`bt_index_check` (read-level lock) is the routine corruption check; `bt_index_parent_check` blocks writes."
  - "InnoDB has no `REINDEX`: rebuild with `OPTIMIZE TABLE`; `CHECK TABLE` only finds problems, and a corrupt page can stop the server."
---

## Index bloat

An index can waste space in a way that vacuum does not repair. A B-tree page that has become completely empty is reused, but a page that still holds a few keys stays allocated. If most rows of an old key range were deleted (the pattern "delete everything older than 30 days, keep a few"), the index stays big and mostly empty, and every scan reads those pages.

`pgstatindex` (from the `pgstattuple` extension) reports it. The number to look at is `avg_leaf_density`: the share of the leaf pages used by real entries. A new index has about 90, the default fill factor. On the `order_events` table with an index on `(order_id, created_at)`, after deleting 90% of the rows and vacuuming:

```
shop=# SELECT indexrelid::regclass AS index, pg_size_pretty(pg_relation_size(indexrelid)) AS size
shop-# FROM pg_index WHERE indrelid = 'order_events'::regclass;
         index          |  size   
------------------------+---------
 order_events_pkey      | 5744 kB
 order_events_order_idx | 2952 kB
shop=# SELECT index_size, avg_leaf_density FROM pgstatindex('order_events_order_idx');
 index_size | avg_leaf_density 
------------+------------------
    3022848 |            18.96
```

About four fifths of the index is empty. Rebuild it:

```
shop=# REINDEX INDEX CONCURRENTLY order_events_order_idx;
REINDEX
shop=# SELECT index_size, avg_leaf_density FROM pgstatindex('order_events_order_idx');
 index_size | avg_leaf_density 
------------+------------------
     319488 |            88.22
```

The size dropped from 2952 kB to 312 kB. Two cautions: `pgstatindex` reads the whole index, so run it off-peak on big ones, and a density below 50 on a small index is not worth a rebuild. For indexes that are not B-trees nobody has studied bloat well; watch their size over time. Indexes of heavily updated tables may also gain from a rebuild for speed, because a fresh index keeps neighbouring pages next to each other on disk.

## REINDEX

| Form | Rebuilds |
|---|---|
| `REINDEX INDEX name` | one index |
| `REINDEX TABLE name` | all indexes of a table, and of its TOAST table |
| `REINDEX SCHEMA name` | all indexes of the tables in a schema |
| `REINDEX DATABASE` | all indexes of the current database except system catalogs |
| `REINDEX SYSTEM` | the system catalog indexes of the current database |

Add `(VERBOSE)` for progress messages. All of them take `CONCURRENTLY`.

| | plain `REINDEX` | `REINDEX ... CONCURRENTLY` |
|---|---|---|
| writes to the table | blocked until it ends | continue |
| reads | allowed, but queries that need the index wait, and the planner touches every index, so most queries wait | continue |
| lock | `ACCESS EXCLUSIVE` on the index, writes locked on the table | `SHARE UPDATE EXCLUSIVE` |
| speed | faster | slower: builds a second index and scans the table twice |
| disk | transient copy of the index | same |
| inside a transaction block | allowed for a single index or table | not allowed |
| if it fails | the old index stays | leaves an invalid index behind |

Use `CONCURRENTLY` on a live system. From a shell, `reindexdb` sends the same commands:

```
$ reindexdb --concurrently --table=order_events shop
$ reindexdb --concurrently --index=order_events_pkey shop
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 168" role="img" aria-label="REINDEX CONCURRENTLY steps. The old index keeps serving queries. A second index with the suffix ccnew is built next to it, a second pass catches up the changes made meanwhile, then the two are swapped and the old one is dropped. If the build fails, for instance on a duplicate key, the invalid ccnew index stays in the catalog until you drop it.">
    <defs><marker id="a0906-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="160" height="40" rx="8" /><text x="80" y="34">old index live</text></g>
    <g class="node node--proc"><rect x="196" y="10" width="170" height="40" rx="8" /><text x="281" y="34">build _ccnew</text></g>
    <g class="node node--proc"><rect x="402" y="10" width="160" height="40" rx="8" /><text x="482" y="34">catch up</text></g>
    <g class="node node--ok"><rect x="598" y="10" width="146" height="40" rx="8" /><text x="671" y="34">swap, drop</text></g>
    <path class="edge" d="M160 30H194" marker-end="url(#a0906-arrow)" />
    <path class="edge" d="M366 30H400" marker-end="url(#a0906-arrow)" />
    <path class="edge" d="M562 30H596" marker-end="url(#a0906-arrow)" />
    <path class="edge" d="M281 50V108" marker-end="url(#a0906-arrow)" />
    <text class="edge-label" x="332" y="86">error</text>
    <g class="node node--call"><rect x="146" y="110" width="270" height="40" rx="8" /><text x="281" y="134">invalid _ccnew stays</text></g>
  </svg>
  <figcaption>Writes continue during the whole run; a failure leaves the half-built copy for you to remove</figcaption>
</figure>

### When it fails

A concurrent build can fail, for instance when a unique index finds duplicates, when a deadlock is detected or when you cancel it. The new index stays in the catalog marked invalid, and the old one is untouched. Here is a unique build that failed on duplicate data, and the check you should have in your monitoring:

```
shop=# CREATE UNIQUE INDEX CONCURRENTLY order_events_dup ON order_events (order_id);
ERROR:  could not create unique index "order_events_dup"
DETAIL:  Key (order_id)=(1) is duplicated.
shop=# SELECT indexrelid::regclass AS invalid_index, indrelid::regclass AS on_table
shop-# FROM pg_index WHERE NOT indisvalid;
  invalid_index   |   on_table   
------------------+--------------
 order_events_dup | order_events
```

An invalid index is still updated by every write, so it costs time and space and gives nothing. `reindexdb` warns about it (`skipping reindex of invalid index`), and as the last lesson showed, a leftover `_ccnew` index even makes `REPACK` refuse the table. Drop it with `DROP INDEX` and run the reindex again, or rebuild it with `REINDEX INDEX CONCURRENTLY` (only that form can rebuild an invalid index concurrently). A leftover with the suffix `_ccold` is different: it is the old index that could not be dropped after a successful rebuild, so just drop it.

### When to reindex

- An index is very bloated (`avg_leaf_density` low and the size large).
- A test or an error shows corruption: reindexing is the first step, but see the warning below.
- After an upgrade of the operating system or its C library changed the sort order of a text collation. The B-tree order is then wrong, queries miss rows, and unique constraints may be violated. Rebuild every index on text columns that use an operating-system collation.
- After a failed concurrent build (to remove the invalid index).

Do not reindex on a calendar. A healthy index does not need it.

## Checking integrity with amcheck

`amcheck` is a contrib extension that verifies the structure of B-tree indexes and of tables. It cannot prove that data is intact, only find damage.

| Function | Checks | Lock | Notes |
|---|---|---|---|
| `bt_index_check(index, heapallindexed, checkunique)` | page order and invariants inside the B-tree; with `heapallindexed` that every table row is in the index; with `checkunique` that a unique index has no visible duplicates | `ACCESS SHARE`, as a `SELECT` | the routine check for production; works on a standby |
| `bt_index_parent_check(index, heapallindexed, rootdescend, checkunique)` | the above plus parent and child links | `SHARE` on the index and table: blocks writes and vacuum | more thorough; not allowed on a hot standby |
| `verify_heapam(table)` | rows and TOAST pointers of a table, one result row per problem | read | slower with `check_toast` |

```
shop=# CREATE EXTENSION amcheck;
shop=# SELECT bt_index_check('order_events_order_idx', true);
 bt_index_check 
----------------
 
shop=# SELECT count(*) AS problems FROM verify_heapam('order_events');
 problems 
----------
        0
```

An empty result means nothing was found: damage is reported as an error (index checks) or as rows (`verify_heapam`). To check a whole database use the `pg_amcheck` program, which runs these checks on all tables and B-tree indexes with several connections. It printed nothing and exited 0 on the test database:

```
$ pg_amcheck -U postgres -d shop --heapallindexed
$ echo $?
0
```

> **Note:** There is no general repair for what amcheck finds. `REINDEX` fixes an index whose table data is correct, but it may not fix real corruption, and it can hide the cause. A positive result calls for looking at the storage, the logs and the last upgrade, and for restoring from a backup if table pages are damaged (the Backups section). Data page checksums catch another class of damage, bit flips on disk; amcheck finds logical errors that checksums cannot.

## MySQL: no REINDEX

MySQL has no `REINDEX`. InnoDB indexes live inside the table's tablespace, so rebuilding them means rebuilding the table:

| Task | Statement |
|---|---|
| rebuild a table and all its indexes | `OPTIMIZE TABLE t` or `ALTER TABLE t ENGINE=InnoDB` (both online; the Rewrites lesson) |
| rebuild one index | `ALTER TABLE t DROP INDEX i, ADD INDEX i (cols)` in one statement, which is online DDL |
| check a table | `CHECK TABLE t` (or `mysqlcheck`) |
| fix a table | there is no `REPAIR TABLE` for InnoDB; restore from a backup |

```
mysql> CHECK TABLE shop.order_events;
+-------------------+-------+----------+----------+
| Table             | Op    | Msg_type | Msg_text |
+-------------------+-------+----------+----------+
| shop.order_events | check | status   | OK       |
+-------------------+-------+----------+----------+
```

The last row has `Msg_type` `status`, and `OK` is the answer you want. Know the limits before you run it on a live InnoDB table:

- If it finds a corrupt page the server **exits** to stop the damage from spreading, and a corrupt secondary index can do the same. A scheduled `CHECK TABLE` on production can therefore turn a latent problem into an outage: do it on a replica or a restored backup.
- It can block other threads on a large table. `CHECK TABLE t QUICK` avoids the long semaphore waits. `innodb_parallel_read_threads` above 1 speeds up the second clustered-index scan.
- It does not read the three header pages of a `.ibd` file. The `innochecksum` program checks the page checksums of a file, but only one the server does not have open, such as a copy or a restored file.
- `FOR UPGRADE` checks that a table is compatible with the running version, and the Upgrades section uses it.

`mysqlcheck` is the command-line front end to `CHECK`, `ANALYZE`, `OPTIMIZE` and `REPAIR`. The mode is an option, or the name of the program (a copy called `mysqloptimize` optimizes by default):

```
$ mysqlcheck --check --databases shop
$ mysqlcheck --analyze --databases shop
$ mysqlcheck --optimize --databases shop
$ mysqlcheck --check-upgrade --all-databases
```

It works while the server runs and is useful in a script, but note that it processes every table with the same statements, so `--optimize --all-databases` rebuilds every table of the server. Name the tables you mean.

> **Key idea:** Rebuild a bloated PostgreSQL index with `REINDEX INDEX CONCURRENTLY` and clean up invalid leftovers, check integrity with `bt_index_check` or `pg_amcheck`, and remember that InnoDB indexes are rebuilt with the table and `CHECK TABLE` is risky on a primary.
