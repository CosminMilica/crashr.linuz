---
title: "Unused indexes"
order: 6
level: indexes
summary: "Find indexes that nothing reads, duplicates and redundant prefixes with PostgreSQL statistics and MySQL sys views, and remove them safely with invisible indexes."
topics: ["pg_stat_user_indexes", "sys.schema_unused_indexes", "INVISIBLE", "duplicate indexes"]
takeaways:
  - "Every index slows writes and takes space, so audit them: `idx_scan = 0` in `pg_stat_user_indexes` is the first filter."
  - "Never drop a primary key or unique index because it shows no scans: it enforces a rule."
  - "Counters are per server and start at zero after a reset or crash, so judge over a full business cycle and check replicas."
  - "MySQL `ALTER TABLE ... ALTER INDEX name INVISIBLE` hides an index from the optimizer and is undone instantly with `VISIBLE`."
  - "MySQL warns about an exact duplicate index (warning 1831); PostgreSQL silently builds both copies."
---

## Why audit indexes

Indexes accumulate. Someone adds one for a report that was later removed, a migration creates a second one on the same column, a new composite index makes an older single-column one useless. Each stays on the table, takes disk and memory, and slows every write, as the first lesson measured. An audit twice a year is cheap and often removes a few gigabytes.

There are three kinds of waste:

| Kind | Example | How to find it |
|---|---|---|
| never used | `(status)` that no query filters by | usage counters |
| duplicate | two indexes on `(customer_id)` | compare definitions |
| redundant prefix | `(status)` next to `(status, ordered_at)` | compare definitions |

Do not remove indexes that enforce rules. A primary key, a `UNIQUE` constraint and an index behind a foreign key (MySQL requires one) can show zero reads and still be needed.

## PostgreSQL: usage counters

The view `pg_stat_user_indexes` counts how many times each index was scanned (`idx_scan`) and when the last scan happened (`last_idx_scan`). Here are three indexes added on purpose to `orders`: two identical ones on `customer_id` and one on `status`, followed by two lookups by customer.

```
shop=# CREATE INDEX orders_customer_idx ON orders (customer_id);
shop=# CREATE INDEX orders_customer_idx2 ON orders (customer_id);
shop=# CREATE INDEX orders_status_idx ON orders (status);
shop=# SELECT count(*) FROM orders WHERE customer_id = 4242;
shop=# SELECT count(*) FROM orders WHERE customer_id = 17;
```

Then, a moment later (the counters of a session are flushed about once a second):

```
shop=# SELECT indexrelname, idx_scan, last_idx_scan IS NOT NULL AS used,
shop-#        pg_size_pretty(pg_relation_size(indexrelid)) AS size
shop-# FROM pg_stat_user_indexes WHERE relname = 'orders' ORDER BY idx_scan, indexrelname;
      indexrelname      | idx_scan | used |  size
------------------------+----------+------+---------
 orders_customer_idx    |        0 | f    | 11 MB
 orders_status_idx      |        0 | f    | 7168 kB
 orders_customer_idx2   |        2 | t    | 11 MB
 orders_pkey            |       28 | t    | 23 MB
```

Both lookups used `orders_customer_idx2`: the planner picked one of two identical indexes, and the other one is pure cost. A reusable query that lists the candidates, excluding unique and primary indexes, biggest first:

```sql
SELECT s.indexrelid::regclass AS index,
       pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM pg_stat_user_indexes s
JOIN pg_index i USING (indexrelid)
WHERE s.idx_scan = 0 AND NOT i.indisunique AND NOT i.indisprimary
ORDER BY pg_relation_size(s.indexrelid) DESC;
```

Duplicates come from comparing the definitions. This query groups indexes of one table that have the same columns, operator classes, expressions and predicate:

```
shop=# SELECT indrelid::regclass AS tbl, array_agg(indexrelid::regclass) AS duplicates
shop-# FROM pg_index GROUP BY indrelid, indkey, indclass, indexprs::text, indpred::text
shop-# HAVING count(*) > 1;
  tbl   |                 duplicates
--------+--------------------------------------------
 orders | {orders_customer_idx,orders_customer_idx2}
```

PostgreSQL has no query for redundant prefixes, because "redundant" depends on the workload: `(status)` is covered by `(status, ordered_at)` for lookups, but it is also smaller, so it can be faster for a count. Read the output of `\d orders` and compare.

Before you trust the counters:

- **They are cumulative, per server.** They start at zero when statistics are reset (`stats_reset` in `pg_stat_database`) and are discarded when the server restarts after a crash or an immediate shutdown. An index with zero scans after one hour means nothing; zero after a month that included month-end reporting means a lot.
- **Replicas count their own scans.** An index that only a read replica uses shows no scans on the primary. Check every server that serves queries.
- **One scan is not zero use.** An index used only by a yearly job has `idx_scan` of 1 or 2, and removing it makes that job slow. `last_idx_scan` tells you when.

## MySQL: the sys schema

MySQL collects the same information in Performance Schema, and the sys schema presents it. Both views need Performance Schema, which is on by default.

