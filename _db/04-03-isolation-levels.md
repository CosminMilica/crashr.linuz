---
title: "Isolation levels"
order: 3
level: transactions
summary: "The four SQL isolation levels, the anomalies each one allows, the defaults of PostgreSQL and InnoDB, and real two-session runs of non-repeatable reads, serialization failures and write skew."
topics: ["isolation", "Read Committed", "Repeatable Read", "Serializable"]
takeaways:
  - "PostgreSQL defaults to Read Committed and InnoDB to Repeatable Read, so the same code can behave differently on each."
  - "Read Committed takes a new snapshot per statement; Repeatable Read keeps the first one for the whole transaction."
  - "PostgreSQL Repeatable Read fails with `could not serialize access`; InnoDB silently updates the newer row."
  - "Serializable stops write skew: PostgreSQL aborts one transaction with `40001`, InnoDB turns it into a deadlock."
  - "Above Read Committed an application must be ready to retry the whole transaction."
---

## Four anomalies

Isolation says how much of other sessions' activity your transaction may notice. The SQL standard describes the levels by the oddities they permit:

| Anomaly | What you see |
|---|---|
| **dirty read** | data another transaction has not committed yet |
| **non-repeatable read** | you read a row twice and it has a different value, because someone committed in between |
| **phantom read** | you run the same query twice and the set of rows differs |
| **serialization anomaly** | each transaction is fine alone, but the combined result matches no one-at-a-time order (write skew is the usual case) |

## The levels in both engines

| Level | Dirty read | Non-repeatable | Phantom | Serialization anomaly |
|---|---|---|---|---|
| Read Uncommitted | PostgreSQL: not possible (acts as Read Committed). InnoDB: possible | possible | possible | possible |
| **Read Committed** (PostgreSQL default) | no | possible | possible | possible |
| **Repeatable Read** (InnoDB default) | no | no | PostgreSQL: no. InnoDB: no for plain `SELECT` | possible |
| Serializable | no | no | no | no |

The defaults are a real portability trap. Code that is correct under PostgreSQL's Read Committed may behave differently on InnoDB's Repeatable Read, and the reverse.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 214" role="img" aria-label="Two sessions over time. Session A reads order 12 and sees status new, then session B updates the order to paid and commits, then session A reads again. Under Read Committed the second read shows paid. Under Repeatable Read the second read still shows new.">
    <defs><marker id="a0403-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="60" height="40" rx="8" /><text x="30" y="44">A</text></g>
    <g class="node node--muted"><rect x="0" y="130" width="60" height="40" rx="8" /><text x="30" y="154">B</text></g>
    <g class="node node--proc"><rect x="90" y="20" width="190" height="40" rx="8" /><text x="185" y="44">read: new</text></g>
    <g class="node node--call"><rect x="260" y="130" width="190" height="40" rx="8" /><text x="355" y="154">UPDATE + COMMIT</text></g>
    <g class="node node--ok"><rect x="430" y="20" width="290" height="40" rx="8" /><text x="575" y="44">Read Committed: paid</text></g>
    <g class="node node--muted"><rect x="430" y="76" width="290" height="40" rx="8" /><text x="575" y="100">Repeatable Read: new</text></g>
    <path class="edge" d="M355 130V106Q355 96 367 96H430" marker-end="url(#a0403-arrow)" />
    <path class="edge" d="M345 130V50Q345 40 357 40H430" marker-end="url(#a0403-arrow)" />
    <text class="edge-label" x="360" y="198">time runs left to right; the second read happens after B committed</text>
  </svg>
  <figcaption>The only difference between the two levels here is which snapshot the second read uses</figcaption>
</figure>

## Choosing the level

| | PostgreSQL | MySQL |
|---|---|---|
| for one transaction | `BEGIN ISOLATION LEVEL REPEATABLE READ;` | `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;` just before `START TRANSACTION` (applies to the next transaction only) |
| for the session | `SET SESSION CHARACTERISTICS AS TRANSACTION ISOLATION LEVEL ...` | `SET SESSION TRANSACTION ISOLATION LEVEL ...` |
| server default | `default_transaction_isolation` | `transaction_isolation` (option file or `SET PERSIST`) |
| current value | `SHOW transaction_isolation;` | `SELECT @@transaction_isolation;` |

In PostgreSQL the level must be set before the transaction runs its first query; a later `SET TRANSACTION ISOLATION LEVEL` fails with `ERROR:  SET TRANSACTION ISOLATION LEVEL must be called before any query`.

## Non-repeatable read: Read Committed vs Repeatable Read

Session A reads order 12, waits two seconds, reads again. In between session B sets the order to `paid` and commits. Run in PostgreSQL at Read Committed:

