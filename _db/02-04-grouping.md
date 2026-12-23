---
title: "Grouping"
order: 4
level: querying
summary: "Turn many rows into few with COUNT, SUM, AVG, GROUP BY and HAVING: the one-row-per-group rule, WHERE against HAVING, conditional aggregates and joined counts that go wrong."
topics: ["GROUP BY", "HAVING", "COUNT", "SUM"]
takeaways:
  - "`GROUP BY` makes one output row per distinct key; every selected column must be a key or inside an aggregate."
  - "`WHERE` filters rows before they are grouped and `HAVING` filters the groups after the aggregates exist."
  - "After a `LEFT JOIN`, `COUNT(*)` counts the NULL row as 1; count a column from the right table instead, `COUNT(o.id)`."
  - "`SUM(CASE WHEN ... THEN 1 ELSE 0 END)` counts a subset in both engines; PostgreSQL also has `COUNT(*) FILTER (WHERE ...)`."
  - "Group by the primary key or the full list of columns you show, and round `AVG` of exact decimals for a stable output."
---

## One row per group

An **aggregate function** reads many rows and returns one value. `GROUP BY` says how to cut the rows into bundles first: every distinct value of the key gets its own bundle and its own output row.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 244" role="img" aria-label="Fourteen order rows pass through GROUP BY status and become five result rows: delivered 6, paid 3, new 2, shipped 2 and cancelled 1.">
    <defs><marker id="a0204-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M214 120H278" marker-end="url(#a0204-head)" />
    <path class="edge" d="M478 120C510 120 510 26 540 26" marker-end="url(#a0204-head)" />
    <path class="edge" d="M478 120C510 120 510 73 540 73" marker-end="url(#a0204-head)" />
    <path class="edge" d="M478 120H540" marker-end="url(#a0204-head)" />
    <path class="edge" d="M478 120C510 120 510 167 540 167" marker-end="url(#a0204-head)" />
    <path class="edge" d="M478 120C510 120 510 214 540 214" marker-end="url(#a0204-head)" />
    <g class="node node--proc"><rect x="4" y="100" width="210" height="40" rx="8" /><text x="109" y="120">14 order rows</text></g>
    <g class="node node--call"><rect x="280" y="100" width="198" height="40" rx="8" /><text x="379" y="120">GROUP BY status</text></g>
    <g class="node node--ok"><rect x="542" y="6" width="214" height="40" rx="8" /><text x="649" y="26">delivered  6</text></g>
    <g class="node node--ok"><rect x="542" y="53" width="214" height="40" rx="8" /><text x="649" y="73">paid  3</text></g>
    <g class="node node--ok"><rect x="542" y="100" width="214" height="40" rx="8" /><text x="649" y="120">new  2</text></g>
    <g class="node node--ok"><rect x="542" y="147" width="214" height="40" rx="8" /><text x="649" y="167">shipped  2</text></g>
    <g class="node node--ok"><rect x="542" y="194" width="214" height="40" rx="8" /><text x="649" y="214">cancelled  1</text></g>
  </svg>
  <figcaption>COUNT(*) per status: each group becomes exactly one row of the result</figcaption>
</figure>

```
shop=# SELECT status, COUNT(*) AS orders FROM orders GROUP BY status ORDER BY orders DESC, status;
  status   | orders 
-----------+--------
 delivered |      6
 paid      |      3
 new       |      2
 shipped   |      2
 cancelled |      1
(5 rows)
```

The aggregates you will use:

| Function | Returns | Notes |
|---|---|---|
| `COUNT(*)` | number of rows in the group | counts NULLs too |
| `COUNT(col)` | rows where `col` is not NULL | |
| `COUNT(DISTINCT col)` | distinct non-NULL values | `COUNT(DISTINCT customer_id)` on `orders` is 7 buyers for 14 orders |
| `SUM(x)`, `AVG(x)` | total and mean | skip NULLs; NULL over an empty set |
| `MIN(x)`, `MAX(x)` | smallest and largest | work on text and dates too: `MAX(ordered_at)` is the last order |
| `string_agg(x, ', ')` / `GROUP_CONCAT(x SEPARATOR ', ')` | the values joined in one string | PostgreSQL / MySQL; sort inside with `ORDER BY` |

Without `GROUP BY` the whole table is one group: `SELECT COUNT(*), MIN(ordered_at), MAX(ordered_at) FROM orders` returns a single row.

> **Note:** `GROUP_CONCAT` cuts its result silently at `group_concat_max_len`, which is 1024 bytes by default. A truncated list gives no error, only a warning. Check the variable before you rely on it for long lists.

## The one-row-per-group rule

Every column in `SELECT` must either appear in `GROUP BY` or sit inside an aggregate. Otherwise the database would have to pick one value out of the group, and it refuses:

```
shop=# SELECT customer_id, status, COUNT(*) FROM orders GROUP BY customer_id;
ERROR:  column "orders.status" must appear in the GROUP BY clause or be used in an aggregate function
LINE 1: SELECT customer_id, status, COUNT(*) FROM orders GROUP BY cu...
```

