---
title: "Deadlocks"
order: 6
level: transactions
summary: "What a deadlock is, how PostgreSQL and InnoDB detect and break one, the real error and log text from both, how to read it, and the habits that prevent most of them."
topics: ["deadlock", "40P01", "deadlock_timeout", "innodb_print_all_deadlocks"]
takeaways:
  - "A deadlock is a cycle of waits; the database cancels one transaction with an error, and the other continues."
  - "PostgreSQL reports `deadlock detected` (SQLSTATE `40P01`) after `deadlock_timeout`, 1 second by default."
  - "InnoDB reports error `1213` at once and rolls back the transaction that changed the fewest rows."
  - "`SHOW ENGINE INNODB STATUS` keeps only the latest deadlock; set `innodb_print_all_deadlocks` to log every one."
  - "Lock rows in the same order everywhere, keep transactions short, and retry the whole transaction after a deadlock."
---

## A cycle of waits

Waiting for a lock is normal. A **deadlock** is waiting that can never end: A waits for something B holds, and B waits for something A holds. Neither can proceed, and no timeout would help, so the server has to kill one.

The shop version: two clerks each update two orders, in opposite order.

| Time | Session A | Session B |
|---|---|---|
| t0 | `BEGIN;` | |
| t0 | `UPDATE orders SET status = 'paid' WHERE id = 12;` (locks 12) | |
| t1 | | `BEGIN;` |
| t1 | | `UPDATE orders SET status = 'cancelled' WHERE id = 13;` (locks 13) |
| t2 | `UPDATE orders SET status = 'paid' WHERE id = 13;` waits for B | |
| t3 | | `UPDATE orders SET status = 'cancelled' WHERE id = 12;` waits for A: **cycle** |

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 170" role="img" aria-label="A deadlock cycle. Session A holds the lock on order 12 and waits for order 13. Session B holds the lock on order 13 and waits for order 12. The two waits form a loop, and the database aborts one session.">
    <defs><marker id="a0406-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="44" rx="8" /><text x="85" y="36">session A</text></g>
    <g class="node node--proc"><rect x="550" y="10" width="170" height="44" rx="8" /><text x="635" y="36">session B</text></g>
    <g class="node node--muted"><rect x="0" y="110" width="170" height="44" rx="8" /><text x="85" y="136">order 12</text></g>
    <g class="node node--muted"><rect x="550" y="110" width="170" height="44" rx="8" /><text x="635" y="136">order 13</text></g>
    <path class="edge" d="M60 110V54" marker-end="url(#a0406-arrow)" />
    <text class="edge-label" x="115" y="86">A holds</text>
    <path class="edge" d="M660 110V54" marker-end="url(#a0406-arrow)" />
    <text class="edge-label" x="605" y="86">B holds</text>
    <path class="edge" d="M170 24H550" marker-end="url(#a0406-arrow)" />
    <text class="edge-label" x="360" y="16">A waits for order 13</text>
    <path class="edge" d="M550 140H170" marker-end="url(#a0406-arrow)" />
    <text class="edge-label" x="360" y="162">B waits for order 12</text>
  </svg>
  <figcaption>Each session waits for a lock the other holds, so the loop is closed</figcaption>
</figure>

## PostgreSQL

PostgreSQL does not look for cycles at every wait, which would be wasteful because most waits are short. A session that has waited for **`deadlock_timeout`** (1 second by default) runs the check. If it finds a cycle, it cancels its own transaction. The error reaches the application as:

```
ERROR:  deadlock detected
DETAIL:  Process 503 waits for ShareLock on transaction 909; blocked by process 502.
Process 502 waits for ShareLock on transaction 910; blocked by process 503.
HINT:  See server log for query details.
CONTEXT:  while updating tuple (0,12) in relation "orders"
```

The client sees only the process ids. The **server log** has the useful part, the statements:

```
ERROR:  deadlock detected
DETAIL:  Process 503 waits for ShareLock on transaction 909; blocked by process 502.
	Process 502 waits for ShareLock on transaction 910; blocked by process 503.
	Process 503: UPDATE orders SET status = 'cancelled' WHERE id = 12;
	Process 502: UPDATE orders SET status = 'paid' WHERE id = 13;
```

Each line "Process N: ..." is the statement that process was running when the cycle closed. With those two lines you know which two code paths collided. Session B was cancelled, A continued and committed. Which side loses is not something you can rely on: it is the session whose check fired.

## InnoDB

InnoDB keeps a wait-for graph and checks at the moment a lock request would have to wait, so a deadlock is found immediately (`innodb_deadlock_detect = ON`, the default). It then rolls back the transaction that has changed the fewest rows.

