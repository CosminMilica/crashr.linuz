---
title: "Everyday queries"
order: 8
level: querying
summary: "The queries an operator writes again and again, in PostgreSQL and MySQL: top N, newest row per group, counts per day with empty days, duplicates, keyset paging and safe habits on a live server."
topics: ["top N", "per group", "per day", "keyset paging"]
takeaways:
  - "Top N is `ORDER BY measure DESC, id LIMIT N`; the extra `id` makes the answer repeatable when values tie."
  - "Newest row per group: number the rows with `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ts DESC, id DESC)`, keep `rn = 1`."
  - "Group timestamps by day or month with a function in the select list only, and keep the filter on the bare column."
  - "A `GROUP BY` day skips empty days; generate a calendar and `LEFT JOIN` the counts to see them."
  - "Page with `WHERE id > last_seen ORDER BY id LIMIT n` instead of a growing `OFFSET`."
---

## A small recipe book

You will not write advanced SQL for a living, but the same shapes of question come back: who is at the top, what is the latest thing per customer, how many per day, what is duplicated, what is missing. Each recipe below uses the `shop` tables and runs on both engines unless the text says otherwise.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 326" role="img" aria-label="A table that maps six common questions to the SQL shape that answers them. Top N by a measure: ORDER BY and LIMIT. Newest row per group: ROW_NUMBER, keep rn equal to 1. Rows with no partner: NOT EXISTS or LEFT JOIN with IS NULL. Count per day without gaps: a calendar CTE and LEFT JOIN. Share of the total: SUM OVER empty parentheses. Duplicates: GROUP BY with HAVING COUNT above 1.">
    <defs><marker id="a0208-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M344 26H410" marker-end="url(#a0208-head)" />
    <path class="edge" d="M344 80H410" marker-end="url(#a0208-head)" />
    <path class="edge" d="M344 134H410" marker-end="url(#a0208-head)" />
    <path class="edge" d="M344 188H410" marker-end="url(#a0208-head)" />
    <path class="edge" d="M344 242H410" marker-end="url(#a0208-head)" />
    <path class="edge" d="M344 296H410" marker-end="url(#a0208-head)" />
    <g class="node node--proc"><rect x="4" y="6" width="340" height="40" rx="8" /><text x="174" y="26">top N by a measure</text></g>
    <g class="node node--proc"><rect x="4" y="60" width="340" height="40" rx="8" /><text x="174" y="80">newest row per group</text></g>
    <g class="node node--proc"><rect x="4" y="114" width="340" height="40" rx="8" /><text x="174" y="134">rows with no partner</text></g>
    <g class="node node--proc"><rect x="4" y="168" width="340" height="40" rx="8" /><text x="174" y="188">count per day, no gaps</text></g>
    <g class="node node--proc"><rect x="4" y="222" width="340" height="40" rx="8" /><text x="174" y="242">share of the total</text></g>
    <g class="node node--proc"><rect x="4" y="276" width="340" height="40" rx="8" /><text x="174" y="296">duplicates</text></g>
    <g class="node node--ok"><rect x="412" y="6" width="344" height="40" rx="8" /><text x="584" y="26">ORDER BY ... LIMIT N</text></g>
    <g class="node node--ok"><rect x="412" y="60" width="344" height="40" rx="8" /><text x="584" y="80">ROW_NUMBER, rn = 1</text></g>
    <g class="node node--ok"><rect x="412" y="114" width="344" height="40" rx="8" /><text x="584" y="134">NOT EXISTS</text></g>
    <g class="node node--ok"><rect x="412" y="168" width="344" height="40" rx="8" /><text x="584" y="188">calendar CTE, LEFT JOIN</text></g>
    <g class="node node--ok"><rect x="412" y="222" width="344" height="40" rx="8" /><text x="584" y="242">SUM(x) OVER ()</text></g>
    <g class="node node--ok"><rect x="412" y="276" width="344" height="40" rx="8" /><text x="584" y="296">GROUP BY, HAVING &gt; 1</text></g>
  </svg>
  <figcaption>Recognise the shape of the question and the query follows</figcaption>
</figure>

## Top N

The three products with the most revenue, leaving out cancelled orders:

```
shop=# SELECT p.name, SUM(i.quantity * i.unit_price) AS revenue
shop-# FROM order_items i
shop-# JOIN products p ON p.id = i.product_id
shop-# JOIN orders o ON o.id = i.order_id
shop-# WHERE o.status <> 'cancelled'
shop-# GROUP BY p.id, p.name ORDER BY revenue DESC, p.id LIMIT 3;
        name         | revenue 
---------------------+---------
 27 inch monitor     |  438.00
 Mechanical keyboard |  399.50
 Webcam 1080p        |  249.50
(3 rows)
```

`LIMIT` cuts a tie arbitrarily: if the third and fourth products had equal revenue, you would get one of them. The final `p.id` makes the choice the same on every run. When a tie must show both, rank instead: `RANK() OVER (ORDER BY revenue DESC)` and keep `rank <= 3` (the Windows module).

## The newest row per group

"The last order of each customer" has three common forms. All return the same seven rows in these results:

| Form | Works on | Reads like | Notes |
|---|---|---|---|
| `ROW_NUMBER() ... WHERE rn = 1` | both | "number each customer's orders, newest first, keep the first" | the one to learn; also gives the latest N |
| `DISTINCT ON (customer_id) ... ORDER BY customer_id, ordered_at DESC` | PostgreSQL | "the first row of each customer in this order" | shortest; not standard |
| join to `MAX(ordered_at)` per customer | both | "the order whose time is the customer's latest" | returns two rows if two orders share that time |

