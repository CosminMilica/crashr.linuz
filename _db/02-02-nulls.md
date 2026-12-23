---
title: "Nulls"
order: 2
level: querying
summary: "NULL means unknown, not zero or empty: three-valued logic, why `= NULL` and `NOT IN` return nothing, how aggregates and sorting treat NULL, and the tools to handle it."
topics: ["NULL", "IS NULL", "COALESCE", "NOT IN"]
takeaways:
  - "NULL means unknown, so `NULL = NULL` is NULL, not true; test with `IS NULL` and `IS NOT NULL`."
  - "`WHERE` keeps only rows where the condition is true: rows that are false or unknown are both dropped."
  - "`carrier <> 'DHL'` silently skips rows with a NULL carrier; add `OR carrier IS NULL` if you want them."
  - "`COUNT(*)` counts rows, `COUNT(col)` counts non-NULL values, and `SUM`, `AVG`, `MIN` and `MAX` skip NULLs."
  - "`x NOT IN (list)` returns no rows at all if the list contains a NULL; use `NOT EXISTS` instead."
---

## Unknown, not empty

`NULL` marks a value that is missing or unknown. It is not zero, not an empty string and not the word "null". A shipment with no delivery date yet has `NULL` in `delivered_on`, because the date is not known. All the other values are what you expect; this module is about the one that is not.

The `shop` tables are all `NOT NULL` on purpose, so to play with NULLs we make a small **temporary table**. It lives only in your session and is dropped when you disconnect, so `shop` stays as the script made it. The same statements work in PostgreSQL and MySQL:

```
CREATE TEMPORARY TABLE tracking (
    order_id      bigint PRIMARY KEY,
    carrier       varchar(20),
    delivered_on  date
);
INSERT INTO tracking VALUES
    (1, 'DHL', '2026-01-08'),
    (2, 'DHL', '2026-01-18'),
    (3, NULL,  '2026-02-05'),
    (7, 'UPS', NULL),
    (10, 'UPS', NULL);
```

Orders 7 and 10 are still on their way (no delivery date) and order 3 was delivered by a carrier nobody wrote down.

## Three answers, not two

A comparison with an unknown value cannot be true or false, so it is **unknown**, which SQL also writes as NULL. Logic with three values:

| Expression | Result | Why |
|---|---|---|
| `NULL = NULL` | NULL | two unknown values may or may not be equal |
| `1 + NULL` | NULL | anything calculated from an unknown is unknown |
| `NULL AND false` | false | false whatever the unknown is |
| `NULL OR true` | true | true whatever the unknown is |
| `NULL AND true` | NULL | depends on the unknown |
| `NOT NULL` | NULL | the opposite of unknown is unknown |

The rule that causes most surprises is in `WHERE`: **a row is kept only when the condition is true.** False and unknown both drop the row.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 170" role="img" aria-label="A WHERE condition is evaluated for each row and gives one of three results. True: the row is kept. False: the row is dropped. NULL, meaning unknown: the row is dropped as well.">
    <defs><marker id="a0202-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M214 82C300 82 340 26 438 26" marker-end="url(#a0202-head)" />
    <path class="edge" d="M214 82H438" marker-end="url(#a0202-head)" />
    <path class="edge" d="M214 82C300 82 340 138 438 138" marker-end="url(#a0202-head)" />
    <text class="edge-label" x="340" y="34">true</text>
    <text class="edge-label" x="340" y="72">false</text>
    <text class="edge-label" x="290" y="140">NULL</text>
    <g class="node node--proc"><rect x="4" y="62" width="210" height="40" rx="8" /><text x="109" y="82">WHERE condition</text></g>
    <g class="node node--ok"><rect x="440" y="6" width="316" height="40" rx="8" /><text x="598" y="26">row is kept</text></g>
    <g class="node node--muted"><rect x="440" y="62" width="316" height="40" rx="8" /><text x="598" y="82">row is dropped</text></g>
    <g class="node node--call"><rect x="440" y="118" width="316" height="40" rx="8" /><text x="598" y="138">row is dropped (unknown)</text></g>
  </svg>
  <figcaption>WHERE keeps a row only when its condition is true; an unknown result is treated like false</figcaption>
</figure>

## Testing for NULL

Use `IS NULL` and `IS NOT NULL`. A plain `=` never finds them:

```
shop=# SELECT * FROM tracking WHERE carrier = NULL;
 order_id | carrier | delivered_on 
----------+---------+--------------
(0 rows)

shop=# SELECT * FROM tracking WHERE carrier IS NULL;
 order_id | carrier | delivered_on 
----------+---------+--------------
        3 |         | 2026-02-05
(1 row)
```

The `psql` client shows NULL as an empty cell, and `mysql` shows the word `NULL`. In `psql` you can change that with `\pset null '(null)'`.

The second trap is the "not equal" test. You might want every shipment that DHL did not carry:

```
shop=# SELECT * FROM tracking WHERE carrier <> 'DHL' ORDER BY order_id;
 order_id | carrier | delivered_on 
----------+---------+--------------
        7 | UPS     | 
       10 | UPS     | 
(2 rows)
```

