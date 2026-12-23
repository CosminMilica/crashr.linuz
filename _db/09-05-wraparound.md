---
title: "Wraparound"
order: 5
level: maintenance
summary: "Why a PostgreSQL cluster must freeze old rows, the ages and settings that govern it, queries to watch the age, the forced autovacuum you will see in the log, and the steps that clear a stalled cluster."
topics: ["transaction ID wraparound", "freezing", "relfrozenxid", "anti-wraparound vacuum"]
takeaways:
  - "Transaction ids are 32-bit: rows must be frozen before they are 2 billion transactions old, or writes stop."
  - "Watch `age(datfrozenxid)` per database and `age(relfrozenxid)` per table; the defaults force a vacuum at 200 million."
  - "A forced run is logged as `automatic vacuum to prevent wraparound`; it is not cancelled by DDL locks."
  - "Warnings start 100 million transactions from the limit, and new transaction ids are refused 3 million before it."
  - "Fix a stalled cluster by ending old prepared transactions, sessions and stale slots, then a plain `VACUUM`."
---

## The problem in one picture

PostgreSQL tags every row version with the 32-bit id of the transaction that created it, and decides who sees what by comparing ids. With 32 bits the counter eventually goes round, and a row written two billion transactions ago would look like it is in the future, and vanish. To prevent that, `VACUUM` **freezes** old rows: it marks them as visible to everyone, whatever the counter says. A row that is frozen has no age any more.

So the rule for the operator is simple: every table must be vacuumed, with the freezing step, long before its oldest unfrozen row reaches two billion transactions of age. Autovacuum does this on its own, and the stakes are high only when it cannot: a very large table, a vacuum that never finishes, something old that holds the cleanup back.

> **Note:** This is a PostgreSQL concern only. InnoDB has no freezing step, and nothing in the MySQL maintenance of this section corresponds to it.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 152" role="img" aria-label="The age of the oldest unfrozen row, not to scale, in six bands. 0 to 50 million: too young to freeze, the limit set by vacuum_freeze_min_age. 50 to 150 million: a normal vacuum may freeze these rows. 150 to 200 million: the next vacuum is aggressive, from vacuum_freeze_table_age. 200 million to 1.6 billion: autovacuum is forced from autovacuum_freeze_max_age. 1.6 billion up: failsafe mode drops throttling and index cleanup, from vacuum_failsafe_age. About 2.1 billion: new transaction ids are refused.">
    <g class="node node--muted"><rect x="0" y="6" width="118" height="56" rx="6" /><text x="59" y="26">0-50M</text><text x="59" y="46">too young</text></g>
    <g class="node node--proc"><rect x="126" y="6" width="118" height="56" rx="6" /><text x="185" y="26">50M-150M</text><text x="185" y="46">freezable</text></g>
    <g class="node node--ok"><rect x="252" y="6" width="118" height="56" rx="6" /><text x="311" y="26">150M-200M</text><text x="311" y="46">aggressive</text></g>
    <g class="node node--call"><rect x="378" y="6" width="118" height="56" rx="6" /><text x="437" y="26">200M-1.6B</text><text x="437" y="46">forced run</text></g>
    <g class="node node--call"><rect x="504" y="6" width="118" height="56" rx="6" /><text x="563" y="26">1.6B+</text><text x="563" y="46">failsafe</text></g>
    <g class="node node--muted"><rect x="630" y="6" width="118" height="56" rx="6" /><text x="689" y="26">~2.1B</text><text x="689" y="46">no new XIDs</text></g>
    <path class="edge" d="M122 62V80" />
    <path class="edge" d="M248 62V80" />
    <path class="edge" d="M374 62V80" />
    <path class="edge" d="M500 62V80" />
    <path class="edge" d="M626 62V80" />
    <text class="edge-label" x="122" y="96">freeze_min_age</text>
    <text class="edge-label" x="248" y="112">freeze_table_age</text>
    <text class="edge-label" x="374" y="96">freeze_max_age</text>
    <text class="edge-label" x="500" y="112">failsafe_age</text>
    <text class="edge-label" x="626" y="96">3M left</text>
    <text class="edge-label" x="374" y="140">age of the oldest unfrozen row in transactions, not to scale</text>
  </svg>
  <figcaption>The older the oldest unfrozen row, the more insistent PostgreSQL becomes</figcaption>
</figure>

## Settings and defaults

| Setting | Default | What it does |
|---|---|---|
| `vacuum_freeze_min_age` | 50 million | a vacuum freezes rows older than this |
| `vacuum_freeze_table_age` | 150 million | once the table's oldest unfrozen id is this old, the next vacuum is **aggressive**: it also visits pages that were marked all-visible, so that it can freeze them |
| `autovacuum_freeze_max_age` | 200 million | autovacuum starts on the table whatever its changes, even if autovacuum is off. Needs a restart to change |
| `vacuum_failsafe_age` | 1.6 billion | last resort: a running vacuum stops throttling and skips index cleanup to finish quickly |
| `autovacuum_multixact_freeze_max_age` | 400 million | the same rule for multixact ids, which record several sessions locking one row. Restart to change |

An ordinary vacuum skips pages that contain nothing to clean, and so cannot always freeze everything. That is why the aggressive vacuum exists. Newer versions also freeze some already-visible pages ahead of time (eager scanning), which makes the aggressive runs cheaper.

A larger `autovacuum_freeze_max_age` means fewer forced runs on big, quiet tables, at a price in disk: PostgreSQL has to keep the commit status of all transactions back to that age. With the 200 million default that is about 50 MB in `pg_xact` and about 2 GB in `pg_commit_ts` (the latter only if `track_commit_timestamp` is on); at the maximum of 2 billion `pg_xact` reaches about half a gigabyte. If that is small next to your database, a high value is recommended.

