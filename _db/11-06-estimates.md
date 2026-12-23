---
title: "Estimates"
order: 6
level: query-plans
summary: "Why the planner's row estimates go wrong, how to spot it, and the fixes: PostgreSQL extended statistics for correlated columns, MySQL histograms and indexes."
topics: ["row estimate", "CREATE STATISTICS", "histogram", "correlated columns"]
takeaways:
  - "A plan is only as good as its row estimates; compare `rows=` with `actual rows=` and look for a factor of 10 or more."
  - "PostgreSQL multiplies column selectivities as if independent: country `RO` and city `RO-1` were estimated at 670 rows, 6,667 real."
  - "`CREATE STATISTICS` on both columns plus `ANALYZE` gave 6,500 rows, 30 groups instead of 300, and 1 row for an impossible pair."
  - "MySQL has no extended statistics; a histogram fixed `status = 'new'` (99,700 became 9,951) but not two correlated columns."
  - "A composite index gives MySQL a real estimate for correlated columns: 6,667 expected, 6,667 returned."
---

## Spotting a wrong estimate

Every plan shows two numbers per node, what the planner expected and what happened. Put them side by side. A difference of a few times is normal. A factor of 10 or more is a finding, because everything above that node (join order, join method, the choice of index) was decided with the wrong number.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 144" role="img" aria-label="Why a wrong estimate matters. The planner multiplies the selectivity of country, 10 percent, by the selectivity of city, 3.3 percent, and expects 0.33 percent of the table, which is 670 rows. In reality every row of city RO-1 is in country RO, so 3.3 percent, 6,667 rows, match. Extended statistics tell the planner the two columns depend on each other, and the estimate becomes 6,500.">
    <defs><marker id="a1106-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="200" height="40" rx="8" /><text x="100" y="34">country = RO: 10%</text></g>
    <text class="edge-label" x="230" y="34">x</text>
    <g class="node node--proc"><rect x="260" y="10" width="200" height="40" rx="8" /><text x="360" y="34">city = RO-1: 3.3%</text></g>
    <g class="node node--call"><rect x="520" y="10" width="224" height="40" rx="8" /><text x="632" y="34">0.33%: 670 rows</text></g>
    <path class="edge" d="M460 30H518" marker-end="url(#a1106-arrow)" />
    <g class="node node--ok"><rect x="0" y="90" width="460" height="40" rx="8" /><text x="230" y="114">every RO-1 customer is in RO: 3.3%</text></g>
    <g class="node node--ok"><rect x="520" y="90" width="224" height="40" rx="8" /><text x="632" y="114">actual: 6,667 rows</text></g>
    <path class="edge" d="M460 110H518" marker-end="url(#a1106-arrow)" />
  </svg>
  <figcaption>The planner assumes the conditions are independent; when one implies the other, its estimate is ten times too small</figcaption>
</figure>

The usual causes, most common first:

| Cause | Sign | Fix |
|---|---|---|
| stale statistics after a bulk load or a big change | estimate is for the old table size | `ANALYZE` (PostgreSQL) or `ANALYZE TABLE` (MySQL); see the [Statistics]({{ site.baseurl }}{% link _db/09-04-statistics.md %}) lesson |
| a skewed column with more distinct values than the statistics hold | common values are right, rare ones are wrong | raise the statistics target for that column |
| two or more columns that depend on each other | the combined filter, `GROUP BY` or join estimate is far too low | extended statistics (PostgreSQL), a composite index (MySQL) |
| a condition on an expression such as `lower(email)` | PostgreSQL falls back to a fixed guess | an expression index, whose statistics are collected, or statistics on the expression |
| a MySQL condition on a column with no index or histogram | `filtered: 10.00` for every condition | a histogram or an index |
| a prepared statement planned without knowing the value | a generic plan that suits the average value | compare `EXPLAIN (GENERIC_PLAN)` with the plan for a literal; see the end of this lesson |

The rest of this lesson takes the third row, which is the one that no amount of `ANALYZE` fixes.

## Correlated columns in PostgreSQL

The data model needs a column where two values go together. This lesson adds `customers.city` to the `shop` scaled up as before: every customer lives in one of three cities of their country, named `RO-1`, `RO-2`, `RO-3`, `US-1` and so on.

