---
title: "Grants"
order: 2
level: access-control
summary: "What an identity may do once connected: GRANT and REVOKE on databases, schemas, tables and sequences in PostgreSQL, privilege levels in MySQL, default privileges, and the traps in both."
topics: ["GRANT", "REVOKE", "default privileges", "SHOW GRANTS"]
takeaways:
  - "A PostgreSQL read needs three grants: `CONNECT` on the database, `USAGE` on the schema and `SELECT` on the table."
  - "`ON ALL TABLES IN SCHEMA` covers existing tables only; `ALTER DEFAULT PRIVILEGES FOR ROLE x` covers what x creates later."
  - "From PostgreSQL 15 only the database owner can create objects in `public`, but `PUBLIC` still holds `CONNECT` until you revoke it."
  - "A MySQL grant on `shop.*` covers tables created later, `ALL` never includes `GRANT OPTION`, and `TRUNCATE` needs `DROP`."
  - "`\\dp` and `\\ddp` in psql, `SHOW GRANTS FOR` in MySQL, are the way to read what is really granted."
---

## Owners and grants

Every object has an owner or a creator, and at first only that identity can use it. Access for anyone else is a **grant**. The two engines agree on the verbs (`GRANT`, `REVOKE`) and disagree on almost everything else: PostgreSQL attaches privileges to objects, MySQL stores them per account at five levels.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 252" role="img" aria-label="Two lanes show the checks a read passes. PostgreSQL: a pg_hba rule must match, then CONNECT on the database, then USAGE on the schema, then SELECT on the table, and every check must pass. MySQL: SELECT may come from a global grant, or a database grant, or a table grant, or a column grant, and one level that grants it is enough.">
    <defs><marker id="a0702-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="0" y="12">PostgreSQL: every check must pass</text>
    <g class="node node--muted"><rect x="0" y="28" width="150" height="40" rx="8" /><text x="75" y="48">pg_hba rule</text></g>
    <g class="node node--proc"><rect x="190" y="28" width="150" height="40" rx="8" /><text x="265" y="48">CONNECT db</text></g>
    <g class="node node--proc"><rect x="380" y="28" width="150" height="40" rx="8" /><text x="455" y="48">USAGE schema</text></g>
    <g class="node node--ok"><rect x="570" y="28" width="150" height="40" rx="8" /><text x="645" y="48">SELECT table</text></g>
    <path class="edge" d="M150 48H188" marker-end="url(#a0702-arrow)" />
    <path class="edge" d="M340 48H378" marker-end="url(#a0702-arrow)" />
    <path class="edge" d="M530 48H568" marker-end="url(#a0702-arrow)" />
    <text class="edge-label" x="170" y="88">and</text>
    <text class="edge-label" x="360" y="88">and</text>
    <text class="edge-label" x="550" y="88">and</text>
    <text class="band-label" x="0" y="124">MySQL: one level is enough</text>
    <g class="node node--muted"><rect x="0" y="140" width="150" height="40" rx="8" /><text x="75" y="160">global *.*</text></g>
    <g class="node node--proc"><rect x="190" y="140" width="150" height="40" rx="8" /><text x="265" y="160">db shop.*</text></g>
    <g class="node node--proc"><rect x="380" y="140" width="150" height="40" rx="8" /><text x="455" y="160">table orders</text></g>
    <g class="node node--proc"><rect x="570" y="140" width="150" height="40" rx="8" /><text x="645" y="160">column id</text></g>
    <path class="edge" d="M150 160H188" marker-end="url(#a0702-arrow)" />
    <path class="edge" d="M340 160H378" marker-end="url(#a0702-arrow)" />
    <path class="edge" d="M530 160H568" marker-end="url(#a0702-arrow)" />
    <text class="edge-label" x="170" y="200">or</text>
    <text class="edge-label" x="360" y="200">or</text>
    <text class="edge-label" x="550" y="200">or</text>
    <text class="edge-label" x="360" y="232">a SELECT granted at any of these levels lets the query run</text>
  </svg>
  <figcaption>PostgreSQL asks every layer in turn; MySQL looks for the first level that says yes</figcaption>
</figure>

The `pg_hba` rule is the subject of the Authentication module. The rest of this one is the grants.

## PostgreSQL privileges

