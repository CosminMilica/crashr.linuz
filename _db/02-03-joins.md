---
title: "Joins"
order: 3
level: querying
summary: "Combine tables with INNER and LEFT joins, find rows that have no match, keep the filter in the right place, and avoid the row multiplication that wrecks counts and sums."
topics: ["INNER JOIN", "LEFT JOIN", "anti-join", "fan-out"]
takeaways:
  - "`JOIN ... ON` pairs rows by a condition; an inner join drops rows with no match, a `LEFT JOIN` keeps them with NULLs."
  - "To find rows with no partner, `LEFT JOIN ... WHERE right.id IS NULL` (or `NOT EXISTS`) is the anti-join."
  - "A filter on the right table in `WHERE` turns a `LEFT JOIN` into an inner join; put it in `ON` to keep the left rows."
  - "Joining parent to children repeats the parent row per child, so `COUNT(*)` inflates; use `COUNT(DISTINCT id)`."
  - "MySQL has no `FULL JOIN`, and a `JOIN` without `ON` is a cross join there while PostgreSQL gives a syntax error."
---

## Why tables are joined

The shop keeps each fact once. A customer's name is in `customers`, not repeated on every order, and an order line holds the product's id, not its name. To read an order the way a person would, you glue the tables back together with a **join**: for every row in one table, find the rows of another table that belong to it.

The glue is a condition, almost always `child.parent_id = parent.id`. The foreign keys from the schema tell you which columns to use.

## Inner join

```
shop=# SELECT o.id, c.name, o.status
shop-# FROM orders o JOIN customers c ON c.id = o.customer_id
shop-# WHERE o.id <= 4 ORDER BY o.id;
 id |    name     |  status   
----+-------------+-----------
  1 | Ana Pop     | delivered
  2 | Ben Hart    | delivered
  3 | Ana Pop     | delivered
  4 | Clara Vogel | delivered
(4 rows)
```

`o` and `c` are **table aliases**. They make the query shorter and are required when the same table appears twice. Prefix every column with its alias: it is clear for the reader and it stops a later `ALTER TABLE` from making a bare column name ambiguous.

A plain `JOIN` is an **inner join**: a row appears only if the condition finds a partner on both sides. You can chain as many as you need, one `ON` for each. This is the full picture of order 2:

```
shop=# SELECT o.id AS order_id, c.name, p.name AS product, i.quantity, i.unit_price
shop-# FROM orders o
shop-# JOIN customers c ON c.id = o.customer_id
shop-# JOIN order_items i ON i.order_id = o.id
shop-# JOIN products p ON p.id = i.product_id
shop-# WHERE o.id = 2 ORDER BY p.name;
 order_id |   name   |     product     | quantity | unit_price 
----------+----------+-----------------+----------+------------
        2 | Ben Hart | 27 inch monitor |        1 |     219.00
        2 | Ben Hart | HDMI cable 2 m  |        2 |       7.90
(2 rows)
```

## Left join

An inner join silently drops a customer who never ordered. When you want every row of one table, even without a partner, use `LEFT JOIN`: the table on the left of the keyword is kept in full, and the right side is filled with NULLs where nothing matched.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Two customers from the shop joined to orders with LEFT JOIN. Customer 7, Gina Moreau, matches order 11 and appears with it. Customer 8, Hugo Silva, has no order, so the result still contains him with NULL as the order id. An inner join would drop him.">
    <defs><marker id="a0203-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="16">customers</text>
    <text class="edge-label" x="590" y="16">result of LEFT JOIN orders</text>
    <path class="edge" d="M254 62H398" marker-end="url(#a0203-head)" />
    <path class="edge" d="M254 134H398" stroke-dasharray="6 5" marker-end="url(#a0203-head)" />
    <text class="edge-label" x="326" y="52">match</text>
    <text class="edge-label" x="326" y="124">no match</text>
    <g class="node node--proc"><rect x="4" y="42" width="250" height="40" rx="8" /><text x="129" y="62">7 Gina Moreau</text></g>
    <g class="node node--proc"><rect x="4" y="114" width="250" height="40" rx="8" /><text x="129" y="134">8 Hugo Silva</text></g>
    <g class="node node--ok"><rect x="400" y="42" width="356" height="40" rx="8" /><text x="578" y="62">Gina Moreau, order 11</text></g>
    <g class="node node--call"><rect x="400" y="114" width="356" height="40" rx="8" /><text x="578" y="134">Hugo Silva, order NULL</text></g>
  </svg>
  <figcaption>The unmatched customer stays in the result with NULL columns; an inner join would remove that row</figcaption>
</figure>

```
shop=# SELECT c.id, c.name, o.id AS order_id
shop-# FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
shop-# WHERE c.id IN (7, 8) ORDER BY c.id, o.id;
 id |    name     | order_id 
----+-------------+----------
  7 | Gina Moreau |       11
  8 | Hugo Silva  |         
(2 rows)
```