```sql
ALTER TABLE customers ADD COLUMN city text;
UPDATE customers SET city = country || '-' || (1 + id % 3);
VACUUM FULL ANALYZE customers;
```

```sql
-- MySQL
ALTER TABLE customers ADD COLUMN city VARCHAR(20) NULL;
UPDATE customers SET city = CONCAT(country, '-', 1 + id % 3);
ANALYZE TABLE customers;
```

The city `RO-1` exists only in `RO`, so adding `country = 'RO'` removes nothing. The planner does not know that:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF, TIMING OFF, SUMMARY OFF)
shop-#   SELECT * FROM customers WHERE country = 'RO' AND city = 'RO-1';
 Seq Scan on customers  (cost=0.00..5272.12 rows=670 width=57) (actual rows=6667.00 loops=1)
   Filter: ((country = 'RO'::bpchar) AND (city = 'RO-1'::text))
   Rows Removed by Filter: 193341

shop=# EXPLAIN (ANALYZE, BUFFERS OFF, TIMING OFF, SUMMARY OFF)
shop-#   SELECT country, city, count(*) FROM customers GROUP BY country, city;
 HashAggregate  (cost=5772.14..5775.14 rows=300 width=16) (actual rows=30.00 loops=1)
   Group Key: country, city
```

670 expected against 6,667 real: the planner took 10% of the table for `RO` and 3.3% of that for `RO-1`. The grouping is wrong in the same way: 10 countries times 30 cities is 300 groups, while the real number is 30. A tenth of the rows can mean a different join order or a hash that is sized too small.

Tell the planner that the columns are related with an **extended statistics** object, then analyze the table so that the data is collected:

```
shop=# CREATE STATISTICS customers_country_city ON country, city FROM customers;
CREATE STATISTICS
shop=# ANALYZE customers;
shop=# EXPLAIN (ANALYZE, BUFFERS OFF, TIMING OFF, SUMMARY OFF)
shop-#   SELECT * FROM customers WHERE country = 'RO' AND city = 'RO-1';
 Seq Scan on customers  (cost=0.00..5272.12 rows=6500 width=57) (actual rows=6667.00 loops=1)

shop=# EXPLAIN (ANALYZE, BUFFERS OFF, TIMING OFF, SUMMARY OFF)
shop-#   SELECT * FROM customers WHERE country = 'RO' AND city = 'US-1';
 Seq Scan on customers  (cost=0.00..5272.12 rows=1 width=57) (actual rows=0.00 loops=1)

shop=# EXPLAIN (ANALYZE, BUFFERS OFF, TIMING OFF, SUMMARY OFF)
shop-#   SELECT country, city, count(*) FROM customers GROUP BY country, city;
 HashAggregate  (cost=5772.14..5772.44 rows=30 width=16) (actual rows=30.00 loops=1)
```

The estimate went from 670 to 6,500, the grouping from 300 to 30, and the impossible pair `RO` with `US-1` is correctly seen as almost no rows. The statistics are not shown by the planner, but you can read what was stored:

```
shop=# SELECT statistics_name, attnames, kinds, n_distinct, dependencies FROM pg_stats_ext
shop-#   WHERE statistics_name = 'customers_country_city';
    statistics_name     |    attnames    |  kinds  |                n_distinct                 |                        dependencies
------------------------+----------------+---------+-------------------------------------------+------------------------------------------------------------
 customers_country_city | {country,city} | {d,f,m} | [{"attributes": [4, 7], "ndistinct": 30}] | [{"attributes": [7], "dependency": 4, "degree": 1.000000}]
