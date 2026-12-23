---
title: "The planner"
order: 1
level: query-plans
summary: "How PostgreSQL and MySQL choose a plan: statistics in, a row estimate and a cost out, and how to read one line of plain EXPLAIN."
topics: ["planner", "cost", "row estimate", "EXPLAIN"]
takeaways:
  - "The planner never runs the query: it picks the cheapest plan on paper, from table statistics and cost settings."
  - "A cost is an abstract number, not milliseconds; compare costs of plans for the same query only."
  - "The scan of 1,000,009 orders costs 8317 pages plus 0.01 per row plus 0.0025 per row filtered: 20817.11."
  - "From a 30,000-row sample PostgreSQL guessed 10,267 `new` orders; the real count is 10,002."
  - "Without an index or histogram MySQL assumes a filter keeps 10% of the rows: 99,700 guessed, 10,002 real."
---

## From SQL to plan

SQL says what you want, not how to get it. Between your statement and the first row sits a component that decides how: the **planner** in PostgreSQL, the **optimizer** in MySQL. It works the same way in both engines.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 214" role="img" aria-label="The path of a statement. SQL text goes to the parser, then the planner, then the executor, which returns rows. The planner reads three inputs: table statistics, the cost settings and the list of indexes. It produces a plan, a tree of steps that the executor runs.">
    <defs><marker id="a1101-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="10" width="110" height="40" rx="8" /><text x="55" y="34">SQL text</text></g>
    <g class="node node--proc"><rect x="150" y="10" width="110" height="40" rx="8" /><text x="205" y="34">parser</text></g>
    <g class="node node--call"><rect x="300" y="10" width="140" height="40" rx="8" /><text x="370" y="34">planner</text></g>
    <g class="node node--proc"><rect x="480" y="10" width="110" height="40" rx="8" /><text x="535" y="34">executor</text></g>
    <g class="node node--ok"><rect x="630" y="10" width="110" height="40" rx="8" /><text x="685" y="34">rows</text></g>
    <path class="edge" d="M110 30H148" marker-end="url(#a1101-arrow)" />
    <path class="edge" d="M260 30H298" marker-end="url(#a1101-arrow)" />
    <path class="edge" d="M440 30H478" marker-end="url(#a1101-arrow)" />
    <path class="edge" d="M590 30H628" marker-end="url(#a1101-arrow)" />
        <g class="node node--muted"><rect x="150" y="130" width="150" height="40" rx="8" /><text x="225" y="154">statistics</text></g>
    <g class="node node--muted"><rect x="320" y="130" width="150" height="40" rx="8" /><text x="395" y="154">cost settings</text></g>
    <g class="node node--muted"><rect x="490" y="130" width="150" height="40" rx="8" /><text x="565" y="154">indexes</text></g>
    <path class="edge" d="M225 130V100H335V52" marker-end="url(#a1101-arrow)" />
    <path class="edge" d="M395 130V90H370V52" marker-end="url(#a1101-arrow)" />
    <path class="edge" d="M565 130V100H405V52" marker-end="url(#a1101-arrow)" />
  </svg>
  <figcaption>The planner turns a parsed statement into one plan, using what it knows about the data and what each operation is assumed to cost</figcaption>
</figure>

For one query there are many correct plans: scan a table or use an index, start the join from either side, sort or hash. The planner lists the candidates, gives each a **cost**, and keeps the cheapest. It does this without touching the data: counting the rows first would cost as much as the query. Instead it relies on the statistics from the Maintenance section (the [Statistics]({{ site.baseurl }}{% link _db/09-04-statistics.md %}) lesson shows how they are collected).

That makes every plan a prediction. Most slow queries come from one of two causes: a prediction that was wrong, or a plan that was correct but the query asked for too much. The next lessons teach you to tell them apart.

## One line of plain EXPLAIN

`EXPLAIN` prints the chosen plan and does not run the query. The examples use the `shop` data scaled up as in the [Index basics]({{ site.baseurl }}{% link _db/10-01-index-basics.md %}) lesson (about 200,000 customers and 1,000,000 orders), plus 2,000,000 `order_items` and 1,000 products. In this lesson the session has `SET max_parallel_workers_per_gather = 0` so that plans stay simple; parallel plans come in the next lessons.

```
shop=# EXPLAIN SELECT * FROM orders WHERE status = 'new';
                          QUERY PLAN
---------------------------------------------------------------
 Seq Scan on orders  (cost=0.00..20817.11 rows=10267 width=33)
   Filter: (status = 'new'::text)
```

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>cost=0.00</code><small>startup cost: before the first row</small></span>
    <span class="part part--plain"><code>..</code><small></small></span>
    <span class="part part--2"><code>20817.11</code><small>total cost: all rows</small></span>
    <span class="part part--3"><code>rows=10267</code><small>estimated rows out</small></span>
    <span class="part part--4"><code>width=33</code><small>average row size in bytes</small></span>
  </div>
  <figcaption>The four numbers after every PostgreSQL plan node</figcaption>
</figure>

| Number | Meaning |
|---|---|
| startup cost | work to do before the node can return its first row; high for a sort or a hash that must read all input first |
| total cost | work to return every row; this is the number the planner compares |
| `rows` | how many rows this node is expected to return, after its own filter |
| `width` | estimated average size of the returned row; it matters for sorts and hashes that must hold rows in memory |

