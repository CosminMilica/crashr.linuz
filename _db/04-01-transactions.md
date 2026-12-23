---
title: "Transactions"
order: 1
level: transactions
summary: "What a transaction is, the ACID promises, autocommit, BEGIN, COMMIT and ROLLBACK, savepoints, and how PostgreSQL and MySQL differ when a statement fails or DDL runs inside a transaction."
topics: ["BEGIN", "COMMIT", "autocommit", "savepoint"]
takeaways:
  - "A transaction is all or nothing: every change inside it becomes visible at `COMMIT` or disappears at `ROLLBACK`."
  - "Both engines run in autocommit mode by default, so a statement outside `BEGIN` is its own tiny transaction."
  - "After an error inside a transaction PostgreSQL refuses everything until `ROLLBACK`; MySQL only fails that one statement."
  - "In PostgreSQL DDL rolls back with the transaction; in MySQL `CREATE`, `ALTER` and `DROP` commit it at once."
  - "Sequence and `AUTO_INCREMENT` numbers are never given back on rollback, so gaps in ids are normal."
---

## What a transaction gives you

A **transaction** is a group of statements that the database treats as one unit. Either all of its changes become permanent, or none of them do. In the shop, placing an order writes one row to `orders` and several to `order_items`. If the server dies after the first insert, you do not want an order with no lines.

The four promises are known as **ACID**. You will not configure most of them, but you need to know which ones you can break by changing a setting.

| Letter | Promise | What provides it | A setting that weakens it |
|---|---|---|---|
| **A**tomicity | all of the transaction or none of it | undo information (row versions, undo log) | none: always on |
| **C**onsistency | constraints hold before and after | keys, `CHECK`, `NOT NULL`, foreign keys | dropping constraints |
| **I**solation | concurrent transactions do not see each other's half-done work | snapshots and locks (the next lessons) | a lower isolation level |
| **D**urability | after `COMMIT` returns, the data survives a crash | write-ahead log (PostgreSQL), redo log (InnoDB), flushed to disk | `synchronous_commit = off`, `innodb_flush_log_at_trx_commit` other than 1 |

The durability settings belong to the Tuning section. The rest of this section is about **I**: what happens when many sessions work on the same rows at once.

## Autocommit and explicit transactions

Both servers start every session in **autocommit** mode: a statement that is not inside a transaction block commits by itself when it ends. `UPDATE products SET price = 0` typed alone is already a complete transaction. To group statements you open a block.

| | PostgreSQL | MySQL (InnoDB) |
|---|---|---|
| start | `BEGIN` or `START TRANSACTION` | `START TRANSACTION` or `BEGIN` |
| make permanent | `COMMIT` | `COMMIT` |
| undo | `ROLLBACK` | `ROLLBACK` |
| autocommit off for the session | in `psql`: `\set AUTOCOMMIT off` | `SET autocommit = 0` |
| read-only block | `BEGIN READ ONLY` | `START TRANSACTION READ ONLY` |

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 178" role="img" aria-label="Transaction life cycle. A session starts in autocommit idle state. BEGIN moves it to an open transaction. COMMIT or ROLLBACK return it to idle. In PostgreSQL an error inside the open transaction moves it to an aborted state, and ROLLBACK returns it to idle. In MySQL an error leaves the transaction open.">
    <defs><marker id="a0401-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="30" width="150" height="44" rx="8" /><text x="75" y="56">autocommit</text></g>
    <g class="node node--proc"><rect x="300" y="30" width="170" height="44" rx="8" /><text x="385" y="56">open transaction</text></g>
    <g class="node node--call"><rect x="570" y="30" width="150" height="44" rx="8" /><text x="645" y="56">PG: aborted</text></g>
    <path class="edge" d="M150 42H300" marker-end="url(#a0401-arrow)" />
    <text class="edge-label" x="225" y="34">BEGIN</text>
    <path class="edge" d="M300 64H150" marker-end="url(#a0401-arrow)" />
    <text class="edge-label" x="225" y="88">COMMIT / ROLLBACK</text>
    <path class="edge" d="M470 52H570" marker-end="url(#a0401-arrow)" />
    <text class="edge-label" x="520" y="44">error</text>
    <path class="edge" d="M645 74V130H75V74" marker-end="url(#a0401-arrow)" />
    <text class="edge-label" x="360" y="122">ROLLBACK</text>
    <text class="edge-label" x="385" y="12">MySQL: an error keeps it open</text>
  </svg>
  <figcaption>Outside a block every statement commits itself; inside one, nothing is visible to others until COMMIT</figcaption>
</figure>

A rollback in action, in the `shop` database (PostgreSQL first):

```
shop=# BEGIN;
BEGIN
shop=*# UPDATE products SET price = price * 1.1 WHERE sku = 'KB-001';
UPDATE 1
shop=*# SELECT sku, price FROM products WHERE sku = 'KB-001';
  sku   | price 
--------+-------
 KB-001 | 87.89
(1 row)

shop=*# ROLLBACK;
ROLLBACK
shop=# SELECT sku, price FROM products WHERE sku = 'KB-001';
  sku   | price 
--------+-------
 KB-001 | 79.90
(1 row)
```

The `*` in the `psql` prompt means "inside a transaction". MySQL has no such marker, so check with `SELECT @@autocommit;` and remember where you typed `START TRANSACTION`.

