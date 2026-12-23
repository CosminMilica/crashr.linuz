---
title: "Lock waits"
order: 7
level: transactions
summary: "Finding who blocks whom in PostgreSQL and MySQL, ending a blocker safely, and every timeout that limits waiting: lock_timeout, idle_in_transaction_session_timeout, innodb_lock_wait_timeout and the rest."
topics: ["pg_blocking_pids", "lock_timeout", "innodb_lock_wait_timeout", "KILL"]
takeaways:
  - "A blocked query is usually the victim: find the blocker with `pg_blocking_pids()` or `sys.innodb_lock_waits`."
  - "The blocker is often `idle in transaction` (or `Sleep` in MySQL), so its last query tells you where to look, not what runs."
  - "`pg_cancel_backend` stops a running query; for an idle transaction you need `pg_terminate_backend` or `KILL`."
  - "After MySQL error `1205` the transaction is still open: the application must `ROLLBACK` or retry the whole transaction."
  - "Set `idle_in_transaction_session_timeout` per role in PostgreSQL; MySQL has only `wait_timeout` for idle connections."
---

## Waiting is a symptom

A session that waits for a lock does nothing wrong. The fault is with the session that **holds** the lock, so the first job in an incident is to turn "this query is stuck" into "this session is blocking it". In almost every case the blocker is not running anything: it is a transaction that was opened, did some work and is now idle, waiting for its client.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 166" role="img" aria-label="Decision flow for a stuck query. Check if the query is waiting for a lock. If not, read the plan instead. If yes, find the blocking session. If the blocker is running a query, wait or cancel it. If the blocker is idle in a transaction, terminate it.">
    <defs><marker id="a0407-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="44" rx="8" /><text x="85" y="36">stuck query</text></g>
    <g class="node node--call"><rect x="215" y="10" width="200" height="44" rx="8" /><text x="315" y="36">waiting for a lock?</text></g>
    <g class="node node--proc"><rect x="460" y="10" width="260" height="44" rx="8" /><text x="590" y="36">find the blocking session</text></g>
    <g class="node node--muted"><rect x="195" y="100" width="170" height="50" rx="8" /><text x="280" y="122">no: read the</text><text x="280" y="140">query plan</text></g>
    <g class="node node--ok"><rect x="380" y="100" width="160" height="50" rx="8" /><text x="460" y="122">running:</text><text x="460" y="140">wait or cancel</text></g>
    <g class="node node--ok"><rect x="560" y="100" width="160" height="50" rx="8" /><text x="640" y="122">idle in txn:</text><text x="640" y="140">terminate it</text></g>
    <path class="edge" d="M170 32H215" marker-end="url(#a0407-arrow)" />
    <path class="edge" d="M415 32H460" marker-end="url(#a0407-arrow)" />
    <text class="edge-label" x="437" y="24">yes</text>
    <path class="edge" d="M280 54V100" marker-end="url(#a0407-arrow)" />
    <text class="edge-label" x="300" y="82">no</text>
    <path class="edge" d="M530 54L470 100" marker-end="url(#a0407-arrow)" />
    <path class="edge" d="M650 54L640 100" marker-end="url(#a0407-arrow)" />
  </svg>
  <figcaption>Look at the holder, not at the waiter: its state tells you what to do</figcaption>
</figure>

## PostgreSQL: who is blocking

`pg_stat_activity` has a row for every connection, and `pg_blocking_pids(pid)` returns the sessions that a given session is waiting for. The two together answer the question. Session A updated order 12 and went idle; session B tried to update the same row:

```
shop=# SELECT pid, state, wait_event_type, wait_event, pg_blocking_pids(pid) AS blocked_by, left(query, 42) AS query
shop-# FROM pg_stat_activity WHERE datname = 'shop' AND pid <> pg_backend_pid() ORDER BY pid;
 pid |        state        | wait_event_type |  wait_event   | blocked_by |                   query                    
-----+---------------------+-----------------+---------------+------------+--------------------------------------------
 963 | active              | Lock            | transactionid | {964}      | UPDATE orders SET status = 'cancelled' WHE
 964 | idle in transaction | Client          | ClientRead    | {}         | UPDATE orders SET status = 'paid' WHERE id
(2 rows)
```

Read it from the middle: pid 963 waits (`wait_event_type = Lock`) and `blocked_by` points at 964. Pid 964 is `idle in transaction`, waiting for its client (`ClientRead`); its `query` column is the **last** statement it ran, not a running one. A row-lock wait shows as `transactionid`, because the waiter waits for the blocker's transaction to finish; a table lock wait shows as `relation` (see the previous lesson).