The privileges depend on the kind of object:

| Object | Privileges you will use | Shown by `\dp` as |
|---|---|---|
| database | `CONNECT`, `CREATE` (new schemas), `TEMPORARY` | `c`, `C`, `T` |
| schema | `USAGE` (look objects up), `CREATE` (make objects) | `U`, `C` |
| table, view | `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`, `MAINTAIN` | `r`, `a`, `w`, `d`, `D`, `x`, `t`, `m` |
| sequence | `USAGE` (`nextval`), `SELECT` (`currval`), `UPDATE` | `U`, `r`, `w` |
| function | `EXECUTE` | `X` |

`GRANT priv ON object TO role` adds, `REVOKE priv ON object FROM role` removes, and the special name `PUBLIC` means every role. `ALL` means every privilege that fits the object. The owner may revoke their own privileges but can always grant them back. Only the owner, or someone with the grant option, can hand out privileges on an object.

### What a new database already allows

A new login role can do more than nothing. Ask the server what `shop_app` can do before any grant:

```
shop=# SELECT has_database_privilege('shop_app', 'shop', 'CONNECT') AS connect,
shop-#        has_schema_privilege('shop_app', 'public', 'USAGE') AS usage,
shop-#        has_schema_privilege('shop_app', 'public', 'CREATE') AS create_in_public,
shop-#        has_table_privilege('shop_app', 'customers', 'SELECT') AS select_customers;
 connect | usage | create_in_public | select_customers 
---------+-------+------------------+------------------
 t       | t     | f                | f
```

Every role may connect (`PUBLIC` holds `CONNECT` and `TEMPORARY` on every new database), and may look inside schema `public`. Nobody but the owner may create tables there, and no table is readable. The `public` schema is owned by the special role `pg_database_owner`, which always means whoever owns the current database:

```
shop=# \dn+ public
                                       List of schemas
  Name  |       Owner       |           Access privileges            |      Description       
--------+-------------------+----------------------------------------+------------------------
 public | pg_database_owner | pg_database_owner=UC/pg_database_owner+| standard public schema
        |                   | =U/pg_database_owner                   | 
```

Reading it: the owner has `U` and `C`; the empty name before `=` is `PUBLIC`, which has only `U`. That is the default from PostgreSQL 15. A database that was upgraded from an older version may still let everybody create in `public`. Close it with `REVOKE CREATE ON SCHEMA public FROM PUBLIC`.

### Giving an application its access

An application needs `CONNECT`, `USAGE` and the table privileges, and nothing else. The default `CONNECT` for `PUBLIC` is the part you take back, so that only the roles you name can even open a session:

```
shop=# GRANT USAGE ON SCHEMA public TO shop_app;
GRANT
shop=# GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shop_app;
GRANT
shop=# \dp customers
                                   Access privileges
 Schema |   Name    | Type  |     Access privileges      | Column privileges | Policies 
--------+-----------+-------+----------------------------+-------------------+----------
 public | customers | table | postgres=arwdDxtm/postgres+|                   | 
        |           |       | shop_app=arwd/postgres     |                   | 
shop=# REVOKE ALL ON DATABASE shop FROM PUBLIC;
REVOKE
shop=# GRANT CONNECT ON DATABASE shop TO shop_app;
GRANT
```

An entry reads `grantee=privileges/grantor`. The letters `arwd` are `INSERT`, `SELECT`, `UPDATE` and `DELETE`, so the app has what you gave it and the owner `postgres` has `arwdDxtm`, everything. Now the application role can work in its data and nowhere else:

```
$ psql -h 172.17.0.2 -U shop_app -d shop
shop=> insert into customers (email, name, country) values ('zed@example.com', 'Zed', 'RO') returning id;
 id 
----
  9
shop=> create table scratch (x int);
ERROR:  permission denied for schema public
shop=> truncate customers;
ERROR:  permission denied for table customers
shop=> drop table customers;
ERROR:  must be owner of table customers
```

Another role that was never named now fails at the first step, before any table is looked at:

```
$ psql -h 172.17.0.2 -U ops_admin -d shop
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  permission denied for database "shop"
DETAIL:  User does not have CONNECT privilege.
```

### Tables that do not exist yet

