---
title: "Group roles"
order: 3
level: access-control
summary: "Manage access for many people in one place: PostgreSQL group roles with INHERIT and SET, the predefined roles, and MySQL roles with default roles."
topics: ["group roles", "INHERIT", "pg_monitor", "SET DEFAULT ROLE"]
takeaways:
  - "Grant privileges to a group role and make people members, so one `GRANT` or `REVOKE` changes access for everyone."
  - "PostgreSQL membership has two switches: `INHERIT` uses the group's privileges at once, and `SET` allows `SET ROLE` into it."
  - "`LOGIN`, `SUPERUSER`, `CREATEDB` and `CREATEROLE` are never inherited; you must `SET ROLE` to a role that has them."
  - "Grant `pg_monitor` or `pg_read_all_data` to a normal role instead of making a monitoring or reporting login a superuser."
  - "A MySQL role does nothing at login until it is a default role: use `SET DEFAULT ROLE` or `activate_all_roles_on_login`."
---

## One place to edit

Ten people who need the same read access should not hold ten copies of the same grants. Put the grants on a **group role**, make the people members, and from then on `GRANT shop_ro TO newhire` or `REVOKE shop_ro FROM leaver` is the whole job.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 240" role="img" aria-label="Two lanes show how a member reaches the privileges of a group. PostgreSQL: the login role ana is a member of the group role shop_ro, which holds SELECT on the shop tables; membership with INHERIT passes the privileges on automatically, and membership with SET lets ana run SET ROLE shop_ro. MySQL: the account ana is granted the role shop_read, which holds the SELECT grant; the role passes its privileges on only after it is made active, as a default role at login or with SET ROLE.">
    <defs><marker id="a0703-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="0" y="12">PostgreSQL</text>
    <g class="node node--proc"><rect x="0" y="28" width="170" height="40" rx="8" /><text x="85" y="48">login role ana</text></g>
    <g class="node node--call"><rect x="270" y="28" width="170" height="40" rx="8" /><text x="355" y="48">group shop_ro</text></g>
    <g class="node node--ok"><rect x="550" y="28" width="170" height="40" rx="8" /><text x="635" y="48">SELECT tables</text></g>
    <path class="edge" d="M170 48H268" marker-end="url(#a0703-arrow)" />
    <path class="edge" d="M440 48H548" marker-end="url(#a0703-arrow)" />
    <text class="edge-label" x="220" y="22">member of</text>
    <text class="edge-label" x="494" y="22">grants</text>
    <text class="edge-label" x="220" y="90">INHERIT: automatic</text>
    <text class="edge-label" x="220" y="108">SET: SET ROLE</text>
    <text class="band-label" x="0" y="148">MySQL</text>
    <g class="node node--proc"><rect x="0" y="164" width="170" height="40" rx="8" /><text x="85" y="184">account ana</text></g>
    <g class="node node--call"><rect x="270" y="164" width="170" height="40" rx="8" /><text x="355" y="184">role shop_read</text></g>
    <g class="node node--ok"><rect x="550" y="164" width="170" height="40" rx="8" /><text x="635" y="184">SELECT shop.*</text></g>
    <path class="edge" d="M170 184H268" marker-end="url(#a0703-arrow)" />
    <path class="edge" d="M440 184H548" marker-end="url(#a0703-arrow)" />
    <text class="edge-label" x="220" y="158">granted</text>
    <text class="edge-label" x="494" y="158">grants</text>
    <text class="edge-label" x="220" y="226">active only as default role or SET ROLE</text>
  </svg>
  <figcaption>The group holds the grants; whether a member can use them without asking depends on the engine's switches</figcaption>
</figure>

## PostgreSQL group roles

A group is an ordinary role, usually with `NOLOGIN`. Put the privileges on it and add members:

```
shop=# CREATE ROLE ana LOGIN PASSWORD 'ana-pw-1';
shop=# GRANT CONNECT ON DATABASE shop TO ana;
shop=# GRANT USAGE ON SCHEMA public TO shop_ro;
shop=# GRANT SELECT ON ALL TABLES IN SCHEMA public TO shop_ro;
shop=# GRANT shop_ro TO ana;
GRANT ROLE
shop=# SELECT r.rolname AS "group", m.rolname AS member, g.inherit_option AS inherit, g.set_option AS "set", g.admin_option AS admin FROM pg_auth_members g JOIN pg_roles r ON r.oid = g.roleid JOIN pg_roles m ON m.oid = g.member WHERE r.rolname = 'shop_ro';
  group  | member | inherit | set | admin 
---------+--------+---------+-----+-------
 shop_ro | ana    | t       | t   | f
```

