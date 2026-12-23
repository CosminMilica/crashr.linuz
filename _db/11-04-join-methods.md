---
title: "Join methods"
order: 4
level: query-plans
summary: "Nested loop, hash join and merge join in PostgreSQL and MySQL: how each one works, what it costs, how to spot the wrong choice in a plan, and what the semi and anti variants mean."
topics: ["Nested Loop", "Hash Join", "Merge Join", "loops"]
takeaways:
  - "A nested loop runs its inner side once per outer row (`loops=120` here), so it wins with few outer rows and an index inside."
  - "A hash join builds a hash table from one side and scans the other once; it needs an equality and `work_mem`."
  - "The hash of 1,000,014 orders did not fit in 4 MB and ran in `Batches: 8`; `Batches` above 1 means it spilled to disk."
  - "A merge join needs both inputs sorted and exists only in PostgreSQL; with `ORDER BY` and `LIMIT` it read 200,000 rows in 51 ms."
  - "MySQL has nested loops and, since 8.0.18, hash joins for equality joins without a usable index; it has no merge join."
---

## Three ways to join

A join combines rows of two inputs on a condition. Whatever the SQL says, the planner picks one of three algorithms for each join in the plan. The choice, and the order in which tables are joined, usually decide whether a query takes a millisecond or a minute.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 154" role="img" aria-label="Three join algorithms side by side. Nested loop: for each outer row, probe the inner side; good for few outer rows; needs an index on the inner side. Hash join: hash the smaller side, scan the bigger side once; good for many rows; needs an equality and work_mem. Merge join: sort both sides, walk them together; good for sorted input; PostgreSQL only.">
    <g class="node node--proc"><rect x="0" y="10" width="236" height="130" rx="8" /><text x="118" y="32">NESTED LOOP</text><text x="118" y="60">for each outer row</text><text x="118" y="82">probe the inner side</text><text x="118" y="104">good: few outer rows</text><text x="118" y="126">needs: index inside</text></g>
    <g class="node node--ok"><rect x="254" y="10" width="236" height="130" rx="8" /><text x="372" y="32">HASH JOIN</text><text x="372" y="60">hash the smaller side</text><text x="372" y="82">scan the other once</text><text x="372" y="104">good: many rows</text><text x="372" y="126">needs: = and memory</text></g>
    <g class="node node--call"><rect x="508" y="10" width="236" height="130" rx="8" /><text x="626" y="32">MERGE JOIN</text><text x="626" y="60">sort both sides</text><text x="626" y="82">walk them together</text><text x="626" y="104">good: sorted input</text><text x="626" y="126">needs: PostgreSQL</text></g>
  </svg>
  <figcaption>No method is best: each one fits a different mix of row counts, indexes and memory</figcaption>
</figure>

| | Nested loop | Hash join | Merge join |
|---|---|---|---|
| work | outer rows × cost of one inner lookup | read both once, plus building the hash | read both once, plus sorting unless already sorted |
| starts returning rows | at once | after the hash is built | after the sorts, or at once if both sides come from an index |
| condition | any, even `<` or `LIKE` | equality only | equality only |
| memory | none | the hash table, up to `work_mem` per node | the sort, up to `work_mem` |
| best when | the outer side is small and the inner side has an index | large inputs, no useful index | both inputs already sorted, or the result must be sorted |

## Nested loop

The query "what is in the orders of one hour" has few outer rows (120 orders) and an index on the inner table (the primary key of `order_items` starts with `order_id`):

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT o.id, i.product_id, i.quantity
shop-#   FROM orders o JOIN order_items i ON i.order_id = o.id
shop-#   WHERE o.ordered_at >= '2025-03-01 12:00+00' AND o.ordered_at < '2025-03-01 13:00+00';
 Nested Loop  (cost=0.85..1256.73 rows=244 width=20) (actual time=0.085..0.200 rows=240.00 loops=1)
   ->  Index Scan using orders_ordered_at_idx on orders o  (cost=0.42..11.87 rows=122 width=8) (actual time=0.030..0.036 rows=120.00 loops=1)
         Index Cond: (...)
         Index Searches: 1
   ->  Index Scan using order_items_pkey on order_items i  (cost=0.43..10.18 rows=2 width=20) (actual time=0.001..0.001 rows=2.00 loops=120)
         Index Cond: (order_id = o.id)
         Index Searches: 120
 Execution Time: 0.239 ms
