---
title: "Statistics"
order: 4
level: maintenance
summary: "The planner and optimizer choose plans from stored statistics. How PostgreSQL ANALYZE and autoanalyze and MySQL ANALYZE TABLE, persistent statistics and histograms keep them fresh, and when to refresh by hand."
topics: ["ANALYZE", "pg_stats", "ANALYZE TABLE", "persistent statistics"]
takeaways:
  - "After a bulk load the planner can believe a table has no such rows: it estimated 1 row where 200608 matched, until `ANALYZE` ran."
  - "Autoanalyze fires at `50 + 0.1 * rows` changed rows; run `ANALYZE` by hand after bulk loads and on partitioned parent tables."
  - "`ANALYZE` samples 30000 rows at the default target of 100 and takes only a read lock, so it is cheap and safe to run."
  - "InnoDB keeps persistent statistics and recalculates them in the background when about 10% of a table changed."
  - "`ANALYZE TABLE ... UPDATE HISTOGRAM ON col` stores a histogram in MySQL for columns that have no index."
---

## What is stored and why

To choose between an index scan and a full scan, or which table to join first, the planner must guess how many rows each step returns. It cannot count them first: that would cost as much as running the query. So both engines keep small summaries per table and column, and estimates come from them.

| Statistic | PostgreSQL | MySQL (InnoDB) |
|---|---|---|
| row count | `pg_class.reltuples` | `mysql.innodb_table_stats.n_rows` |
| distinct values | `pg_stats.n_distinct` | index `cardinality` (`SHOW INDEX`), per index prefix |
| common values and their share | `pg_stats.most_common_vals` and `most_common_freqs` | only in a histogram you create |
| value distribution | histogram per column, built automatically | histogram per column, created on request |
| refreshed by | `ANALYZE`, autoanalyze, and `VACUUM ANALYZE` | `ANALYZE TABLE`, background recalculation |

Stale statistics are one of the most common reasons for a slow query that was fast last week: the plan was chosen for a table that no longer looks like that. The Query plans section shows how to read the estimates; this lesson keeps them fresh.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 182" role="img" aria-label="How statistics are refreshed. In PostgreSQL, writes trigger autoanalyze once about 50 plus 10 percent of the rows changed, which stores statistics in pg_statistic for the planner. In MySQL, writes trigger a background recalculation at about 10 percent changed, which stores statistics in the innodb stats tables for the optimizer. A manual ANALYZE or ANALYZE TABLE refreshes both on demand.">
    <defs><marker id="a0904-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="110" height="40" rx="8" /><text x="55" y="34">writes</text></g>
    <g class="node node--ok"><rect x="150" y="10" width="240" height="40" rx="8" /><text x="270" y="34">autoanalyze: 50 + 10%</text></g>
    <g class="node node--muted"><rect x="430" y="10" width="174" height="40" rx="8" /><text x="517" y="34">pg_statistic</text></g>
    <g class="node node--proc"><rect x="644" y="10" width="100" height="40" rx="8" /><text x="694" y="34">planner</text></g>
    <path class="edge" d="M110 30H148" marker-end="url(#a0904-arrow)" />
    <path class="edge" d="M390 30H428" marker-end="url(#a0904-arrow)" />
    <path class="edge" d="M604 30H642" marker-end="url(#a0904-arrow)" />
    <g class="node node--call"><rect x="150" y="70" width="240" height="40" rx="8" /><text x="270" y="94">manual: ANALYZE</text></g>
    <path class="edge" d="M270 70V52" marker-end="url(#a0904-arrow)" />
    <path class="edge" d="M270 110V128" marker-end="url(#a0904-arrow)" />
    <g class="node node--proc"><rect x="0" y="130" width="110" height="40" rx="8" /><text x="55" y="154">writes</text></g>
    <g class="node node--ok"><rect x="150" y="130" width="240" height="40" rx="8" /><text x="270" y="154">recalc at 10% changed</text></g>
    <g class="node node--muted"><rect x="430" y="130" width="174" height="40" rx="8" /><text x="517" y="154">innodb_*_stats</text></g>
    <g class="node node--proc"><rect x="644" y="130" width="100" height="40" rx="8" /><text x="694" y="154">optimizer</text></g>
    <path class="edge" d="M110 150H148" marker-end="url(#a0904-arrow)" />
    <path class="edge" d="M390 150H428" marker-end="url(#a0904-arrow)" />
    <path class="edge" d="M604 150H642" marker-end="url(#a0904-arrow)" />
  </svg>
  <figcaption>Both engines refresh statistics in the background after enough change, and both let you refresh them by hand</figcaption>