Order 3 is missing: its carrier is unknown, so `carrier <> 'DHL'` is unknown and the row is dropped. Say what you mean:

```
shop=# SELECT * FROM tracking WHERE carrier IS NULL OR carrier <> 'DHL' ORDER BY order_id;
 order_id | carrier | delivered_on 
----------+---------+--------------
        3 |         | 2026-02-05
        7 | UPS     | 
       10 | UPS     | 
(3 rows)
```

Each engine also has a null-safe comparison that treats two NULLs as equal and NULL against a value as different:

| | PostgreSQL | MySQL |
|---|---|---|
| null-safe "same" | `a IS NOT DISTINCT FROM b` | `a <=> b` |
| null-safe "different" | `a IS DISTINCT FROM b` | `NOT (a <=> b)` |

With them the filter is `WHERE carrier IS DISTINCT FROM 'DHL'` in PostgreSQL and `WHERE NOT carrier <=> 'DHL'` in MySQL; both return orders 3, 7 and 10. Neither syntax works on the other server.

## NULL in aggregates

Aggregate functions skip NULL values, which is usually what you want and sometimes a trap:

```
shop=# SELECT COUNT(*) AS all_rows, COUNT(carrier) AS with_carrier,
shop-#        COUNT(DISTINCT carrier) AS carriers FROM tracking;
 all_rows | with_carrier | carriers 
----------+--------------+----------
        5 |            4 |        2
(1 row)
```

| Function | NULL input |
|---|---|
| `COUNT(*)` | counts every row |
| `COUNT(col)` | counts rows where `col` is not NULL |
| `SUM`, `AVG`, `MIN`, `MAX` | ignore NULLs; the average of 3 values and 2 NULLs is the average of 3 |
| any of them over zero non-NULL values | `SUM`, `AVG`, `MIN` and `MAX` return NULL, `COUNT` returns 0 |

The last row catches report writers: `SELECT SUM(quantity) FROM order_items WHERE order_id = 999` returns one row holding NULL, not 0. Wrap it: `COALESCE(SUM(quantity), 0)`. The next module explains `GROUP BY`, which treats all NULLs as one group.

## Replacing and producing NULL

| Function | Does | Example |
|---|---|---|
| `COALESCE(a, b, ...)` | the first argument that is not NULL | `COALESCE(carrier, 'unknown')` |
| `NULLIF(a, b)` | NULL if `a = b`, otherwise `a` | `10 / NULLIF(count, 0)` avoids a division error |

```
shop=# SELECT order_id, COALESCE(carrier, 'unknown') AS carrier FROM tracking ORDER BY order_id;
 order_id | carrier 
----------+---------
        1 | DHL
        2 | DHL
        3 | unknown
        7 | UPS
       10 | UPS
(5 rows)
```

`COALESCE` and `NULLIF` are standard and behave the same in both engines. Avoid the vendor shortcuts `IFNULL` (MySQL) and `NVL` (Oracle).

## Sorting NULLs

The two engines put NULLs at opposite ends by default:

| | `ORDER BY col` | `ORDER BY col DESC` | choose it |
|---|---|---|---|
| PostgreSQL | NULLs last | NULLs first | `ORDER BY col NULLS FIRST` or `NULLS LAST` |
| MySQL | NULLs first | NULLs last | `ORDER BY col IS NULL, col` puts them last |

So a "latest deliveries first" list shows the undelivered orders on top in PostgreSQL and at the bottom in MySQL. Write the position explicitly if the page must look the same on both. `DISTINCT` and `GROUP BY` treat all NULLs as one value. A `UNIQUE` column still accepts many NULL rows in both engines (PostgreSQL has `NULLS NOT DISTINCT` to forbid that).

## NOT IN and the NULL in the list

`x IN (1, 2, NULL)` is true when `x` is 1 or 2, and unknown otherwise. So `x NOT IN (1, 2, NULL)` can never be true:

```
shop=# SELECT 5 NOT IN (1, 2, NULL) AS not_in_null, 5 NOT IN (1, 2) AS not_in;
 not_in_null | not_in 
-------------+--------
             | t
(1 row)
```

MySQL prints `NULL` and `1`. In real queries the list comes from a subquery, and one NULL in the subquery makes the whole `NOT IN` return no rows with no error. The safe form is `NOT EXISTS`, shown in the Subqueries module.

> **Note:** If a report returns "nothing" where you expect rows, look for a `NULL` in the comparison: a `<>` on a nullable column, a `NOT IN` over a nullable subquery, or a join condition on a column that is empty. `COUNT(*) - COUNT(col)` tells you how many NULLs a column has.

> **Key idea:** NULL is unknown, so any comparison with it is unknown and `WHERE` drops those rows; test with `IS NULL`, add `OR col IS NULL` to a `<>` filter that should keep them, remember that aggregates skip NULLs, and never put a NULL in a `NOT IN` list.