```

The first child is the **outer** side and runs once. The second is the **inner** side: `loops=120`, one index search per outer row, 2 rows each. The inner line shows `0.001 ms`, which looks like nothing until you multiply: 120 loops of 0.001 ms. That multiplication is the whole cost model of a nested loop, and the way it goes wrong:

- If the outer side returns 120 rows the inner side runs 120 times. If the planner expected 120 and got 120,000, it runs 120,000 times. A nested loop chosen on a row estimate that is far too low is the classic cause of a query that suddenly takes minutes.
- If the inner side has no index, each loop is a full scan. The planner avoids that unless the outer side is tiny.

MySQL does the same with the same plan shape, and the tree shows `loops` too:

```
mysql> EXPLAIN ANALYZE SELECT o.id, i.product_id, i.quantity FROM orders o
    ->   JOIN order_items i ON i.order_id = o.id
    ->   WHERE o.ordered_at >= '2025-03-01 12:00' AND o.ordered_at < '2025-03-01 13:00'\G
EXPLAIN: -> Nested loop inner join  (cost=245 rows=241) (actual time=0.0801..0.241 rows=240 loops=1)
    -> Filter: (...)  (cost=25.2 rows=120) (actual time=0.0362..0.0606 rows=120 loops=1)
        -> Covering index range scan on o using orders_ordered_at_idx over (...)  (cost=25.2 rows=120) (actual time=0.0268..0.0397 rows=120 loops=1)
    -> Index lookup on i using PRIMARY (order_id=o.id)  (cost=1.63 rows=2.01) (actual time=0.00108..0.00128 rows=2 loops=120)
```

In the traditional format the same plan is two rows, in join order, the first table being the outer one:

```
mysql> EXPLAIN SELECT o.id, i.product_id, i.quantity FROM orders o ...
+----+-------------+-------+------------+-------+-------------------------------+-----------------------+---------+-----------+------+----------+--------------------------+
| id | select_type | table | partitions | type  | possible_keys                 | key                   | key_len | ref       | rows | filtered | Extra                    |
+----+-------------+-------+------------+-------+-------------------------------+-----------------------+---------+-----------+------+----------+--------------------------+
|  1 | SIMPLE      | o     | NULL       | range | PRIMARY,orders_ordered_at_idx | orders_ordered_at_idx | 5       | NULL      |  120 |   100.00 | Using where; Using index |
|  1 | SIMPLE      | i     | NULL       | ref   | PRIMARY                       | PRIMARY               | 8       | shop.o.id |    2 |   100.00 | NULL                     |
+----+-------------+-------+------------+-------+-------------------------------+-----------------------+---------+-----------+------+----------+--------------------------+
```

Before 8.0.18 MySQL had only nested loops, so a join on a column without an index was a disaster. Hash join changed that.

## Hash join

With many rows and no selective condition, a hash join reads each side once. It builds a hash table from one input, the **build** side, which the planner makes the smaller one, then scans the other, the **probe** side, and looks each row up in the hash. The build side shows up as a `Hash` child:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT c.country, count(*)
shop-#   FROM orders o JOIN customers c ON c.id = o.customer_id
shop-#   WHERE o.ordered_at >= '2025-03-01+00' AND o.ordered_at < '2025-04-01+00' GROUP BY c.country;
 HashAggregate  (cost=11830.43..11830.53 rows=10 width=11) (actual time=53.601..53.604 rows=10.00 loops=1)
   Group Key: c.country
   Batches: 1  Memory Usage: 32kB
   ->  Hash Join  (cost=4671.08..11380.17 rows=90051 width=3) (actual time=13.806..47.609 rows=89280.00 loops=1)
         Hash Cond: (c.id = o.customer_id)
         ->  Seq Scan on customers c  (cost=0.00..4061.08 rows=200008 width=11) (actual time=0.008..10.747 rows=200008.00 loops=1)
         ->  Hash  (cost=3545.45..3545.45 rows=90051 width=8) (actual time=13.574..13.575 rows=89280.00 loops=1)
               Buckets: 131072  Batches: 1  Memory Usage: 4512kB
               ->  Index Scan using orders_ordered_at_idx on orders o  (cost=0.42..3545.45 rows=90051 width=8) (actual time=0.055..7.834 rows=89280.00 loops=1)
```

