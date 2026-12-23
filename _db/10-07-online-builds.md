---
title: "Online builds"
order: 7
level: indexes
summary: "Add and remove indexes on a live table: PostgreSQL CREATE INDEX CONCURRENTLY and invalid indexes, MySQL online DDL with ALGORITHM and LOCK, and the wait that starts every build."
topics: ["CONCURRENTLY", "INVALID index", "online DDL", "ALGORITHM=INPLACE"]
takeaways:
  - "Plain `CREATE INDEX` in PostgreSQL takes a `ShareLock` that blocks inserts, updates and deletes until the build ends."
  - "`CREATE INDEX CONCURRENTLY` allows writes but cannot run in a transaction and first waits for every older transaction."
  - "A failed concurrent build leaves an `INVALID` index that still slows writes: find it with `indisvalid` and drop it."
  - "MySQL builds a secondary index online by default; add `ALGORITHM=INPLACE, LOCK=NONE` so a wrong guess fails instead of locking."
  - "Both engines start with a wait for open transactions: a forgotten session can stall the build and the queries behind it."
---

## The problem

A big table, a new query that needs an index, and users writing to the table all day. In the first lesson `CREATE INDEX` on a million rows took about 100 ms, but on a table with hundreds of millions of rows a build takes hours. What matters is whether writes wait for it.

| | Writes during the build | Reads during the build |
|---|---|---|
| PostgreSQL `CREATE INDEX` | **blocked** until the build ends | allowed |
| PostgreSQL `CREATE INDEX CONCURRENTLY` | allowed | allowed |
| MySQL `CREATE INDEX` or `ALTER TABLE ... ADD INDEX` | allowed (online DDL) | allowed |

You can see PostgreSQL's plain build take the lock that conflicts with writes. A `ShareLock` conflicts with the `RowExclusiveLock` that every `INSERT`, `UPDATE` and `DELETE` takes on the table:

```
shop=# BEGIN;
shop=# CREATE INDEX orders_customer_idx ON orders (customer_id);
shop=# SELECT mode FROM pg_locks WHERE relation = 'orders'::regclass AND pid = pg_backend_pid() AND mode <> 'AccessShareLock';
   mode
-----------
 ShareLock
shop=# ROLLBACK;
```

## PostgreSQL: CREATE INDEX CONCURRENTLY

The keyword makes PostgreSQL build the index without that lock:

```
shop=# \timing on
shop=# CREATE INDEX orders_customer_idx ON orders (customer_id);
CREATE INDEX
Time: 122.498 ms
shop=# DROP INDEX orders_customer_idx;
shop=# CREATE INDEX CONCURRENTLY orders_customer_idx ON orders (customer_id);
CREATE INDEX
Time: 154.190 ms
```

On this idle table it is a little slower; under load it is much slower, because the concurrent build does three things the plain one does not:

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 142" role="img" aria-label="The six phases of CREATE INDEX CONCURRENTLY. One, wait for transactions that can write. Two, first table scan builds the index. Three, wait again. Four, second scan adds rows changed meanwhile. Five, wait for transactions with older snapshots. Six, mark the index valid.">
    <defs><marker id="a1007-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="2" y="4" width="210" height="38" rx="8" /><text x="107" y="23">1 wait for writers</text></g>
    <g class="node node--proc"><rect x="245" y="4" width="210" height="38" rx="8" /><text x="350" y="23">2 first scan</text></g>
    <g class="node node--call"><rect x="488" y="4" width="210" height="38" rx="8" /><text x="593" y="23">3 wait for writers</text></g>
    <g class="node node--proc"><rect x="2" y="96" width="210" height="38" rx="8" /><text x="107" y="115">4 second scan</text></g>
    <g class="node node--call"><rect x="245" y="96" width="210" height="38" rx="8" /><text x="350" y="115">5 wait: snapshots</text></g>
    <g class="node node--ok"><rect x="488" y="96" width="210" height="38" rx="8" /><text x="593" y="115">6 mark valid</text></g>
    <path class="edge" d="M212 23H245" marker-end="url(#a1007-head)" />
    <path class="edge" d="M455 23H488" marker-end="url(#a1007-head)" />
    <path class="edge" d="M593 42V69H107V96" marker-end="url(#a1007-head)" />
    <path class="edge" d="M212 115H245" marker-end="url(#a1007-head)" />
    <path class="edge" d="M455 115H488" marker-end="url(#a1007-head)" />
  </svg>
  <figcaption>Two table scans and three waits: more total work than a plain build, but writers are never blocked</figcaption>
