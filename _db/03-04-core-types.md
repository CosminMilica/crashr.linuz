---
title: "Core types"
order: 4
level: changing-data
summary: "The column types that matter in practice: integer sizes and running out of ids, exact decimals for money, text lengths, booleans and UUIDs, with the strict versus forgiving behavior of each engine."
topics: ["integer", "numeric", "varchar", "uuid", "sql_mode"]
takeaways:
  - "Use `bigint` for ids: a 4-byte `integer` stops at 2,147,483,647 and the next insert fails."
  - "Money is `numeric(10,2)` or `DECIMAL(10,2)`; floats cannot hold 0.1 exactly and `0.1 + 0.2 = 0.3` is false."
  - "In PostgreSQL `text`, `varchar(n)` and `char(n)` perform the same; use `text` and add a `CHECK` if you need a limit."
  - "MySQL only rejects bad values in strict `sql_mode`; with an empty mode it truncates and prints a warning."
  - "A random UUID key scatters inserts; PostgreSQL `uuidv7()` and MySQL `UUID_TO_BIN(UUID(), 1)` keep time order."
---

## Picking a type

A column type is a promise about what the column holds, how many bytes it takes and which values the engine refuses. Most choices are easy, and the four mistakes that cause incidents are the id that is too small, the money that drifts, the string that is silently cut and the key that is random. Timestamps and JSON have their own module. The same data, in each engine:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 284" role="img" aria-label="Type picker. Ids and counts use bigint in PostgreSQL and BIGINT UNSIGNED in MySQL. Exact money uses numeric(10,2) and DECIMAL(10,2). Text uses text and VARCHAR(n) or TEXT. Yes or no uses boolean and BOOLEAN. A random unique id uses uuid and BINARY(16).">
    <defs><marker id="b0304-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="120" y="14">PostgreSQL</text>
    <text class="edge-label" x="381" y="14">you store</text>
    <text class="edge-label" x="642" y="14">MySQL</text>
    <path class="edge" d="M278 50H240" marker-end="url(#b0304-head)" /><path class="edge" d="M484 50H522" marker-end="url(#b0304-head)" />
    <path class="edge" d="M278 100H240" marker-end="url(#b0304-head)" /><path class="edge" d="M484 100H522" marker-end="url(#b0304-head)" />
    <path class="edge" d="M278 150H240" marker-end="url(#b0304-head)" /><path class="edge" d="M484 150H522" marker-end="url(#b0304-head)" />
    <path class="edge" d="M278 200H240" marker-end="url(#b0304-head)" /><path class="edge" d="M484 200H522" marker-end="url(#b0304-head)" />
    <path class="edge" d="M278 250H240" marker-end="url(#b0304-head)" /><path class="edge" d="M484 250H522" marker-end="url(#b0304-head)" />
    <g class="node node--ok"><rect x="2" y="32" width="236" height="36" rx="8" /><text x="120" y="50">bigint</text></g>
    <g class="node node--proc"><rect x="278" y="32" width="206" height="36" rx="8" /><text x="381" y="50">ids and counts</text></g>
    <g class="node node--ok"><rect x="524" y="32" width="236" height="36" rx="8" /><text x="642" y="50">BIGINT UNSIGNED</text></g>
    <g class="node node--ok"><rect x="2" y="82" width="236" height="36" rx="8" /><text x="120" y="100">numeric(10,2)</text></g>
    <g class="node node--proc"><rect x="278" y="82" width="206" height="36" rx="8" /><text x="381" y="100">money, exact</text></g>
    <g class="node node--ok"><rect x="524" y="82" width="236" height="36" rx="8" /><text x="642" y="100">DECIMAL(10,2)</text></g>
    <g class="node node--ok"><rect x="2" y="132" width="236" height="36" rx="8" /><text x="120" y="150">text</text></g>
    <g class="node node--proc"><rect x="278" y="132" width="206" height="36" rx="8" /><text x="381" y="150">text</text></g>
    <g class="node node--ok"><rect x="524" y="132" width="236" height="36" rx="8" /><text x="642" y="150">VARCHAR(n) or TEXT</text></g>
    <g class="node node--ok"><rect x="2" y="182" width="236" height="36" rx="8" /><text x="120" y="200">boolean</text></g>
    <g class="node node--proc"><rect x="278" y="182" width="206" height="36" rx="8" /><text x="381" y="200">yes or no</text></g>
    <g class="node node--ok"><rect x="524" y="182" width="236" height="36" rx="8" /><text x="642" y="200">BOOLEAN</text></g>
    <g class="node node--ok"><rect x="2" y="232" width="236" height="36" rx="8" /><text x="120" y="250">uuid</text></g>
    <g class="node node--proc"><rect x="278" y="232" width="206" height="36" rx="8" /><text x="381" y="250">random unique id</text></g>
    <g class="node node--ok"><rect x="524" y="232" width="236" height="36" rx="8" /><text x="642" y="250">BINARY(16)</text></g>
  </svg>
  <figcaption>Safe defaults for the five things you store most often, in each engine</figcaption>
