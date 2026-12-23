---
title: "MySQL EXPLAIN"
order: 5
level: query-plans
summary: "Reading MySQL's traditional EXPLAIN table: the access types from const to ALL, key, key_len, rows and filtered, the Extra messages, and when to use the tree format, SHOW WARNINGS and index hints."
topics: ["EXPLAIN", "type", "key_len", "Extra"]
takeaways:
  - "Read `type` first: `const`, `eq_ref`, `ref` and `range` use an index; `index` scans a whole index and `ALL` scans the whole table."
  - "`rows` times `filtered` percent is the expected output; with no index or histogram `filtered` is a fixed guess of `10.00`."
  - "`key_len` is in bytes: 8 for a `BIGINT`, 5 for a `DATETIME`, 402 for `VARCHAR(100)` in utf8mb4; +1 if nullable."
  - "`Using filesort` and `Using temporary` mark a sort or grouping that no index served; an index on `name` removed the filesort."
  - "`SHOW WARNINGS` after `EXPLAIN` prints the rewritten query; index hints force a choice and are a last resort."
---

## The table, column by column

MySQL's classic `EXPLAIN` prints one row per table (or subquery) in the order the server reads them. The first table is the outer side of the join; every later table is looked up for each row of the one before.

| Column | What it tells you |
|---|---|
| `id`, `select_type` | which `SELECT` of the statement the row belongs to; `SIMPLE` is a query with no subquery or union |
| `table` | the table or alias, or a derived name such as `<derived2>` |
| `type` | **how** the table is read: the access type, the most important column |
| `possible_keys` | indexes the optimizer could use; `NULL` means none is relevant |
| `key` | the index it chose; `NULL` means none |
| `key_len` | bytes of the index it uses, which tells you how many columns of a composite index |
| `ref` | what is compared to the index: `const`, or a column of an earlier table |
| `rows` | estimated rows this step will examine |
| `filtered` | estimated percent of those rows that survive the table's own conditions |
| `Extra` | notes on how the step runs |

## type: from best to worst

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 100" role="img" aria-label="The access types of MySQL EXPLAIN in order from best to worst: const, eq_ref, ref, range, index, ALL. The first four use an index to find rows. Index reads a whole index. ALL reads the whole table.">
    <defs><marker id="a1105-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="0" y="10" width="106" height="40" rx="8" /><text x="53" y="34">const</text></g>
    <g class="node node--ok"><rect x="127" y="10" width="106" height="40" rx="8" /><text x="180" y="34">eq_ref</text></g>
    <g class="node node--ok"><rect x="254" y="10" width="106" height="40" rx="8" /><text x="307" y="34">ref</text></g>
    <g class="node node--proc"><rect x="381" y="10" width="106" height="40" rx="8" /><text x="434" y="34">range</text></g>
    <g class="node node--call"><rect x="508" y="10" width="106" height="40" rx="8" /><text x="561" y="34">index</text></g>
    <g class="node node--call"><rect x="635" y="10" width="106" height="40" rx="8" /><text x="688" y="34">ALL</text></g>
    <path class="edge" d="M106 30H125" marker-end="url(#a1105-arrow)" />
    <path class="edge" d="M233 30H252" marker-end="url(#a1105-arrow)" />
    <path class="edge" d="M360 30H379" marker-end="url(#a1105-arrow)" />
    <path class="edge" d="M487 30H506" marker-end="url(#a1105-arrow)" />
    <path class="edge" d="M614 30H633" marker-end="url(#a1105-arrow)" />
    <text class="edge-label" x="116" y="78">one row</text>
    <text class="edge-label" x="434" y="78">some rows</text>
    <text class="edge-label" x="688" y="78">all rows</text>
  </svg>
  <figcaption>The access type, from a single-row lookup to reading the whole table</figcaption>
</figure>

| `type` | Meaning | Example on the shop data |
|---|---|---|
| `const` | one row, found by a full primary or unique key against a constant | `WHERE id = 500000` |
| `eq_ref` | one row per row of the previous table, through a primary or unique key | the `customers` side of `orders JOIN customers ON customers.id = orders.customer_id` |
| `ref` | all rows with an index value, on a non-unique index or a prefix of one | `WHERE customer_id = 777` (5 rows) |
| `range` | a range of an index: `<`, `BETWEEN`, `IN (...)`, `LIKE 'abc%'` | one hour of `ordered_at` (120 rows) |
| `index` | reads the whole index from start to end | `SELECT COUNT(*) FROM orders` walked a whole secondary index, 996,996 entries |
| `ALL` | reads the whole table | `WHERE name = 'User 4242'` with no index on `name` |

`index` is not an index lookup. It is a full scan of a smaller structure, and cheaper than `ALL` only when the index covers the query. Both are what you hunt for in a slow query that returns few rows.

## A full example

Searching a customer by name, which has no index, and a join that is fine:

```
mysql> EXPLAIN SELECT * FROM customers WHERE name = 'User 4242';
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+-------------+
| id | select_type | table     | partitions | type | possible_keys | key  | key_len | ref  | rows   | filtered | Extra       |
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+-------------+
|  1 | SIMPLE      | customers | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 199751 |    10.00 | Using where |
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+-------------+

mysql> EXPLAIN SELECT o.id, c.name FROM orders o JOIN customers c ON c.id = o.customer_id
    ->   WHERE o.ordered_at >= '2025-03-01 12:00' AND o.ordered_at < '2025-03-01 13:00';
+----+-------------+-------+------------+--------+-----------------------------------+-----------------------+---------+--------------------+------+----------+-----------------------+
| id | select_type | table | partitions | type   | possible_keys                     | key                   | key_len | ref                | rows | filtered | Extra                 |
+----+-------------+-------+------------+--------+-----------------------------------+-----------------------+---------+--------------------+------+----------+-----------------------+
|  1 | SIMPLE      | o     | NULL       | range  | customer_id,orders_ordered_at_idx | orders_ordered_at_idx | 5       | NULL               |  120 |   100.00 | Using index condition |
|  1 | SIMPLE      | c     | NULL       | eq_ref | PRIMARY                           | PRIMARY               | 8       | shop.o.customer_id |    1 |   100.00 | NULL                  |
+----+-------------+-------+------------+--------+-----------------------------------+-----------------------+---------+--------------------+------+----------+-----------------------+
```

In the first, `type: ALL` and `key: NULL`: no index, whole table. `rows: 199751` is the number to examine, and `filtered: 10.00` says it expects to keep 10% of them, so about 19,975 rows. The real answer is 1 row. That 10% is the fixed guess from the first lesson, used whenever MySQL has no index or histogram for the condition.

In the second, the plan reads `o` first through the range index (120 rows), then looks up each customer through its primary key (`eq_ref`, `ref: shop.o.customer_id`). `possible_keys` lists two candidates for `o`, `key` shows which one won.

`key_len` is the number of bytes of the index that are used. For a composite index it tells you how many leading columns took part.

| Column type | `key_len` |
|---|---|
| `BIGINT NOT NULL` | 8 |
| `DATETIME` (no fractional seconds) | 5 |
| `VARCHAR(100)` in `utf8mb4`, not null | 402 (4 bytes per character, plus 2 for the length) |
| any nullable column | one more byte |

## Extra

| `Extra` | Meaning | What to do |
|---|---|---|
| `Using where` | a condition is checked on each row after it is read | fine with an index; with `type: ALL` it is the whole filter |
| `Using index` | answered from the index alone: a covering index | good (the Indexes section covers covering indexes) |
| `Using index condition` | part of the `WHERE` is checked inside the index before the table row is read | good |
| `Using index for skip scan` | a range scan that skips over the leading column | see the Column order lesson |
| `Using filesort` | the rows are sorted by an extra pass, in memory or on disk, because no index delivered them in order | an index that matches `ORDER BY` |
| `Using temporary` | a temporary table holds an intermediate result, usually for `GROUP BY` or `DISTINCT` | an index on the grouped column, or live with it for small sets |
| `Using join buffer (hash join)` | a hash join with no index on the join column | an index on the join column |

The name `filesort` is misleading: it does not have to touch a file. It means a sort step exists. Here is the query and the fix:

```
mysql> EXPLAIN SELECT * FROM customers ORDER BY name LIMIT 10;
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+----------------+
| id | select_type | table     | partitions | type | possible_keys | key  | key_len | ref  | rows   | filtered | Extra          |
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+----------------+
|  1 | SIMPLE      | customers | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 199751 |   100.00 | Using filesort |
+----+-------------+-----------+------------+------+---------------+------+---------+------+--------+----------+----------------+

mysql> ALTER TABLE customers ADD INDEX customers_name_idx (name);
mysql> EXPLAIN SELECT * FROM customers ORDER BY name LIMIT 10;
+----+-------------+-----------+------------+-------+---------------+--------------------+---------+------+------+----------+-------+
| id | select_type | table     | partitions | type  | possible_keys | key                | key_len | ref  | rows | filtered | Extra |
+----+-------------+-----------+------------+-------+---------------+--------------------+---------+------+------+----------+-------+
|  1 | SIMPLE      | customers | NULL       | index | NULL          | customers_name_idx | 402     | NULL |   10 |   100.00 | NULL  |
+----+-------------+-----------+------------+-------+---------------+--------------------+---------+------+------+----------+-------+
```

With the index the optimizer reads the first 10 entries in order and stops (`rows: 10`, `Extra` empty). The same index turns the search by name into a `ref` lookup with `rows: 1`.

## The tree format and EXPLAIN ANALYZE

The traditional table hides the order of operations, hash joins and how rows flow. The tree format shows them, and `EXPLAIN ANALYZE` adds the actual numbers. Each line is an **iterator**, read like a PostgreSQL node: children run first, `rows` and `cost` are estimates, `actual time=first..last` is in milliseconds, and `rows` and `loops` are real:

```
mysql> EXPLAIN ANALYZE SELECT * FROM customers WHERE name = 'User 4242'\G
EXPLAIN: -> Filter: (customers.`name` = 'User 4242')  (cost=20463 rows=19975) (actual time=1.01..38.5 rows=1 loops=1)
    -> Table scan on customers  (cost=20463 rows=199751) (actual time=0.103..29.3 rows=200008 loops=1)
```

Read it from the bottom: the table scan returned 200,008 rows, the filter passed 1, and the estimate for the filter was 19,975. After the index exists, the same statement is a single line, `Index lookup on customers using customers_name_idx (name='User 4242')` with `actual time=0.0187..0.0192 rows=1 loops=1`.

| Tree line | Traditional equivalent |
|---|---|
| `Table scan on t` | `type: ALL` |
| `Index lookup on t using k (c=...)` | `ref` |
| `Single-row index lookup` | `const` or `eq_ref` |
| `Index range scan on t using k over (...)` | `range` |
| `Covering index scan` or `Index scan` | `index` |
| `Filter`, `Sort`, `Aggregate`, `Limit` | `Using where`, `Using filesort`, aggregation, `LIMIT` |
| `Nested loop inner join`, `Inner hash join` | rows in join order; `Using join buffer (hash join)` |

A grouped query shows the temporary table plainly, which the traditional output hides in `Extra`:

```
mysql> EXPLAIN ANALYZE SELECT country, COUNT(*) FROM customers GROUP BY country\G
EXPLAIN: -> Table scan on <temporary>  (actual time=34.4..34.4 rows=10 loops=1)
    -> Aggregate using temporary table  (actual time=34.4..34.4 rows=10 loops=1)
        -> Table scan on customers  (cost=20207 rows=199751) (actual time=0.012..17 rows=200008 loops=1)
```

## SHOW WARNINGS and hints

Right after an `EXPLAIN`, `SHOW WARNINGS` prints the statement as the optimizer rewrote it: names qualified, constants folded, a `LEFT JOIN` turned into an inner join where that is safe. When the plan is not what you expect from the SQL you wrote, this shows what it really received.

```
mysql> EXPLAIN SELECT * FROM orders WHERE ordered_at >= '2025-03-01 12:00' AND ordered_at < '2025-03-01 13:00';
mysql> SHOW WARNINGS\G
  Level: Note
   Code: 1003
Message: /* select#1 */ select `shop`.`orders`.`id` AS `id`,... from `shop`.`orders` where ((`shop`.`orders`.`ordered_at` >= TIMESTAMP'2025-03-01 12:00:00') and (`shop`.`orders`.`ordered_at` < TIMESTAMP'2025-03-01 13:00:00'))
```

**Index hints** override the choice per table: `USE INDEX (name)` limits the candidates, `IGNORE INDEX (name)` removes one, `FORCE INDEX (name)` makes a table scan look very expensive. With the hour query:

```
mysql> EXPLAIN SELECT * FROM orders IGNORE INDEX (orders_ordered_at_idx)
    ->   WHERE ordered_at >= '2025-03-01 12:00' AND ordered_at < '2025-03-01 13:00';
+----+-------------+--------+------------+------+---------------+------+---------+------+--------+----------+-------------+
| id | select_type | table  | partitions | type | possible_keys | key  | key_len | ref  | rows   | filtered | Extra       |
+----+-------------+--------+------------+------+---------------+------+---------+------+--------+----------+-------------+
|  1 | SIMPLE      | orders | NULL       | ALL  | NULL          | NULL | NULL    | NULL | 996996 |    11.11 | Using where |
+----+-------------+--------+------------+------+---------------+------+---------+------+--------+----------+-------------+
```

Hints are useful to test an idea ("would this index be better?") and as an emergency brake. In application code they are debt: they freeze today's choice into the statement and keep it after the data changes. Prefer fresh statistics, a histogram, or the right index. To see why the optimizer chose what it did, the optimizer trace (`optimizer_trace`) records every cost it compared; it is a debugging tool for rare cases.

## PostgreSQL side by side

| Question | PostgreSQL | MySQL traditional |
|---|---|---|
| how is the table read? | node name: `Seq Scan`, `Index Scan`, `Bitmap Heap Scan` | `type` |
| which index? | `using orders_ordered_at_idx` on the node | `key` |
| is a sort needed? | a `Sort` node, with its method and memory | `Using filesort` |
| what was filtered after reading? | `Filter:` and `Rows Removed by Filter` | `Using where` and `filtered` |
| estimates and actuals together | `EXPLAIN ANALYZE`, any statement | `EXPLAIN ANALYZE`, tree format, `SELECT` and multi-table writes |

> **Key idea:** In MySQL's table, read `type` and `key` first, then `rows` and `filtered` for the size of the work and `Extra` for filesort and temporary tables; switch to the tree format and `EXPLAIN ANALYZE` when you need the order of steps and the real numbers.
