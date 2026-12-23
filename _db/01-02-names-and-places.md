---
title: "Names & places"
order: 2
level: relational-basics
summary: "Server, database, schema and table: what each word means in PostgreSQL and in MySQL, and how to name an object."
topics: ["cluster", "database", "schema", "search_path"]
takeaways:
  - "PostgreSQL nests cluster, database, schema, table; MySQL has no layer between server and table: schema means database."
  - "A PostgreSQL connection is bound to one database; `other_db.public.t` fails with \"cross-database references are not implemented\"."
  - "In MySQL `shop.orders` works from any connection, so one query can read two databases."
  - "PostgreSQL finds unqualified names through `search_path`, which defaults to `\"$user\", public`."
  - "Roles are cluster-wide in PostgreSQL; MySQL accounts are `user@host` pairs, also server-wide."
---

## One word, two meanings

"Database" is the most confusing word in this course, because the two engines use it for different levels. Start with what runs on your machine:

- An **instance** (MySQL) or **cluster** (PostgreSQL) is one running server: one data directory, one port, one set of processes, one configuration file. In PostgreSQL "cluster" does **not** mean several machines; it means the server and everything it stores.
- Inside it live one or more **databases**.
- In PostgreSQL each database also holds **schemas**, and tables live in schemas. MySQL has no such layer.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 282" role="img" aria-label="Two columns of nested boxes. PostgreSQL: a cluster contains databases postgres and shop; the shop database contains schemas public and reporting; the public schema contains the four shop tables. MySQL: a server instance contains databases mysql and shop; the shop database directly contains the four shop tables, and the word schema is another name for database.">
    <defs><marker id="b02-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="170" y="12">PostgreSQL</text>
    <text class="edge-label" x="560" y="12">MySQL</text>
    <g class="node node--muted"><rect x="1" y="30" width="340" height="40" rx="8" /><text x="171" y="50">cluster (one server)</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="150" height="40" rx="8" /><text x="76" y="120">database shop</text></g>
    <g class="node node--muted"><rect x="191" y="100" width="150" height="40" rx="8" /><text x="266" y="120">postgres</text></g>
    <g class="node node--call"><rect x="1" y="170" width="150" height="40" rx="8" /><text x="76" y="190">schema public</text></g>
    <g class="node node--muted"><rect x="191" y="170" width="150" height="40" rx="8" /><text x="266" y="190">schema reporting</text></g>
    <g class="node node--ok"><rect x="1" y="240" width="340" height="36" rx="8" /><text x="171" y="258">customers  products  orders  ...</text></g>
    <path class="edge" d="M76 70V100" marker-end="url(#b02-head)" />
    <path class="edge" d="M76 140V170" marker-end="url(#b02-head)" />
    <path class="edge" d="M76 210V240" marker-end="url(#b02-head)" />
    <g class="node node--muted"><rect x="401" y="30" width="340" height="40" rx="8" /><text x="571" y="50">instance (one server)</text></g>
    <g class="node node--proc"><rect x="401" y="100" width="150" height="40" rx="8" /><text x="476" y="120">database shop</text></g>
    <g class="node node--muted"><rect x="591" y="100" width="150" height="40" rx="8" /><text x="666" y="120">mysql</text></g>
    <g class="node node--ok"><rect x="401" y="170" width="340" height="40" rx="8" /><text x="571" y="190">customers  products  orders  ...</text></g>
    <text class="edge-label" x="571" y="236">schema = database: no layer in between</text>
    <path class="edge" d="M476 70V100" marker-end="url(#b02-head)" />
    <path class="edge" d="M476 140V170" marker-end="url(#b02-head)" />
  </svg>
  <figcaption>Where a table lives: PostgreSQL has four levels, MySQL has three</figcaption>
</figure>

