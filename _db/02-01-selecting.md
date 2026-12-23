---
title: "Selecting"
order: 1
level: querying
summary: "SELECT, WHERE, ORDER BY and LIMIT on the shop tables, the order in which a query is really evaluated, and the small PostgreSQL and MySQL differences that bite."
topics: ["SELECT", "WHERE", "ORDER BY", "LIMIT"]
takeaways:
  - "A query runs in the order FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT, not the order you type it."
  - "A column alias made in SELECT can be used in ORDER BY, but not in WHERE; PostgreSQL also refuses it in HAVING."
  - "Without ORDER BY the row order is not defined; add a unique column as the last sort key so pages are stable."
  - "Filter timestamps with a half-open range, `>= start AND < next_start`, never with `BETWEEN` or a function on the column."
  - "`LIKE` is case sensitive in PostgreSQL and case insensitive in MySQL with its default collation."
---

## Reading data

As an operator you read far more than you write. Most of the time you ask a question about the data in a table and get rows back. The command is `SELECT`. It never changes anything, so it is the safe place to start. Every example in this section runs on the `shop` database; load the script for your engine first (see the shop schema module in the Relational basics section).

A query has up to seven parts. Only the first is required, and the order you write them in is fixed:

```
SELECT   what to show        columns and expressions
FROM     where from          a table, or several joined
WHERE    which rows          a condition on each row
GROUP BY how to bundle them  (Grouping module)
HAVING   which bundles       (Grouping module)
ORDER BY in what order
LIMIT    how many
```

The simplest useful query names some columns and one condition:

```
shop=# SELECT id, name, country FROM customers WHERE country = 'RO';
 id |    name     | country 
----+-------------+---------
  1 | Ana Pop     | RO
  4 | Dan Ionescu | RO
(2 rows)
```

MySQL prints the same two rows in a box made of `+` and `|` characters. In this section the rows are the same in both engines unless a note says otherwise, and the output is shown in the `psql` style.

Two habits save time. `SELECT *` returns every column, which is fine in a terminal and wrong in application code and in views, because a later `ALTER TABLE` changes what the query returns. Name the columns you need. And always check how big a table is before you run a bare `SELECT` on it in production: add `LIMIT`.

## What runs first

You write `SELECT` first, but the database reads it last. This is the order of evaluation:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 120" role="img" aria-label="The logical order of evaluation of a query, from left to right: FROM picks the tables, WHERE filters rows, GROUP BY makes groups, HAVING filters groups, SELECT computes the output columns and aliases, ORDER BY sorts, LIMIT cuts the result.">
    <defs><marker id="a0201-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M96 26H110" marker-end="url(#a0201-head)" />
    <path class="edge" d="M206 26H220" marker-end="url(#a0201-head)" />
    <path class="edge" d="M316 26H330" marker-end="url(#a0201-head)" />
    <path class="edge" d="M426 26H440" marker-end="url(#a0201-head)" />
    <path class="edge" d="M536 26H550" marker-end="url(#a0201-head)" />
    <path class="edge" d="M646 26H660" marker-end="url(#a0201-head)" />
    <g class="node node--proc"><rect x="4" y="6" width="92" height="40" rx="8" /><text x="50" y="26">FROM</text></g>
    <g class="node node--proc"><rect x="114" y="6" width="92" height="40" rx="8" /><text x="160" y="26">WHERE</text></g>
    <g class="node node--proc"><rect x="224" y="6" width="92" height="40" rx="8" /><text x="270" y="26">GROUP BY</text></g>
    <g class="node node--proc"><rect x="334" y="6" width="92" height="40" rx="8" /><text x="380" y="26">HAVING</text></g>
    <g class="node node--ok"><rect x="444" y="6" width="92" height="40" rx="8" /><text x="490" y="26">SELECT</text></g>
    <g class="node node--proc"><rect x="554" y="6" width="92" height="40" rx="8" /><text x="600" y="26">ORDER BY</text></g>
    <g class="node node--proc"><rect x="664" y="6" width="92" height="40" rx="8" /><text x="710" y="26">LIMIT</text></g>
    <text class="edge-label" x="50" y="76">tables</text>
    <text class="edge-label" x="160" y="76">rows</text>
    <text class="edge-label" x="270" y="76">groups</text>
    <text class="edge-label" x="380" y="76">groups</text>
    <text class="edge-label" x="490" y="76">columns</text>
    <text class="edge-label" x="600" y="76">sort</text>
    <text class="edge-label" x="710" y="76">cut</text>
    <text class="edge-label" x="490" y="104">aliases appear here</text>
  </svg>
  <figcaption>The database reads FROM first and SELECT near the end, so a name given in SELECT does not exist yet in WHERE</figcaption>
</figure>

The practical result is the most common beginner error. An alias is born in `SELECT`, so `WHERE` cannot see it:

```
shop=# SELECT name, price * 1.19 AS with_vat FROM products WHERE with_vat > 50;
ERROR:  column "with_vat" does not exist
LINE 1: ...ame, price * 1.19 AS with_vat FROM products WHERE with_vat >...
```

MySQL says `ERROR 1054 (42S22): Unknown column 'with_vat' in 'where clause'`. Repeat the expression in `WHERE`, or wrap the query so the alias exists by then (a subquery, covered later in this section). `ORDER BY` runs after `SELECT`, so it can use the alias in both engines. The two engines differ on `HAVING`: MySQL lets it use an alias, PostgreSQL does not (`column "n" does not exist`). Repeating the aggregate works everywhere.

## Filtering rows

`WHERE` keeps the rows for which the condition is true. These are the operators you need:

| You want | Write | Notes |
|---|---|---|
| equal, not equal | `=`, `<>` (also `!=`) | one `=`, not two |
| range | `price BETWEEN 20 AND 50` | both ends included |
| one of a list | `status IN ('paid', 'new')` | shorter than several `OR` |
| text pattern | `name LIKE 'A%'` | `%` is any run of characters, `_` is exactly one |
| combine | `AND`, `OR`, `NOT`, parentheses | `AND` binds tighter than `OR` |
| missing value | `IS NULL`, `IS NOT NULL` | never `= NULL` (next module) |

A list and a range together:

```
shop=# SELECT name, price FROM products WHERE price BETWEEN 20 AND 50 ORDER BY price DESC;
      name      | price 
----------------+-------
 Webcam 1080p   | 49.90
 USB-C hub      | 39.00
 Wireless mouse | 24.50
(3 rows)
```

Put parentheses around every mixture of `AND` and `OR`. The condition `country IN ('RO','DE') AND NOT id = 1 OR id = 8` is read as `(country IN ('RO','DE') AND NOT id = 1) OR id = 8`, so it returns customers 3, 4 and 8. Nobody reading it at 3 a.m. should have to know that.

### Text, case and quotes

Single quotes make a string: `'RO'`. Double quotes are different in each engine, which causes quiet bugs:

| | PostgreSQL | MySQL (default `sql_mode`) |
|---|---|---|
| `'text'` | a string | a string |
| `"name"` | an identifier (a column or table name) | also a string: `SELECT "name" FROM customers` returns the word `name` on every row |
| `` `name` `` | a syntax error | an identifier |
| `'abc' = 'ABC'` | false | true: the default collation `utf8mb4_0900_ai_ci` ignores case and accents |
| `LIKE 'ana%'` | matches nothing; use `ILIKE` for a case-insensitive match | matches `Ana Pop` |
| <code>'a' &#124;&#124; 'b'</code> | `ab` | `0`: here <code>&#124;&#124;</code> means OR; use `CONCAT('a', 'b')` |

`CONCAT()` exists in both engines, so use it in scripts that must run on either. In MySQL a case-sensitive match needs `LIKE BINARY 'ana%'` or a `_bin` or `_cs` collation. The Data & schema section covers collations.

A pattern that starts with `%` (`LIKE '%son'`) cannot use an ordinary index and reads the whole table. The Indexes section shows the fixes.

## Sorting and limiting

```
shop=# SELECT id, status, ordered_at FROM orders WHERE status IN ('paid', 'new')
shop-# ORDER BY ordered_at DESC LIMIT 3;
 id | status |       ordered_at       
----+--------+------------------------
 14 | paid   | 2026-03-26 14:40:00+00
 13 | new    | 2026-03-26 08:00:00+00
 12 | new    | 2026-03-25 22:10:00+00
(3 rows)
```

The rules for `ORDER BY` and `LIMIT`:

- **No `ORDER BY`, no order.** A table has no natural order. The rows come back in whatever order the engine finds them, which can change after an `UPDATE`, a vacuum or an index change. Never rely on it, and never write `LIMIT` without `ORDER BY` outside a quick look.
- **Ties need a tie breaker.** Two orders at the same second can swap places between runs. Add the unique `id` as the last key: `ORDER BY ordered_at DESC, id DESC`. This also makes paging stable.
- `ORDER BY 2` sorts by the second output column. It works in both engines and is handy in a terminal; leave it out of saved code.
- `LIMIT 3 OFFSET 3` skips three rows and returns the next three. Both engines accept it. The database still reads and throws away the skipped rows, so deep pages get slower; the Query plans section shows the keyset alternative.
- `DISTINCT` removes duplicate rows from the result: `SELECT DISTINCT country FROM customers` returns seven countries instead of eight rows. It sorts or hashes the whole result, so do not use it to hide a join that returns too many rows.

> **Note:** MySQL has no `FETCH FIRST n ROWS ONLY`, and PostgreSQL accepts both `LIMIT` and `FETCH FIRST`. Use `LIMIT` and your queries work on both.

## Dates and times

The shop stores `ordered_at` as a timestamp. To get "orders from 1 to 10 March", write the range as a half-open interval:

```
shop=# SELECT id, ordered_at FROM orders
shop-# WHERE ordered_at >= '2026-03-01' AND ordered_at < '2026-03-11' ORDER BY id;
 id |       ordered_at       
----+------------------------
  7 | 2026-03-03 12:00:00+00
  8 | 2026-03-05 17:15:00+00
  9 | 2026-03-10 21:30:00+00
(3 rows)
```

`BETWEEN '2026-03-01' AND '2026-03-10'` would drop order 9, because `2026-03-10` means midnight at the start of that day. Using `< '2026-03-11'` includes the whole of the tenth. Do not write `WHERE DATE(ordered_at) = '2026-03-10'` or `WHERE ordered_at::date = ...` on a big table: the function hides the column from its index. Compare the bare column with constants.

The strings are read in the session time zone in PostgreSQL (`timestamptz`) and as written in MySQL (`DATETIME`). In these examples the servers run in UTC, so both agree.

## Small differences worth knowing

| | PostgreSQL | MySQL |
|---|---|---|
| `7 / 2` | `3` (integer division) | `3.5000` |
| whole-number division | `7 / 2` or `div(7, 2)` | `7 DIV 2` |
| `5 / 0` | error `division by zero` | `NULL` (and a warning) |
| reserved words as aliases | `AS div` is fine | `AS div` is a syntax error: `DIV` is an operator |

The division row matters for reports: a percentage computed with two integer columns is `0` in PostgreSQL until you cast one side (`7.0 / 2` or `CAST(x AS numeric)`).

> **Key idea:** a query is evaluated as FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT; filter with simple conditions on bare columns, always sort before you limit, and expect case, quote and division rules to differ between PostgreSQL and MySQL.