</figure>

## PostgreSQL

### What the planner believes

Suppose `order_events` was analyzed with 50000 rows, and then a batch job loaded 200000 `refunded` events. Autovacuum has not come yet (it is switched off on this table so that the demo is repeatable). The planner still thinks `refunded` does not exist:

```
shop=# EXPLAIN SELECT * FROM order_events WHERE kind = 'refunded';
                           QUERY PLAN                           
----------------------------------------------------------------
 Seq Scan on order_events  (cost=0.00..4047.41 rows=1 width=92)
   Filter: (kind = 'refunded'::text)
```

The estimate is 1 row; the real number is 200000. In a join this guess decides the join order and method, and a plan built for 1 row can be a disaster for 200000. Now refresh:

```
shop=# ANALYZE VERBOSE order_events;
INFO:  analyzing "public.order_events"
INFO:  "order_events": scanned 2430 of 2430 pages, containing 250000 live rows and 0 dead rows; 30000 rows in sample, 250000 estimated total rows
INFO:  finished analyzing table "shop.public.order_events"
ANALYZE
shop=# EXPLAIN SELECT * FROM order_events WHERE kind = 'refunded';
                             QUERY PLAN                              
---------------------------------------------------------------------
 Seq Scan on order_events  (cost=0.00..5555.00 rows=200608 width=45)
   Filter: (kind = 'refunded'::text)
shop=# SELECT attname, n_distinct, most_common_vals FROM pg_stats
shop-# WHERE tablename = 'order_events' AND attname = 'kind';
 attname | n_distinct |                most_common_vals                 
---------+------------+-------------------------------------------------
 kind    |          6 | {refunded,archived,paid,shipped,created,packed}
```

The estimate (200608) is within a fraction of a percent of the truth (200000) because `ANALYZE` reads a random sample, not the whole table. With the default `default_statistics_target` of 100 the sample is 30000 rows however big the table is, which is why `ANALYZE` stays fast on huge tables.

### Autoanalyze and manual runs

Autovacuum runs `ANALYZE` for a table when the rows inserted, updated and deleted since the last analyze exceed `autovacuum_analyze_threshold + autovacuum_analyze_scale_factor * rows` (50 and 0.1 by default). It does not look at whether the *distribution* changed, only at the count. Run `ANALYZE` yourself in these cases:

| Case | Why |
|---|---|
| right after a bulk load or a big `INSERT ... SELECT` | the next query may run before autovacuum's minute is up |
| partitioned parent tables | autovacuum analyzes each partition, never the parent; queries that use the parent's statistics need a manual `ANALYZE` after the first load and when data changes a lot |
| foreign tables | autovacuum never analyzes them |
| temporary tables | invisible to autovacuum; analyze them in the session that fills them |
| a column whose value range moves (a growing timestamp) | the histogram's top end is stale long before 10% of the rows changed; lower the per-table `autovacuum_analyze_scale_factor` |

How to run it:

```sql
ANALYZE;                         -- every table in the database you may maintain
ANALYZE order_events;            -- one table
ANALYZE order_events (kind);     -- one column
```

```
$ vacuumdb --all --analyze-only
vacuumdb: vacuuming database "postgres"
vacuumdb: vacuuming database "shop"
vacuumdb: vacuuming database "template1"
```

`ANALYZE` needs only a read-style lock on the table, so it can run in the middle of the day. The documentation recommends analyzing whole databases rather than tuning per table, because it is fast.

### More detail for hard columns

For a column with a very uneven distribution that is used in `WHERE`, raise its sample and histogram size, then analyze again:

```sql
ALTER TABLE order_events ALTER COLUMN kind SET STATISTICS 500;
ANALYZE order_events;
```

The range is 0 to 10000; the default comes from `default_statistics_target`. A bigger target costs a longer `ANALYZE` and slightly slower planning. Estimates that are still wrong because two columns depend on each other need extended statistics (`CREATE STATISTICS`), covered in the Query plans section.

## MySQL

### Persistent statistics

InnoDB estimates index cardinality by random dives into the index trees (20 sample pages per index by default, `innodb_stats_persistent_sample_pages`). The results are stored in two tables, so that they survive a restart and plans stay stable:

| Variable | Default | Meaning |
|---|---|---|
| `innodb_stats_persistent` | `ON` | store statistics in `mysql.innodb_table_stats` and `mysql.innodb_index_stats` |
| `innodb_stats_auto_recalc` | `ON` | recalculate in the background when more than about 10% of the table changed |
| `innodb_stats_persistent_sample_pages` | 20 | index pages sampled per index |
| `innodb_stats_include_delete_marked` | `OFF` | count delete-marked rows (useful while a big delete is still uncommitted) |

The background recalculation is asynchronous and can lag by a few seconds. Per-table overrides are table options: `STATS_PERSISTENT`, `STATS_AUTO_RECALC` and `STATS_SAMPLE_PAGES` in `CREATE TABLE` or `ALTER TABLE`.

### ANALYZE TABLE

Switch off auto recalculation on one table and load 200000 more rows. The stored numbers do not move:

```
mysql> ALTER TABLE order_events STATS_AUTO_RECALC = 0;
mysql> -- ... 200000 more rows are inserted here ...
mysql> SET SESSION information_schema_stats_expiry = 0;
mysql> SELECT n_rows FROM mysql.innodb_table_stats
    -> WHERE database_name = 'shop' AND table_name = 'order_events';
+--------+
| n_rows |
+--------+
|  49762 |
+--------+
mysql> ANALYZE TABLE order_events;
+-------------------+---------+----------+----------+
| Table             | Op      | Msg_type | Msg_text |
+-------------------+---------+----------+----------+
| shop.order_events | analyze | status   | OK       |
+-------------------+---------+----------+----------+
mysql> SELECT n_rows FROM mysql.innodb_table_stats
    -> WHERE database_name = 'shop' AND table_name = 'order_events';
+--------+
| n_rows |
+--------+
| 249010 |
+--------+
```

The same shows in `SHOW INDEX FROM order_events` or `information_schema.statistics`, where the `order_id` column of `idx_order` went from a cardinality of 6 to 13 (the real value is 14: it is an estimate, and repeated runs may differ slightly).

Facts about `ANALYZE TABLE`:

- It takes a read lock on the table during the analysis, and the statement is written to the binary log so replicas analyze too (`NO_WRITE_TO_BINLOG` or `LOCAL` prevents that).
- It skips a table that has not changed since the last analysis.
- Run it after loading data or changing index columns, especially when `innodb_stats_auto_recalc` is off.
- It needs `SELECT` and `INSERT` privileges on the table.
- Other readers of the numbers, such as `information_schema.tables`, see them through a cache controlled by `information_schema_stats_expiry` (86400 seconds by default). Set it to 0 in a session when you compare before and after.

### Histograms

Index cardinality says how many distinct values an index has, not how they are spread, and it exists only for indexed columns. A **histogram** is a stored distribution for any column, used by the optimizer when it estimates a filter or a join on a column that has no index. It is not updated with the table: you create it, and it stays until you drop it or run the statement again.

```
mysql> ANALYZE TABLE order_events UPDATE HISTOGRAM ON kind WITH 16 BUCKETS;
+-------------------+-----------+----------+-------------------------------------------------+
| Table             | Op        | Msg_type | Msg_text                                        |
+-------------------+-----------+----------+-------------------------------------------------+
| shop.order_events | histogram | status   | Histogram statistics created for column 'kind'. |
+-------------------+-----------+----------+-------------------------------------------------+
mysql> SELECT column_name, JSON_EXTRACT(histogram, '$."histogram-type"') AS type
    -> FROM information_schema.column_statistics WHERE table_name = 'order_events';
+-------------+-------------+
| column_name | type        |
+-------------+-------------+
| kind        | "singleton" |
+-------------+-------------+
```

A column with few distinct values gets a `singleton` histogram (one bucket per value). `ANALYZE TABLE t DROP HISTOGRAM ON col` removes it, and `UPDATE HISTOGRAM ... AUTO UPDATE` makes the background statistics thread refresh it together with the persistent statistics. The `WITH n BUCKETS` range is 1 to 1024 and the default is 100.

> **Note:** A histogram is meant for columns without an index. For an indexed column the optimizer prefers estimates from the index itself (index dives), which are usually better, so a histogram there rarely helps. Histograms also go stale: they are only refreshed when you run the statement again.

> **Key idea:** Estimates come from stored statistics, so refresh them by hand after bulk loads (`ANALYZE`, `ANALYZE TABLE`), on partitioned parents in PostgreSQL, and add MySQL histograms for unindexed filter columns.
