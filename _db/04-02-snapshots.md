---
title: "Snapshots"
order: 2
level: transactions
summary: "How MVCC lets readers and writers work at the same time: PostgreSQL keeps old row versions in the table, InnoDB rebuilds them from the undo log, and what each design costs you."
topics: ["MVCC", "xmin", "undo log", "snapshot"]
takeaways:
  - "With MVCC a plain `SELECT` reads an old version of a locked row and never waits for the writer."
  - "PostgreSQL writes every `UPDATE` as a new row version in the table; `VACUUM` removes the dead ones later."
  - "InnoDB changes the row in place and rebuilds the old version from the undo log; purge frees it later."
  - "`SELECT xmin, xmax, ctid` shows PostgreSQL row versions: after an update the row has a new `ctid` and `xmin`."
  - "Only a locking read such as `FOR UPDATE` waits for a writer; it reads the newest version, not your snapshot."
---

## Readers and writers do not queue

Early databases protected data with locks: a reader took a shared lock and writers waited, or the other way round. A report that ran for a minute froze every order insert. Both PostgreSQL and InnoDB use **MVCC**, multi-version concurrency control, to avoid that. The idea is short:

1. A writer never overwrites what a reader may still need.
2. Every transaction (or every statement) gets a **snapshot**: the rule "I see what was committed before this moment".
3. A reader walks to the version of each row that the snapshot allows.

The result is the rule you will use all section: **readers do not block writers and writers do not block readers.** Session A changes order 12 and has not committed. Session B reads the same row:

```
shop=# \timing on
shop=# SELECT id, status FROM orders WHERE id = 12;
 id | status 
----+--------
 12 | new
(1 row)

Time: 0.643 ms
```

B got the old value `new` at once, with no wait. In MySQL the plain read also returns `new` immediately. Only a **locking read** waits, because it asks for the newest version in order to lock it:

```
mysql> SELECT id, status FROM orders WHERE id = 12 FOR UPDATE;
ERROR 1205 (HY000): Lock wait timeout exceeded; try restarting transaction
```

(That session had set `innodb_lock_wait_timeout` to 1 second to avoid waiting the default 50.)

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 212" role="img" aria-label="Two versions of order 12. Version 1 has status new. Session B updates the row and commits, which creates version 2 with status paid. Session A, a repeatable read transaction that started earlier, keeps reading version 1. Session C, which starts after the commit, reads version 2.">
    <defs><marker id="a0402-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="230" height="44" rx="8" /><text x="115" y="36">version 1: status new</text></g>
    <g class="node node--ok"><rect x="470" y="10" width="250" height="44" rx="8" /><text x="595" y="36">version 2: status paid</text></g>
    <path class="edge" d="M230 32H470" marker-end="url(#a0402-arrow)" />
    <text class="edge-label" x="350" y="24">B: UPDATE, COMMIT</text>
    <g class="node node--proc"><rect x="0" y="140" width="230" height="44" rx="8" /><text x="115" y="166">A: started before B</text></g>
    <g class="node node--proc"><rect x="470" y="140" width="250" height="44" rx="8" /><text x="595" y="166">C: started after B</text></g>
    <path class="edge" d="M115 140V54" marker-end="url(#a0402-arrow)" />
    <text class="edge-label" x="125" y="100">reads v1</text>
    <path class="edge" d="M595 140V54" marker-end="url(#a0402-arrow)" />
    <text class="edge-label" x="605" y="100">reads v2</text>
  </svg>
  <figcaption>Each transaction reads the version its snapshot allows, so A keeps seeing the old row for as long as it needs it</figcaption>
</figure>

## PostgreSQL: new versions in the table

PostgreSQL never changes a row in place. An `UPDATE` writes a **new row version** (a "tuple") into the table file and marks the old one as ended. Every version carries two hidden columns that you can select:

- `xmin`: the id of the transaction that created this version.
- `xmax`: the id of the transaction that deleted or replaced it (0 while it is current).
- `ctid`: where the version lives, as (page, slot).

```
shop=# SELECT xmin, xmax, ctid, quantity FROM order_items WHERE order_id = 12 AND product_id = 6;
 xmin | xmax |  ctid  | quantity 
------+------+--------+----------
  807 |    0 | (0,20) |        2
(1 row)

shop=# BEGIN;
shop=*# UPDATE order_items SET quantity = 3 WHERE order_id = 12 AND product_id = 6;
UPDATE 1
shop=*# SELECT xmin, xmax, ctid, quantity FROM order_items WHERE order_id = 12 AND product_id = 6;
 xmin | xmax |  ctid  | quantity 
------+------+--------+----------
  808 |    0 | (0,26) |        3
(1 row)

shop=*# COMMIT;
```

The row moved from slot 20 to slot 26 and has a new `xmin`. The old version is still on the page; other sessions whose snapshot is older still read it. When no snapshot can need it any more it becomes a **dead tuple**, and `VACUUM` reclaims its space. A table that is updated or deleted a lot therefore has dead space between runs, and a vacuum that cannot keep up is a classic PostgreSQL problem (the Maintenance section covers it).

Transaction ids are 32-bit numbers that wrap around, which is why PostgreSQL also needs `VACUUM` to "freeze" old rows. That too is Maintenance material.

## InnoDB: undo log

InnoDB changes the row **in place** in its clustered index and writes the previous contents to the **undo log**. The row carries a hidden transaction id and a pointer into the undo log. A reader whose snapshot is older than the change follows that pointer and rebuilds the old version in memory by applying the undo records backwards.

Two background jobs matter:

- **Rollback** uses the same undo records to restore the row, so a big rollback takes about as long as the work it undoes.
- **Purge** deletes undo records, and rows marked as deleted, once no snapshot needs them. If purge falls behind, the count of unpurged undo records, the **history list length**, grows.

Reading an old row costs time in InnoDB, because a version hundreds of changes back must be rebuilt step by step. In PostgreSQL an old row costs space instead.

## PostgreSQL and MySQL side by side

| | PostgreSQL | MySQL (InnoDB) |
|---|---|---|
| where old versions live | in the table (and its indexes), as extra tuples | in the undo log; the table holds only the newest version |
| an `UPDATE` | writes a new tuple, may write new index entries | edits the row, writes an undo record |
| a snapshot is taken | at the start of each statement (Read Committed) or of the transaction (Repeatable Read) | at the first read of the transaction (Repeatable Read) or at each statement (Read Committed) |
| who cleans up | `VACUUM`, usually autovacuum | the purge threads |
| a long-running transaction hurts by | blocking cleanup: dead tuples pile up, tables and indexes grow | blocking purge: undo grows, history list length climbs, old reads get slower |
| the number to watch | dead tuples, `age(backend_xmin)` | `History list length`, size of undo tablespaces |
| rollback is | instant: just mark the transaction aborted | slow for big transactions: undo is applied |

> **Note:** Version storage is the reason an open transaction is never free. The lesson "Long transactions" at the end of this section shows both effects with real numbers.

## Snapshot or latest?

One detail trips people up: **writes and locking reads see the newest committed data, not your snapshot.** A plain `SELECT` uses the snapshot; `UPDATE`, `DELETE` and `SELECT ... FOR UPDATE` must act on the current row, otherwise they would overwrite someone else's committed change. The isolation lesson shows what that means when the row has changed since your snapshot: PostgreSQL stops with an error at Repeatable Read, and InnoDB quietly uses the newer row.

> **Key idea:** MVCC keeps several versions of a row so that plain reads never wait for writers; PostgreSQL pays for that with dead tuples in the table that `VACUUM` removes, InnoDB with undo records that purge removes, and in both an open transaction delays that cleanup.
