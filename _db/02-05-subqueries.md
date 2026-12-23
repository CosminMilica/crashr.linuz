---
title: "Subqueries"
order: 5
level: querying
summary: "A query inside a query: scalar values, IN, EXISTS and NOT EXISTS, correlated subqueries and derived tables, and why NOT EXISTS beats NOT IN."
topics: ["subquery", "IN", "EXISTS", "derived table"]
takeaways:
  - "A subquery in `WHERE` can return one value (compare with it), a list (`IN`) or a yes/no (`EXISTS`)."
  - "A scalar subquery that returns more than one row fails: `more than one row returned by a subquery used as an expression`."
  - "`EXISTS` stops at the first match and never sees NULLs in the inner row, so `NOT EXISTS` is the safe anti-join."
  - "A correlated subquery reads a column of the outer row and runs once per outer row, in the worst case."
  - "A subquery in `FROM` is a derived table and needs an alias in MySQL; use it to filter on a computed alias."
---

## Three places for a subquery

A **subquery** is a `SELECT` in parentheses inside another query. It can sit in three places, and each one wants a different shape of answer:

| Where | It must return | Example use |
|---|---|---|
| `WHERE x > (...)` | one value (one row, one column) | compare with the average |
| `WHERE x IN (...)`, `WHERE EXISTS (...)` | a list, or only "is there a row?" | membership tests |
| `FROM (...) AS t` | any table | filter or join a computed result |
| the `SELECT` list | one value per outer row | a lookup column |

The inner query has to work on its own for the uncorrelated kinds. Test it alone first, then wrap it.

## A single value

Which products cost more than the average product?

```
shop=# SELECT name, price FROM products
shop-# WHERE price > (SELECT AVG(price) FROM products) ORDER BY price;
        name         | price  
---------------------+--------
 Mechanical keyboard |  79.90
 27 inch monitor     | 219.00
(2 rows)
```

The inner query returns exactly one row with one column, so it can stand where a number stands. If it returns more rows, the statement fails and tells you why:

```
shop=# SELECT id FROM orders WHERE id = (SELECT id FROM orders WHERE status = 'paid');
ERROR:  more than one row returned by a subquery used as an expression
```

MySQL says `ERROR 1242 (21000): Subquery returns more than 1 row`. A subquery that returns zero rows gives NULL, and the comparison then drops the row. Never fix the error with `LIMIT 1` unless "any one of them" is really what you mean.

## IN and EXISTS

`IN` takes a list from a subquery. Which customers have a paid order?

```
shop=# SELECT name FROM customers
shop-# WHERE id IN (SELECT customer_id FROM orders WHERE status = 'paid') ORDER BY name;
    name     
-------------
 Ben Hart
 Farid Khan
 Gina Moreau
(3 rows)
```

`EXISTS` asks only whether the inner query finds at least one row; what it selects does not matter, so by convention it is `SELECT 1`. It refers to the outer row, which makes it a **correlated** subquery:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="For each customer row the database runs the inner query: look for orders where customer_id equals this customer's id and status is paid. If a row is found EXISTS is true and the customer is kept. If none is found EXISTS is false and the customer is dropped.">
    <defs><marker id="a0205-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M164 62H208" marker-end="url(#a0205-head)" />
    <path class="edge" d="M498 62C520 62 520 26 548 26" marker-end="url(#a0205-head)" />
    <path class="edge" d="M498 62C520 62 520 118 548 118" marker-end="url(#a0205-head)" />
    <text class="edge-label" x="523" y="12">found</text>
    <text class="edge-label" x="523" y="140">none</text>
    <g class="node node--proc"><rect x="4" y="42" width="160" height="40" rx="8" /><text x="84" y="62">customer c</text></g>
    <g class="node node--call"><rect x="210" y="22" width="288" height="80" rx="8" /><text x="354" y="46">orders where</text><text x="354" y="68">customer_id = c.id</text><text x="354" y="90">and status = paid</text></g>
    <g class="node node--ok"><rect x="550" y="6" width="206" height="40" rx="8" /><text x="653" y="26">keep c</text></g>
    <g class="node node--muted"><rect x="550" y="98" width="206" height="40" rx="8" /><text x="653" y="118">drop c</text></g>
  </svg>
  <figcaption>EXISTS runs the inner query for each customer and keeps the customer if it finds a row</figcaption>
