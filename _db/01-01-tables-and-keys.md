---
title: "Tables & keys"
order: 1
level: relational-basics
summary: "Tables, rows and columns, primary and foreign keys, and the constraints that make the database refuse bad data."
topics: ["table", "primary key", "foreign key", "constraint"]
takeaways:
  - "A relational database stores data in tables: one row per thing, one typed column per fact."
  - "A primary key identifies a row; a foreign key must match a row in another table or be refused."
  - "Constraints (`NOT NULL`, `UNIQUE`, `CHECK`, foreign keys) are rejected by the server, so no client can skip them."
  - "A foreign key blocks deleting a parent row that children still use, unless it says `ON DELETE CASCADE`."
  - "Auto-generated ids leave gaps after failed inserts and rollbacks; never rely on them being continuous."
---

## Why a relational database

You run databases, you do not have to design them. But every task in this course (backup, grants, replication, slow queries) is easier when you can read a schema. So start with the few ideas everything else is built on.

A **relational database** keeps data in **tables**. A table describes one kind of thing, and the shape never changes from row to row:

| Word | Meaning | In the shop |
|---|---|---|
| **Table** | a set of rows with the same columns | `customers`, `orders` |
| **Row** (record, tuple) | one thing | one customer, one order |
| **Column** (field, attribute) | one fact about the thing, with a fixed type | `email`, `ordered_at` |
| **Primary key** | the column or columns that identify a row; unique and never empty | `orders.id` |
| **Foreign key** | a column that must match the key of a row in another table | `orders.customer_id` points to `customers.id` |

Data is split over tables so each fact is stored once. An order does not repeat the customer's name and address: it stores the customer's id, and a **join** (the Querying section) puts the pieces back together when you ask.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>10</code><small>primary key</small></span>
    <span class="part part--2"><code>1</code><small>foreign key</small></span>
    <span class="part part--3"><code>shipped</code><small>plain</small></span>
    <span class="part part--4"><code>2026-03-14 11:05:00</code><small>plain</small></span>
  </div>
  <figcaption>One row of <code>orders</code>: <code>id</code>, <code>customer_id</code> (points to <code>customers.id</code>), <code>status</code>, <code>ordered_at</code></figcaption>
</figure>

## Keys

A **primary key** says "this is how I find exactly one row". The database builds an index behind it, so lookups by key are fast, and it refuses a second row with the same key.

Two common shapes:

- A **surrogate key**: a number the database generates, such as `id`. It carries no meaning, so it never has to change. Most tables in the shop use it.
- A **composite key**: several columns together. `order_items` is keyed by `(order_id, product_id)`: an order has at most one line per product.

A **foreign key** is a promise between two tables: every value in the child column must exist in the parent's key. That one rule stops orphans: an order for a customer who does not exist.

A `UNIQUE` constraint is a key you did not pick as the primary one: `customers.email` must not repeat, but the row is still found by `id`.

## Constraints are enforced by the server

Constraints are rules attached to a table. The server checks them on every `INSERT`, `UPDATE` and `DELETE`, whatever client sent it (an application, a script, you at 3 a.m.).

| Constraint | Rule |
|---|---|
| `NOT NULL` | the column must have a value |
| `DEFAULT` | the value used when the column is left out |
| `UNIQUE` | no two rows share the value |
| `PRIMARY KEY` | `NOT NULL` and `UNIQUE`, and the row's identity |
| `CHECK (expr)` | the expression must not be false |
| `FOREIGN KEY ... REFERENCES` | the value must exist in the parent table |

Here is what a refused write looks like. These statements run against the `shop` database that the last module of this section creates, on PostgreSQL 19 and MySQL 8.4.

A child with no parent, in PostgreSQL:

```
shop=# INSERT INTO orders (customer_id) VALUES (99);
ERROR:  insert or update on table "orders" violates foreign key constraint "orders_customer_id_fkey"
DETAIL:  Key (customer_id)=(99) is not present in table "customers".
```

The same statement in MySQL:

```
mysql> INSERT INTO orders (customer_id) VALUES (99);
ERROR 1452 (23000): Cannot add or update a child row: a foreign key constraint fails (`shop`.`orders`, `orders_ibfk_1` ...)
```

Other violations, with the two messages side by side:

| Statement | PostgreSQL | MySQL |
|---|---|---|
| a second customer with an existing email | `ERROR:  duplicate key value violates unique constraint "customers_email_key"` | `ERROR 1062 (23000): Duplicate entry 'ana.pop@example.com' for key 'customers.email'` |
| an order line with quantity `0` | `ERROR:  new row for relation "order_items" violates check constraint "order_items_quantity_check"` | `ERROR 3819 (HY000): Check constraint 'order_items_chk_1' is violated.` |
| the same product twice in one order | `ERROR:  duplicate key value violates unique constraint "order_items_pkey"` | `ERROR 1062 (23000): Duplicate entry '1-1' for key 'order_items.PRIMARY'` |
| deleting a customer that has orders | `ERROR:  update or delete on table "customers" violates foreign key constraint "orders_customer_id_fkey" on table "orders"` | `ERROR 1451 (23000): Cannot delete or update a parent row: a foreign key constraint fails (...)` |

Read the constraint name in the message: it tells you which rule was broken. The names come from the engine when the script does not give one (`orders_customer_id_fkey` in PostgreSQL, `orders_ibfk_1` in MySQL).

> **Note:** A `CHECK` constraint is enforced in MySQL since 8.0.16. On older servers it was parsed and silently ignored, so a schema dump from an old MySQL may carry checks that never worked.

## What happens to the children

By default a foreign key says "no": you cannot delete a customer who still has orders. You choose another behavior with `ON DELETE`:

| Clause | Deleting the parent row... |
|---|---|
| (none) / `NO ACTION` / `RESTRICT` | is refused while children exist |
| `CASCADE` | deletes the children too |
| `SET NULL` | sets the child's column to `NULL` (the column must allow it) |

The shop uses `ON DELETE CASCADE` only from `orders` to `order_items`: lines have no meaning without their order. Customers and products are never cascaded, so a mistaken `DELETE` fails loudly instead of wiping history.

> **Note:** `CASCADE` can delete a lot from one statement, and it runs inside the same transaction, so it also locks all those rows. Before you run a `DELETE` on a parent table in production, look at `\d table` (PostgreSQL) or `SHOW CREATE TABLE table` (MySQL) to see what hangs off it.

## Generated ids and gaps

Both engines can number rows for you: `GENERATED ... AS IDENTITY` in PostgreSQL, `AUTO_INCREMENT` in MySQL. The counter lives outside the transaction. A failed insert, such as the duplicate email above, still uses a number, and a rollback does not give it back. After a few errors your ids go 1, 2, 3, 5, 9. That is normal and harmless; do not build logic on ids being continuous, and do not "repair" the gaps.

> **Key idea:** A table is rows with typed columns; keys identify rows and link tables, and constraints let the server itself refuse bad writes, so read a schema by its keys first.
