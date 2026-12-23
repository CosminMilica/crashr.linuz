---
title: "Upserts"
order: 3
level: changing-data
summary: "Insert-or-update in one atomic statement: ON CONFLICT in PostgreSQL, ON DUPLICATE KEY UPDATE in MySQL, plus DO NOTHING, counters, REPLACE and the traps of each form."
topics: ["ON CONFLICT", "ON DUPLICATE KEY", "REPLACE", "idempotent"]
takeaways:
  - "An upsert needs a unique key to detect the clash; it is one atomic statement, unlike `SELECT` then `INSERT`."
  - "PostgreSQL names the key: `ON CONFLICT (col) DO UPDATE SET x = EXCLUDED.x`, or `DO NOTHING` to skip."
  - "MySQL reacts to any unique key: `ON DUPLICATE KEY UPDATE x = new.x` after `VALUES (...) AS new`; `VALUES(col)` is deprecated."
  - "In MySQL, rows affected is 1 for an insert, 2 for a changed row and 0 for an unchanged one."
  - "`REPLACE` deletes and re-inserts the row, so it fires delete rules and cascades; prefer `ON DUPLICATE KEY UPDATE`."
---

## One statement, no race

"Insert this row, or update it if it is already there" is common: stock counts from an import, a settings row, a counter, a job that may run twice. The two-step version, `SELECT` to check and then `INSERT` or `UPDATE`, breaks when two sessions run it together: both see "not there" and both insert, and one fails or duplicates the row. An **upsert** does the check and the write as one atomic statement, using a unique key to detect the clash.

This module adds a table to `shop`, a stock count with one row per product:

```
CREATE TABLE stock (
    product_id  bigint PRIMARY KEY REFERENCES products (id),
    on_hand     integer NOT NULL CHECK (on_hand >= 0),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
```

In MySQL, write `bigint UNSIGNED`, `datetime` and `DEFAULT CURRENT_TIMESTAMP` instead (the type mapping from section 1), and put the `FOREIGN KEY` clause at the end. Three products start with counts:

```
INSERT INTO stock (product_id, on_hand) VALUES (1, 40), (2, 120), (3, 15);
```

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Decision flow of an upsert. The row to insert is checked against the unique key. No clash: the row is inserted. Clash with DO UPDATE or ON DUPLICATE KEY UPDATE: the existing row is updated. Clash with DO NOTHING: the row is skipped. Clash with a plain INSERT: the statement fails.">
    <defs><marker id="b0303-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 101H214" marker-end="url(#b0303-head)" />
    <path class="edge" d="M394 101C440 101 440 26 490 26" marker-end="url(#b0303-head)" />
    <path class="edge" d="M394 101C440 101 440 76 490 76" marker-end="url(#b0303-head)" />
    <path class="edge" d="M394 101C440 101 440 126 490 126" marker-end="url(#b0303-head)" />
    <path class="edge" d="M394 101C440 101 440 176 490 176" marker-end="url(#b0303-head)" />
    <g class="node node--proc"><rect x="2" y="81" width="160" height="40" rx="8" /><text x="82" y="101">new row</text></g>
    <g class="node node--call"><rect x="216" y="81" width="178" height="40" rx="8" /><text x="305" y="101">unique key clash?</text></g>
    <g class="node node--ok"><rect x="492" y="6" width="246" height="40" rx="8" /><text x="615" y="26">no clash: inserted</text></g>
    <g class="node node--ok"><rect x="492" y="56" width="246" height="40" rx="8" /><text x="615" y="76">DO UPDATE: row updated</text></g>
    <g class="node node--muted"><rect x="492" y="106" width="246" height="40" rx="8" /><text x="615" y="126">DO NOTHING: skipped</text></g>
    <g class="node node--call"><rect x="492" y="156" width="246" height="40" rx="8" /><text x="615" y="176">plain INSERT: error</text></g>
  </svg>
  <figcaption>The unique key decides: with no clash the row goes in, with a clash the clause you wrote decides, and without a clause it is an error</figcaption>
</figure>

## PostgreSQL: ON CONFLICT