`ana` has no table grants of her own, yet she can read, because the membership has `INHERIT` on by default. She still cannot write, because the group cannot:

```
$ psql -h 172.17.0.2 -U ana -d shop
shop=> select count(*) from orders;
 count 
-------
    14
shop=> delete from orders;
ERROR:  permission denied for table orders
```

(`CONNECT` is granted to `ana` herself, not to the group. If you grant it only to the group, a member whose `INHERIT` is off cannot even open a session.)

### INHERIT and SET

Each membership carries its own switches, set on the `GRANT`:

| Option | Meaning | Default |
|---|---|---|
| `INHERIT` | the member uses the group's privileges automatically | `TRUE` (unless the member role was created `NOINHERIT`) |
| `SET` | the member may run `SET ROLE group` and act as the group | `TRUE` |
| `ADMIN` | the member may grant and revoke this membership for others | `FALSE` |

With `INHERIT FALSE`, the member sees nothing until she switches, and when she does, she leaves her own privileges behind and takes the group's. Objects she creates then belong to the group:

```
shop=# GRANT shop_ro TO ana WITH INHERIT FALSE;
$ psql -h 172.17.0.2 -U ana -d shop
shop=> select count(*) from orders;
ERROR:  permission denied for table orders
shop=> set role shop_ro;
SET
shop=> select count(*) from orders;
 count 
-------
    14
shop=> select current_user, session_user;
 current_user | session_user 
--------------+--------------
 shop_ro      | ana
```

`current_user` is who the privileges belong to; `session_user` is who logged in, and the audit log records that one. This pattern suits administrators: a person who logs in as herself with few rights, and switches to `dba_group` only for a task. The opposite, `INHERIT TRUE, SET FALSE`, gives the privileges but forbids acting as the group, so nothing she creates can be owned by the group:

```
shop=# GRANT shop_ro TO ana WITH INHERIT TRUE, SET FALSE;
shop=> set role shop_ro;
ERROR:  permission denied to set role "shop_ro"
```

> **Note:** Attributes are not privileges. `SUPERUSER`, `CREATEDB`, `CREATEROLE` and `LOGIN` on a group are never inherited. A member gets one only by running `SET ROLE` to that group, which needs the `SET` option.

### Predefined roles

PostgreSQL ships roles for jobs that would otherwise need a superuser. You grant them like any group:

| Role | Allows | Typical member |
|---|---|---|
| `pg_monitor` | read all settings and statistics views and use the monitoring functions (it includes `pg_read_all_settings`, `pg_read_all_stats` and `pg_stat_scan_tables`) | the monitoring user |
| `pg_read_all_data` | `SELECT` on every table, view and sequence, and `USAGE` on every schema, now and later | a reporting or backup login |
| `pg_write_all_data` | `INSERT`, `UPDATE`, `DELETE` on everything | rarely, a data fixer |
| `pg_signal_backend` | cancel or terminate other sessions (not those of superusers) | the on-call engineer |
| `pg_maintain` | `VACUUM`, `ANALYZE`, `REINDEX`, `REPACK` and more on every table | a maintenance job |
| `pg_checkpoint` | run `CHECKPOINT` | a backup script |
| `pg_read_server_files`, `pg_write_server_files`, `pg_execute_server_program` | read or write files and run programs as the server's operating-system user | almost nobody: they can be turned into superuser access |

They do not override row-level security: `pg_read_all_data` still obeys the policies (see Standard set). Here is what a monitoring login can see and an ordinary one cannot:

```
shop=# CREATE ROLE shop_monitor LOGIN PASSWORD 'mon-pw-1';
shop=# GRANT pg_monitor TO shop_monitor;
shop=# GRANT CONNECT ON DATABASE shop TO shop_monitor;
$ psql -h 172.17.0.2 -U shop_monitor -d shop
shop=> show data_directory;
        data_directory         
-------------------------------
 /var/lib/postgresql/19/docker
shop=> select count(*) from orders;
ERROR:  permission denied for table orders
$ psql -h 172.17.0.2 -U ana -d shop
shop=> show data_directory;
ERROR:  permission denied to examine "data_directory"
DETAIL:  Only roles with privileges of the "pg_read_all_settings" role may examine this parameter.
```

The monitoring role reads server internals and cannot read a single shop row. That is the shape of a good monitoring account, and the Monitoring section builds on it.

## MySQL roles

A MySQL role is a named bundle of privileges, stored as an account that is locked and has no password. Create it, give it grants, then grant the role to accounts:

```
mysql> CREATE ROLE 'shop_read', 'shop_write';
mysql> GRANT SELECT ON shop.* TO 'shop_read';
mysql> GRANT INSERT, UPDATE, DELETE ON shop.* TO 'shop_write';
mysql> CREATE USER 'ana'@'172.17.0.%' IDENTIFIED BY 'Ana-pw-1-ok';
mysql> GRANT 'shop_read', 'shop_write' TO 'ana'@'172.17.0.%';
mysql> SHOW GRANTS FOR 'ana'@'172.17.0.%';
+--------------------------------------------------------------+
| Grants for ana@172.17.0.%                                    |
+--------------------------------------------------------------+
| GRANT USAGE ON *.* TO `ana`@`172.17.0.%`                     |
| GRANT `shop_read`@`%`,`shop_write`@`%` TO `ana`@`172.17.0.%` |
+--------------------------------------------------------------+
```

The roles are granted, but she cannot use them yet. By default a role is **not active** after login:

```
$ mysql -h 172.17.0.3 -u ana -p
mysql> select current_role();
+----------------+
| current_role() |
+----------------+
| NONE           |
+----------------+
mysql> select count(*) from shop.orders;
ERROR 1142 (42000): SELECT command denied to user 'ana'@'172.17.0.3' for table 'orders'
```

Three ways to switch roles on:

| Way | Effect | Use it for |
|---|---|---|
| `SET ROLE 'shop_read'` (or `SET ROLE ALL`) | this session only | people who step up for a task |
| `SET DEFAULT ROLE 'shop_read' TO 'ana'@'172.17.0.%'` | active at every login for that account | most applications and people |
| `SET PERSIST activate_all_roles_on_login = ON` | every granted role is active at every login, for every account | servers where all roles are meant to apply |

```
mysql> SET DEFAULT ROLE 'shop_read' TO 'ana'@'172.17.0.%';
$ mysql -h 172.17.0.3 -u ana -p
mysql> select current_role(); select count(*) from shop.orders;
+-----------------+
| current_role()  |
+-----------------+
| `shop_read`@`%` |
+-----------------+
+----------+
| count(*) |
+----------+
|       14 |
+----------+
mysql> set role all; select current_role();
+----------------------------------+
| current_role()                   |
+----------------------------------+
| `shop_read`@`%`,`shop_write`@`%` |
+----------------------------------+
```

`SHOW GRANTS FOR account USING role` expands a role into the privileges it brings, which is the way to review what an account can really do:

```
mysql> SHOW GRANTS FOR 'ana'@'172.17.0.%' USING 'shop_read';
+--------------------------------------------------------------+
| Grants for ana@172.17.0.%                                    |
+--------------------------------------------------------------+
| GRANT USAGE ON *.* TO `ana`@`172.17.0.%`                     |
| GRANT SELECT ON `shop`.* TO `ana`@`172.17.0.%`               |
| GRANT `shop_read`@`%`,`shop_write`@`%` TO `ana`@`172.17.0.%` |
+--------------------------------------------------------------+
```

Roles are accounts, so they sit in `mysql.user`, locked, and nobody can log in as one:

```
mysql> SELECT user, host, account_locked FROM mysql.user WHERE user IN ('shop_read', 'shop_write');
+------------+------+----------------+
| user       | host | account_locked |
+------------+------+----------------+
| shop_read  | %    | Y              |
| shop_write | %    | Y              |
+------------+------+----------------+
$ mysql -h 172.17.0.3 -u shop_read
ERROR 3118 (HY000): Access denied for user 'shop_read'@'172.17.0.3'. Account is locked.
```

The system variable `mandatory_roles` (default: empty) names roles that every account is granted without a `GRANT`, which fits a baseline such as read access to a shared schema. `DROP ROLE` removes a role and takes it away from every account that held it; `REVOKE role FROM account` takes it from one.

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| Object | a role without `LOGIN` | a role, stored as a locked account |
| Join | `GRANT group TO member [WITH INHERIT, SET, ADMIN]` | `GRANT role TO account` |
| Usable at login | yes, with `INHERIT` (the default) | no, until it is a default role or `activate_all_roles_on_login` is on |
| Switch | `SET ROLE group`, `RESET ROLE` | `SET ROLE`, `SET DEFAULT ROLE` |
| Built-in bundles | predefined `pg_*` roles | none; you define the roles (dynamic privileges are the nearest thing) |
| Review | `\drg`, `pg_auth_members` | `SHOW GRANTS ... USING`, `mysql.role_edges` |

> **Key idea:** Put privileges on a group role and people in the group. In PostgreSQL that works at login because members inherit; in MySQL it works only once the role is active, so set default roles or the person logs in with nothing.