> **Note:** Autocommit off is a trap. A session that forgot to `COMMIT` keeps its changes invisible, keeps its locks, and holds back cleanup for everyone else. Application frameworks often turn autocommit off for you and commit at the end of a request; a request that crashes or hangs in the middle leaves a transaction open. The last lessons of this section show how to find and limit those.

## When a statement fails

This is the biggest day-to-day difference. Inside a transaction, a statement that raises an error:

- **PostgreSQL**: marks the whole transaction as failed. Every later statement is refused until you end it, and `COMMIT` of a failed transaction rolls back.
- **MySQL**: undoes only that one statement. The transaction stays open and you may carry on, so a later `COMMIT` saves the earlier changes.

```
shop=# BEGIN;
BEGIN
shop=*# UPDATE products SET price = 0 WHERE sku = 'KB-001';
UPDATE 1
shop=*# SELECT * FROM nosuchtable;
ERROR:  relation "nosuchtable" does not exist
LINE 1: SELECT * FROM nosuchtable;
                      ^
shop=!# SELECT sku, price FROM products WHERE sku = 'KB-001';
ERROR:  current transaction is aborted, commands ignored until end of transaction block
shop=!# COMMIT;
ROLLBACK
```

Note the `!` in the prompt and that `COMMIT` answered `ROLLBACK`. The same script in MySQL:

```
mysql> START TRANSACTION;
mysql> UPDATE products SET price = 0 WHERE sku = 'KB-001';
mysql> SELECT * FROM nosuchtable;
ERROR 1146 (42S02): Table 'shop.nosuchtable' doesn't exist
mysql> COMMIT;
mysql> SELECT sku, price FROM products WHERE sku = 'KB-001';
+--------+-------+
| sku    | price |
+--------+-------+
| KB-001 |  0.00 |
+--------+-------+
```

The price is now 0 in the database, committed by a transaction that "failed". Application code for MySQL must check every statement result and call `ROLLBACK` itself when one fails. (Reload the shop script to get the old price back.)

## Savepoints

A **savepoint** is a bookmark inside a transaction. `ROLLBACK TO SAVEPOINT name` undoes everything after the bookmark and keeps the transaction open, which is the way to recover from a failed statement in PostgreSQL without losing earlier work. The syntax is identical in both engines.

```
shop=# BEGIN;
BEGIN
shop=*# INSERT INTO customers (email, name, country) VALUES ('x@example.com', 'X', 'RO');
INSERT 0 1
shop=*# SAVEPOINT s1;
SAVEPOINT
shop=*# INSERT INTO customers (email, name, country) VALUES ('ana.pop@example.com', 'Dup', 'RO');
ERROR:  duplicate key value violates unique constraint "customers_email_key"
DETAIL:  Key (email)=(ana.pop@example.com) already exists.
shop=!# ROLLBACK TO SAVEPOINT s1;
ROLLBACK
shop=*# INSERT INTO customers (email, name, country) VALUES ('y@example.com', 'Y', 'RO');
INSERT 0 1
shop=*# COMMIT;
COMMIT
```

The first and the last insert are kept; the duplicate is gone. In MySQL the same script ends with `ERROR 1062 (23000): Duplicate entry 'ana.pop@example.com' for key 'customers.email'` on the second insert and the rest works the same way.

Savepoints cost a little (PostgreSQL starts a sub-transaction for each), so do not wrap every statement in one. Use them where you really want to continue after an expected error, for example "insert, and if it already exists, skip".

## DDL inside a transaction

| | PostgreSQL | MySQL |
|---|---|---|
| `CREATE TABLE` in a transaction, then `ROLLBACK` | the table is gone | the table stays: DDL **commits** the open transaction first |
| Consequence | a migration can be one all-or-nothing block | a half-finished migration cannot be rolled back; each statement is atomic by itself, but the sequence is not |

```
shop=# BEGIN;
BEGIN
shop=*# CREATE TABLE tmp_ddl (id int);
CREATE TABLE
shop=*# ROLLBACK;
ROLLBACK
shop=# SELECT to_regclass('tmp_ddl');
 to_regclass 
-------------
 
(1 row)
```

```
mysql> START TRANSACTION;
mysql> CREATE TABLE tmp_ddl (id int);
mysql> ROLLBACK;
mysql> SHOW TABLES LIKE 'tmp_ddl';
+--------------------------+
| Tables_in_shop (tmp_ddl) |
+--------------------------+
| tmp_ddl                  |
+--------------------------+
```

In MySQL the statements that end a transaction silently include `CREATE`, `ALTER`, `DROP`, `RENAME` and `TRUNCATE` of tables, plus `LOCK TABLES` and a few administrative commands. Treat a MySQL migration as a list of steps you can re-run, not as one transaction.

## What a rollback does not undo

Sequence values and `AUTO_INCREMENT` counters are shared by all sessions, so they cannot be taken back. In the savepoint example the failed insert used id 10 and the next customer got 11:

```
 id |     email     
----+---------------
  9 | x@example.com
 11 | y@example.com
```

MySQL showed the same gap (9 and 11). Never build logic on ids without holes, and never use a sequence for invoice numbers that must be gapless. Anything that happens outside the database (an email sent, a call to a payment API) is also not rolled back: do those after `COMMIT`.

> **Key idea:** A transaction makes a group of changes atomic, both engines commit each lone statement automatically, and the two differ in what an error does (PostgreSQL aborts the block, MySQL keeps it) and in whether DDL can be rolled back.
