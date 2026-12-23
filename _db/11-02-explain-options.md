---
title: "EXPLAIN options"
order: 2
level: query-plans
summary: "EXPLAIN against EXPLAIN ANALYZE, why the second one really runs your statement, the options worth knowing in PostgreSQL 19, and the MySQL output formats."
topics: ["EXPLAIN ANALYZE", "BUFFERS", "GENERIC_PLAN", "FORMAT=TREE"]
takeaways:
  - "Plain `EXPLAIN` only plans; `EXPLAIN ANALYZE` executes the statement, so a `DELETE` is really deleted."
  - "Test a write with `BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;`: five orders were still there afterwards."
  - "`ANALYZE` turns on `BUFFERS` by itself; `shared hit` is a page found in cache, `read` one fetched from outside."
  - "`EXPLAIN (GENERIC_PLAN)` plans a statement with `$1` placeholders without running it, the plan a prepared statement may reuse."
  - "MySQL runs `EXPLAIN ANALYZE` on `SELECT` and multi-table writes; a single-table `UPDATE` only prints a placeholder."
---

## Two statements, one big difference

`EXPLAIN` shows the plan the server would use and stops. `EXPLAIN ANALYZE` plans the statement, runs it to the end, throws the result rows away, and prints the plan again with what really happened next to each estimate.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="Two ways to explain a statement. Plain EXPLAIN plans the statement and prints estimates, and nothing is executed. EXPLAIN ANALYZE plans, then executes the statement, and prints estimates together with actual rows and times. For a statement that writes data, wrap EXPLAIN ANALYZE in BEGIN and ROLLBACK so the change is undone.">
    <defs><marker id="a1102-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="40" rx="8" /><text x="85" y="34">EXPLAIN</text></g>
    <g class="node node--muted"><rect x="230" y="10" width="140" height="40" rx="8" /><text x="300" y="34">plan only</text></g>
    <g class="node node--ok"><rect x="430" y="10" width="314" height="40" rx="8" /><text x="587" y="34">estimates, nothing runs</text></g>
    <path class="edge" d="M170 30H228" marker-end="url(#a1102-arrow)" />
    <path class="edge" d="M370 30H428" marker-end="url(#a1102-arrow)" />
    <g class="node node--call"><rect x="0" y="90" width="170" height="40" rx="8" /><text x="85" y="114">EXPLAIN ANALYZE</text></g>
    <g class="node node--muted"><rect x="230" y="90" width="140" height="40" rx="8" /><text x="300" y="114">plan, run</text></g>
    <g class="node node--ok"><rect x="430" y="90" width="314" height="40" rx="8" /><text x="587" y="114">estimates and actual numbers</text></g>
    <path class="edge" d="M170 110H228" marker-end="url(#a1102-arrow)" />
    <path class="edge" d="M370 110H428" marker-end="url(#a1102-arrow)" />
    <g class="node node--call"><rect x="0" y="160" width="744" height="40" rx="8" /><text x="372" y="184">a write? BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;</text></g>
    <path class="edge" d="M85 130V158" marker-end="url(#a1102-arrow)" />
  </svg>
  <figcaption>Only plain EXPLAIN is free; EXPLAIN ANALYZE does all the work of the statement</figcaption>
</figure>

| | `EXPLAIN` | `EXPLAIN ANALYZE` |
|---|---|---|
| runs the statement | no | yes, to the end |
| takes as long as the statement | no, milliseconds | yes |
| shows estimates | yes | yes |
| shows actual rows, time, loops | no | yes |
| side effects of the statement | none | all of them |

Because it is a real execution, `EXPLAIN ANALYZE` of an `UPDATE` or `DELETE` changes data, fires triggers, takes locks and advances sequences. Run a write inside a transaction you roll back. In PostgreSQL the trigger work, here the foreign key cascade into `order_items`, is listed under the plan, and the rows are still there afterwards:

```
shop=# BEGIN;
shop=# EXPLAIN (ANALYZE, WAL, BUFFERS OFF, COSTS OFF) DELETE FROM orders WHERE customer_id = 777;
                               QUERY PLAN
------------------------------------------------------------------------
 Delete on orders (actual time=43.011..43.014 rows=0.00 loops=1)
   WAL: records=5 bytes=310
   ->  Seq Scan on orders (actual time=7.205..42.667 rows=5.00 loops=1)
         Filter: (customer_id = 777)
         Rows Removed by Filter: 1000009
 Planning Time: 0.278 ms
 Trigger for constraint order_items_order_id_fkey: time=0.740 calls=5
 Execution Time: 43.888 ms
shop=# ROLLBACK;
shop=# SELECT count(*) FROM orders WHERE customer_id = 777;
 count
-------
     5
```

> **Note:** A rollback does not undo everything. Locks are held until it ends, sequence values stay used, and a function that writes to another database or sends a message does so for real. Prefer a replica or a copy of the data for a slow statement, and set `statement_timeout` in the session before you start so that a runaway query stops by itself.

## PostgreSQL options

Options go in parentheses: `EXPLAIN (ANALYZE, VERBOSE) SELECT ...`. Each takes `ON` or `OFF`, and a bare name means `ON`.