```
mysql> SELECT * FROM sys.schema_unused_indexes WHERE object_schema = 'shop';
+---------------+--------------+----------------------------+
| object_schema | object_name  | index_name                 |
+---------------+--------------+----------------------------+
| shop          | customers    | customers_email_prefix_idx |
...
| shop          | orders       | orders_status_idx          |
...

mysql> SELECT table_name, redundant_index_name, redundant_index_columns, dominant_index_name, sql_drop_index
    ->   FROM sys.schema_redundant_indexes WHERE table_schema = 'shop';
+------------+----------------------+-------------------------+---------------------------+------------------------------------------------------------+
| table_name | redundant_index_name | redundant_index_columns | dominant_index_name       | sql_drop_index                                             |
+------------+----------------------+-------------------------+---------------------------+------------------------------------------------------------+
| orders     | orders_status_idx    | status                  | orders_status_ordered_idx | ALTER TABLE `shop`.`orders` DROP INDEX `orders_status_idx` |
...
```

`schema_unused_indexes` lists indexes with no read events since the server started, so it is only meaningful after the server has run a representative workload. It leaves out primary keys and unique indexes. `schema_redundant_indexes` finds the prefix case and even prints the statement to drop each index. The same data is in the table `performance_schema.table_io_waits_summary_by_index_usage`.

MySQL also notices an exact duplicate when you create it, as long as it is not the automatic foreign key index:

```
mysql> ALTER TABLE orders ADD INDEX orders_customer_idx2 (customer_id);
mysql> SHOW WARNINGS;
| Warning | 1831 | Duplicate index 'orders_customer_idx2' defined on the table 'shop.orders'. This is deprecated and will be disallowed in a future release. |
```

## Hide before you drop

Dropping an index is instant, but bringing it back means a full build, which on a big table can take long and, in PostgreSQL, blocks writes unless done concurrently. MySQL lets you test the drop without dropping:

```
mysql> ALTER TABLE orders ALTER INDEX orders_status_idx INVISIBLE;
mysql> EXPLAIN SELECT COUNT(*) FROM orders WHERE status = 'new'\G
          type: ALL
 possible_keys: NULL
          key: NULL
         rows: 996996
mysql> ALTER TABLE orders ALTER INDEX orders_status_idx VISIBLE;
```

An **invisible index** is still kept up to date on every write and still enforces uniqueness, but the optimizer ignores it. Both switches are fast, in-place operations. With the index hidden the plan changed from `ref` using the index to a full table scan, which is the answer to "is anyone using this?". The signs of a real dependency are the same as for any regression: a slower plan in `EXPLAIN`, a rise in the slow query log, and more work in Performance Schema for the affected statements. For a single query, `SET_VAR(optimizer_switch = 'use_invisible_indexes=on')` brings the hidden index back into the plan.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 288" role="img" aria-label="Five steps to remove an index safely, top to bottom: list candidates, wait a full business cycle and ask every replica, hide the index in MySQL or test on a copy in PostgreSQL, watch slow queries and plans for the same period, then drop it and keep the CREATE INDEX statement for rollback.">
    <defs><marker id="a1006-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="70" y="2" width="560" height="38" rx="8" /><text x="350" y="21">list candidates: idx_scan = 0, duplicates, prefixes</text></g>
    <g class="node node--proc"><rect x="70" y="62" width="560" height="38" rx="8" /><text x="350" y="81">wait a full business cycle, ask every replica</text></g>
    <g class="node node--call"><rect x="70" y="122" width="560" height="38" rx="8" /><text x="350" y="141">hide: MySQL INVISIBLE, PostgreSQL test on a copy</text></g>
    <g class="node node--proc"><rect x="70" y="182" width="560" height="38" rx="8" /><text x="350" y="201">watch slow queries and plans for the same period</text></g>
    <g class="node node--ok"><rect x="70" y="242" width="560" height="38" rx="8" /><text x="350" y="261">drop it, and keep its CREATE INDEX for rollback</text></g>
    <path class="edge" d="M350 40V62" marker-end="url(#a1006-head)" />
    <path class="edge" d="M350 100V122" marker-end="url(#a1006-head)" />
    <path class="edge" d="M350 160V182" marker-end="url(#a1006-head)" />
    <path class="edge" d="M350 220V242" marker-end="url(#a1006-head)" />
  </svg>
  <figcaption>The slow, reversible path: nothing is dropped until it has been hidden or tested under real load</figcaption>
</figure>

PostgreSQL has no invisible indexes. The nearest test is to drop the index inside a transaction, read the plans, and roll back:

```
shop=# BEGIN;
shop=# DROP INDEX orders_status_idx;
shop=# EXPLAIN SELECT ... ;
shop=# ROLLBACK;
```

> **Note:** In PostgreSQL, `DROP INDEX` takes an exclusive lock on the table until the transaction ends, so every query on the table queues behind it. Do this test on a staging copy, never on a busy production table. When you do drop for real, `DROP INDEX CONCURRENTLY` avoids the long lock; it cannot run inside a transaction block.

When the evidence is in, drop the index, and keep its `CREATE INDEX` statement in your migration history.

> **Key idea:** Audit indexes with `pg_stat_user_indexes` and the MySQL `sys` views, look over a full business cycle and every replica, never touch unique or primary keys, and in MySQL hide an index as `INVISIBLE` before you drop it.
