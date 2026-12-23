---
title: "Live status"
order: 5
level: monitoring
summary: "What is happening in MySQL right now: SHOW PROCESSLIST and sys.session, the status variables worth watching and how to read them as rates, and the sections of SHOW ENGINE INNODB STATUS."
topics: ["SHOW PROCESSLIST", "status variables", "INNODB STATUS", "history list length"]
takeaways:
  - "`SHOW PROCESSLIST` needs the `PROCESS` privilege to show other users; `sys.session` adds transaction age and statement latency."
  - "Status variables are cumulative since start: a rise in `Aborted_connects` or `Innodb_row_lock_waits` matters, the total does not."
  - "`Threads_running` is the load signal, `Threads_connected` the capacity signal, `Max_used_connections` the near-miss signal."
  - "In `SHOW ENGINE INNODB STATUS` read `History list length`, `Buffer pool hit rate` and `ROW OPERATIONS` first."
  - "`information_schema.innodb_metrics` exposes the same engine counters as a table, such as `trx_rseg_history_len`."
---

## Which tool for which question

MySQL gives you four views of the same server. They answer different questions, and an incident usually needs two of them:

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 228" role="img" aria-label="Which MySQL tool answers which question. Who is connected and what runs: SHOW PROCESSLIST or sys.session. How much work and how often: status variables read as rates. What is InnoDB doing inside: SHOW ENGINE INNODB STATUS. Which statements cost the most: performance_schema digests.">
    <defs><marker id="a1205-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="6" width="330" height="40" rx="8" /><text x="165" y="26">Who is connected, what runs?</text></g>
    <g class="node node--proc"><rect x="0" y="64" width="330" height="40" rx="8" /><text x="165" y="84">How much work, how often?</text></g>
    <g class="node node--proc"><rect x="0" y="122" width="330" height="40" rx="8" /><text x="165" y="142">What is InnoDB doing inside?</text></g>
    <g class="node node--proc"><rect x="0" y="180" width="330" height="40" rx="8" /><text x="165" y="200">Which statements cost most?</text></g>
    <g class="node node--ok"><rect x="374" y="6" width="346" height="40" rx="8" /><text x="547" y="26">SHOW PROCESSLIST, sys.session</text></g>
    <g class="node node--ok"><rect x="374" y="64" width="346" height="40" rx="8" /><text x="547" y="84">status variables, as rates</text></g>
    <g class="node node--ok"><rect x="374" y="122" width="346" height="40" rx="8" /><text x="547" y="142">SHOW ENGINE INNODB STATUS</text></g>
    <g class="node node--ok"><rect x="374" y="180" width="346" height="40" rx="8" /><text x="547" y="200">performance_schema digests</text></g>
    <path class="edge" d="M330 26H374" marker-end="url(#a1205-arrow)" />
    <path class="edge" d="M330 84H374" marker-end="url(#a1205-arrow)" />
    <path class="edge" d="M330 142H374" marker-end="url(#a1205-arrow)" />
    <path class="edge" d="M330 200H374" marker-end="url(#a1205-arrow)" />
  </svg>
  <figcaption>The last row was the previous lesson; this lesson covers the first three</figcaption>
</figure>

## Connections and what they run

`SHOW PROCESSLIST` lists every connection and its current statement. This is the first thing to run when "the database is slow" or "too many connections":

```
mysql> SHOW PROCESSLIST;
+----+-----------------+-----------+------+---------+------+------------------------+------------------------------------------------------------------------------------------------------+
| Id | User            | Host      | db   | Command | Time | State                  | Info                                                                                                 |
+----+-----------------+-----------+------+---------+------+------------------------+------------------------------------------------------------------------------------------------------+
|  5 | event_scheduler | localhost | NULL | Daemon  |  705 | Waiting on empty queue | NULL                                                                                                 |
| 56 | root            | localhost | shop | Query   |    0 | executing              | SELECT c.name, COUNT(*) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'pai |
| 57 | root            | localhost | shop | Query   |    3 | User sleep             | SELECT SLEEP(10)                                                                                     |
| 58 | root            | localhost | shop | Query   |    0 | executing              | SELECT c.name, COUNT(*) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'pai |
| 59 | root            | localhost | shop | Query   |    0 | executing              | SELECT c.name, COUNT(*) FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'pai |
| 60 | root            | localhost | NULL | Query   |    0 | init                   | SHOW PROCESSLIST                                                                                     |
+----+-----------------+-----------+------+---------+------+------------------------+------------------------------------------------------------------------------------------------------+
```

| Column | Meaning |
|---|---|
| `Id` | the connection id; the number you give to `KILL` |
| `Command` | `Query` while running a statement, `Sleep` while idle, `Daemon` for server threads |
| `Time` | seconds in the current state; for a `Sleep` row it is how long the client has been idle |
| `State` | what the thread does inside (`executing`, `Sending data`, `Waiting for table metadata lock`) |
| `Info` | the statement, cut at 100 characters unless you write `SHOW FULL PROCESSLIST` |

