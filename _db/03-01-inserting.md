---
title: "Inserting"
order: 1
level: changing-data
summary: "INSERT in both engines: column lists, defaults, multi-row and INSERT ... SELECT, getting the new ids back with RETURNING or LAST_INSERT_ID(), and what happens when one row fails."
topics: ["INSERT", "RETURNING", "LAST_INSERT_ID", "defaults"]
takeaways:
  - "Always name the columns in `INSERT INTO t (a, b) VALUES ...`; a list-less insert breaks when someone adds a column."
  - "One multi-row `INSERT` is one statement: if a single row fails, no row is stored."
  - "PostgreSQL gives new values back with `RETURNING`; MySQL has no `RETURNING`, only `LAST_INSERT_ID()`."
  - "In MySQL, `LAST_INSERT_ID()` after a multi-row insert is the first id of the batch, kept per connection."
  - "`INSERT IGNORE` turns errors into warnings and hides bad data; do not use it to silence a failing job."
---

## Adding rows

`INSERT` adds rows to a table. Section 1 created `shop`; this section changes it, so on a server you care about, run the examples on a test copy (the load scripts reset the data). Every example here ran on PostgreSQL 19 and MySQL 8.4.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 144" role="img" aria-label="An INSERT statement takes rows from a VALUES list or from a SELECT. The server fills omitted columns with their defaults and checks NOT NULL, CHECK, unique and foreign key rules for every row. If all rows pass, they are stored. If any row fails, the whole statement is rolled back and nothing is stored.">
    <defs><marker id="b0301-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 26C192 26 192 60 212 60" marker-end="url(#b0301-head)" />
    <path class="edge" d="M172 94C192 94 192 60 212 60" marker-end="url(#b0301-head)" />
    <path class="edge" d="M332 60H372" marker-end="url(#b0301-head)" />
    <path class="edge" d="M482 60C502 60 502 26 522 26" marker-end="url(#b0301-head)" />
    <path class="edge" d="M482 60C502 60 502 94 522 94" marker-end="url(#b0301-head)" />
    <g class="node node--muted"><rect x="2" y="6" width="170" height="40" rx="8" /><text x="87" y="26">VALUES (...)</text></g>
    <g class="node node--muted"><rect x="2" y="74" width="170" height="40" rx="8" /><text x="87" y="94">SELECT ...</text></g>
    <g class="node node--proc"><rect x="212" y="40" width="120" height="40" rx="8" /><text x="272" y="60">INSERT</text></g>
    <g class="node node--call"><rect x="372" y="40" width="110" height="40" rx="8" /><text x="427" y="60">checks</text></g>
    <g class="node node--ok"><rect x="522" y="6" width="218" height="40" rx="8" /><text x="631" y="26">all pass: stored</text></g>
    <g class="node node--call"><rect x="522" y="74" width="218" height="40" rx="8" /><text x="631" y="94">one fails: none</text></g>
  </svg>
  <figcaption>An INSERT is all or nothing: the rows come from a list or a query, every row is checked, and one bad row cancels the statement</figcaption>
</figure>

Always list the columns. A column list makes the statement survive a later `ALTER TABLE ... ADD COLUMN`, and it documents itself. Columns you leave out get their `DEFAULT` (or `NULL` if there is none and the column allows it). Add two customers:

```
shop=# INSERT INTO customers (email, name, country)
shop-# VALUES ('ida.stan@example.com', 'Ida Stan', 'RO'),
shop-#        ('jon.berg@example.com', 'Jon Berg', 'SE')
shop-# RETURNING id, email, created_at;
 id |        email         |          created_at           
----+----------------------+-------------------------------
  9 | ida.stan@example.com | 2026-12-23 11:59:12.755563+00
 10 | jon.berg@example.com | 2026-12-23 11:59:12.755563+00
(2 rows)

INSERT 0 2
```

The statement has no `id` and no `created_at`: the identity column and the `DEFAULT now()` filled them. The multi-row form is one statement, one round trip and one transaction, so it is much faster than many single-row statements. A batch of a few hundred to a few thousand rows is a sensible size for an application. For a very large load, PostgreSQL has `COPY` and MySQL has `LOAD DATA`, which skip most of the per-statement work.

The keyword `DEFAULT` can stand in for a value when you want the default in one position, and `INSERT INTO t DEFAULT VALUES` (PostgreSQL) or `INSERT INTO t () VALUES ()` (MySQL) inserts a row made only of defaults.

## What a failing row does

If you leave out a `NOT NULL` column that has no default, the engines disagree on the error text but agree on the result:

```
shop=# INSERT INTO customers (email, name) VALUES ('x@example.com', 'X');
ERROR:  null value in column "country" of relation "customers" violates not-null constraint
DETAIL:  Failing row contains (11, x@example.com, X, null, 2026-12-23 11:59:12.756243+00).

mysql> INSERT INTO customers (email, name) VALUES ('x@example.com', 'X');
ERROR 1364 (HY000): Field 'country' doesn't have a default value
```