| Option | What it adds | Notes |
|---|---|---|
| `ANALYZE` | runs the statement; actual time, rows and loops per node | the big one; also adds `BUFFERS` and the summary |
| `BUFFERS` | pages touched: shared `hit` (found in shared buffers) and `read` (fetched from outside them, the operating system cache or disk), `dirtied`, `written`, and temporary files | on by default with `ANALYZE` since PostgreSQL 18; without `ANALYZE` it shows only what planning itself read |
| `VERBOSE` | output columns of each node, schema-qualified names, the query identifier | the identifier links a plan to `pg_stat_statements` |
| `SETTINGS` | planner settings that differ from the built-in default | shows that someone set `random_page_cost` in this session |
| `WAL` | WAL records and bytes the statement wrote | needs `ANALYZE` |
| `TIMING OFF` | drops per-node times, keeps row counts | the clock calls can slow a query on some systems; the total time is still measured |
| `SERIALIZE` | time to convert the result to text or binary for the client | needs `ANALYZE`; a wide `text` or `jsonb` column fetched from out-of-line storage can cost a lot here |
| `GENERIC_PLAN` | plans a statement with `$1` placeholders | cannot be combined with `ANALYZE` |
| `IO` | prefetch and I/O request statistics of scan nodes (new in 19) | needs `ANALYZE` |
| `MEMORY` | memory used by planning | rarely needed |
| `COSTS OFF` | hides cost and row estimates | shorter output for sharing or diffs |
| `FORMAT JSON` | the same plan as JSON, also `YAML` and `XML` | for tools and plan visualizers |

A good default when you investigate a slow query: `EXPLAIN (ANALYZE, VERBOSE, SETTINGS)`. `BUFFERS` is already in. On a statement that writes, add `WAL`.

Three of these deserve a closer look.

**`BUFFERS`** explains times that look random. The same query can run in 5 ms or 500 ms depending on whether its pages were in memory. Read it next to the time, as the Reading a plan lesson does.

**`SETTINGS`** prints a line at the bottom, which makes a plan you got from a colleague comparable to yours:

```
shop=# SET random_page_cost = 1.1;
shop=# EXPLAIN (SETTINGS, COSTS OFF) SELECT * FROM customers WHERE id = 5;
                  QUERY PLAN
----------------------------------------------
 Index Scan using customers_pkey on customers
   Index Cond: (id = 5)
 Settings: random_page_cost = '1.1'
```

**`GENERIC_PLAN`** is for statements that arrive with parameters, which is how most applications send them. A prepared statement can be planned once without knowing the value and reused. To see that plan, which can differ from the one planned for a literal, use placeholders:

```
shop=# EXPLAIN (GENERIC_PLAN, COSTS OFF) SELECT * FROM orders WHERE customer_id = $1;
             QUERY PLAN
------------------------------------
 Gather
   Workers Planned: 2
   ->  Parallel Seq Scan on orders
         Filter: (customer_id = $1)
```

The `Seq Scan` is there because `orders` has no index on `customer_id` yet; the Usual fixes lesson adds it. To get a plan of a statement that you copied from a log with `$1` in it, you do not have to guess values: this option is the tool.

## MySQL formats

MySQL's `EXPLAIN` has three output formats, chosen with `FORMAT=`, or for the whole session with the `explain_format` variable (default `TRADITIONAL`).

| Format | Looks like | Use it for |
|---|---|---|
| `TRADITIONAL` | one row per table with `type`, `key`, `rows`, `Extra` | a quick look at which index is used; the MySQL EXPLAIN lesson covers it |
| `TREE` | an indented tree of steps with `cost` and `rows` | reading the plan the way you read a PostgreSQL plan; the only format that shows a hash join |
| `JSON` | nested object with `cost_info` for every table | tools, and the per-table cost breakdown |

```
mysql> EXPLAIN FORMAT=TREE SELECT * FROM orders WHERE customer_id = 777\G
EXPLAIN: -> Index lookup on orders using customer_id (customer_id=777)  (cost=1.75 rows=5)
```

`EXPLAIN ANALYZE` is always tree format. It runs the statement and adds, per step, the actual time to the first row and to the last, the rows returned and the loops:

```
mysql> EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 777\G
EXPLAIN: -> Index lookup on orders using customer_id (customer_id=777)  (cost=1.75 rows=5) (actual time=0.2..0.205 rows=5 loops=1)
```

Rules to remember:

- `EXPLAIN ANALYZE` works on `SELECT`, `TABLE` and multi-table `UPDATE` and `DELETE`. On a single-table write it does not run the statement and prints only a placeholder, so use plain `EXPLAIN` there:

```
mysql> EXPLAIN ANALYZE UPDATE orders SET status = 'paid' WHERE customer_id = 777\G
EXPLAIN: -> <not executable by iterator executor>
```

- Plain `EXPLAIN` takes `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `REPLACE` and `TABLE`; for writes the `select_type` column shows the statement type.
- `EXPLAIN ... FOR CONNECTION id` shows the plan of a statement that another session is running right now, which is the way to look at a query that is already stuck. `EXPLAIN ANALYZE` cannot do this.
- Times in the tree are in milliseconds. With several loops, the time shown is the average per loop.
- `EXPLAIN FORMAT=JSON INTO @plan SELECT ...` stores the JSON in a user variable, so you can pick parts out with `JSON_EXTRACT`.

## Habits

- Always say which statement you ran and on what data: plans change with table size and statistics.
- Run `EXPLAIN ANALYZE` twice when the time matters. The first run may fill caches. Compare buffer counts, which do not move, more than milliseconds.
- On a production server, prefer a read replica, a restored copy or plain `EXPLAIN`, and cap the session with `statement_timeout` (PostgreSQL) or `max_execution_time` (MySQL, for `SELECT`).
- Never paste a plan with literal customer data into a public ticket: `Filter:` and `Index Cond:` lines contain your values.

> **Key idea:** `EXPLAIN` is free and shows guesses, `EXPLAIN ANALYZE` is real and shows the truth beside the guess, so wrap writes in a transaction you roll back.
