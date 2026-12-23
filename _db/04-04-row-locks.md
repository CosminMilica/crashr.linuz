---
title: "Row locks"
order: 4
level: transactions
summary: "How writes lock rows until commit, locking reads with FOR UPDATE and FOR SHARE, NOWAIT and SKIP LOCKED for job queues, the lost-update pattern, and InnoDB gap and next-key locks."
topics: ["FOR UPDATE", "SKIP LOCKED", "gap lock", "lost update"]
takeaways:
  - "`UPDATE`, `DELETE` and `SELECT ... FOR UPDATE` lock the rows they touch until the transaction ends, not until the statement ends."
  - "Read-modify-write loses updates; write `SET quantity = quantity + 1` or read with `FOR UPDATE` first."
  - "`SKIP LOCKED` lets several workers take different rows from one queue table without waiting for each other."
  - "`NOWAIT` fails at once with an error: PostgreSQL `could not obtain lock on row`, MySQL error `3572`."
  - "InnoDB at Repeatable Read locks index ranges (gaps) as well as rows, so inserts next to a locked range can wait."
---

## What takes a row lock

Locks are the other half of concurrency control. Snapshots let readers avoid them, but two writers must not change the same row at once, so the second waits.

| Statement | Row lock | Notes |
|---|---|---|
| plain `SELECT` | none | reads a snapshot, never waits (see Snapshots) |
| `INSERT` | on the new row | a duplicate key waits for the other inserter to commit or roll back |
| `UPDATE`, `DELETE` | exclusive, on every row it changes | held until `COMMIT` or `ROLLBACK` |
| `SELECT ... FOR UPDATE` | exclusive, on every row it returns | locks without changing |
| `SELECT ... FOR SHARE` | shared: others may read-lock too, nobody may change | rarely needed |

The rule people forget: the lock lives until the **end of the transaction**, not the end of the statement. An `UPDATE` followed by minutes of other work, or by an application that went to sleep, blocks everyone who wants that row.

Here session A updates order 12 and goes quiet. Session B updates the same row one second later:

```
shop=# \timing on
shop=# UPDATE orders SET status = 'cancelled' WHERE id = 12;
UPDATE 1
Time: 4006.529 ms (00:04.007)
```

B sat still for the four seconds A held the row, then ran. Nothing is wrong, nothing is logged as an error: waiting for a lock is normal and has no limit unless you set one (the "Lock waits" lesson).

## Locking reads

Sometimes you must read a row and be sure nobody changes it before you write. That is a **locking read**: `SELECT ... FOR UPDATE`.

```sql
BEGIN;
SELECT quantity FROM order_items WHERE order_id = 12 AND product_id = 6 FOR UPDATE;
-- the application computes a new quantity
UPDATE order_items SET quantity = 4 WHERE order_id = 12 AND product_id = 6;
COMMIT;
```

Without `FOR UPDATE` this is the **lost update**: two sessions read quantity 2, both compute 3, both write 3, and one increment disappears. With it, the second session waits at the `SELECT`. Two sessions ran this script, the second one half a second later:

```
session A: SELECT quantity ... FOR UPDATE     -> 2     (then writes 3 and commits)
session B: SELECT quantity ... FOR UPDATE     -> waits, then returns 3
```

A read 2 and wrote 3. B was held at its `FOR UPDATE` until A committed, then read **3**, the newest value, and wrote 4. The newest version is what a locking read returns, even at Repeatable Read.

Often you can skip the read altogether. `UPDATE order_items SET quantity = quantity + 1 WHERE ...` reads and writes in one atomic step on the current row and needs no explicit lock.

PostgreSQL has four strengths of row lock, from strong to weak:

| Clause | Blocks | Use it for |
|---|---|---|
| `FOR UPDATE` | every other lock on the row | rows you will delete or whose key you will change |
| `FOR NO KEY UPDATE` | all but `FOR KEY SHARE` | rows you will update (an ordinary `UPDATE` takes this one) |
| `FOR SHARE` | updates and deletes, not other `FOR SHARE` | "this row must not change while I read it" |
| `FOR KEY SHARE` | deletes and key changes | what a foreign key check takes on the parent row |

The weak locks are why inserting an `order_items` row does not wait while someone updates the status of its order: the foreign key only needs the order's key to stay put. MySQL has just `FOR UPDATE` and `FOR SHARE`.

## NOWAIT and SKIP LOCKED

Waiting is not always what you want. Two options turn a locking read into a try:

- `NOWAIT`: if any wanted row is locked, fail immediately.
- `SKIP LOCKED`: leave locked rows out of the result and return the rest.

```
shop=*# SELECT id, status FROM orders WHERE id = 12 FOR UPDATE NOWAIT;
ERROR:  could not obtain lock on row in relation "orders"
```

```
mysql> SELECT id, status FROM orders WHERE id = 12 FOR UPDATE NOWAIT;
ERROR 3572 (HY000): Statement aborted because lock(s) could not be acquired immediately and NOWAIT is set.
```

`SKIP LOCKED` is the standard way to build a **job queue** in a table. The shop has orders in status `paid` waiting to be shipped: that is the queue. Each worker claims a few and processes them inside its transaction:

```sql
BEGIN;
SELECT id FROM orders WHERE status = 'paid' ORDER BY id LIMIT 2 FOR UPDATE SKIP LOCKED;
-- ship them, set status = 'shipped'
COMMIT;
```

Worker A claimed two rows and held them for three seconds. Worker B started one second later:

```
worker A: SELECT ... FOR UPDATE SKIP LOCKED  -> ids 9 and 11
worker B: SELECT ... FOR UPDATE SKIP LOCKED  -> id 14
```

B did not wait: it got the one row nobody held. When there is nothing left, it gets an empty result and can sleep. PostgreSQL and MySQL syntax are identical. A worker that crashes loses its transaction, so its rows are free again.

> **Note:** `SKIP LOCKED` gives each worker an incomplete view of the table by design. Use it for queues, never for reports or checks. The same applies to `NOWAIT` errors: catch them and decide what to do next.

## InnoDB: locks are on index entries

InnoDB's row locks are really locks on **index entries**. Two things follow.

1. A statement with no usable index on its `WHERE` column has to lock every row it scans. At Repeatable Read an `UPDATE` without an index can block the whole table. Missing indexes are a locking problem as well as a speed problem.
2. At Repeatable Read, InnoDB also locks the **gaps** between entries, so that no new row can appear inside a range you have locked and a repeated locking read finds the same rows. A record plus the gap before it is a **next-key lock**; a lock on the gap alone is a **gap lock**.

Session A locks the orders of customer 6 (one row, id 9). `customer_id` is a foreign key, so it has an index. Look at what A holds, from `performance_schema.data_locks`:

```
mysql> SELECT index_name, lock_type, lock_mode, lock_data FROM performance_schema.data_locks WHERE object_name = 'orders';
+-------------+-----------+---------------+-----------+
| index_name  | lock_type | lock_mode     | lock_data |
+-------------+-----------+---------------+-----------+
| NULL        | TABLE     | IX            | NULL      |
| customer_id | RECORD    | X             | 6, 9      |
| customer_id | RECORD    | X,GAP         | 7, 11     |
| PRIMARY     | RECORD    | X,REC_NOT_GAP | 9         |
+-------------+-----------+---------------+-----------+
```

`lock_data` is `(customer_id, id)` for the secondary index. The next-key lock on `6, 9` covers that entry and the gap before it, and the gap lock on `7, 11` covers the space up to customer 7's first order.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 150" role="img" aria-label="The customer_id index of orders as a row of entries and gaps. The entry for customer 5 order 13 is not locked. The gap before customer 6 order 9 is locked. The entry for customer 6 order 9 is locked. The gap before customer 7 order 11 is locked. The entry for customer 7 order 11 and the gap after it are not locked. An insert for customer 6 falls in a locked gap and waits; an insert for customer 8 falls after the locked range and goes through.">
    <g class="node node--muted"><rect x="0" y="10" width="110" height="40" rx="6" /><text x="55" y="34">(5, 13)</text></g>
    <g class="node node--call"><rect x="116" y="10" width="110" height="40" rx="6" /><text x="171" y="34">gap</text></g>
    <g class="node node--call"><rect x="232" y="10" width="110" height="40" rx="6" /><text x="287" y="34">(6, 9)</text></g>
    <g class="node node--call"><rect x="348" y="10" width="110" height="40" rx="6" /><text x="403" y="34">gap</text></g>
    <g class="node node--muted"><rect x="464" y="10" width="110" height="40" rx="6" /><text x="519" y="34">(7, 11)</text></g>
    <g class="node node--ok"><rect x="580" y="10" width="140" height="40" rx="6" /><text x="650" y="34">open gap</text></g>
    <text class="edge-label" x="360" y="82">amber = locked by the next-key and gap locks</text>
    <text class="edge-label" x="360" y="106">INSERT for customer 6 lands in a locked gap: waits</text>
    <text class="edge-label" x="360" y="130">INSERT for customer 8 lands in the open gap: runs</text>
  </svg>
  <figcaption>The index entries of orders by customer: next-key and gap locks stop inserts into the range A has read</figcaption>
</figure>

Session B tries to add orders while A holds the locks (B limits its wait to two seconds):

```
mysql> INSERT INTO orders (customer_id, status) VALUES (6, 'new');
ERROR 1205 (HY000): Lock wait timeout exceeded; try restarting transaction
mysql> INSERT INTO orders (customer_id, status) VALUES (8, 'new');
Query OK, 1 row affected
```

The first insert lands inside the locked range and waits; the second is outside and succeeds. At `READ COMMITTED` the picture changes, because gap locking is switched off for searches and scans:

```
| index_name  | lock_type | lock_mode     | lock_data |
| NULL        | TABLE     | IX            | NULL      |
| customer_id | RECORD    | X,REC_NOT_GAP | 6, 9      |
| PRIMARY     | RECORD    | X,REC_NOT_GAP | 9         |
```

Only the record locks remain and both inserts go through. That is why moving InnoDB write-heavy workloads to Read Committed is a common cure for lock waits and deadlocks (at the price of phantoms, see the isolation lesson). PostgreSQL has no gap locks at all.

## What to do

| Situation | Do this |
|---|---|
| read, compute in the application, write back | `FOR UPDATE` on the read, or one atomic `UPDATE x = x + 1` |
| several workers share a queue table | `FOR UPDATE SKIP LOCKED`, small batches, short transactions |
| a user action should fail fast when the row is busy | `NOWAIT` and show "try again" |
| InnoDB range updates cause waits | index the `WHERE` column; consider Read Committed |
| a transaction touches many rows | commit in batches of a few thousand rows so locks are not held for minutes |

> **Key idea:** Writers lock the rows they change until the transaction ends, so keep transactions short, use `FOR UPDATE` or atomic updates for read-modify-write, and use `SKIP LOCKED` for queues; InnoDB also locks index gaps at Repeatable Read.