Here the planner hashed the 89,280 orders of March and scanned all 200,008 customers once. Read the `Hash` line: `Buckets` and `Memory Usage` show the table, and **`Batches` shows whether it fit**. The hash must fit in `work_mem`; if not, the join splits both inputs into batches and writes the extra ones to temporary files. Joining all 1,000,014 orders with all 2,000,025 lines at the default 4 MB:

```
 Hash Join  (cost=34724.32..94214.65 rows=2000025 width=0) (actual time=113.939..531.860 rows=2000025.00 loops=1)
   Hash Cond: (i.order_id = o.id)
   ->  Seq Scan on order_items i  (cost=0.00..34707.25 rows=2000025 width=8) (actual time=0.154..86.246 rows=2000025.00 loops=1)
   ->  Hash  (cost=18317.14..18317.14 rows=1000014 width=8) (actual time=113.653..113.654 rows=1000014.00 loops=1)
         Buckets: 262144  Batches: 8  Memory Usage: 6935kB
```

`Batches: 8` is a spill. It still works, only slower. Sometimes the right move is a smaller hash input (fewer columns, a filter on the build side) rather than more memory.

MySQL uses a hash join (8.0.18 and later) for any equality join that has no usable index. It shows only in the tree and in `Extra`:

```
mysql> EXPLAIN ANALYZE SELECT COUNT(*) FROM order_items i
    ->   JOIN products p ON p.price = i.unit_price WHERE i.order_id < 1000\G
EXPLAIN: -> Aggregate: count(0)  (cost=224867 rows=1) (actual time=1.92..1.92 rows=1 loops=1)
    -> Inner hash join (i.unit_price = p.price)  (cost=222872 rows=19950) (actual time=0.42..1.07 rows=6721 loops=1)
        -> Filter: (i.order_id < 1000)  (cost=203 rows=200) (actual time=0.0372..0.297 rows=1995 loops=1)
            -> Index range scan on i using PRIMARY over (order_id < 1000)  (cost=203 rows=1995) (actual time=0.0303..0.212 rows=1995 loops=1)
        -> Hash
            -> Table scan on p  (cost=101 rows=1000) (actual time=0.0684..0.207 rows=1000 loops=1)
```

```
mysql> EXPLAIN SELECT COUNT(*) FROM order_items i JOIN products p ON p.price = i.unit_price WHERE i.order_id < 1000;
+----+-------------+-------+------------+-------+---------------+---------+---------+------+------+----------+--------------------------------------------+
| id | select_type | table | partitions | type  | possible_keys | key     | key_len | ref  | rows | filtered | Extra                                      |
+----+-------------+-------+------------+-------+---------------+---------+---------+------+------+----------+--------------------------------------------+
|  1 | SIMPLE      | p     | NULL       | ALL   | NULL          | NULL    | NULL    | NULL | 1000 |   100.00 | NULL                                       |
|  1 | SIMPLE      | i     | NULL       | range | PRIMARY       | PRIMARY | 8       | NULL | 1995 |    10.00 | Using where; Using join buffer (hash join) |
+----+-------------+-------+------------+-------+---------------+---------+---------+------+------+----------+--------------------------------------------+
```