Nothing was stored in either case. A statement is atomic: if the third of ten rows violates a constraint, none of the ten rows is stored. Notice that the failed insert still used up id 11 in PostgreSQL. The Identity module explains why ids have gaps.

MySQL is only this strict because of `sql_mode`. The default in 8.4 includes `STRICT_TRANS_TABLES`; a server with an empty `sql_mode` would store a cut-off or zero value and only print a warning. The Types module shows the difference. Check `SELECT @@sql_mode` on any MySQL server you take over.

`INSERT IGNORE` is MySQL's way to skip failing rows instead of failing the statement:

```
mysql> INSERT IGNORE INTO products (sku, name, price) VALUES ('KB-001', 'Dup', 1);
Query OK, 0 rows affected, 1 warning (0.00 sec)

mysql> SHOW WARNINGS;
+---------+------+-------------------------------------------------+
| Level   | Code | Message                                         |
+---------+------+-------------------------------------------------+
| Warning | 1062 | Duplicate entry 'KB-001' for key 'products.sku' |
+---------+------+-------------------------------------------------+
```

It also downgrades other errors, such as bad values, to warnings, so it can hide real data problems. If you only want to skip rows that already exist, say so with an upsert (next module).

## Insert from a query

`INSERT ... SELECT` stores the result of a query. It is the standard way to copy, summarize and backfill. Make a small summary table (a scratch table, not part of the shop design) and fill it:

```
shop=# CREATE TABLE country_stats (country char(2) PRIMARY KEY, customers integer NOT NULL);
CREATE TABLE
shop=# INSERT INTO country_stats (country, customers)
shop-# SELECT country, count(*) FROM customers GROUP BY country;
INSERT 0 7
shop=# SELECT * FROM country_stats ORDER BY country;
 country | customers 
---------+-----------
 DE      |         1
 FR      |         1
 GB      |         1
 IT      |         1
 PT      |         1
 RO      |         2
 US      |         1
(7 rows)
```

The MySQL statement is the same and prints the same seven rows. The SELECT runs first and the rows are inserted afterwards, so you can read from the table you insert into (a self-copy). Match the columns by position, not by name: the first selected column goes into the first listed column.

On a big table, one `INSERT ... SELECT` is one huge transaction. It holds locks, produces a lot of log and cannot be resumed. For millions of rows, copy in ranges of the primary key (for example 10 000 ids at a time) and run each range as its own transaction.

## Getting the new values back

An application usually needs the generated id. The two engines do it differently:

| | PostgreSQL | MySQL |
|---|---|---|
| Return what was inserted | `RETURNING id, ...` on `INSERT`, `UPDATE`, `DELETE` | not available |
| The last generated id | from `RETURNING` (or `currval`) | `LAST_INSERT_ID()` |
| Several rows in one statement | one result row each | the id of the **first** row only |
| Scope | the statement | the connection: other sessions cannot change your value |

In MySQL the other columns, such as `created_at`, need a `SELECT` afterwards. After a plain multi-row `INSERT ... VALUES` the ids are consecutive, so the batch runs from `LAST_INSERT_ID()` for as many rows as you inserted:

```
mysql> INSERT INTO customers (email, name, country)
    -> VALUES ('ida.stan@example.com', 'Ida Stan', 'RO'),
    ->        ('jon.berg@example.com', 'Jon Berg', 'SE');
mysql> SELECT LAST_INSERT_ID();
+------------------+
| LAST_INSERT_ID() |
+------------------+
|                9 |
+------------------+
mysql> SELECT id, email, created_at FROM customers WHERE id >= LAST_INSERT_ID();
+----+----------------------+---------------------+
| id | email                | created_at          |
+----+----------------------+---------------------+
|  9 | ida.stan@example.com | 2026-12-23 11:59:12 |
| 10 | jon.berg@example.com | 2026-12-23 11:59:12 |
+----+----------------------+---------------------+
```

Drivers wrap this: a Go or Java driver returns the "last insert id" after an `Exec`. In PostgreSQL, add `RETURNING id` and read a normal result set instead.

## Which one to use

| You want to | Use |
|---|---|
| add a few known rows | `INSERT ... VALUES (...), (...)` |
| copy or summarize existing data | `INSERT ... SELECT` |
| know the new ids | `RETURNING` (PostgreSQL), `LAST_INSERT_ID()` (MySQL) |
| load millions of rows | `COPY` / `LOAD DATA`, or batches of a few thousand rows per transaction |
| skip rows that already exist | an upsert, not `INSERT IGNORE` |

> **Note:** A migration or seed script that is run twice should not insert twice. Either add a unique constraint and use an upsert, or guard the insert with `WHERE NOT EXISTS (SELECT 1 ...)`.

> **Key idea:** An `INSERT` is atomic, so one bad row stores nothing; name your columns, use multi-row and `INSERT ... SELECT` for volume, read new ids with `RETURNING` in PostgreSQL or `LAST_INSERT_ID()` (first id of the batch) in MySQL, and avoid `INSERT IGNORE` because it hides errors.
