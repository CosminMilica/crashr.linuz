---
title: "Autovacuum"
order: 2
level: maintenance
summary: "How PostgreSQL decides when to vacuum and analyze a table, the settings and defaults that matter, the new per-table scores in 19, per-table overrides for big tables, throttling and logging."
topics: ["autovacuum", "scale factor", "pg_stat_autovacuum_scores", "cost delay"]
takeaways:
  - "A table is vacuumed when dead rows exceed `50 + 0.2 * reltuples` by default, so big tables wait for a very large pile."
  - "Give big or hot tables their own `ALTER TABLE ... SET (autovacuum_vacuum_scale_factor = 0.02)` instead of a new global default."
  - "`pg_stat_autovacuum_scores` (new in 19) shows each table's score: above 1 means autovacuum will act on it."
  - "Autovacuum sleeps 2 ms after each 200 cost points of work (`vacuum_cost_limit`); raise the limit to go faster."
  - "Never disable autovacuum; set `log_autovacuum_min_duration` to see what it does, and `0` logs every run."
---

## What runs

Autovacuum is a built-in scheduler. It is on by default and you should leave it on. There are two kinds of process:

- the **launcher**, one per server, which wakes up so that each database gets a visit every `autovacuum_naptime` (1 minute by default; with N databases, a new worker starts about every naptime / N);
- **workers**, started by the launcher, each handling one database at a time: it looks at every table, decides what is due, and runs `VACUUM` and/or `ANALYZE` on it.

`autovacuum_max_workers` (3) caps how many run at once. `autovacuum_worker_slots` (16) is the number of process slots reserved at start, so you can raise the worker count with a reload up to that number; going beyond it needs a restart. All workers share one I/O budget (see Throttling), so more workers do not mean more total work per second, only more tables in parallel.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 232" role="img" aria-label="How autovacuum picks work. The launcher starts a worker for a database. The worker scores each table. If the score is above one, it runs VACUUM and ANALYZE on the table and sleeps for the cost delay as it works; if not, it skips the table.">
    <defs><marker id="a0902-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="10" width="170" height="40" rx="8" /><text x="85" y="34">launcher</text></g>
    <g class="node node--proc"><rect x="232" y="10" width="190" height="40" rx="8" /><text x="327" y="34">worker per database</text></g>
    <g class="node node--call"><rect x="484" y="10" width="170" height="40" rx="8" /><text x="569" y="34">score above 1?</text></g>
    <path class="edge" d="M170 30H230" marker-end="url(#a0902-arrow)" />
    <path class="edge" d="M422 30H482" marker-end="url(#a0902-arrow)" />
    <path class="edge" d="M540 50V78H327V110" marker-end="url(#a0902-arrow)" />
    <text class="edge-label" x="440" y="70">no</text>
    <g class="node node--muted"><rect x="232" y="112" width="190" height="40" rx="8" /><text x="327" y="136">skip this table</text></g>
    <path class="edge" d="M598 50V110" marker-end="url(#a0902-arrow)" />
    <text class="edge-label" x="614" y="86">yes</text>
    <g class="node node--ok"><rect x="484" y="112" width="190" height="40" rx="8" /><text x="579" y="136">VACUUM, ANALYZE</text></g>
    <path class="edge" d="M579 152V184" marker-end="url(#a0902-arrow)" />
    <g class="node node--muted"><rect x="454" y="186" width="250" height="40" rx="8" /><text x="579" y="210">sleeps: cost delay</text></g>
  </svg>
  <figcaption>The launcher starts workers, a worker scores every table in its database and acts only on those above 1</figcaption>
</figure>

## When a table is due

Autovacuum counts changes per table in the statistics system and compares them to thresholds. The vacuum rule for dead rows:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>autovacuum_vacuum_threshold</code><small>base, default 50</small></span>
    <span class="part part--plain"><code>+</code><small></small></span>
    <span class="part part--2"><code>autovacuum_vacuum_scale_factor</code><small>default 0.2</small></span>
    <span class="part part--plain"><code>&times;</code><small></small></span>
    <span class="part part--3"><code>pg_class.reltuples</code><small>rows in the table</small></span>
  </div>
  <figcaption>Vacuum a table when the rows made dead since the last vacuum exceed this number (capped at autovacuum_vacuum_max_threshold, 100 million)</figcaption>