## Watching the age

Two queries cover almost everything. The first gives the age per database, the second per table (including the table's TOAST data):

```
shop=# SELECT datname, age(datfrozenxid) AS xid_age, mxid_age(datminmxid) AS mxid_age
shop-# FROM pg_database ORDER BY 2 DESC;
  datname  | xid_age | mxid_age 
-----------+---------+----------
 postgres  |      57 |        0
 shop      |      57 |        0
 template1 |      57 |        0
 template0 |      57 |        0
```

```sql
SELECT c.oid::regclass AS table_name,
       greatest(age(c.relfrozenxid), age(t.relfrozenxid)) AS age
FROM pg_class c LEFT JOIN pg_class t ON c.reltoastrelid = t.oid
WHERE c.relkind IN ('r', 'm')
ORDER BY 2 DESC LIMIT 5;
```

A young test server has ages of a few dozen. On a production system a database age that hovers near `autovacuum_freeze_max_age` is normal; one that goes through it and keeps climbing means forced vacuums are not finishing. Export `age(datfrozenxid)` for every database to your monitoring (the Monitoring section lists it) and page someone well before the failsafe, for example at 1 billion. To see multixact usage, `SELECT * FROM pg_get_multixact_stats()` shows the number of ids, members and the storage they take; `mxid_age(relminmxid)` is the per-table age.

## The forced vacuum

When a table passes `autovacuum_freeze_max_age`, autovacuum runs on it even if the table is idle and even with `autovacuum = off`. The log says so. This is the line from a test where a table was given a very small per-table limit and 150000 transactions were burned:

```
LOG:  automatic vacuum to prevent wraparound of table "shop.public.ledger_cold": index scans: 0
	pages: 0 removed, 5 remain, 5 scanned (100.00% of total), 0 eagerly scanned
	tuples: 0 removed, 1000 remain, 0 are dead but not yet removable
	removable cutoff: 150714, which was 0 XIDs old when operation ended
	new relfrozenxid: 713, which is 1 XIDs ahead of previous value
```

What to know about these runs:

- `pg_stat_activity.query` ends with `(to prevent wraparound)`, and `pg_stat_progress_vacuum.started_by` says `autovacuum_wraparound`.
- Unlike a normal autovacuum, a conflicting `ALTER TABLE` or `LOCK` does not cancel it. If DDL waits behind such a run, that is why.
- The log above shows a catch: `new relfrozenxid: 713` moved by one only. Rows younger than `vacuum_freeze_min_age` are not frozen, so the table's age can stay high after a vacuum and the run repeats. Once those rows are older than 50 million transactions, a later vacuum freezes them and the age drops. `VACUUM (FREEZE) tablename` freezes everything now (`age(relfrozenxid)` was 0 afterwards in the test), at the price of rewriting pages that would otherwise stay as they are; use it for tables that are done changing, for instance before you mark a partition as read-only.
- A huge cold table can make this run long and heavy, and it comes at the time you did not choose. Plan it: run `vacuumdb --all --min-xid-age=100000000 --jobs=2` (tables older than 100 million, two at a time) from cron in the quiet hours, so the forced run finds little to do.

## If the cluster says it is running out

The server warns when the oldest id is within 100 million transactions of the limit, in the log and in every session:

```
WARNING:  database with OID 1 must be vacuumed within 90000653 transactions
DETAIL:  Approximately 4.19% of transaction ID space remains before wraparound.
HINT:  To avoid transaction ID assignment failures, execute a database-wide VACUUM in that database.
	You might also need to commit or roll back old prepared transactions, or drop stale replication slots.
```

On a test server whose transaction counter was moved close to the limit, the forced autovacuum workers then switched to failsafe mode and logged one line per table, such as `bypassing nonessential maintenance of table "postgres.pg_catalog.pg_type" as a failsafe after 0 index scans`. That line in a production log means a vacuum is running without throttling and without index cleanup to save the cluster: treat it as an incident.

If nobody acts, the server stops giving out ids when fewer than 3 million remain: reads continue, every write fails with `database is not accepting commands that assign new transaction IDs`. The fix is not a restart and not single-user mode. Find what holds the cleanup back, remove it, then vacuum:

| Step | Check | Remedy |
|---|---|---|
| 1 | `SELECT gid, age(transaction) FROM pg_prepared_xacts` | `COMMIT PREPARED` or `ROLLBACK PREPARED` old two-phase transactions |
| 2 | `SELECT pid, state, age(backend_xid), age(backend_xmin) FROM pg_stat_activity` | end old transactions, `pg_terminate_backend(pid)` if needed |
| 3 | `SELECT slot_name, age(xmin), age(catalog_xmin) FROM pg_replication_slots` | `pg_drop_replication_slot()` for slots whose consumer is gone (a replica that still uses it must be rebuilt) |
| 4 | `VACUUM` in the database, as a superuser so that the system catalogs are included; start with the tables that have the oldest `relfrozenxid` | plain `VACUUM` only: not `VACUUM FULL` (it needs a new id and fails) and not `VACUUM FREEZE` (more work than necessary) |
| 5 | check autovacuum is healthy again | the previous lessons |

Multixact exhaustion works the same way, with two differences: old prepared and running transactions matter only if they can be in a multixact, and slots do not hold multixacts back.

> **Key idea:** Freezing is what keeps a PostgreSQL cluster alive: graph `age(datfrozenxid)`, let autovacuum freeze in the background, schedule `vacuumdb --min-xid-age` for big cold tables, and in an emergency remove what holds the horizon back before running a plain `VACUUM`.