</figure>

## Integers: size the id for its lifetime

| Size | PostgreSQL | MySQL | Signed range |
|---|---|---|---|
| 1 byte | none | `TINYINT` | -128 to 127 (unsigned 0 to 255) |
| 2 bytes | `smallint` | `SMALLINT` | -32,768 to 32,767 (unsigned 0 to 65,535) |
| 3 bytes | none | `MEDIUMINT` | -8,388,608 to 8,388,607 (unsigned 0 to 16,777,215) |
| 4 bytes | `integer` | `INT` | -2,147,483,648 to 2,147,483,647 (unsigned 0 to 4,294,967,295) |
| 8 bytes | `bigint` | `BIGINT` | about -9.2 x 10^18 to 9.2 x 10^18 (unsigned up to 2^64 - 1) |

PostgreSQL has no unsigned types; MySQL has them, and the shop scripts use `BIGINT UNSIGNED` for ids. The size is easy to get wrong and expensive to fix. A table that adds 1,000 rows a second runs out of a signed 4-byte key in about 25 days of continuous inserts, and the first symptom is a production error, not a warning:

```
shop=# INSERT INTO small_id (v) VALUES ('one too many');
ERROR:  nextval: reached maximum value of sequence "small_id_id_seq" (2147483647)

mysql> INSERT INTO small_id (v) VALUES ('one too many');
ERROR 1062 (23000): Duplicate entry '2147483647' for key 'small_id.PRIMARY'
```

(`small_id` is a scratch table whose counter was set to the last value.) Changing the column to `bigint` later rewrites the whole table and every table that references it. Use `bigint` for every surrogate id from the start; the 4 extra bytes cost almost nothing. A small `integer` is fine for a quantity or a year.

Overflow in a value you insert is an error in PostgreSQL (`ERROR: integer out of range`, `smallint out of range`) and in MySQL strict mode (`ERROR 1264 (22003): Out of range value for column`).

## Exact and approximate numbers

`float` and `double` are binary fractions, so many decimal values, such as 0.1, have no exact representation, and errors add up. `numeric` (PostgreSQL) and `DECIMAL` (MySQL) store decimal digits exactly. Use them for money, rates and anything that must add up to the cent:

```
shop=# SELECT 0.1::float8 + 0.2::float8 = 0.3::float8 AS float_equal,
shop-#        0.1::numeric + 0.2::numeric = 0.3::numeric AS numeric_equal;
 float_equal | numeric_equal 
-------------+---------------
 f           | t
(1 row)

shop=# SELECT sum(x::float4) AS float4_sum, sum(x::numeric) AS numeric_sum
shop-# FROM generate_series(1,1000000) g, (VALUES ('0.1')) v(x);
 float4_sum | numeric_sum 
------------+-------------
  100958.34 |    100000.0
(1 row)
```

Adding one million times 0.1 as a 4-byte float gives 100958.34, not 100000. In MySQL, `SELECT 0.1e0 + 0.2e0 = 0.3e0` is 0 and `SELECT 0.1 + 0.2 = 0.3` is 1, because a plain decimal literal is exact and an `e` literal is a float.

`numeric(10,2)` means 10 digits in all, 2 after the point: values up to 99,999,999.99. A value that does not fit is refused, not cut:

```
shop=# SELECT 999.999::numeric(5,2);
ERROR:  numeric field overflow
DETAIL:  A field with precision 5, scale 2 must round to an absolute value less than 10^3.

mysql> INSERT INTO d VALUES (999.999);
ERROR 1264 (22003): Out of range value for column 'x' at row 1
```

Extra digits after the point are rounded to the scale (123.456 into `numeric(5,2)` is 123.46). Keep the currency in a separate column (`char(3)`) if you ever store more than one, and store a price per order line, as the shop does with `unit_price`. PostgreSQL also has a `money` type; most schemas use `numeric` instead because `money` follows a locale setting.

## Text

| | PostgreSQL | MySQL |
|---|---|---|
| Any length | `text`, up to about 1 GB per value | `TEXT` (65,535 bytes), `MEDIUMTEXT` (16 MB), `LONGTEXT` (4 GB) |
| With a limit | `varchar(n)`, n in characters | `VARCHAR(n)`, n in characters, required |
| Fixed, space padded | `char(n)` | `CHAR(n)` |
| Value too long | error | error in strict mode |

In PostgreSQL, `text`, `varchar(n)` and `char(n)` perform the same, and `char(n)` is usually the slowest because of its padding. Use `text`; if the business needs a limit, say so with `varchar(n)` or a `CHECK (length(x) <= n)`. In MySQL, a `VARCHAR` needs a length, all columns of a row share a 65,535-byte limit, and a very long text is better in a `TEXT` column. Do not make every string `VARCHAR(255)` out of habit; pick a length that means something, and note that `utf8mb4` uses up to 4 bytes per character.

Both engines refuse a value that is too long:

```
shop=# CREATE TEMP TABLE t (a varchar(3), b text);
CREATE TABLE
shop=# INSERT INTO t VALUES ('abcd', 'x');
ERROR:  value too long for type character varying(3)

mysql> CREATE TEMPORARY TABLE t (a varchar(3), d int);
mysql> INSERT INTO t (a) VALUES ('abcd');
ERROR 1406 (22001): Data too long for column 'a' at row 1
```

## Strict mode in MySQL

The MySQL error above exists only in strict mode, which 8.4 enables by default through `sql_mode` (the default value includes `STRICT_TRANS_TABLES`). With an empty `sql_mode`, the same statements store a damaged value and print a warning that no application reads:

```
mysql> SET sql_mode = '';
mysql> INSERT INTO t VALUES ('abcd', 2147483648);
Query OK, 1 row affected, 2 warnings (0.00 sec)

mysql> SHOW WARNINGS;
+---------+------+--------------------------------------------+
| Level   | Code | Message                                    |
+---------+------+--------------------------------------------+
| Warning | 1265 | Data truncated for column 'a' at row 1     |
| Warning | 1264 | Out of range value for column 'd' at row 1 |
+---------+------+--------------------------------------------+

mysql> SELECT * FROM t;
+------+------------+
| a    | d          |
+------+------------+
| abc  | 2147483647 |
+------+------------+
```

The text was cut to `abc` and the number was clamped to the maximum. Check `SELECT @@sql_mode` on every MySQL server you take over, and keep strict mode on. PostgreSQL has no such switch: it is always strict.

## Booleans and enumerations

PostgreSQL `boolean` is a real type that accepts `true`, `false`, `t`, `f`, `yes`, `no`, `1` and `0` (as text) and refuses anything else (`invalid input syntax for type boolean: "maybe"`). MySQL `BOOLEAN` is only another name for `TINYINT(1)`: inserting 5, -3 and `TRUE` into such a column stores 5, -3 and 1. `TRUE` and `FALSE` are the numbers 1 and 0.

For a column with a few allowed values, the shop uses `text` and a `CHECK (status IN (...))`, which is portable and easy to extend with `ALTER TABLE` (see the Constraints module). MySQL also has `ENUM('new','paid',...)`, and PostgreSQL has `CREATE TYPE ... AS ENUM`. Both store the list in the table or type definition, so adding a value is a schema change.

## UUIDs

A UUID is a 128-bit identifier that any server can generate without asking a central counter, which suits ids created by applications or several databases.

| | PostgreSQL | MySQL |
|---|---|---|
| Type | `uuid`, 16 bytes | `BINARY(16)`, or `CHAR(36)` at 36 bytes and slower |
| Random (v4) | `gen_random_uuid()` | `UUID()` is time-based, not random |
| Time-ordered (v7) | `uuidv7()` | `UUID_TO_BIN(UUID(), 1)` |

```
shop=# CREATE TEMP TABLE t (id uuid PRIMARY KEY DEFAULT uuidv7(), n int);
shop=# INSERT INTO t (n) VALUES (1), (2) RETURNING id;
                  id                  
--------------------------------------
 01a2a2c7-d5d9-75c8-a93d-4db4a28d04bd
 01a2a2c7-d5d9-776a-9d77-fac9960962ec
(2 rows)

mysql> CREATE TABLE ids (id BINARY(16) PRIMARY KEY DEFAULT (UUID_TO_BIN(UUID(), 1)), n int);
mysql> INSERT INTO ids (n) VALUES (1), (2);
mysql> SELECT BIN_TO_UUID(id, 1) AS id, n FROM ids ORDER BY id;
+--------------------------------------+------+
| id                                   | n    |
+--------------------------------------+------+
| b19a858f-fec8-11f1-9b86-8e0176f1bf42 |    1 |
| b19a869b-fec8-11f1-9b86-8e0176f1bf42 |    2 |
+--------------------------------------+------+
```

The `uuidv7()` values start with the same digits because they begin with a timestamp, so new keys land next to the previous ones in the index. A fully random key lands anywhere, which spreads writes over the whole index and (in MySQL, where rows live in the primary key) over the whole table. The Indexes section explains the cost. The `1` flag in `UUID_TO_BIN` and `BIN_TO_UUID` moves the time part to the front for the same reason. A UUID needs 16 bytes against 8 for a `bigint`, and every secondary index in MySQL repeats the primary key, so use a `bigint` unless you need ids created outside the database.

> **Note:** `integer` for a counter, `numeric` for money, `text` for names, `boolean` for flags and `bigint` for ids answer most schema reviews. When a type seems unusual in a review, ask what happens at its limit.

> **Key idea:** Pick the type for its limit: `bigint` for ids, `numeric`/`DECIMAL` for money, `text` or a meaningful `VARCHAR(n)` for strings, a time-ordered UUID if the key is a UUID, and keep MySQL in strict `sql_mode` so that a bad value is an error and not a warning.