```

The dependency says: the value of column 7 (`city`) determines column 4 (`country`) with a degree of 1.0, which means always.

### Which kind

Without a kind list, `CREATE STATISTICS` collects all kinds. You can ask for one:

| Kind | Letter | Answers | Fixes |
|---|---|---|---|
| `ndistinct` | `d` | how many distinct combinations exist | group counts of `GROUP BY a, b`, as above |
| `dependencies` | `f` | does column A determine column B | filters on both columns, when one implies the other |
| `mcv` | `m` | the most common combinations and their frequencies | filters on a particular pair, including pairs that do not exist |
| expressions | none | statistics for `(lower(email))` and similar, without building an index | conditions on expressions |

With only `dependencies`, the impossible pair `RO` and `US-1` was estimated at 6,787 rows, because a dependency assumes the combination makes sense. The `mcv` list is what knows that this pair is absent, and it brought the estimate to 1. When unsure, take the default.

Rules for using them:

- Create one only for a query that has a wrong estimate and a plan you can show to be wrong. Each object costs time in every `ANALYZE` and a little in planning.
- Name the columns that appear together in `WHERE ... = ... AND ...`, or in `GROUP BY`, or in a join on several columns.
- Always `ANALYZE` afterwards. An object that has never been analyzed does nothing.
- `\d customers` lists them under `Statistics objects`, and `DROP STATISTICS name` removes one.
- Autovacuum's autoanalyze refreshes them with the table.

## What MySQL offers

MySQL has no extended statistics. Its toolbox has two items, both of which you met in the Statistics lesson:

1. **Index dives.** For an indexed condition the optimizer does not guess: it descends into the B-tree and counts entries, so the estimate for a `ref` or `range` is close to real even when table statistics are old.
2. **Histograms** for columns without an index.

The two problems in this lesson, shown on the MySQL copy of the data:

```
mysql> EXPLAIN ANALYZE SELECT * FROM orders WHERE status = 'new'\G
EXPLAIN: -> Filter: (orders.`status` = 'new')  (cost=100525 rows=99700) (actual time=0.087..134 rows=10002 loops=1)

mysql> ANALYZE TABLE orders UPDATE HISTOGRAM ON status WITH 16 BUCKETS;
mysql> EXPLAIN ANALYZE SELECT * FROM orders WHERE status = 'new'\G
EXPLAIN: -> Filter: (orders.`status` = 'new')  (cost=100525 rows=9951) (actual time=0.0777..126 rows=10002 loops=1)
```

A histogram fixes a skewed single column: 99,700 became 9,951 for 10,002 real. It does not know about relations between columns. Without any help the two-column filter was estimated at 1,982 rows (the fixed 10% guess for each condition: 1% of the table). With histograms on both columns it became 660, even worse, since the histograms multiply as independent too. The real number is 6,667. A composite index is what fixes it:

```
mysql> ALTER TABLE customers ADD INDEX customers_country_city_idx (country, city);
mysql> EXPLAIN ANALYZE SELECT * FROM customers WHERE country = 'RO' AND city = 'RO-1'\G
EXPLAIN: -> Index lookup on customers using customers_country_city_idx (country='RO', city='RO-1'), with index condition: (customers.country = 'RO')  (cost=2229 rows=6667) (actual time=0.109..6.95 rows=6667 loops=1)
```

The estimate is exact, and so the plan changed from a table scan of 200,008 rows (36 ms) to an index lookup (7 ms). When the same pair of columns appears in many filters, the index is the MySQL answer.

| | PostgreSQL | MySQL |
|---|---|---|
| single column, skewed | per-column statistics, raise the target | histogram, or an index |
| several columns | `CREATE STATISTICS` | composite index |
| expression | expression index or statistics on the expression | functional index |
| refresh | `ANALYZE`, autoanalyze | `ANALYZE TABLE`; a histogram is not refreshed on its own |

## If the estimate cannot be fixed

Sometimes you cannot make the estimate right, and you have to make the query robust against it. Options, from least to most invasive:

1. Split one statement into two and pass the values from the first to the second, so that each plan is built for known values.
2. For a test only, switch a method off in your session: `SET enable_nestloop = off;` shows which plan the planner would pick instead and how it performs. Do not keep such settings in production: they are blunt, and the next bad estimate will find another hole.
3. For a prepared statement whose generic plan suits the average value but not the skewed ones, `SET plan_cache_mode = force_custom_plan` makes the server plan with the real value each time.
4. In MySQL, an index hint or an optimizer hint pins one decision, with the costs described in the previous lesson.

> **Key idea:** When `rows=` and `actual rows=` differ by 10x or more, fix the estimate rather than the plan: `ANALYZE`, a larger statistics target, `CREATE STATISTICS` for related columns in PostgreSQL, a histogram or composite index in MySQL.