With the `PROCESS` privilege you see all threads, without it only your own: a monitoring account needs `PROCESS` (the Exporters lesson grants it). Many rows with a `Time` of a few seconds and the same `Info` mean a slow query piling up callers; many `Sleep` rows mean connections held by idle clients; a connection in `Waiting for ... lock` is the blocked half of the Lock waits lesson.

The statement `SHOW PROCESSLIST` reads from `information_schema`, a path the manual marks as deprecated, and it takes a mutex while it does. Prefer the Performance Schema table `performance_schema.processlist`, or the `sys.session` view, which also shows how long the statement and the transaction have been running:

```
mysql> SELECT conn_id, user, command, time, statement_latency, trx_latency, trx_state, LEFT(current_statement, 36) AS current_statement
    -> FROM sys.session WHERE conn_id IS NOT NULL AND conn_id <> CONNECTION_ID();
+---------+----------------+---------+------+-------------------+-------------+-----------+--------------------------------------+
| conn_id | user           | command | time | statement_latency | trx_latency | trx_state | current_statement                    |
+---------+----------------+---------+------+-------------------+-------------+-----------+--------------------------------------+
|      57 | root@localhost | Query   |    3 | 3.01 s            | 3.01 s      | ACTIVE    | SELECT SLEEP(10)                     |
|      56 | root@localhost | Query   |    0 | 11.72 ms          | 11.70 ms    | ACTIVE    | SELECT c.name, COUNT(*) FROM o ... t |
|      58 | root@localhost | Query   |    0 | 10.52 ms          | 10.50 ms    | ACTIVE    | SELECT c.name, COUNT(*) FROM o ... t |
|      59 | root@localhost | Query   |    0 | 15.99 ms          | 15.96 ms    | ACTIVE    | SELECT c.name, COUNT(*) FROM o ... t |
+---------+----------------+---------+------+-------------------+-------------+-----------+--------------------------------------+
```

`trx_latency` is the transaction age: it is the number to check for forgotten transactions. When a thread has to go, `KILL 57` ends the whole connection, `KILL QUERY 57` only the statement; the Lock waits lesson explains when to use which.

## Status variables

`SHOW GLOBAL STATUS` lists several hundred counters and gauges, and `performance_schema.global_status` shows the same as a table you can query and join. `SHOW GLOBAL STATUS LIKE 'Threads%'` filters with a pattern; `WHERE Variable_name IN (...)` selects exact names. Most are counters since the server started (`Uptime` says when), so the number to look at is the change. The ones to watch:

| Variable | Kind | Meaning and what to do |
|---|---|---|
| `Threads_connected` | gauge | open connections; compare with `max_connections` |
| `Threads_running` | gauge | statements executing now; a sustained value far above the CPU count means overload |
| `Max_used_connections` | high-water mark | the peak since start; near the limit is a near miss |
| `Connection_errors_max_connections` | counter | connections refused because the limit was reached: an outage for those clients |
| `Aborted_connects` | counter | failed connection attempts: wrong password, no privilege, a port scanner |
| `Aborted_clients` | counter | connections that ended without a proper close: idle timeout, network, an application that never disconnects |
| `Questions` | counter | statements sent by clients: its rate is throughput |
| `Com_select`, `Com_insert`, `Com_update`, `Com_delete`, `Com_commit`, `Com_rollback` | counters | the mix of work; a jump in `Com_rollback` means failing transactions |
| `Slow_queries` | counter | statements over `long_query_time` (next lesson) |
| `Innodb_buffer_pool_read_requests`, `Innodb_buffer_pool_reads` | counters | logical reads and the part that went to disk: the hit ratio |
| `Innodb_buffer_pool_wait_free` | counter | waits for a free page: the pool is too small or flushing is behind |
| `Innodb_row_lock_waits`, `Innodb_row_lock_time` | counters | how often and how long (milliseconds) rows were waited for |
| `Innodb_row_lock_current_waits` | gauge | sessions waiting for a row lock right now |
| `Innodb_log_waits` | counter | waits because the log buffer was full: too small or the disk too slow |
| `Created_tmp_disk_tables` | counter | internal temporary tables that spilled to disk |
| `Select_full_join`, `Select_scan` | counters | joins without an index, and scans of the first table |
| `Handler_read_rnd_next` | counter | rows read by scanning: high means many table scans |

`Questions` counts statements from clients, and `Queries` adds the ones run inside stored programs: use `Questions` for throughput. A counter that drops back to a small number means a restart (check `Uptime`). Here is what a lock wait does to the counters. One session updated order 3 and slept for three seconds, a second session tried to update the same row, and one connection attempt used a wrong password. After the wait:

```
mysql> SHOW GLOBAL STATUS WHERE Variable_name IN ('Innodb_row_lock_waits', 'Innodb_row_lock_time',
    ->   'Aborted_connects', 'Slow_queries', 'Select_full_join', 'Created_tmp_disk_tables');
+-------------------------+-------+
| Variable_name           | Value |
+-------------------------+-------+
| Aborted_connects        | 1     |
| Created_tmp_disk_tables | 0     |
| Innodb_row_lock_time    | 1996  |
| Innodb_row_lock_waits   | 1     |
| Select_full_join        | 0     |
| Slow_queries            | 8651  |
+-------------------------+-------+
```

Before the test both lock counters and `Aborted_connects` were 0. `Innodb_row_lock_time` is in milliseconds: one wait, almost two seconds. `Slow_queries` is high because the test server sets `long_query_time` to 10 ms (next lesson).

The sampling method is the one from the first lesson: read, wait, read, divide. Prometheus does the same with `rate()` on `mysql_global_status_*` series. For a one-off check, `mysqladmin extended-status --relative --sleep=10 --count=2` prints the counters once and then the change per interval, but the SQL form works from any client.

## SHOW ENGINE INNODB STATUS

The statement returns one long text report about InnoDB's insides. It is not a table, so you cannot query it, but its sections answer things nothing else shows in one place. Read these first:

| Section | What to look at |
|---|---|
| `TRANSACTIONS` | `History list length` (undo not yet purged), then the list of transactions with their age, locks and last statement |
| `BUFFER POOL AND MEMORY` | `Buffer pool hit rate` out of 1000, `Modified db pages` (dirty), `Free buffers` |
| `ROW OPERATIONS` | rows read, inserted, updated and deleted per second, and `read views open` |
| `LATEST DETECTED DEADLOCK` | the last deadlock with both statements and locks (the Deadlocks lesson), only present after one happened |
| `SEMAPHORES` | internal mutex waits; many and growing means contention inside InnoDB |
| `LOG` | log sequence number, last checkpoint, how far flushing is behind |
| `FILE I/O` | pending reads and writes, fsync counts |

Here is the report on the test server under load, cut to the lines that matter:

```
TRANSACTIONS
------------
Trx id counter 111612
Purge done for trx's n:o < 111582 undo n:o < 0 state: running but idle
History list length 101
LIST OF TRANSACTIONS FOR EACH SESSION:
...
BUFFER POOL AND MEMORY
----------------------
Buffer pool size   8192
Free buffers       6414
Database pages     1778
Modified db pages  773
...
Buffer pool hit rate 1000 / 1000, young-making rate 0 / 1000 not 0 / 1000
...
ROW OPERATIONS
--------------
0 queries inside InnoDB, 0 queries in queue
3 read views open inside InnoDB
...
Number of rows inserted 54910, updated 27432, deleted 0, read 651905404
57.20 inserts/s, 28.60 updates/s, 0.00 deletes/s, 1406005.20 reads/s
```

The history list length of 101 is small, but it grew during the test because one transaction stayed open: purge cannot remove undo that an old read view may still need ([Purge lag]({{ site.baseurl }}{% link _db/09-07-purge-lag.md %})). The hit rate is 1000 of 1000 reads from memory. The last line is worth a second look: 1.4 million rows read per second against 57 inserts and 28 updates per second, the signature of scans again. Sizes are in pages of 16 KB, so 8192 pages is the 128 MB pool.

Things to know about the report:

- Per-second figures are averages over the time since the last print, shown in the header ("Per second averages calculated from the last N seconds"), so the first call after a quiet period tells you little.
- The output is cut at 1 MB. On a server with thousands of connections the transaction list is the part that fills it.
- To print the report to the error log every 15 seconds, set `innodb_status_output = ON`, and add `innodb_status_output_locks = ON` for the lock details. This is useful while a rare problem happens, but turns the error log noisy, so switch it off afterwards.
- Every number the report prints, and more, is also a table: `information_schema.innodb_metrics`.

```
mysql> SELECT NAME, COUNT FROM information_schema.innodb_metrics WHERE NAME = 'trx_rseg_history_len';
+----------------------+-------+
| NAME                 | COUNT |
+----------------------+-------+
| trx_rseg_history_len |    98 |
+----------------------+-------+
```

That is the history list length as a number you can scrape; the small difference from the report is the time between the two reads. `mysqld_exporter` has collectors for `SHOW GLOBAL STATUS`, `innodb_metrics`, the process list and `SHOW ENGINE INNODB STATUS`, so the numbers in this lesson reach Prometheus without you writing queries (next lessons).

> **Key idea:** `SHOW PROCESSLIST` or `sys.session` says who is running what, status variables read as rates say how busy and how healthy the server is, and `SHOW ENGINE INNODB STATUS` explains the inside when those two are not enough.