`ALL TABLES IN SCHEMA` is a shortcut for "every table that is there now". The migration role in the standard set (Standard set) creates new tables all the time, and a table made after your `GRANT` has no grants for the app:

```
$ psql -h 172.17.0.2 -U shop_migrate -d shop
shop=> create table coupons (id bigint generated always as identity primary key, code text not null unique);
CREATE TABLE
$ psql -h 172.17.0.2 -U shop_app -d shop
shop=> insert into coupons (code) values ('SPRING');
ERROR:  permission denied for table coupons
```

The fix that survives is a **default privilege**: a standing rule saying "whatever role X creates in this schema, give these privileges to Y". Run it as a superuser and name the creating role:

```
shop=# ALTER DEFAULT PRIVILEGES FOR ROLE shop_migrate IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO shop_app;
ALTER DEFAULT PRIVILEGES
shop=# ALTER DEFAULT PRIVILEGES FOR ROLE shop_migrate IN SCHEMA public GRANT USAGE ON SEQUENCES TO shop_app;
ALTER DEFAULT PRIVILEGES
shop=# \ddp
                   Default access privileges
    Owner     | Schema |   Type   |     Access privileges      
--------------+--------+----------+----------------------------
 shop_migrate | public | sequence | shop_app=U/shop_migrate
 shop_migrate | public | table    | shop_app=arwd/shop_migrate
```

Two details matter. The rule applies only to objects created from now on, so `coupons` still needs a one-off grant. And it applies to objects created by the role named in `FOR ROLE` (without that clause, the role that runs the command), so tables created by anybody else are not covered.

A table with a `serial` column also owns a sequence, and an insert needs `USAGE` on that sequence. Identity columns (`GENERATED ... AS IDENTITY`, which the `shop` schema uses) do not need any separate grant. Here `banners` (identity) and `notes` (serial) were created by `shop_migrate` after the rule, and `tickets` (serial) before it:

```
shop=> insert into banners (title) values ('hello') returning id;   -- identity column
 id 
----
  1
shop=> insert into tickets (note) values ('x');                     -- serial column, made before the rule
ERROR:  permission denied for table tickets
```

The old `tickets` table needs two one-off grants: the table privileges and `GRANT USAGE ON SEQUENCE tickets_id_seq`. A table created after the rule, such as `notes`, gets both from the rule, and `insert into notes (body) values ('hi')` works at once.

## MySQL privileges

MySQL stores privileges per account and checks them at five levels. The server looks for the first level that allows the statement.

| Level | Written as | Typical use |
|---|---|---|
| global | `ON *.*` | administration: `PROCESS`, `REPLICATION CLIENT`, `CREATE USER` |
| database | `ON shop.*` | an application's rights to its own data |
| table | `ON shop.orders` | one table |
| column | `GRANT SELECT (id, name) ON shop.customers` | hide a sensitive column |
| routine | `ON PROCEDURE shop.p` | execute a stored routine |

```
mysql> SHOW GRANTS FOR 'shop_app'@'172.17.0.%';
+-----------------------------------------------+
| Grants for shop_app@172.17.0.%                |
+-----------------------------------------------+
| GRANT USAGE ON *.* TO `shop_app`@`172.17.0.%` |
+-----------------------------------------------+
mysql> GRANT SELECT, INSERT, UPDATE, DELETE ON shop.* TO 'shop_app'@'172.17.0.%';
mysql> SHOW GRANTS FOR 'shop_app'@'172.17.0.%';
+-----------------------------------------------------------------------------+
| Grants for shop_app@172.17.0.%                                              |
+-----------------------------------------------------------------------------+
| GRANT USAGE ON *.* TO `shop_app`@`172.17.0.%`                               |
| GRANT SELECT, INSERT, UPDATE, DELETE ON `shop`.* TO `shop_app`@`172.17.0.%` |
+-----------------------------------------------------------------------------+
```

`USAGE` means "no privileges": a new account has only the right to connect. The database-level grant covers every table in `shop`, including tables created later, so MySQL needs no default privileges. The cost is that you cannot say "future tables only": a database grant is all or nothing for its database.