Costs are in arbitrary units. By convention one unit is the cost of reading one page in sequence. They are not milliseconds, and a cost of 20,000 in one query says nothing about another query. Use them to see which of two plans for the same query the planner prefers, and which node dominates.

## Where the number comes from

The total is built from a few settings. These are the defaults:

| Setting | Default | Unit it prices |
|---|---|---|
| `seq_page_cost` | 1 | a page read in sequence |
| `random_page_cost` | 4 | a page read out of order, as an index does |
| `cpu_tuple_cost` | 0.01 | processing one row |
| `cpu_index_tuple_cost` | 0.005 | processing one index entry |
| `cpu_operator_cost` | 0.0025 | one operator or function call, such as `=` |

The `orders` heap has 8,317 pages and 1,000,009 estimated rows (`pg_class.relpages` and `reltuples`). The scan reads every page and handles every row, and the filter calls one operator per row:

```
8317 * 1  +  1000009 * 0.01  +  1000009 * 0.0025  =  20817.11
```

That is exactly the total cost above. When a plan surprises you, this arithmetic is how you find out why: a plan that reads 100 random pages costs 400, so the planner will take a sequential read of 300 pages over it.

Two other settings shape the choices. `effective_cache_size` (default 4 GB) tells the planner how much data it can expect to find in memory, which makes index scans cheaper. `random_page_cost` is the one most often changed: the documentation says to lower it when most of your data is cached, and to raise it on slow storage such as magnetic disks. Change it for the whole server only after you have a plan that is wrong for that reason.

## Where `rows=10267` comes from

For a filter on one column the planner looks the value up in `pg_stats`:

```
shop=# SELECT n_distinct, most_common_vals, most_common_freqs
shop-#   FROM pg_stats WHERE tablename = 'orders' AND attname = 'status';
 n_distinct |            most_common_vals            |               most_common_freqs
------------+----------------------------------------+------------------------------------------------
          5 | {delivered,cancelled,shipped,paid,new} | {0.8822,0.0481,0.0401,0.019333333,0.010266666}
```

`new` is listed with a frequency of 0.010266666, and `0.010266666 * 1000009` is the 10,267 in the plan. The numbers are slightly off because they come from a sample of 30,000 rows. The truth, from `EXPLAIN ANALYZE`, is 10,002:

```
shop=# EXPLAIN (ANALYZE, BUFFERS OFF) SELECT * FROM orders WHERE status = 'new';
 Seq Scan on orders  (cost=0.00..20817.11 rows=10267 width=33) (actual time=0.220..60.553 rows=10002.00 loops=1)
   Filter: (status = 'new'::text)
   Rows Removed by Filter: 990012
```

An error of 3% is fine. When a query has two filters, the planner multiplies their fractions as if the columns were independent. Here it works: `status = 'delivered'` and `ordered_at < '2025-01-02'` were estimated at 2,550 rows and returned 2,543. When the columns are related it does not, and the Estimates lesson of this section shows what to do about it.

## MySQL

MySQL has the same pipeline and a cost model of its own. Its unit costs live in two tables you can read, `mysql.server_cost` (row evaluation, temporary tables, key comparison) and `mysql.engine_cost` (reading a block from disk or from the buffer pool). The `cost_value` column is `NULL` for every row, which means the built-in default applies; you can set a value there, but almost nobody does.

The estimate of rows comes from the InnoDB statistics (`mysql.innodb_table_stats`, index cardinality). The traditional output has a `rows` column and a `filtered` column:

```
mysql> EXPLAIN SELECT * FROM orders WHERE status = 'new'\G
*************************** 1. row ***************************
           id: 1
  select_type: SIMPLE
        table: orders
   partitions: NULL
         type: ALL
possible_keys: NULL
          key: NULL
      key_len: NULL
          ref: NULL
         rows: 996996
     filtered: 10.00
        Extra: Using where
```

`rows` is the number of rows the scan will examine, and `rows * filtered / 100` is the number it expects to keep. `status` has no index and no histogram, so MySQL has nothing to look up and uses a built-in guess: a filter keeps 10%. The tree format shows the consequence, and `EXPLAIN ANALYZE` the truth:

```
mysql> EXPLAIN ANALYZE SELECT * FROM orders WHERE status = 'new'\G
EXPLAIN: -> Filter: (orders.`status` = 'new')  (cost=102591 rows=99700) (actual time=0.327..193 rows=10002 loops=1)
    -> Table scan on orders  (cost=102591 rows=996996) (actual time=0.292..162 rows=1e+6 loops=1)
```

99,700 expected, 10,002 real: a factor of 10 for a one-line query, because the optimizer had nothing to base the guess on. A histogram on `status` (see the Statistics lesson) would fix this one. Both engines print costs, but the scales differ (102,591 here against 20,817 for the same scan in PostgreSQL), so never compare numbers across engines.

| | PostgreSQL | MySQL |
|---|---|---|
| plan statement | `EXPLAIN` | `EXPLAIN` |
| estimate of rows out | `rows=` on each node | `rows` and `filtered` columns, or `rows=` in the tree |
| cost unit settings | `seq_page_cost`, `random_page_cost`, `cpu_*_cost` | `mysql.server_cost`, `mysql.engine_cost` |
| where the estimate comes from | `pg_stats`: common values, histogram, distinct count | index cardinality; histograms only if you made one; a fixed guess otherwise |

> **Key idea:** The planner chooses a plan from statistics and a cost model without running anything, so every plan is a prediction: learn to read its estimates, and compare them with what really happened.