The memory is `join_buffer_size` (256 KB by default); a hash join that does not fit spills to files on disk. In the traditional format, `Using join buffer (hash join)` is the only sign. Seeing that line on a big join is a hint to add an index on the join column.

## Merge join

A merge join walks two inputs that are both sorted on the join column, like zipping two sorted lists. It is attractive when the sort order comes free from indexes, or when the query needs that order anyway:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT o.id, i.product_id
shop-#   FROM orders o JOIN order_items i ON i.order_id = o.id ORDER BY o.id LIMIT 200000;
 Limit  (cost=2.37..11438.08 rows=200000 width=16) (actual time=0.016..47.771 rows=200000.00 loops=1)
   ->  Merge Join  (cost=2.37..114360.95 rows=2000025 width=16) (actual time=0.015..41.016 rows=200000.00 loops=1)
         Merge Cond: (o.id = i.order_id)
         ->  Index Only Scan using orders_pkey on orders o  (...) (actual time=0.007..7.694 rows=100002.00 loops=1)
         ->  Index Only Scan using order_items_pkey on order_items i  (...) (actual time=0.007..18.962 rows=200000.00 loops=1)
 Execution Time: 51.270 ms
```

Both primary keys deliver rows in order, so no sort is needed, and the `LIMIT` stops the walk after 200,000 rows. Note the estimated cost of the merge join, 114,360, is much higher than the cost of the `Limit` above it, 11,438: the planner knew it would not read everything. Without the `LIMIT` it chose a hash join. When a merge join has to sort an input first, `Sort` nodes appear under it, and it rarely wins over a hash join then. MySQL has no merge join.

## Join order and the other variants

With three or more tables the planner also chooses the order, and the number of orders grows fast. PostgreSQL searches all orders for up to `join_collapse_limit` tables (8 by default); beyond that it keeps your written order for the rest, and above `geqo_threshold` (12) it uses a heuristic search instead of an exhaustive one. A query that joins fifteen tables can therefore get a worse plan than one that joins five. The fix is usually a simpler query, not a changed setting.

Besides inner joins you will see variants that come from the shape of the SQL:

| Node name | Comes from |
|---|---|
| `Hash Semi Join`, `Nested Loop Semi Join` | `WHERE EXISTS (...)` and `IN (subquery)`: keep a row once, if there is at least one match |
| `Hash Anti Join` | `NOT EXISTS (...)`: keep a row only when there is no match |
| `Hash Left Join`, `Hash Right Join` | `LEFT JOIN`: keep unmatched rows of one side; a Right Join is the same with the sides swapped |

```
shop=# EXPLAIN (COSTS OFF) SELECT c.id FROM customers c
shop-#   WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
 Hash Anti Join
   Hash Cond: (c.id = o.customer_id)
   ->  Seq Scan on customers c
   ->  Hash
         ->  Seq Scan on orders o
```

That is the anti-join pattern from the Querying section, and it is usually the fastest way to find rows with no match. MySQL names the same ideas in its tree, for example `Nested loop antijoin` for this query, with the orders subquery read through a materialized, deduplicated list.

## What to check

1. For a `Nested Loop`, find the inner node and its `loops`. Multiply `actual time` by `loops`. Is the outer estimate close to its actual rows?
2. For a `Hash Join`, read `Batches` on the `Hash` line. Above 1 means a spill.
3. A big join that ends in a `Seq Scan` with a huge `Rows Removed by Filter` on its inner side asks for an index on the join column. PostgreSQL does not create indexes on foreign key columns by itself, and the Usual fixes lesson shows what that costs.
4. If a join method looks wrong, look one step before it: almost always the cause is a wrong row estimate below it, not the join algorithm.

> **Key idea:** Nested loops multiply a small outer side by an indexed inner lookup, hash joins read both sides once if the hash fits in memory, and merge joins need sorted input; a bad join choice nearly always traces back to a wrong row estimate underneath.