</figure>

There are two more rules of the same shape:

| Trigger | Counts | Base | Scale factor | Why |
|---|---|---|---|---|
| vacuum for dead rows | updated and deleted rows | `autovacuum_vacuum_threshold` 50 | `autovacuum_vacuum_scale_factor` 0.2 | reclaim space |
| vacuum for inserts | inserted rows | `autovacuum_vacuum_insert_threshold` 1000 | `autovacuum_vacuum_insert_scale_factor` 0.2 | set visibility map bits and freeze rows of append-only tables |
| analyze | inserted, updated and deleted rows | `autovacuum_analyze_threshold` 50 | `autovacuum_analyze_scale_factor` 0.1 | refresh planner statistics |

A table is also vacuumed, whatever the counts, when its oldest unfrozen transaction id passes `autovacuum_freeze_max_age` (the Wraparound lesson).

### Seeing the arithmetic

Take a fresh `order_events` with autovacuum on (the default) and 50000 rows. The threshold is `50 + 0.2 * 50000 = 10050`. In PostgreSQL 19, `pg_stat_autovacuum_scores` shows how close each table is: the score is the count divided by the threshold, and 1 or more means "due".

```
shop=# UPDATE order_events SET kind = 'archived' WHERE id <= 8000;
shop=# SELECT relname, n_dead_tup, round(vacuum_score::numeric,2) AS vacuum_score, do_vacuum
shop-# FROM pg_stat_user_tables JOIN pg_stat_autovacuum_scores USING (relname)
shop-# WHERE relname = 'order_events';
   relname    | n_dead_tup | vacuum_score | do_vacuum 
--------------+------------+--------------+-----------
 order_events |       8000 |         0.80 | f
shop=# UPDATE order_events SET kind = 'archived' WHERE id > 8000 AND id <= 11000;
   relname    | n_dead_tup | vacuum_score | do_vacuum 
--------------+------------+--------------+-----------
 order_events |      11000 |         1.09 | t
```

Within the next minute the worker came, and with `log_autovacuum_min_duration = 0` it wrote what it did:

```
LOG:  automatic vacuum of table "shop.public.order_events": index scans: 1
	pages: 0 removed, 939 remain, 340 scanned (36.21% of total), 0 eagerly scanned
	tuples: 10995 removed, 49961 remain, 0 are dead but not yet removable
	...
	system usage: CPU: user: 0.00 s, system: 0.00 s, elapsed: 0.02 s
```

Only 340 of 939 pages were scanned: vacuum skips pages that the visibility map says have nothing to clean.

The view has one score per rule (`vacuum_score`, `vacuum_insert_score`, `analyze_score`, and the age scores `xid_score` and `mxid_score`), the largest as `score`, and the booleans `do_vacuum`, `do_analyze` and `for_wraparound`. Since version 19 autovacuum also sorts the tables of a database by this score, worst first, instead of the order of the catalog; the `autovacuum_*_score_weight` settings (all 1.0) let you favour one kind of work, and setting all of them to 0 restores the old order. Older versions have no such view: compare `n_dead_tup` to the formula yourself.

## Big tables need their own numbers

A scale factor of 0.2 is fine for a table of ten thousand rows and bad for one of a billion: the table may hold 200 million dead rows before autovacuum starts (the 100 million cap in the formula softens this a little), and then the run takes hours. The fix is a smaller factor on the tables that need it, as a storage parameter:

```sql
ALTER TABLE order_events SET (
    autovacuum_vacuum_scale_factor = 0.02,
    autovacuum_vacuum_threshold    = 1000,
    autovacuum_analyze_scale_factor = 0.02
);
SELECT reloptions FROM pg_class WHERE relname = 'order_events';
```

```
                                                 reloptions                                                  
-------------------------------------------------------------------------------------------------------------
 {autovacuum_vacuum_scale_factor=0.02,autovacuum_vacuum_threshold=1000,autovacuum_analyze_scale_factor=0.02}
```

