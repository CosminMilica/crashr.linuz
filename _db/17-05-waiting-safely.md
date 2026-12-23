---
title: "Waiting safely"
order: 5
level: upgrades-and-migrations
summary: "How to run a schema change on a busy table without queueing the whole application behind it: lock timeouts with a retry loop in both engines, INSTANT and INPLACE in MySQL, and a measured comparison of what blocks writers."
topics: ["lock_timeout", "lock_wait_timeout", "ALGORITHM=INSTANT", "retry loop"]
takeaways:
  - "A migration should never wait long for its lock: set `lock_timeout` (PostgreSQL) or `lock_wait_timeout` (MySQL) to a few seconds and retry."
  - "A failed attempt costs nothing; a waiting `ALTER` makes every later query on the table queue behind it."
  - "Adding a column with a constant default is metadata only in PostgreSQL (1.7 ms on 1 million rows); a volatile default rewrote the table in 520 ms."
  - "State `ALGORITHM` and `LOCK` in MySQL migrations, so an operation that cannot meet them fails at once instead of locking."
  - "MySQL `ALGORITHM=COPY, LOCK=SHARED` blocked an insert for 1.2 s on a million rows; `INPLACE, LOCK=NONE` blocked none."
---

## The migration that took the site down

A schema change needs a lock on the table, and getting that lock may mean waiting for every transaction that already uses it. While the `ALTER` waits, it is first in line, and every query that arrives after it waits behind it, even a plain `SELECT`. So a one-line change that runs in a millisecond can stop an application for as long as one forgotten transaction lasts. The mechanics are in [Table locks]({{ site.baseurl }}{% link _db/04-05-table-locks.md %}) and the timeouts in [Lock waits]({{ site.baseurl }}{% link _db/04-07-lock-waits.md %}); this lesson turns them into a routine.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 226" role="img" aria-label="Two timelines on one table. Without a timeout: a long transaction holds the table, the ALTER waits behind it, and all later queries queue behind the ALTER until the long transaction ends. With a lock timeout of 2 seconds: the ALTER gives up after 2 seconds, the queued queries run, and the script retries a moment later.">
    <text class="edge-label" x="2" y="16" style="text-anchor:start">no timeout</text>
    <g class="node node--call"><rect x="150" y="2" width="300" height="28" rx="6" /><text x="300" y="16">long transaction</text></g>
    <g class="node node--muted"><rect x="150" y="38" width="300" height="28" rx="6" /><text x="300" y="52">ALTER waits</text></g>
    <g class="node node--muted"><rect x="190" y="74" width="260" height="28" rx="6" /><text x="320" y="88">SELECTs queue behind it</text></g>
    <text class="edge-label" x="2" y="132" style="text-anchor:start">with timeout</text>
    <g class="node node--call"><rect x="150" y="118" width="300" height="28" rx="6" /><text x="300" y="132">long transaction</text></g>
    <g class="node node--proc"><rect x="150" y="154" width="136" height="28" rx="6" /><text x="218" y="168">ALTER 2 s</text></g>
    <g class="node node--ok"><rect x="294" y="154" width="156" height="28" rx="6" /><text x="372" y="168">queries run</text></g>
    <g class="node node--proc"><rect x="470" y="154" width="140" height="28" rx="6" /><text x="540" y="168">retry</text></g>
    <g class="node node--ok"><rect x="618" y="154" width="132" height="28" rx="6" /><text x="684" y="168">done</text></g>
    <text class="edge-label" x="470" y="206">the application only ever sees a 2 second delay</text>
  </svg>
  <figcaption>A lock timeout turns an outage into a failed attempt that you retry</figcaption>
</figure>

## The wrapper: short timeout, retry

The rule in both engines: **put a ceiling on the wait for the lock, and run the statement again if it fails.** A retry loop in the deploy script is enough. For PostgreSQL, the timeout travels as a connection option so no statement has to remember it:

```
#!/bin/bash
# usage: retry.sh "DDL statement"
for attempt in 1 2 3 4 5 6; do
  if PGOPTIONS="-c lock_timeout=2s" psql -d shop -v ON_ERROR_STOP=1 -c "$1"; then
    echo "done on attempt $attempt"; exit 0
  fi
  echo "attempt $attempt failed, retrying in 1s"; sleep 1
done
echo "giving up" >&2; exit 1
```

While another session held `orders` open in a transaction for seven seconds:

```
$ ./retry.sh "ALTER TABLE orders ADD COLUMN note text"
ERROR:  canceling statement due to lock timeout
CONTEXT:  waiting for AccessExclusiveLock on relation 16419 of database 16384
attempt 1 failed, retrying in 1s
ERROR:  canceling statement due to lock timeout
CONTEXT:  waiting for AccessExclusiveLock on relation 16419 of database 16384
attempt 2 failed, retrying in 1s
ALTER TABLE
done on attempt 3
```

The `CONTEXT` line names the lock being waited for. The MySQL form of the same script sets the metadata lock timeout in the session; remember that its default is a year:

```
mysql -uroot -p shop -e "SET SESSION lock_wait_timeout = 2; $1"
```