With `\x on` in `psql` the rows are easier to read. To see how long each transaction has been open, add `now() - xact_start`.

PostgreSQL also writes the wait to the log by itself. `log_lock_waits` is on by default in version 19, and a session that has waited longer than `deadlock_timeout` (1 second) produces:

```
LOG:  process 357 still waiting for ShareLock on transaction 831 after 1000.363 ms
DETAIL:  Process holding the lock: 356. Wait queue: 357.
CONTEXT:  waiting for ShareLock on transaction 831
	while updating tuple (0,12) in relation "orders"
STATEMENT:  UPDATE orders SET status = 'cancelled' WHERE id = 12;
```

That line is the first thing to grep for when a user says "it was slow around 14:20".

## MySQL: who is blocking

The `sys` schema joins the InnoDB lock tables for you:

```
mysql> SELECT wait_age, locked_table, waiting_pid, waiting_query, blocking_pid, blocking_query, sql_kill_blocking_connection FROM sys.innodb_lock_waits\G
*************************** 1. row ***************************
                    wait_age: 00:00:02
                locked_table: `shop`.`orders`
                 waiting_pid: 143
               waiting_query: UPDATE orders SET status = 'cancelled' WHERE id = 12
                blocking_pid: 141
              blocking_query: NULL
sql_kill_blocking_connection: KILL 141
```

`blocking_query` is `NULL` when the blocker is idle between statements, which is the common case. The underlying tables are `performance_schema.data_lock_waits` and `data_locks`; `information_schema.innodb_trx` lists every open transaction with its start time and rows modified:

```
mysql> SELECT trx_mysql_thread_id AS thread, trx_state, trx_started, trx_rows_modified, trx_rows_locked FROM information_schema.innodb_trx;
+--------+-----------+---------------------+-------------------+-----------------+
| thread | trx_state | trx_started         | trx_rows_modified | trx_rows_locked |
+--------+-----------+---------------------+-------------------+-----------------+
|    143 | LOCK WAIT | 2026-12-23 12:11:56 |                 0 |               1 |
|    141 | RUNNING   | 2026-12-23 12:11:55 |                 1 |               1 |
+--------+-----------+---------------------+-------------------+-----------------+
```

## Ending a blocker

| | PostgreSQL | MySQL |
|---|---|---|
| stop the running statement, keep the session | `SELECT pg_cancel_backend(pid);` | `KILL QUERY id;` |
| end the session and roll back its transaction | `SELECT pg_terminate_backend(pid);` | `KILL id;` |
| needs | same role as the session, or superuser, or `pg_signal_backend` | `CONNECTION_ADMIN` or `SUPER`, or the same user |

A cancel does nothing to an idle transaction because there is no statement to cancel: the call returns `t` and the session stays `idle in transaction`. For a blocker in that state you must terminate. Terminating it:

```
shop=# SELECT pg_terminate_backend(964);
 pg_terminate_backend 
----------------------
 t
(1 row)
```

The blocker's connection closes (its client sees `FATAL:  terminating connection due to administrator command`), its transaction rolls back, and the waiting update runs. Be sure you want that: whatever the blocker had done is lost. If it is a batch job, find out first.

You can also cancel the **waiter** if the user has given up: `pg_cancel_backend` on a session waiting for a lock ends its statement with `ERROR:  canceling statement due to user request`.

## Timeouts: put a ceiling on waiting

By default nothing times out in PostgreSQL, and in MySQL row waits give up after 50 seconds and metadata waits after a year. Sensible production settings limit all of them.

| Setting | Engine | Default | Limits | Error or effect |
|---|---|---|---|---|
| `lock_timeout` | PostgreSQL | 0 (off) | time to acquire any one lock | `canceling statement due to lock timeout` |
| `statement_timeout` | PostgreSQL | 0 | total run time of one statement | `canceling statement due to statement timeout` |
| `idle_in_transaction_session_timeout` | PostgreSQL | 0 | a session idle inside a transaction | `FATAL:  terminating connection due to idle-in-transaction timeout` |
| `transaction_timeout` | PostgreSQL | 0 | the whole transaction, busy or idle | `FATAL:  terminating connection due to transaction timeout` |
| `innodb_lock_wait_timeout` | MySQL | 50 s | a wait for a row lock | `ERROR 1205 ... Lock wait timeout exceeded` |
| `lock_wait_timeout` | MySQL | 31536000 s | a wait for a metadata lock | the same error 1205 |
| `max_execution_time` | MySQL | 0 | one read-only `SELECT` | the query is interrupted |
| `wait_timeout` | MySQL | 28800 s | a connection with no requests | `ERROR 4031 ... disconnected by the server because of inactivity` |

