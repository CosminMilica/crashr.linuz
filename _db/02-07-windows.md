---
title: "Windows"
order: 7
level: querying
summary: "Window functions calculate over related rows without collapsing them: ROW_NUMBER per group, ranks and ties, running totals, shares of a total and LAG, in both engines."
topics: ["OVER", "PARTITION BY", "ROW_NUMBER", "running total"]
takeaways:
  - "`func() OVER (PARTITION BY g ORDER BY x)` computes per group and keeps every row; `GROUP BY` would collapse them."
  - "A window function cannot be in `WHERE`; compute it in a subquery or CTE and filter on it outside, for example `rn = 1`."
  - "`ROW_NUMBER` counts 1, 2, 3; `RANK` gives ties one number and skips ahead; `DENSE_RANK` does not skip."
  - "A running total needs a unique sort key: with ties, `ORDER BY x` alone gives tied rows the same total."
  - "`LAG(x)` and `LEAD(x)` read the previous and the next row in the window, with NULL at the edges."
---

## Calculate without collapsing

`GROUP BY` turns many rows into one. Often you need both: the detail row and a number computed from its neighbours, such as "this order and its rank among the customer's orders" or "this order and the running total so far". A **window function** does that. It is written with an `OVER` clause, and the output keeps every input row.

```
function() OVER (PARTITION BY group_column ORDER BY sort_column)
```

- `PARTITION BY` splits the rows into independent groups (the window). Leave it out and all rows are one window.
- `ORDER BY` sorts the rows inside each window and gives the function an order to work in.

Window functions work the same way in PostgreSQL and MySQL 8.4, so every example in this module runs unchanged on both.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 212" role="img" aria-label="Six orders split by PARTITION BY customer_id into two windows. In the window for customer 1, order 10 on March 14 gets row number 1, order 3 on February 2 gets 2 and order 1 on January 6 gets 3. In the window for customer 2, order 14 gets 1, order 6 gets 2 and order 2 gets 3. Numbering restarts in each window and goes from the newest order to the oldest.">
    <text class="edge-label" x="190" y="16">customer 1</text>
    <text class="edge-label" x="570" y="16">customer 2</text>
    <g class="node node--proc"><rect x="4" y="30" width="372" height="40" rx="8" /><text x="190" y="50">order 10 Mar 14 rn = 1</text></g>
    <g class="node node--proc"><rect x="4" y="80" width="372" height="40" rx="8" /><text x="190" y="100">order 3 Feb 2 rn = 2</text></g>
    <g class="node node--proc"><rect x="4" y="130" width="372" height="40" rx="8" /><text x="190" y="150">order 1 Jan 6 rn = 3</text></g>
    <g class="node node--ok"><rect x="384" y="30" width="372" height="40" rx="8" /><text x="570" y="50">order 14 Mar 26 rn = 1</text></g>
    <g class="node node--ok"><rect x="384" y="80" width="372" height="40" rx="8" /><text x="570" y="100">order 6 Feb 20 rn = 2</text></g>
    <g class="node node--ok"><rect x="384" y="130" width="372" height="40" rx="8" /><text x="570" y="150">order 2 Jan 15 rn = 3</text></g>
    <text class="edge-label" x="380" y="198">ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at DESC)</text>
  </svg>
  <figcaption>Each customer is a separate window, the numbering restarts in every window and every order row is still there</figcaption>
</figure>

```
shop=# SELECT customer_id, id, ordered_at,
shop-#        ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at DESC, id DESC) AS rn
shop-# FROM orders WHERE customer_id IN (1, 2) ORDER BY customer_id, rn;
 customer_id | id |       ordered_at       | rn 
-------------+----+------------------------+----
           1 | 10 | 2026-03-14 11:05:00+00 |  1
           1 |  3 | 2026-02-02 09:10:00+00 |  2
           1 |  1 | 2026-01-06 10:00:00+00 |  3
           2 | 14 | 2026-03-26 14:40:00+00 |  1
           2 |  6 | 2026-02-20 08:45:00+00 |  2
           2 |  2 | 2026-01-15 15:30:00+00 |  3
(6 rows)
```

## Filtering on a window result

The window is computed after `WHERE`, so you cannot write `WHERE rn = 1` in the same query. Wrap it and filter outside, which gives the best-known operator query, **the newest row per group**:

```
shop=# SELECT customer_id, id, ordered_at FROM (
shop(#     SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at DESC, id DESC) AS rn
shop(#     FROM orders o
shop(# ) t WHERE rn = 1 ORDER BY customer_id;
 customer_id | id |       ordered_at       
-------------+----+------------------------
           1 | 10 | 2026-03-14 11:05:00+00
           2 | 14 | 2026-03-26 14:40:00+00
           3 |  8 | 2026-03-05 17:15:00+00
           4 | 12 | 2026-03-25 22:10:00+00
           5 | 13 | 2026-03-26 08:00:00+00
           6 |  9 | 2026-03-10 21:30:00+00
           7 | 11 | 2026-03-18 10:20:00+00
(7 rows)
```

Change `rn = 1` to `rn <= 3` for the latest three per group. The unique `id` in the `ORDER BY` decides ties, so the answer is the same on every run. Customer 8 is missing because he has no orders; a left join from `customers` would add him back.