`ON CONFLICT (column) DO UPDATE` names the key that can clash and says what to do. In the update, `EXCLUDED` is the row you tried to insert and the table name is the row already there:

```
shop=# INSERT INTO stock (product_id, on_hand) VALUES (3, 20), (4, 8)
shop-# ON CONFLICT (product_id) DO UPDATE
shop-# SET on_hand = EXCLUDED.on_hand, updated_at = now()
shop-# RETURNING product_id, on_hand;
 product_id | on_hand 
------------+---------
          3 |      20
          4 |       8
(2 rows)

INSERT 0 2
```

Product 3 existed and was updated, product 4 was new and was inserted; `RETURNING` shows both. Variations you will use:

```
shop=# INSERT INTO stock (product_id, on_hand) VALUES (1, 99), (5, 30)
shop-# ON CONFLICT (product_id) DO NOTHING
shop-# RETURNING product_id;
 product_id 
------------
          5
(1 row)

INSERT 0 1

shop=# INSERT INTO stock (product_id, on_hand) VALUES (2, 5)
shop-# ON CONFLICT (product_id) DO UPDATE SET on_hand = stock.on_hand + EXCLUDED.on_hand
shop-# RETURNING product_id, on_hand;
 product_id | on_hand 
------------+---------
          2 |     125
(1 row)

INSERT 0 1
```

`DO NOTHING` skips the clash silently: product 1 kept its 40 and only product 5 came back from `RETURNING`. The second statement adds to the stored value, which is how you write a counter (120 plus 5 gives 125) without reading it first. A `WHERE` after `DO UPDATE SET ...` limits the update to rows that really differ (`WHERE stock.on_hand <> EXCLUDED.on_hand`), so unchanged rows are not rewritten and `INSERT 0 0` tells you nothing changed.

The rules:

- The conflict target must match a unique index or constraint, or the statement is refused: `ERROR: there is no unique or exclusion constraint matching the ON CONFLICT specification`.
- One statement may not hit the same row twice. A batch that repeats a key fails whole, so remove duplicates from the batch first:

```
shop=# INSERT INTO stock (product_id, on_hand) VALUES (2, 5), (2, 6)
shop-# ON CONFLICT (product_id) DO UPDATE SET on_hand = EXCLUDED.on_hand;
ERROR:  ON CONFLICT DO UPDATE command cannot affect row a second time
HINT:  Ensure that no rows proposed for insertion within the same command have duplicate constrained values.
```

- `DO NOTHING` without a target is allowed and skips a clash on any unique key. `DO UPDATE` always needs the target.
- Each clash that is skipped or updated still uses up an identity value, so ids may have gaps (see the Identity module).

PostgreSQL also has `MERGE`, the standard statement that combines insert, update and delete by matching a source to a target, for cases where an upsert is too small. For a single table with a unique key, `ON CONFLICT` is the simpler tool.

## MySQL: ON DUPLICATE KEY UPDATE

MySQL has no conflict target. It reacts to a clash on **any** unique key, the primary key or a unique index, and runs the update clause:

```
mysql> INSERT INTO stock (product_id, on_hand) VALUES (3, 20), (4, 8) AS new
    -> ON DUPLICATE KEY UPDATE on_hand = new.on_hand, updated_at = NOW();
Query OK, 3 rows affected (0.00 sec)
Records: 2  Duplicates: 1  Warnings: 0
```

`AS new` gives the incoming row a name, so `new.on_hand` is the value you tried to insert, and the table name is the row already there. You will meet the older form `on_hand = VALUES(on_hand)`: it still works but is deprecated and prints a warning:

```
mysql> INSERT INTO stock (product_id, on_hand) VALUES (3, 20)
    -> ON DUPLICATE KEY UPDATE on_hand = VALUES(on_hand);
Query OK, 0 rows affected, 1 warning (0.00 sec)

mysql> SHOW WARNINGS;
+---------+------+---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| Level   | Code | Message                                                                                                                                                                                                                   |
+---------+------+---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
| Warning | 1287 | 'VALUES function' is deprecated and will be removed in a future release. Please use an alias (INSERT INTO ... VALUES (...) AS alias) and replace VALUES(col) in the ON DUPLICATE KEY UPDATE clause with alias.col instead |
+---------+------+---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------+
```