```
$ ./retry-my.sh "ALTER TABLE orders ADD COLUMN channel VARCHAR(20) NULL, ALGORITHM=INSTANT"
attempt 1 failed, retrying in 1s
attempt 2 failed, retrying in 1s
done on attempt 3
```

(A single attempt prints `ERROR 1205 (HY000): Lock wait timeout exceeded; try restarting transaction`; the script hides it and counts.) Two refinements:

- **Limit the number of retries and alert**, instead of looping forever. A table that is always busy needs a quieter hour, or the application to drain a worker.
- **Look for the blocker before you start.** An `idle in transaction` session in `pg_stat_activity`, or a row in `information_schema.innodb_trx` older than a minute, is what will make the first attempt fail; the Lock waits lesson shows the queries.

Do not set a global `lock_timeout` for everybody, because it would also cancel ordinary application statements. Set it for the migration session, or for the role the migration tool uses.

## Pick the operation that needs the least

Once the lock is acquired, how long it is held depends on the operation. Measured on `orders` with one million rows:

| PostgreSQL | Time | Why |
|---|---|---|
| `ADD COLUMN currency char(3) NOT NULL DEFAULT 'EUR'` | 1.7 ms | constant default: stored in the catalog, rows are not touched |
| `ADD COLUMN token double precision NOT NULL DEFAULT random()` | 520 ms | volatile default: every row is rewritten under an exclusive lock |
| `DROP COLUMN token` | 0.5 ms | the column is only marked dropped |

The rewrites are the dangerous operations, and the earlier lesson on `ALTER TABLE` lists which ones they are ([Alter and views]({{ site.baseurl }}{% link _db/03-08-alter-and-views.md %})). Everything that is a one-time rewrite should instead be done as a staged change in the Expand and contract lesson.

MySQL gives you the choice explicitly. Add the clauses, and the statement either meets them or fails immediately without touching the table:

```
mysql> ALTER TABLE orders ADD COLUMN currency CHAR(3) NOT NULL DEFAULT 'EUR', ALGORITHM=INSTANT;
mysql> ALTER TABLE orders MODIFY note VARCHAR(100) NOT NULL, ALGORITHM=INSTANT;
ERROR 1845 (0A000): ALGORITHM=INSTANT is not supported for this operation. Try ALGORITHM=COPY/INPLACE.
mysql> ALTER TABLE orders MODIFY note VARCHAR(100) NOT NULL, ALGORITHM=INPLACE, LOCK=NONE;
```

The first took a few milliseconds. To see what each algorithm does to writers, a second session inserted one row every 0.2 seconds while an `ALTER` ran on the million-row table:

| Statement | `ALTER` time | Slowest insert | What the insert saw |
|---|---|---|---|
| `ADD COLUMN note ... ALGORITHM=INPLACE, LOCK=NONE` | 0.8 s | 12 ms | nothing: the table is rebuilt while writes go on |
| `ADD COLUMN note2 ... ALGORITHM=COPY, LOCK=SHARED` | 1.5 s | 1170 ms | one insert waited for the whole copy |
| `ALTER CHECK ... ENFORCED` (COPY) | 1.7 s | 1389 ms | the same |

On a table ten times bigger the blocked time grows ten times. Reading the table:

| MySQL algorithm | Touches | Writers during it | Use for |
|---|---|---|---|
| `INSTANT` | metadata only | not blocked | add and drop columns, add a value at the end of an `ENUM`, rename |
| `INPLACE` | rebuilds in the engine, or none | allowed with `LOCK=NONE` for most changes | indexes, `NULL` to `NOT NULL`, widening a `VARCHAR` inside its length class |
| `COPY` | a full copy | blocked (`LOCK=SHARED` at best) | what is left; do it on a replica or with a tool, not on a live primary |

`INSTANT` has a limit: each instant add or drop creates a row version, up to 64 per table, and `INFORMATION_SCHEMA.INNODB_TABLES.TOTAL_ROW_VERSIONS` counts them (a table rebuild resets it). Past the limit the statement fails with error 4092, and you rebuild the table with `INPLACE` or `OPTIMIZE TABLE` and carry on.

Even `INPLACE, LOCK=NONE` needs a brief exclusive metadata lock at its start and end, so the timeout wrapper above matters for it too. Replicas run the same `ALTER` and can lag while they do (the Replication section).

## Indexes

Index builds are the most common big migration. The safe forms are `CREATE INDEX CONCURRENTLY` in PostgreSQL and an online `INPLACE` build in MySQL; both are in [Online builds]({{ site.baseurl }}{% link _db/10-07-online-builds.md %}). Use the same timeout wrapper around them, because they also wait at the start for open transactions.

> **Note:** In PostgreSQL, put each risky statement in its own transaction (or autocommit), with `SET LOCAL lock_timeout` inside the transaction when the migration tool wraps a file in one. A lock taken early in a long migration transaction is held until the end, so a file with five `ALTER`s can block the table for the time of all five.

> **Key idea:** A migration waits two seconds for its lock and tries again, it asks MySQL for `INSTANT` or `INPLACE, LOCK=NONE` by name, and it never starts while an old transaction holds the table.