</figure>

```
shop=# SELECT c.name FROM customers c
shop-# WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = 'paid')
shop-# ORDER BY c.name;
    name     
-------------
 Ben Hart
 Farid Khan
 Gina Moreau
(3 rows)
```

The result is the same as with `IN`. Both engines usually plan these as joins, so do not guess about speed: read the plan (the Query plans section). The rule of thumb is correctness: use `IN` for a short fixed list or a plain column list, and `EXISTS` when the inner query depends on the outer row or when NULLs may appear.

## NOT IN is a trap, NOT EXISTS is not

To find rows with no partner, the safe form is `NOT EXISTS`. Hugo never ordered:

```
shop=# SELECT c.name FROM customers c
shop-# WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id);
    name    
------------
 Hugo Silva
(1 row)
```

`NOT IN` looks the same and breaks when the subquery returns a NULL (see the Nulls module). Imagine a temporary table of blocked customers, where one entry has no id yet:

```
CREATE TEMPORARY TABLE blocked (customer_id bigint);
INSERT INTO blocked VALUES (4), (NULL);
```

```
shop=# SELECT name FROM customers WHERE id NOT IN (SELECT customer_id FROM blocked) ORDER BY id;
 name 
------
(0 rows)

shop=# SELECT name FROM customers c
shop-# WHERE NOT EXISTS (SELECT 1 FROM blocked b WHERE b.customer_id = c.id) ORDER BY id;
    name     
-------------
 Ana Pop
 Ben Hart
 Clara Vogel
 Emma Rossi
 Farid Khan
 Gina Moreau
 Hugo Silva
(7 rows)
```

The first query returns nothing in both engines, with no error: `id NOT IN (4, NULL)` can never be true. The second returns the seven customers who are not blocked. Make `NOT EXISTS` your default for "has no matching row", or use the `LEFT JOIN ... IS NULL` form from the Joins module.

## A value per row

A subquery in the `SELECT` list is correlated by nature and returns one value per outer row:

```
shop=# SELECT c.name, (SELECT MAX(o.ordered_at) FROM orders o WHERE o.customer_id = c.id) AS last_order
shop-# FROM customers c ORDER BY c.id LIMIT 3;
    name     |       last_order       
-------------+------------------------
 Ana Pop     | 2026-03-14 11:05:00+00
 Ben Hart    | 2026-03-26 14:40:00+00
 Clara Vogel | 2026-03-05 17:15:00+00
(3 rows)
```

It is easy to read and fine for a few rows. On a big table the inner query may run once per outer row, so a `LEFT JOIN` over a grouped subquery or a window function (both coming up) is usually faster.

## A table from a subquery

A subquery in `FROM` is a **derived table**. The result behaves like a table you can filter and join, and this is the way to filter on an alias or on an aggregate computed in the same query:

```
shop=# SELECT t.customer_id, t.n
shop-# FROM (SELECT customer_id, COUNT(*) AS n FROM orders GROUP BY customer_id) AS t
shop-# WHERE t.n >= 3 ORDER BY t.customer_id;
 customer_id | n 
-------------+---
           1 | 3
           2 | 3
(2 rows)
```

It must have an alias, `AS t`. MySQL refuses a derived table without one (`ERROR 1248 (42000): Every derived table must have its own alias`); recent PostgreSQL accepts it, but write the alias anyway so the query runs on both.

When a query needs several of these, or the same one twice, it becomes hard to read from the inside out. That is what CTEs are for, in the next module.

> **Note:** A subquery that you cannot run on its own, because it uses a column of the outer query, is correlated. If a correlated query is slow, copy it, replace the outer column with a real value and read its plan: that is what the database does for each row.

> **Key idea:** use a subquery for one value, `IN` for a list, `EXISTS` for "is there a related row" and a derived table to build an intermediate result; for "no related row" choose `NOT EXISTS` over `NOT IN`, because a single NULL in a `NOT IN` list makes it return nothing.