A counter works the same way as in PostgreSQL: `SET on_hand = stock.on_hand + new.on_hand` turned 120 into 125.

### Reading "rows affected"

The count in `Query OK, N rows affected` is a signal, not a row count:

| Result for one row | Affected rows |
|---|---|
| inserted as new | 1 |
| existing row updated to different values | 2 |
| existing row left as it was (same values) | 0 |

That is why the first statement above says 3 for two rows: one insert (1) plus one update (2). Do not use the number as "rows processed" in application code.

### The multiple-key trap

Because any unique key can trigger the update, a table with more than one unique key can update a row you did not mean. In `customers`, both `id` and `email` are unique. This insert uses the email of customer 1 and the id of customer 3:

```
mysql> INSERT INTO customers (id, email, name, country)
    -> VALUES (3, 'ana.pop@example.com', 'Mixed', 'RO') AS new
    -> ON DUPLICATE KEY UPDATE name = new.name;
Query OK, 2 rows affected (0.00 sec)

mysql> SELECT id, email, name FROM customers WHERE id IN (1, 3);
+----+-------------------------+---------+
| id | email                   | name    |
+----+-------------------------+---------+
|  1 | ana.pop@example.com     | Ana Pop |
|  3 | clara.vogel@example.com | Mixed   |
+----+-------------------------+---------+
```

The primary key matched first, so Clara's row was renamed and Ana's was not touched. The MySQL manual advises against `ON DUPLICATE KEY UPDATE` on tables with several unique keys. Insert with the key you mean, and keep the other unique columns out of the statement or equal to the existing values.

## Skipping and replacing

| Statement | On a clash | Use it for |
|---|---|---|
| `INSERT ... ON CONFLICT DO NOTHING` (PostgreSQL) | skips that row | "create if missing" seeds |
| `INSERT IGNORE` (MySQL) | skips the row, and also turns other errors into warnings | rarely; hides bad data |
| `REPLACE INTO` (MySQL) | deletes the old row, then inserts the new one | rarely; see below |

`REPLACE` is not an update. It deletes the existing row and inserts a new one, so it reports 2 affected rows even for a plain change, fires the delete side of foreign keys (a cascade removes child rows, a restrict makes it fail) and gives an auto-increment table a new id when the key is not given. Columns you leave out of a `REPLACE` go back to their defaults rather than keeping their old value.

```
mysql> REPLACE INTO stock (product_id, on_hand) VALUES (1, 7);
Query OK, 2 rows affected (0.00 sec)

mysql> REPLACE INTO products (id, sku, name, price) VALUES (1, 'KB-001', 'Keyboard', 80);
ERROR 1451 (23000): Cannot delete or update a parent row: a foreign key constraint fails (`shop`.`order_items`, CONSTRAINT `order_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`))
```

The second statement fails because the delete half hits the order lines that reference product 1.

## Which one to use

| You want to | PostgreSQL | MySQL |
|---|---|---|
| create the row only if it is missing | `ON CONFLICT (key) DO NOTHING` | `INSERT IGNORE`, or `ON DUPLICATE KEY UPDATE id = id` |
| set or overwrite a value | `ON CONFLICT (key) DO UPDATE SET v = EXCLUDED.v` | `ON DUPLICATE KEY UPDATE v = new.v` |
| add to a counter | `SET n = t.n + EXCLUDED.n` | `SET n = t.n + new.n` |
| know whether it inserted or updated | `RETURNING (old.product_id IS NULL) AS inserted` (version 18 and later) | affected rows 1, 2 or 0 |

> **Note:** An upsert is atomic for one row. It is not a lock for a larger read-modify-write that spans several statements. The Transactions & locking section covers that.

> **Key idea:** An upsert needs a unique key and replaces the racy "select, then insert or update": use `ON CONFLICT (key) DO UPDATE` or `DO NOTHING` in PostgreSQL, `ON DUPLICATE KEY UPDATE` with a row alias in MySQL (careful with several unique keys), and avoid `REPLACE` and `INSERT IGNORE`.