| Word | PostgreSQL | MySQL |
|---|---|---|
| server | **cluster**: data directory, port, `postgres` processes | **instance**: one `mysqld` |
| database | a separate namespace; each connection is bound to one | a namespace for tables; connections can read any database they may access |
| schema | a namespace **inside** a database (default `public`) | a synonym for database: `CREATE SCHEMA` creates a database |
| default at connect | the database with the same name as the user, unless you name one | none; run `USE shop` or pass the name |
| accounts | **roles**, shared by every database of the cluster | `'user'@'host'` accounts, shared by every database |

The practical result: in MySQL a "database per application" is the normal split and a schema is a mere word. In PostgreSQL you split applications into databases, and parts of one application into schemas.

## Naming an object

A table is reached by a **qualified name**, and each engine fills in the missing parts for you.

| You write | PostgreSQL | MySQL |
|---|---|---|
| `orders` | the first schema on `search_path` that has it | the current database (the one set by `USE` or at connect); error 1046 if none |
| `reporting.daily_orders` | schema `reporting` in the current database | database `reporting` |
| `shop.public.orders` | allowed only when `shop` is the current database | not valid |
| `shop.orders` | not valid | database `shop`, from any connection |

Look at where you are:

```
shop=# SELECT current_database(), current_schema(), current_user;
 current_database | current_schema | current_user 
------------------+----------------+--------------
 shop             | public         | postgres
(1 row)

shop=# SHOW search_path;
   search_path   
-----------------
 "$user", public
(1 row)
```

```
mysql> SELECT DATABASE(), CURRENT_USER();
+------------+----------------+
| DATABASE() | CURRENT_USER() |
+------------+----------------+
| shop       | root@localhost |
+------------+----------------+
```

`search_path` is a list of schemas searched in order. `"$user"` means "a schema named like the logged-in role, if it exists", so by default objects land in `public`. You can change it per session (`SET search_path = reporting, public`), per role or per database (`ALTER ROLE ... SET search_path`, `ALTER DATABASE ... SET search_path`).

> **Note:** Since PostgreSQL 15 an ordinary role can no longer create tables in `public`; the owner of the database can. If a restored or upgraded database behaves differently, the grant on schema `public` is where to look.

## Two databases in one query

MySQL is happy to read across databases:

```
mysql> SELECT COUNT(*) FROM shop.customers;
```

PostgreSQL refuses, because a connection sees one database only:

```
shop=# SELECT * FROM template1.public.customers;
ERROR:  cross-database references are not implemented: "template1.public.customers"
LINE 1: SELECT * FROM template1.public.customers;
                      ^
```

When PostgreSQL data lives in two databases and you need both in one query, you have three choices: move the data into one database as two schemas (usually the right answer), connect to the other database through a foreign data wrapper (`postgres_fdw`), or join in the application. This is why the PostgreSQL docs advise one database per unrelated project and schemas inside it for related parts.

## Listing what exists

| Question | PostgreSQL | MySQL |
|---|---|---|
| which databases? | `\l` or `SELECT datname FROM pg_database` | `SHOW DATABASES` |
| which schemas? | `\dn` | the same as databases |
| which tables? | `\dt` (current schema), `\dt *.*` (all) | `SHOW TABLES` (current database) |
| built-in catalog | `information_schema` plus `pg_catalog` | `information_schema` plus the `mysql`, `sys` and `performance_schema` databases |

```
shop=# CREATE SCHEMA reporting;
CREATE SCHEMA
shop=# CREATE TABLE reporting.daily_orders AS
shop-#   SELECT ordered_at::date AS day, count(*) AS orders FROM orders GROUP BY 1;
SELECT 13
shop=# \dt reporting.*
               List of tables
  Schema   |     Name     | Type  |  Owner   
-----------+--------------+-------+----------
 reporting | daily_orders | table | postgres
(1 row)
```

The databases `template0`, `template1` (PostgreSQL) and `mysql`, `sys`, `information_schema`, `performance_schema` (MySQL) belong to the server. Leave them alone: `mysql` holds the accounts and grants, and in PostgreSQL `template1` is copied into every new database.

> **Key idea:** A PostgreSQL connection lives in one database and finds tables through schemas and `search_path`; in MySQL schema and database are the same thing and any database can be named from any connection.