## Rank, dense rank and row number

When rows tie on the sort key the three numbering functions disagree. These are the order lines of the HDMI cable, ranked by line value:

```
shop=# SELECT i.order_id, i.quantity * i.unit_price AS line_total,
shop-#        ROW_NUMBER() OVER w AS rn, RANK() OVER w AS rnk, DENSE_RANK() OVER w AS dense
shop-# FROM order_items i WHERE i.product_id = 5
shop-# WINDOW w AS (ORDER BY i.quantity * i.unit_price DESC) ORDER BY rn;
 order_id | line_total | rn | rnk | dense 
----------+------------+----+-----+-------
       10 |      23.70 |  1 |   1 |     1
        2 |      15.80 |  2 |   2 |     2
       14 |      15.80 |  3 |   2 |     2
        6 |       7.90 |  4 |   4 |     3
        9 |       7.90 |  5 |   4 |     3
(5 rows)
```

| Function | Ties | Gaps after a tie | Use it for |
|---|---|---|---|
| `ROW_NUMBER()` | different numbers, in no fixed order unless the `ORDER BY` is unique | no | exactly one row per group, deduplication, paging |
| `RANK()` | same number | yes (1, 2, 2, 4) | competition-style ranking |
| `DENSE_RANK()` | same number | no (1, 2, 2, 3) | "the third-highest price" |

`WINDOW w AS (...)` names a window once so that several functions share it. It works in both engines.

## Totals, shares and running sums

Any aggregate can be a window function. With an empty `OVER ()` it sees all rows, which gives the **share of the total** without a second query. This is the revenue per product with its percentage, a `GROUP BY` and a window together (the window runs on the grouped rows):

```
shop=# SELECT p.name, SUM(i.quantity * i.unit_price) AS revenue,
shop-#        ROUND(100 * SUM(i.quantity * i.unit_price)
shop-#              / SUM(SUM(i.quantity * i.unit_price)) OVER (), 1) AS pct
shop-# FROM order_items i JOIN products p ON p.id = i.product_id
shop-# GROUP BY p.id, p.name ORDER BY revenue DESC LIMIT 3;
        name         | revenue | pct  
---------------------+---------+------
 27 inch monitor     |  657.00 | 38.2
 Mechanical keyboard |  399.50 | 23.2
 Webcam 1080p        |  249.50 | 14.5
(3 rows)
```

Add `ORDER BY` inside `OVER` and the aggregate becomes a **running** one: each row sees the rows up to itself. A running revenue over the orders, oldest first (a CTE computes the total of each order first):

```
shop=# WITH t AS (
shop(#     SELECT o.id, o.ordered_at, SUM(i.quantity * i.unit_price) AS total
shop(#     FROM orders o JOIN order_items i ON i.order_id = o.id
shop(#     WHERE o.status <> 'cancelled' GROUP BY o.id, o.ordered_at)
shop-# SELECT id, total, SUM(total) OVER (ORDER BY ordered_at, id) AS running
shop-# FROM t ORDER BY ordered_at, id LIMIT 5;
 id | total  | running 
----+--------+---------
  1 | 104.40 |  104.40
  2 | 234.80 |  339.20
  3 |  39.00 |  378.20
  4 |  98.90 |  477.10
  6 | 126.80 |  603.90
(5 rows)
```

> **Note:** With an `ORDER BY` and no frame, the window includes all rows that tie with the current row. If two rows have the same sort value they get the same running total. A list of prices 10, 20, 20, 30 summed in price order gives 10, 50, 50, 80 in both engines; adding the unique `id` to the sort (`ORDER BY price, id`) gives 10, 30, 50, 80. Always end the window's `ORDER BY` with a unique column, or write the frame yourself: `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`.

## Looking at neighbours

`LAG(x)` returns `x` from the previous row of the window and `LEAD(x)` from the next one. The first row has no previous row, so `LAG` returns NULL there (you can give a default as the third argument). This answers "how long between two events" and "what changed since last time":

```
shop=# SELECT id, ordered_at,
shop-#        LAG(ordered_at) OVER (ORDER BY ordered_at, id) AS prev,
shop-#        LEAD(id) OVER (ORDER BY ordered_at, id) AS next_id
shop-# FROM orders WHERE id <= 3 ORDER BY ordered_at, id;
 id |       ordered_at       |          prev          | next_id 
----+------------------------+------------------------+---------
  1 | 2026-01-06 10:00:00+00 |                        |       2
  2 | 2026-01-15 15:30:00+00 | 2026-01-06 10:00:00+00 |       3
  3 | 2026-02-02 09:10:00+00 | 2026-01-15 15:30:00+00 |        
(3 rows)
```

Add `PARTITION BY customer_id` and the neighbour is the same customer's previous order, so `total - LAG(total) OVER (...)` is the change since their last order. A window function over a big table sorts it first, so on millions of rows give the partition and sort columns an index (the Indexes section).

> **Key idea:** a window function adds a per-group number to every row instead of collapsing them: use `ROW_NUMBER() ... WHERE rn = 1` in an outer query for the newest row per group, pick `RANK` or `DENSE_RANK` for ties, `SUM() OVER (ORDER BY ...)` for running totals, and finish every window sort with a unique column.