### Finding rows with no match

Keep the left rows, then keep only those where the right side stayed NULL. This **anti-join** answers "which customers never ordered?", "which orders have no lines?", "which rows are orphans after a bad migration?":

```
shop=# SELECT c.name FROM customers c
shop-# LEFT JOIN orders o ON o.customer_id = c.id
shop-# WHERE o.id IS NULL;
    name    
------------
 Hugo Silva
(1 row)
```

Test a column that is `NOT NULL` in the right table (its primary key), so a NULL can only mean "no match". The `NOT EXISTS` form in the Subqueries module gives the same rows and is often clearer.

### Where the filter goes

For a left join, `ON` decides which right rows are matched and `WHERE` runs afterwards on the joined rows. The same condition in two places gives different results. Here, "customers with their paid orders":

```
shop=# SELECT c.name, o.id FROM customers c
shop-# LEFT JOIN orders o ON o.customer_id = c.id
shop-# WHERE o.status = 'paid' ORDER BY c.name;
    name     | id 
-------------+----
 Ben Hart    | 14
 Farid Khan  |  9
 Gina Moreau | 11
(3 rows)

shop=# SELECT c.name, o.id FROM customers c
shop-# LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'paid'
shop-# ORDER BY c.name, o.id;
    name     | id 
-------------+----
 Ana Pop     |   
 Ben Hart    | 14
 Clara Vogel |   
 Dan Ionescu |   
 Emma Rossi  |   
 Farid Khan  |  9
 Gina Moreau | 11
 Hugo Silva  |   
(8 rows)
```

In the first query the unmatched rows have `o.status` NULL, `NULL = 'paid'` is unknown, and `WHERE` removes them: the left join has become an inner join. In the second the filter is part of the match, so all eight customers stay. Pick the form that says what the report needs. If you do want only customers with a paid order, the first is correct, but then write `JOIN` so the next reader does not have to guess.

## The multiplication trap

Join a parent to its children and the parent row is repeated once per child. Customer 1 (Ana) has 3 orders and 5 order lines in total:

```
shop=# SELECT c.name, COUNT(*) AS orders_wrong
shop-# FROM customers c
shop-# JOIN orders o ON o.customer_id = c.id
shop-# JOIN order_items i ON i.order_id = o.id
shop-# WHERE c.id = 1 GROUP BY c.id, c.name;
  name   | orders_wrong 
---------+--------------
 Ana Pop |            5
(1 row)
```

Five is the number of joined rows, not the number of orders. Count what you mean: `COUNT(DISTINCT o.id)` gives 3. The same inflation hits `SUM` over a parent column (an order's shipping cost summed after joining its lines would be counted once per line), and it is the most common cause of a report that is "slightly too high". Sums of child columns, such as `quantity * unit_price`, are safe. When you need both, aggregate the children first in a subquery or a CTE, and join the result (the CTEs module does exactly that).

## Other joins

| Join | Result | Use |
|---|---|---|
| `JOIN` / `INNER JOIN` | only rows that match | normal lookups |
| `LEFT JOIN` | all left rows, NULLs for no match | optional data, anti-join |
| `RIGHT JOIN` | all right rows | the same as a left join with the tables swapped; avoid, it reads backwards |
| `FULL JOIN` | all rows of both sides | reconciling two lists; PostgreSQL only |
| `CROSS JOIN` | every combination: 8 customers times 6 products is 48 rows | generating combinations or a calendar |
| `USING (id)` | an inner join on columns of the same name | shorthand; the column appears once in the output |

A **self join** is a table joined to itself under two aliases, for example pairs of customers in one country:

```
shop=# SELECT a.name AS a, b.name AS b
shop-# FROM customers a JOIN customers b ON a.country = b.country AND a.id < b.id;
    a    |      b      
---------+-------------
 Ana Pop | Dan Ionescu
(1 row)
```

`a.id < b.id` lists each pair once and never pairs a row with itself.

> **Note:** MySQL has no `FULL JOIN`. To list the rows that have no partner on either side, combine a left and a right anti-join with `UNION ALL`:
> `SELECT c.name, o.id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id WHERE o.id IS NULL UNION ALL SELECT c.name, o.id FROM customers c RIGHT JOIN orders o ON o.customer_id = c.id WHERE c.id IS NULL;` returns Hugo Silva with a NULL order. In PostgreSQL, `FULL JOIN ... WHERE c.id IS NULL OR o.id IS NULL` does the same.

> **Note:** In MySQL, `FROM customers JOIN orders` without an `ON` is legal and returns every combination (112 rows here). PostgreSQL rejects it with a syntax error. A join that returns far too many rows usually has a missing or wrong `ON`: check the row count before you trust it.

> **Key idea:** join on the foreign key with `ON`, use `LEFT JOIN` when rows without a partner must survive (and `WHERE right.id IS NULL` to find them), keep outer-join filters in `ON`, and remember that joining parents to children multiplies the parent rows.