`\d+ order_events` shows them under `Options`. Undo with `ALTER TABLE ... RESET (autovacuum_vacuum_scale_factor)`. Other per-table parameters: `autovacuum_enabled`, `autovacuum_vacuum_cost_delay`, `autovacuum_vacuum_cost_limit`, `autovacuum_freeze_min_age`, `autovacuum_freeze_max_age` and `autovacuum_parallel_workers`. Set the global defaults for the average table and override the few outliers; a config full of overrides is hard to reason about.

Append-only tables (logs, events) never trigger the dead-row rule. The insert rule handles them: it sets visibility map bits and freezes rows. On a table that is only inserted into, a lower per-table `autovacuum_freeze_min_age` lets those runs freeze rows earlier.

## Throttling: how fast it works

Vacuum is I/O work, so autovacuum is polite by design. It counts a cost for every page it touches and sleeps when the total passes a limit:

| Setting | Default | Meaning |
|---|---|---|
| `vacuum_cost_page_hit` / `miss` / `dirty` | 1 / 2 / 20 | cost of a page found in cache / read from disk / dirtied |
| `autovacuum_vacuum_cost_limit` | -1 (use `vacuum_cost_limit`, 200) | accumulated cost that triggers a sleep; shared by all running workers |
| `autovacuum_vacuum_cost_delay` | 2 ms | length of the sleep |
| `vacuum_cost_delay` | 0 | for manual `VACUUM`: no throttling unless you set it |

The limit is split among the running workers, so three workers each get a third of it. If a big table takes too long, raise `autovacuum_vacuum_cost_limit` (a first try is 1000 or 2000, then watch disk latency); a per-table value, which sits outside that sharing, helps when only one table is the problem. Throttling is not the only slowness: `maintenance_work_mem` (64 MB by default; `autovacuum_work_mem` overrides it for autovacuum) bounds how many dead row pointers one pass can hold, and a table with a lot of dead rows needs several passes over its indexes if the list does not fit. `autovacuum_max_parallel_workers` (0 by default) lets one worker clean several indexes at the same time on tables with two or more large indexes.

## Watching autovacuum

| Want to know | Look at |
|---|---|
| what ran and how long it took | the log, with `log_autovacuum_min_duration` (default 10 min; set 1 s or 0 on a busy server and filter later) |
| what is running now | `pg_stat_activity` where `backend_type = 'autovacuum worker'`; `pg_stat_progress_vacuum` for the phase and pages done |
| when a table was last done | `pg_stat_user_tables`: `last_autovacuum`, `last_autoanalyze`, `autovacuum_count` |
| what is due | `pg_stat_autovacuum_scores` (19), or `n_dead_tup` against the formula |

`ALTER SYSTEM SET log_autovacuum_min_duration = 0` followed by `SELECT pg_reload_conf()` is enough to turn logging on; the [reload or restart]({{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %}) lesson explains the contexts, and the [PostgreSQL logs]({{ site.baseurl }}{% link _db/06-06-postgresql-logs.md %}) lesson where the lines end up.

## What autovacuum does not do

- It never runs `VACUUM FULL` or `REPACK` and never shrinks a file by itself (apart from cutting empty end pages).
- It does not analyze **partitioned parent tables** or foreign tables, and cannot touch temporary tables. Run `ANALYZE` on those yourself (the Statistics lesson).
- It gives way to DDL: if a session asks for a lock that conflicts with the vacuum's `SHARE UPDATE EXCLUSIVE`, the vacuum is cancelled and tries again later. The exception is a vacuum run to prevent wraparound, which is not cancelled. The opposite trap is a script that runs `ANALYZE` or `CREATE INDEX` on a table every few minutes: each run can cancel autovacuum, so the table is never vacuumed.
- It cannot remove rows an old transaction can still see. If `n_dead_tup` keeps growing while autovacuum runs, see [Long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %}).

## MySQL

InnoDB has no autovacuum to tune. Purge runs continuously in the background (the Purge lag lesson), and a statistics refresh happens automatically when about a tenth of a table changed (the Statistics lesson). A manual job is only needed for rebuilding a table after a mass delete.

> **Key idea:** Leave autovacuum on, log what it does, and give the few big or hot tables a smaller scale factor (and a higher cost limit if they are slow) instead of changing the global default.