```
$ mysql -h 172.17.0.3 -u shop_app -p
mysql> show databases;
+--------------------+
| Database           |
+--------------------+
| information_schema |
| performance_schema |
| shop               |
+--------------------+
mysql> create table scratch (x int);
ERROR 1142 (42000): CREATE command denied to user 'shop_app'@'172.17.0.3' for table 'scratch'
mysql> truncate customers;
ERROR 1142 (42000): DROP command denied to user 'shop_app'@'172.17.0.3' for table 'customers'
mysql> select * from mysql.user;
ERROR 1142 (42000): SELECT command denied to user 'shop_app'@'172.17.0.3' for table 'user'
```

`SHOW DATABASES` lists only what the account can touch, and `TRUNCATE` is checked as `DROP`: a table-emptying privilege is a destructive one in MySQL, where PostgreSQL has a separate `TRUNCATE`. A column grant is the smallest unit, and `*` stops working once a column is withheld:

```
mysql> GRANT SELECT (id, name, country) ON shop.customers TO 'support'@'172.17.0.%';
mysql> SHOW GRANTS FOR 'support'@'172.17.0.%';
+----------------------------------------------------------------------------------------+
| Grants for support@172.17.0.%                                                          |
+----------------------------------------------------------------------------------------+
| GRANT USAGE ON *.* TO `support`@`172.17.0.%`                                           |
| GRANT SELECT (`country`, `id`, `name`) ON `shop`.`customers` TO `support`@`172.17.0.%` |
+----------------------------------------------------------------------------------------+
mysql> select id, name from customers limit 2;
+----+----------+
| id | name     |
+----+----------+
|  1 | Ana Pop  |
|  2 | Ben Hart |
+----+----------+
mysql> select email from customers limit 1;
ERROR 1143 (42000): SELECT command denied to user 'support'@'172.17.0.3' for column 'email' in table 'customers'
```

Revoking works the same way and takes effect for new statements at once:

```
mysql> REVOKE DELETE ON shop.* FROM 'shop_app'@'172.17.0.%';
mysql> delete from customers where id = 0;
ERROR 1142 (42000): DELETE command denied to user 'shop_app'@'172.17.0.3' for table 'customers'
```

### Static and dynamic privileges

The classic privileges (`SELECT`, `CREATE`, `PROCESS`, `SUPER` and the like) are built in. Newer, finer ones are **dynamic**: `BACKUP_ADMIN`, `CONNECTION_ADMIN`, `SYSTEM_VARIABLES_ADMIN` and so on, granted only at the global level (`ON *.*`). Prefer the dynamic privilege over `SUPER` where one fits, because it grants one power instead of everything. For application accounts the list is short:

| Privilege | Gives | Hand it to |
|---|---|---|
| `SELECT`, `INSERT`, `UPDATE`, `DELETE` | read and write rows | the application |
| `CREATE`, `ALTER`, `DROP`, `INDEX`, `REFERENCES` | change the schema (`DROP` also allows `TRUNCATE`) | the migration account only |
| `PROCESS` | see every session's statements | monitoring |
| `REPLICATION CLIENT`, `REPLICATION SLAVE` | read replication status, act as a replica | monitoring, replicas |
| `GRANT OPTION` | pass on privileges you hold | nobody ordinary |
| `ALL [PRIVILEGES]` | everything at that level, except `GRANT OPTION` | avoid below the global level |

> **Note:** `GRANT ALL ON *.*` makes the account a second `root`. A phrase such as `ALL PRIVILEGES` in a deploy script is the quickest way to learn, later, that an application could drop its own database.

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| Where grants live | on the object (`relacl` in the catalog) | per account (`mysql.user`, `mysql.db` ...) |
| Levels | database, schema, table, column, sequence, function ... | global, database, table, column, routine |
| Everyone can... | connect, and look into `public` | nothing (`USAGE` only) |
| Future tables | `ALTER DEFAULT PRIVILEGES FOR ROLE x` | automatic with a database-level grant |
| Empty a table | separate `TRUNCATE` privilege | needs `DROP` |
| Read it back | `\dp`, `\ddp`, `has_table_privilege()` | `SHOW GRANTS FOR`, `information_schema` |

> **Key idea:** PostgreSQL grants are a chain of doors (connect, schema, table), and the doors you forget are the open ones on `PUBLIC` and the ones that do not cover tomorrow's tables. MySQL grants are lists per account, so keep each account's list as short as its job.