The general query timeouts are in [Everyday queries]({{ site.baseurl }}{% link _db/02-08-everyday-queries.md %}); this lesson concerns the lock and idle ones. Real runs of the three most useful PostgreSQL ones:

```
shop=# SET lock_timeout = '1500ms';
shop=# UPDATE orders SET status = 'cancelled' WHERE id = 12;
ERROR:  canceling statement due to lock timeout
CONTEXT:  waiting for ShareLock on transaction 855
while updating tuple (0,12) in relation "orders"

shop=# SET idle_in_transaction_session_timeout = '1s';
shop=# BEGIN;
shop=*# UPDATE orders SET status = 'paid' WHERE id = 12;
        -- two seconds of silence
shop=*# SELECT 1;
FATAL:  terminating connection due to idle-in-transaction timeout
server closed the connection unexpectedly
```

The idle timeout is the one that protects you from forgotten transactions: the server ends the session, which rolls back and releases every lock and the cleanup horizon. Setting values of 10 to 60 seconds for an application role is common. `transaction_timeout` also catches the transaction that is never idle but keeps running for hours; when it is not longer than the idle or statement timeout, the longer one is ignored.

MySQL has **no idle-in-transaction timeout**. The nearest tool is `wait_timeout`, which cuts any connection that sends no request for that long, and rolls its transaction back. With a 2-second value, a transaction that updated order 3 and then went quiet for 4 seconds ends like this:

```
ERROR 4031 (HY000): The client was disconnected by the server because of inactivity. See wait_timeout and interactive_timeout for configuring this behavior.
```

and the order kept its old status. The default of 8 hours is too long to be a protection; connection pools usually set their own lifetime and idle limits.

### The MySQL timeout leaves the transaction open

This is the pitfall of `innodb_lock_wait_timeout`. By default (`innodb_rollback_on_timeout = OFF`) a lock wait timeout rolls back **only the statement**, not the transaction:

```
mysql> SET SESSION innodb_lock_wait_timeout = 2;
mysql> START TRANSACTION;
mysql> UPDATE products SET price = 1.00 WHERE id = 1;
mysql> UPDATE orders SET status = 'cancelled' WHERE id = 12;
ERROR 1205 (HY000): Lock wait timeout exceeded; try restarting transaction
mysql> SELECT trx_state, trx_rows_modified FROM information_schema.innodb_trx WHERE trx_mysql_thread_id = CONNECTION_ID();
+-----------+-------------------+
| trx_state | trx_rows_modified |
+-----------+-------------------+
| RUNNING   |                 1 |
+-----------+-------------------+
```

The first update is still pending and its lock still held. An application that catches the error and carries on, or does nothing, may later `COMMIT` half a transaction. On a 1205 the application must either `ROLLBACK` and retry the whole transaction, or deliberately retry only the failed statement. (`innodb_rollback_on_timeout` can be set to roll back everything, but it needs a server restart and changes behavior for every client.)

### Where to set them

| Where | Example | Use for |
|---|---|---|
| one role (PostgreSQL) | `ALTER ROLE app SET idle_in_transaction_session_timeout = '30s';` | application accounts; takes effect at the next login |
| one transaction (PostgreSQL) | `SET LOCAL lock_timeout = '1s';` | migrations and risky statements |
| one session (both) | `SET lock_timeout = ...` / `SET SESSION innodb_lock_wait_timeout = 5` | scripts and pool initialization |
| the server (both) | `postgresql.conf`, `my.cnf`, or `SET PERSIST` in MySQL | defaults for everyone; see the Configuration section |

`ALTER ROLE ... SET` stores the value in `pg_roles.rolconfig`, which you can inspect: `{idle_in_transaction_session_timeout=30s,lock_timeout=5s}`. Be careful with server-wide `statement_timeout` in PostgreSQL: it also hits `pg_dump`, restores, `VACUUM` and your own migrations, so prefer setting it for the application role and leaving admin roles alone.

> **Key idea:** To fix a lock wait, find and deal with the session that holds the lock, usually an idle transaction; then set timeouts per role so that waiting, and forgotten transactions, have an upper limit.