```
-- A: BEGIN ISOLATION LEVEL READ COMMITTED;
-- A: SELECT status FROM orders WHERE id = 12;          -- returns: new
-- B: UPDATE orders SET status = 'paid' WHERE id = 12;  -- autocommit
-- A: SELECT status FROM orders WHERE id = 12;          -- returns: paid
-- A: SELECT count(*) FROM orders WHERE status = 'paid';
 count 
-------
     4
```

The same steps with `REPEATABLE READ` give `new`, `new` and a count of `3`: A keeps the snapshot of its first query. After `COMMIT`, a new statement sees `paid` again. InnoDB behaves the same way in both of its levels (`READ COMMITTED` gives `new`, `paid`, 4; `REPEATABLE READ` gives `new`, `new`, 3).

Read Committed is "what is committed right now", per statement. Within one statement the data is consistent, between statements it moves. That is fine for a request that reads one thing and writes one thing. A report that adds up figures over several queries needs Repeatable Read so that the figures agree with each other.

## Writing after your snapshot became old

Repeatable Read only freezes what you **read**. What happens when you then **write** a row that someone else changed after your snapshot? The engines differ here, and it matters.

PostgreSQL stops you. Session B updated order 12 and committed while A's snapshot was older:

```
shop=# BEGIN ISOLATION LEVEL REPEATABLE READ;
shop=*# SELECT status FROM orders WHERE id = 12;
 status 
--------
 new
(1 row)

-- B commits: UPDATE orders SET status = 'paid' WHERE id = 12;
shop=*# UPDATE orders SET status = 'shipped' WHERE id = 12;
ERROR:  could not serialize access due to concurrent update
```

Roll back and run the whole transaction again; the second attempt starts with a fresh snapshot that contains B's change. This is not a bug to fix but a signal to **retry**, and read-only transactions never get it.

InnoDB does not stop you. The write goes to the newest version of the row and the snapshot is quietly mixed with the present:

```
mysql> START TRANSACTION;
mysql> SELECT status FROM orders WHERE id = 12;          -- new
-- B commits: UPDATE orders SET status = 'paid' WHERE id = 12;
mysql> UPDATE orders SET status = 'shipped' WHERE id = 12 AND status = 'paid';
mysql> SELECT ROW_COUNT();                               -- 1
mysql> SELECT status FROM orders WHERE id = 12;          -- shipped
```

The `UPDATE` found a `paid` row that the same transaction could not see with `SELECT`, and afterwards the transaction sees its own change. Nothing failed, but the transaction's view of the data was inconsistent. With InnoDB, treat "read, decide, then write" at Repeatable Read as unsafe unless you lock the rows (next lesson).

## Write skew and Serializable

Some rules involve **several rows**, so locking one row does not protect them. Suppose the shop must always keep at least five products active. There are six. Two admins each check the count and then deactivate a different product:

```
-- both sessions:
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM products WHERE active;        -- 6, in both
-- A: UPDATE products SET active = false WHERE sku = 'CB-005';
-- B: UPDATE products SET active = false WHERE sku = 'MS-002';
COMMIT;                                            -- both succeed: 4 active
```

Neither transaction updated a row the other touched, so there was no conflict, yet the rule is broken. This is a **serialization anomaly** (write skew). At `SERIALIZABLE` the same run in PostgreSQL ends with:

```
ERROR:  could not serialize access due to read/write dependencies among transactions
DETAIL:  Reason code: Canceled on identification as a pivot, during write.
HINT:  The transaction might succeed if retried.
```

PostgreSQL tracks who read what (without extra blocking) and cancels one of the two. The retry then sees the new count and stops. SQLSTATE is always `40001`.

InnoDB reaches safety by a different road. At `SERIALIZABLE` it turns plain `SELECT`s inside a transaction into `SELECT ... FOR SHARE`. Both sessions then hold a shared lock on the rows they counted, both want an exclusive lock on one of them, and the result is a deadlock:

```
ERROR 1213 (40001): Deadlock found when trying to get lock; try restarting transaction
```

| Level | Good for | Cost |
|---|---|---|
| Read Committed | web requests that touch a few rows; fewer lock conflicts in InnoDB | no stable view between statements |
| Repeatable Read | reports and exports that run several queries | PostgreSQL: retries on concurrent updates; InnoDB: gap locks |
| Serializable | rules that span rows, when the code cannot be proven safe | PostgreSQL: some overhead and retries; InnoDB: many locks and deadlocks |

Whatever the level, a transaction can be told to start over: PostgreSQL `40001` (serialization) and `40P01` (deadlock), MySQL error 1213 (deadlock) and 1205 (lock wait timeout). Put a retry loop around the **whole transaction**, with a small cap on attempts, in the application or its database library.

> **Note:** MySQL's `READ COMMITTED` works only with row-based binary logging, which is the default. A server still set to `binlog_format=MIXED` switches to row logging for those transactions. The Replication section explains binary log formats.

> **Key idea:** Pick the level on purpose, because the two engines default to different ones; above Read Committed expect serialization errors, and treat them as an instruction to retry the whole transaction.