</figure>

- It scans the table **twice**, the second time to add the rows that changed during the first scan.
- It **waits** for every transaction that could still write to the table, or that holds an older snapshot, to finish.
- It marks the index valid only at the end. Until then queries ignore it.

Rules and consequences:

- It cannot run inside a transaction block. Wrap it in `BEGIN` and it fails.
- Watch the progress in `pg_stat_progress_create_index`. If it sits at the first phase, an old transaction is holding it back. This is the output with one session holding an open transaction that had inserted a row:

```
shop=# SELECT pid, state, wait_event_type, wait_event, left(query, 45) AS query
shop-#   FROM pg_stat_activity WHERE query LIKE 'CREATE INDEX%' OR query LIKE 'BEGIN%';
 pid |  state | wait_event_type | wait_event |                    query
-----+--------+-----------------+------------+----------------------------------------------
 325 | active | Timeout         | PgSleep    | BEGIN; INSERT INTO orders (customer_id, statu
 332 | active | Lock            | virtualxid | CREATE INDEX CONCURRENTLY orders_customer_idx

shop=# SELECT phase, blocks_done, blocks_total FROM pg_stat_progress_create_index;
              phase               | blocks_done | blocks_total
----------------------------------+-------------+--------------
 waiting for writers before build |           0 |            0
```

The insert itself was never blocked by the build. The build was waiting for the insert's transaction to end, and carried on as soon as it committed. A session left "idle in transaction" can hold up the build for hours, so check for those first ([Long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %}) explains why they hurt).

### A failed build leaves an invalid index

If a concurrent build fails, for example because a unique index finds duplicates, PostgreSQL does not roll back the half-built index. It stays in the catalog marked `INVALID`:

```
shop=# CREATE UNIQUE INDEX CONCURRENTLY orders_customer_uniq ON orders (customer_id);
ERROR:  could not create unique index "orders_customer_uniq"
DETAIL:  Key (customer_id)=(1) is duplicated.
shop=# \d orders
Indexes:
    "orders_pkey" PRIMARY KEY, btree (id)
    "orders_customer_uniq" UNIQUE, btree (customer_id) INVALID
```

Queries never use an invalid index, but every write still updates it. Find them in the catalog and drop them concurrently, then try again after fixing the cause (or use `REINDEX INDEX CONCURRENTLY`):

```sql
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
DROP INDEX CONCURRENTLY orders_customer_uniq;
```

> **Note:** A unique index built concurrently starts enforcing uniqueness before it finishes. Other sessions can get duplicate-key errors from an index that is still being built, and that may eventually fail.

`DROP INDEX CONCURRENTLY` removes an index without blocking queries on the table. Like the build, it cannot run inside a transaction block.

## MySQL: online DDL

InnoDB creates and drops a secondary index **in place** while the table stays open for reads and writes. It records the changes made during the build in a log and applies them at the end. On the million-row `orders` it took half a second:

```
mysql> SELECT NOW(6);
| 2026-12-23 12:34:45.183705 |
mysql> ALTER TABLE orders ADD INDEX orders_status_idx (status), ALGORITHM=INPLACE, LOCK=NONE;
mysql> SELECT NOW(6);
| 2026-12-23 12:34:45.679514 |
```

The two clauses state what you require:

| Clause | Values | Meaning |
|---|---|---|
| `ALGORITHM` | `INSTANT`, `INPLACE`, `COPY` | how the change is made: metadata only, in the existing table, or by copying the table |
| `LOCK` | `NONE`, `SHARED`, `EXCLUSIVE` | what other sessions may do: read and write, read only, nothing |

If you omit them, MySQL picks the least disruptive pair that the operation supports. If you write them and the operation cannot meet them, the statement fails at once with an error and changes nothing, instead of quietly locking the table. That makes the explicit form the one to use in migrations:

```
mysql> ALTER TABLE orders ADD INDEX orders_tmp_idx (ordered_at), ALGORITHM=COPY, LOCK=NONE;
ERROR 1846 (0A000): LOCK=NONE is not supported. Reason: COPY algorithm requires a lock. Try LOCK=SHARED.
mysql> ALTER TABLE customers MODIFY country CHAR(3) NOT NULL, ALGORITHM=INSTANT;
ERROR 1846 (0A000): ALGORITHM=INSTANT is not supported. Reason: Need to rebuild the table to change column type. Try ALGORITHM=COPY/INPLACE.
```

Adding or dropping a plain secondary index is `INPLACE` with `LOCK=NONE`. Some index operations need more: changing a primary key rebuilds the table, and a `FULLTEXT` or `SPATIAL` index has its own limits (the table of operations in the manual lists each one).

Costs to plan for:

- **Disk.** Building sorts the key data in temporary files in the MySQL temporary directory, and concurrent writes go to a temporary log capped by `innodb_online_alter_log_max_size`. If the log fills up because the table is too busy, the build fails with `DB_ONLINE_LOG_TOO_BIG`, and the concurrent transactions that were not yet committed are rolled back.
- **A short exclusive moment.** The build needs an exclusive metadata lock at the start and at the end.
- **Replicas.** The statement is replicated and runs again on every replica, where it can lag the replica while it builds.

## The wait at the start

In both engines, the build has to wait for transactions that are already using the table. In MySQL, an open transaction that has read the table holds a metadata lock, and the `ALTER` waits for it:

```
mysql> SELECT id, state, LEFT(info, 60) AS info FROM information_schema.processlist
    ->   WHERE info LIKE 'ALTER%' OR info LIKE 'SELECT SLEEP%';
| id | state                           | info                                                         |
| 25 | User sleep                      | SELECT SLEEP(8)                                              |
| 26 | Waiting for table metadata lock | ALTER TABLE orders ADD INDEX orders_tmp_idx (ordered_at), AL |
```

Session 25 had read `orders` in a transaction and was idle. The `ALTER` in session 26 holds a shared lock and has an exclusive one pending. Statements that arrive after it queue behind it, which is how one forgotten transaction turns a harmless migration into an outage; [Table locks]({{ site.baseurl }}{% link _db/04-05-table-locks.md %}) shows the queue in both engines. Before a build, look for long transactions, and in PostgreSQL consider `SET lock_timeout = '5s'` in the migration session, so that it gives up instead of queueing. The Upgrades & migrations section builds a full routine around this.

## Replacing an index

To change an index definition, build the new one first, check that queries use it, and only then drop the old one:

| Step | PostgreSQL | MySQL |
|---|---|---|
| 1 | `CREATE INDEX CONCURRENTLY new_idx ...` | `ALTER TABLE t ADD INDEX new_idx (...), ALGORITHM=INPLACE, LOCK=NONE` |
| 2 | check plans and `pg_stat_user_indexes` | check plans, `sys.schema_unused_indexes` |
| 3 | `DROP INDEX CONCURRENTLY old_idx` | `ALTER TABLE t DROP INDEX old_idx` (or hide it first) |

> **Key idea:** On a live table build indexes without blocking writers: `CREATE INDEX CONCURRENTLY` in PostgreSQL (and clean up any `INVALID` leftover), `ALGORITHM=INPLACE, LOCK=NONE` in MySQL, and in both engines check for old transactions first.