MySQL gives `ERROR 1055 (42000): Expression #2 of SELECT list is not in GROUP BY clause and contains nonaggregated column 'shop.orders.status' which is not functionally dependent on columns in GROUP BY clause; this is incompatible with sql_mode=only_full_group_by`. The setting `ONLY_FULL_GROUP_BY` is in the default `sql_mode` of MySQL 8.4; old applications that turned it off got an arbitrary value per group, so do not turn it off to silence the error.

Both engines accept a column that is **functionally dependent** on the grouped one, which means a column of the same table whose primary key you group by. This is why this works without listing `name`:

```
SELECT c.name, COUNT(o.id) AS orders
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id;
```

Listing both, `GROUP BY c.id, c.name`, is accepted everywhere and is the safer habit.

## WHERE or HAVING

The two filters run at different times (the evaluation order is in the Selecting module):

| | `WHERE` | `HAVING` |
|---|---|---|
| runs | before grouping, on rows | after grouping, on groups |
| can use aggregates | no | yes |
| use it for | "only non-cancelled orders" | "only customers with at least 3 of them" |

```
shop=# SELECT customer_id, COUNT(*) AS orders
shop-# FROM orders WHERE status <> 'cancelled'
shop-# GROUP BY customer_id HAVING COUNT(*) >= 3 ORDER BY customer_id;
 customer_id | orders 
-------------+--------
           1 |      3
           2 |      3
(2 rows)
```

Move every condition that does not need an aggregate into `WHERE`: it throws rows away before the work of grouping. `HAVING status <> 'cancelled'` works, but it says the wrong thing and may make the database group the cancelled orders first. PostgreSQL does not let `HAVING` use an output alias (`HAVING n > 2` fails); write `HAVING COUNT(*) > 2`.

## Sums, joins and decimals

Revenue per product joins the lines to the products and sums the multiplication:

```
shop=# SELECT p.name, SUM(i.quantity) AS units, SUM(i.quantity * i.unit_price) AS revenue
shop-# FROM order_items i JOIN products p ON p.id = i.product_id
shop-# GROUP BY p.id, p.name ORDER BY revenue DESC;
        name         | units | revenue 
---------------------+-------+---------
 27 inch monitor     |     3 |  657.00
 Mechanical keyboard |     5 |  399.50
 Webcam 1080p        |     5 |  249.50
 USB-C hub           |     5 |  195.00
 Wireless mouse      |     6 |  147.00
 HDMI cable 2 m      |     9 |   71.10
(6 rows)
```

The result is exact because the columns are `numeric`. An average is not: `AVG(quantity * unit_price)` is `68.7640000000000000` in PostgreSQL and `68.764000` in MySQL. Wrap it in `ROUND(..., 2)` so both engines print `68.76`.

### Counting after a left join

To count orders per customer, including customers with none, join with `LEFT JOIN`. Now the choice of what to count matters:

```
shop=# SELECT c.name, COUNT(o.id) AS orders
shop-# FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
shop-# GROUP BY c.id, c.name ORDER BY orders DESC, c.name;
    name     | orders 
-------------+--------
 Ana Pop     |      3
 Ben Hart    |      3
 Clara Vogel |      2
 Dan Ionescu |      2
 Emma Rossi  |      2
 Farid Khan  |      1
 Gina Moreau |      1
 Hugo Silva  |      0
(8 rows)
```

`COUNT(o.id)` skips the NULL that the left join made for Hugo, so he has 0 orders. With `COUNT(*)` he would show 1, because the row with NULLs is still a row. Whenever the count follows a left join, count a column of the right-hand table.

## Counting a subset

To get several counts in one pass, put the condition inside the aggregate. `CASE` is standard and works in both engines:

```
shop=# SELECT status, COUNT(*) AS orders,
shop-#        SUM(CASE WHEN customer_id = 1 THEN 1 ELSE 0 END) AS ana
shop-# FROM orders GROUP BY status ORDER BY orders DESC, status;
  status   | orders | ana 
-----------+--------+-----
 delivered |      6 |   2
 paid      |      3 |   0
 new       |      2 |   0
 shipped   |      2 |   1
 cancelled |      1 |   0
(5 rows)
```

PostgreSQL has a shorter form, `COUNT(*) FILTER (WHERE customer_id = 1)`. MySQL has no `FILTER`, but it can add up a comparison, because true is 1: `SUM(customer_id = 1)`. PostgreSQL refuses that (`function sum(boolean) does not exist`). The `CASE` form is the one to remember, and it also lets you build a small pivot table of counts by status with one column per value.

> **Note:** A query that sums money across a join of several one-to-many tables can double count, as described in the Joins module. Check a total against a simple `SELECT SUM(...)` on one table before you send it to anyone.

> **Key idea:** `GROUP BY` returns one row per key, `WHERE` filters rows before and `HAVING` filters groups after, `COUNT(*)` counts rows while `COUNT(col)` counts values, and after a left join you count a column from the right side so empty groups show 0.