```
ERROR 1213 (40001): Deadlock found when trying to get lock; try restarting transaction
```

The details are kept in the engine status. Only the **latest** deadlock is shown (output cut to the important lines, binary dumps of the rows removed):

```
mysql> SHOW ENGINE INNODB STATUS\G
------------------------
LATEST DETECTED DEADLOCK
------------------------
*** (1) TRANSACTION:
TRANSACTION 3581, ACTIVE 3 sec starting index read
MySQL thread id 56, OS thread handle 281472696233728, query id 652 localhost root updating
UPDATE orders SET status = 'paid' WHERE id = 13

*** (1) HOLDS THE LOCK(S):
RECORD LOCKS space id 89 page no 4 n bits 88 index PRIMARY of table `shop`.`orders` trx id 3581 lock_mode X locks rec but not gap
...
*** (1) WAITING FOR THIS LOCK TO BE GRANTED:
RECORD LOCKS space id 89 page no 4 n bits 88 index PRIMARY of table `shop`.`orders` trx id 3581 lock_mode X locks rec but not gap waiting
...
*** (2) TRANSACTION:
TRANSACTION 3582, ACTIVE 2 sec starting index read
MySQL thread id 55, OS thread handle 281472698470144, query id 653 localhost root updating
UPDATE orders SET status = 'cancelled' WHERE id = 12
...
*** WE ROLL BACK TRANSACTION (2)
```

Read it like this: block (1) is one transaction, the lock it **holds**, and the lock it **waits for**; block (2) is the other one with the roles swapped; the last line names the victim. `index PRIMARY` tells you the locks are on primary key records, and `lock_mode X locks rec but not gap` that they are plain row locks.

A status screen that shows only the last deadlock is a poor log. To have **every** deadlock written to the MySQL error log, with the same text, turn on `innodb_print_all_deadlocks` (off by default). It is a dynamic setting, so you can switch it on while hunting and off afterwards:

```
mysql> SET GLOBAL innodb_print_all_deadlocks = ON;
```

## Other ways to deadlock

Opposite order is the textbook case, not the only one.

- **Serializable in InnoDB.** Two sessions that each read a row (turned into `FOR SHARE`) and then update it hold shared locks that block each other's exclusive requests. The write-skew example in the isolation lesson ended with error 1213 for this reason.
- **A lock upgrade.** A transaction takes `FOR SHARE` on a row and later wants to update it, while another does the same.
- **Whole-row scans.** A statement that scans many rows without an index locks many of them, so two such statements overlap in random order.
- **Foreign key and duplicate checks.** In InnoDB these checks take locks too, so two inserts that look unrelated can wait for each other.

## Prevention

Deadlocks cannot be removed entirely, but you can make them rare.

| Habit | Why it works |
|---|---|
| lock rows in one fixed order, for example by ascending id | with one order there is no cycle |
| lock up front: `SELECT id FROM orders WHERE id IN (12, 13) ORDER BY id FOR UPDATE;` then update | ordering is enforced by the query, whatever order the caller listed the ids |
| keep transactions short and do slow work (HTTP calls, user input) outside them | fewer overlapping lock holders |
| make sure the `WHERE` of updates uses an index | fewer rows locked, fewer chances to collide |
| in InnoDB, try Read Committed for write-heavy paths | no gap locks, record locks released for non-matching rows |
| retry the whole transaction on `40P01`, `40001` or 1213 | the cure for the ones that remain |

The up-front lock works. Two sessions asked for orders 12 and 13 in opposite order, both with `ORDER BY id FOR UPDATE` first: no error in PostgreSQL and none in MySQL, the second simply waited and then ran.

Some settings you may meet:

| Setting | Engine | Default | Notes |
|---|---|---|---|
| `deadlock_timeout` | PostgreSQL | `1s` | wait before the cycle check; also the delay before `log_lock_waits` writes its message; superuser only |
| `innodb_deadlock_detect` | InnoDB | `ON` | on very busy rows, detection itself can be slow; some sites turn it off and rely on `innodb_lock_wait_timeout` |
| `innodb_print_all_deadlocks` | InnoDB | `OFF` | log every deadlock to the error log |

Count them over time: `pg_stat_database.deadlocks` for each database in PostgreSQL, and `lock_deadlocks` in `information_schema.innodb_metrics` for MySQL. A handful per day is normal; a steady stream means a code path needs fixing. The Monitoring section builds alerts from such counters.

> **Key idea:** A deadlock is a loop of waits that the server breaks by cancelling one transaction; it is not dangerous by itself, so retry, but fix the cause by taking locks in a fixed order and keeping transactions short.