```
shop=# SELECT DISTINCT ON (customer_id) customer_id, id, ordered_at
shop-# FROM orders ORDER BY customer_id, ordered_at DESC, id DESC;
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

The `ROW_NUMBER` version is in the Windows module and returns exactly the same rows on both engines. Use that one in anything that must run on MySQL.

## Counting per day and per month

Report on time by turning the timestamp into a day or month in the select list and grouping by it. The filter stays on the bare column:

| | PostgreSQL | MySQL |
|---|---|---|
| day | `ordered_at::date` or `date_trunc('day', ordered_at)` | `DATE(ordered_at)` |
| month | `date_trunc('month', ordered_at)::date` | `DATE_FORMAT(ordered_at, '%Y-%m-01')` |
| the last 7 days | `ordered_at >= now() - interval '7 days'` | `ordered_at >= NOW() - INTERVAL 7 DAY` |

```
shop=# SELECT date_trunc('month', ordered_at)::date AS month, COUNT(*) AS orders
shop-# FROM orders GROUP BY 1 ORDER BY 1;
   month    | orders 
------------+--------
 2026-01-01 |      2
 2026-02-01 |      4
 2026-03-01 |      8
(3 rows)
```

The MySQL query with `DATE_FORMAT` prints the same three rows.

> **Note:** "Which day" depends on a time zone. A `timestamptz` is converted to the session's `TimeZone` first, so an order at 23:30 UTC is on the next day for a session in Bucharest. For reports that must not depend on the client, set the zone in the query: `ordered_at AT TIME ZONE 'UTC'`. MySQL `DATETIME` has no zone: whatever was written is what you group by. The `TIMESTAMP` type does convert, using `time_zone`.

A `GROUP BY` returns only the days that have orders. If a gap matters (an alert on "no orders for a day", a chart), generate the days and left join the counts; the CTEs module has the calendar query. In PostgreSQL, `generate_series` replaces the recursive part:

```
shop=# SELECT d::date AS day, COUNT(o.id) AS orders
shop-# FROM generate_series(DATE '2026-03-20', DATE '2026-03-26', INTERVAL '1 day') AS d
shop-# LEFT JOIN orders o ON o.ordered_at >= d AND o.ordered_at < d + INTERVAL '1 day'
shop-# GROUP BY d ORDER BY d LIMIT 3;
    day     | orders 
------------+--------
 2026-03-20 |      0
 2026-03-21 |      0
 2026-03-22 |      0
(3 rows)
```

## Duplicates

Which rows share a value that should be unique, or that you suspect is repeated? Two steps: find the repeated keys, then list the rows.

```
shop=# SELECT country, COUNT(*) AS customers FROM customers GROUP BY country HAVING COUNT(*) > 1;
 country | customers 
---------+-----------
 RO      |         2
(1 row)
```

To see the full rows, put the count in a window and filter outside, which avoids joining the table to its own summary:

```
shop=# SELECT id, name, country FROM (
shop(#     SELECT c.*, COUNT(*) OVER (PARTITION BY country) AS n FROM customers c
shop(# ) t WHERE n > 1 ORDER BY country, id;
 id |    name     | country 
----+-------------+---------
  1 | Ana Pop     | RO
  4 | Dan Ionescu | RO
(2 rows)
```

Run the first query on every column that a missing `UNIQUE` constraint should have protected, for example `email` (here it returns no rows). Then add the constraint, so that the question never has to be asked again (the Data & schema section).

## Paging without OFFSET

An application that reads a big table in pages with `LIMIT 100 OFFSET 900000` makes the database walk past 900,000 rows each time. Remember where the last page ended and ask for what comes after it, sorted by a unique, indexed column:

```
shop=# SELECT id, name FROM customers WHERE id > 3 ORDER BY id LIMIT 3;
 id |    name     
----+-------------
  4 | Dan Ionescu
  5 | Emma Rossi
  6 | Farid Khan
(3 rows)
```

The next request uses `id > 6`. The cost stays the same on page one and page one thousand. This is **keyset paging**. It cannot jump to page 50, and for a sort on a non-unique column the key is the pair, `(ordered_at, id) > (...)`. The Query plans section shows the effect on the plan.

## Safe habits on a live server

- Start every exploration with `LIMIT`, and check the size first: `SELECT COUNT(*)` on a huge table is itself slow, so for a rough size ask the statistics views (the Monitoring section).
- Run reports on a replica when you have one (the Replication section); a long `SELECT` on the primary holds back cleanup, which the Transactions and Maintenance sections explain.
- Cap runaway queries with a timeout in the session before you start: `SET statement_timeout = '30s'` in PostgreSQL, `SET SESSION MAX_EXECUTION_TIME = 30000` in MySQL (milliseconds, applies to `SELECT`).
- Do not paste a query you do not understand into a production console. Read it as the evaluation order from the Selecting module says: tables, filter, groups, columns, sort, cut.

> **Key idea:** most operator questions are one of a few shapes: `ORDER BY ... LIMIT` for top N, `ROW_NUMBER` for the newest per group, `NOT EXISTS` for missing partners, a calendar plus `LEFT JOIN` for gaps, `GROUP BY ... HAVING` for duplicates and keyset paging for big tables; limit, sort and time-box what you run on a live server.
