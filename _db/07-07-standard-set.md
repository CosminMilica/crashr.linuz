---
title: "Standard set"
order: 7
level: access-control
summary: "The four identities every database should have, a migration owner, an application, a read-only user and a monitor, built in both engines, proved with real logins, plus row-level security in one page."
topics: ["least privilege", "migration user", "monitoring user", "row-level security"]
takeaways:
  - "Four logins cover most servers: a migration owner, an application, a read-only reporter and a monitor. Nothing shares a login."
  - "Only the migration role owns the tables and changes the schema, so a leaked application credential cannot drop a table."
  - "A monitor needs `pg_monitor` in PostgreSQL, or `PROCESS`, `REPLICATION CLIENT` and `performance_schema` in MySQL, no row access."
  - "Prove the set with real logins: each account tries SELECT, INSERT, CREATE and a server setting, and the result must match."
  - "Row-level security filters rows per role, but owners and superusers bypass it, and a role with no matching policy sees zero rows."
---

## One job, one identity

The earlier modules gave you the parts: identities, grants, roles, authentication, passwords and TLS. This one assembles them into the set that every `shop` deployment should start with. Four logins, each with one job:

| Identity | Does | Needs | Must not |
|---|---|---|---|
| migration (`shop_migrate`) | creates and changes tables, indexes, views, runs the schema migrations in the pipeline | owns the schema, or `CREATE`, `ALTER`, `DROP`, `INDEX` | be used by the running application |
| application (`shop_app`) | the live reads and writes | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on the shop tables | create, alter or drop anything |
| read-only (`shop_report`) | reports, analysts, BI tools, a read replica's users | `SELECT` | write, or see server internals |
| monitor (`shop_monitor`) | the metrics exporter and dashboards | server statistics and settings | read business data |

The split is the point. A SQL injection in the application can read and change rows but cannot drop a table. A report that goes wrong cannot update anything. A monitoring credential on a dashboard host cannot leak customers. And when a person leaves, you remove one named account instead of discovering a shared password.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 766 244" role="img" aria-label="A grid of what each of the four identities may do. shop_migrate can change the schema, write rows and read rows but not read server statistics. shop_app can write and read rows only. shop_report can read rows only. shop_monitor can read server statistics only.">
    <text class="band-label" x="156" y="12">change schema</text>
    <text class="band-label" x="316" y="12">write rows</text>
    <text class="band-label" x="476" y="12">read rows</text>
    <text class="band-label" x="616" y="12">read server stats</text>
    <g class="node node--proc"><rect x="0" y="26" width="146" height="40" rx="8" /><text x="73" y="46">shop_migrate</text></g>
    <g class="node node--ok"><rect x="156" y="26" width="140" height="40" rx="8" /><text x="226" y="46">yes</text></g>
    <g class="node node--ok"><rect x="306" y="26" width="140" height="40" rx="8" /><text x="376" y="46">yes</text></g>
    <g class="node node--ok"><rect x="456" y="26" width="140" height="40" rx="8" /><text x="526" y="46">yes</text></g>
    <g class="node node--muted"><rect x="606" y="26" width="158" height="40" rx="8" /><text x="685" y="46">no</text></g>
    <g class="node node--proc"><rect x="0" y="76" width="146" height="40" rx="8" /><text x="73" y="96">shop_app</text></g>
    <g class="node node--muted"><rect x="156" y="76" width="140" height="40" rx="8" /><text x="226" y="96">no</text></g>
    <g class="node node--ok"><rect x="306" y="76" width="140" height="40" rx="8" /><text x="376" y="96">yes</text></g>
    <g class="node node--ok"><rect x="456" y="76" width="140" height="40" rx="8" /><text x="526" y="96">yes</text></g>
    <g class="node node--muted"><rect x="606" y="76" width="158" height="40" rx="8" /><text x="685" y="96">no</text></g>
    <g class="node node--proc"><rect x="0" y="126" width="146" height="40" rx="8" /><text x="73" y="146">shop_report</text></g>
    <g class="node node--muted"><rect x="156" y="126" width="140" height="40" rx="8" /><text x="226" y="146">no</text></g>
    <g class="node node--muted"><rect x="306" y="126" width="140" height="40" rx="8" /><text x="376" y="146">no</text></g>
    <g class="node node--ok"><rect x="456" y="126" width="140" height="40" rx="8" /><text x="526" y="146">yes</text></g>
    <g class="node node--muted"><rect x="606" y="126" width="158" height="40" rx="8" /><text x="685" y="146">no</text></g>
    <g class="node node--proc"><rect x="0" y="176" width="146" height="40" rx="8" /><text x="73" y="196">shop_monitor</text></g>
    <g class="node node--muted"><rect x="156" y="176" width="140" height="40" rx="8" /><text x="226" y="196">no</text></g>
    <g class="node node--muted"><rect x="306" y="176" width="140" height="40" rx="8" /><text x="376" y="196">no</text></g>
    <g class="node node--muted"><rect x="456" y="176" width="140" height="40" rx="8" /><text x="526" y="196">no</text></g>
    <g class="node node--ok"><rect x="606" y="176" width="158" height="40" rx="8" /><text x="685" y="196">yes</text></g>
  </svg>
  <figcaption>The target: every identity gets one column, the migration owner gets three, and nobody gets all four</figcaption>
</figure>

## PostgreSQL

The script runs as the superuser on a cluster where `shop` exists and is owned by `postgres`. It creates the four logins, moves ownership to the migration role, closes `CONNECT` to `PUBLIC`, and sets default privileges so that tables the migration role creates tomorrow need no extra grants:

```
CREATE ROLE shop_migrate LOGIN PASSWORD 'mig-pw-1';
CREATE ROLE shop_app     LOGIN PASSWORD 'app-pw-1' CONNECTION LIMIT 50;
CREATE ROLE shop_report  LOGIN PASSWORD 'rep-pw-1' CONNECTION LIMIT 5;
CREATE ROLE shop_monitor LOGIN PASSWORD 'mon-pw-1' CONNECTION LIMIT 3;
GRANT pg_monitor TO shop_monitor;

ALTER DATABASE shop OWNER TO shop_migrate;
REVOKE ALL ON DATABASE shop FROM PUBLIC;
GRANT CONNECT ON DATABASE shop TO shop_app, shop_report, shop_monitor;

\connect shop
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO shop_migrate', t);
  END LOOP;
END $$;

GRANT USAGE ON SCHEMA public TO shop_app, shop_report;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO shop_report;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO shop_app;

ALTER DEFAULT PRIVILEGES FOR ROLE shop_migrate IN SCHEMA public GRANT SELECT ON TABLES TO shop_report;
ALTER DEFAULT PRIVILEGES FOR ROLE shop_migrate IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO shop_app;
ALTER DEFAULT PRIVILEGES FOR ROLE shop_migrate IN SCHEMA public GRANT USAGE ON SEQUENCES TO shop_app;
```

Why each choice:

- **Ownership by the migration role.** The owner of a table can drop and alter it, so the application must not be the owner. `ALTER DATABASE ... OWNER TO` also makes `shop_migrate` the owner of the `public` schema, because that schema belongs to `pg_database_owner`, and so it may create objects there. The loop moves the existing tables, because `REASSIGN OWNED BY postgres` is refused (`cannot reassign ownership of objects owned by role postgres because they are required by the database system`). Identity sequences move with their tables.
- **No `USAGE` on schema for the monitor.** `pg_monitor` reads catalogs and statistics. It never needs the shop schema.
- **`CONNECTION LIMIT`** keeps a leaked or runaway credential from using every slot. Size `shop_app` to the pool, not above `max_connections`.
- **Passwords** here are placeholders. Take real ones from your secret store, expire none of the service roles (see Passwords), and put the lines you need in `pg_hba.conf`:

```
local   all            postgres                         peer
host    shop           shop_migrate  172.17.0.0/16      scram-sha-256
host    shop           shop_app      172.17.0.0/16      scram-sha-256
host    shop           shop_report   172.17.0.0/16      scram-sha-256
host    shop,postgres  shop_monitor  172.17.0.0/16      scram-sha-256
```

(For TLS, use `hostssl` and a closing `hostnossl ... reject`, as in the TLS module. A metrics exporter connects to the `postgres` database by default, which is why the monitor has a line for it.)

## MySQL

```
CREATE USER 'shop_migrate'@'172.17.0.%' IDENTIFIED BY 'Mig-pw-1-ok';
CREATE USER 'shop_app'@'172.17.0.%'     IDENTIFIED BY 'App-pw-1-ok'  WITH MAX_USER_CONNECTIONS 50;
CREATE USER 'shop_report'@'172.17.0.%'  IDENTIFIED BY 'Rep-pw-1-ok'  WITH MAX_USER_CONNECTIONS 5;
CREATE USER 'shop_monitor'@'172.17.0.%' IDENTIFIED BY 'Mon-pw-1-ok'  WITH MAX_USER_CONNECTIONS 3;

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES, CREATE VIEW, TRIGGER
  ON shop.* TO 'shop_migrate'@'172.17.0.%';
GRANT SELECT, INSERT, UPDATE, DELETE ON shop.* TO 'shop_app'@'172.17.0.%';
GRANT SELECT ON shop.* TO 'shop_report'@'172.17.0.%';
GRANT PROCESS, REPLICATION CLIENT ON *.* TO 'shop_monitor'@'172.17.0.%';
GRANT SELECT ON performance_schema.* TO 'shop_monitor'@'172.17.0.%';
GRANT SELECT ON sys.* TO 'shop_monitor'@'172.17.0.%';
```

No default privileges are needed: a database-level grant covers the tables the migration account creates later. The migration account gets the schema privileges by name instead of `ALL`, which keeps `GRANT OPTION` and the global privileges out. Check the result:

```
mysql> SHOW GRANTS FOR 'shop_migrate'@'172.17.0.%';
+-----------------------------------------------------------------------------------------------------------------------------------------------+
| Grants for shop_migrate@172.17.0.%                                                                                                            |
+-----------------------------------------------------------------------------------------------------------------------------------------------+
| GRANT USAGE ON *.* TO `shop_migrate`@`172.17.0.%`                                                                                             |
| GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, REFERENCES, INDEX, ALTER, CREATE VIEW, TRIGGER ON `shop`.* TO `shop_migrate`@`172.17.0.%` |
+-----------------------------------------------------------------------------------------------------------------------------------------------+
mysql> SHOW GRANTS FOR 'shop_monitor'@'172.17.0.%';
+-------------------------------------------------------------------------+
| Grants for shop_monitor@172.17.0.%                                      |
+-------------------------------------------------------------------------+
| GRANT PROCESS, REPLICATION CLIENT ON *.* TO `shop_monitor`@`172.17.0.%` |
| GRANT SELECT ON `sys`.* TO `shop_monitor`@`172.17.0.%`                  |
| GRANT SELECT ON `performance_schema`.* TO `shop_monitor`@`172.17.0.%`   |
+-------------------------------------------------------------------------+
```

The monitor reads every session through `PROCESS`, reads replication state through `REPLICATION CLIENT`, and reads the instrumentation tables through `SELECT` on `performance_schema` and `sys`. The Monitoring section uses exactly this account.

## Prove it

A grant script is a claim. Test it by logging in as each identity and trying four things: read a shop table, insert a customer, create a table, and read a server-only setting (`SHOW data_directory` in PostgreSQL; a `performance_schema` query in MySQL). The result for PostgreSQL:

| Login | `SELECT` on `orders` | `INSERT` into `customers` | `CREATE TABLE` | `SHOW data_directory` |
|---|---|---|---|---|
| `shop_migrate` | yes | yes | yes | no |
| `shop_app` | yes | yes | no | no |
| `shop_report` | yes | no | no | no |
| `shop_monitor` | no | no | no | yes |

And for MySQL, with the `performance_schema` digest table in the last column:

| Login | `SELECT` on `orders` | `INSERT` into `customers` | `CREATE TABLE` | `performance_schema` |
|---|---|---|---|---|
| `shop_migrate` | yes | yes | yes | no |
| `shop_app` | yes | yes | no | no |
| `shop_report` | yes | no | no | no |
| `shop_monitor` | no | no | no | yes |

Each cell was a real connection over TCP, and "no" means the server returned an error. The same four columns are the diagram above. Keep a script like this beside your grants and run it in CI against a scratch database; a regression in the grants then fails a build, not a security review.

The monitor also sees what the others cannot: other people's statements. In PostgreSQL a plain role sees only its own query text, and `pg_monitor` sees everyone's:

```
$ psql -h 172.17.0.2 -U shop_report -d shop -Atc "select usename, left(query, 22) from pg_stat_activity where usename = 'shop_app'"
shop_app|<insufficient privileg
$ psql -h 172.17.0.2 -U shop_monitor -d shop -Atc "select usename, left(query, 22) from pg_stat_activity where usename = 'shop_app'"
shop_app|select pg_sleep(3)
```

In MySQL the same split is the `PROCESS` privilege:

```
mysql> select user, left(info, 20) as info from information_schema.processlist;      -- as shop_report
+-------------+----------------------+
| user        | info                 |
+-------------+----------------------+
| shop_report | select user, left(in |
+-------------+----------------------+
mysql> select user, left(info, 20) as info from information_schema.processlist;      -- as shop_monitor
+-----------------+----------------------+
| user            | info                 |
+-----------------+----------------------+
| event_scheduler | NULL                 |
| shop_app        | select sleep(4)      |
| shop_monitor    | select user, left(in |
+-----------------+----------------------+
mysql> select * from shop.orders;                                                      -- as shop_monitor
ERROR 1142 (42000): SELECT command denied to user 'shop_monitor'@'172.17.0.3' for table 'orders'
```

A statement text can contain customer data, so a monitor that sees every statement is powerful. That is why it is a separate identity with a connection limit, a network-restricted host and its own password.

## Audit it

Rerun these on a schedule. They find the identities that have more than the plan says:

```
postgres=# \drg
                 List of role grants
  Role name   | Member of  |   Options    | Grantor  
--------------+------------+--------------+----------
 shop_monitor | pg_monitor | INHERIT, SET | postgres
postgres=# SELECT rolname, rolsuper AS super, rolcreaterole AS createrole, rolcreatedb AS createdb, rolreplication AS repl, rolbypassrls AS bypassrls FROM pg_roles WHERE rolname !~ '^pg_' AND (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls);
 rolname  | super | createrole | createdb | repl | bypassrls 
----------+-------+------------+----------+------+-----------
 postgres | t     | t          | t        | t    | t
postgres=# SELECT rolname, rolconnlimit AS connlimit FROM pg_roles WHERE rolname LIKE 'shop\_%' ORDER BY 1;
   rolname    | connlimit 
--------------+-----------
 shop_app     |        50
 shop_migrate |        -1
 shop_monitor |         3
 shop_report  |         5
```

```
mysql> SELECT user, host, max_user_connections AS max_conn, account_locked FROM mysql.user WHERE user LIKE 'shop\_%' ORDER BY user;
+--------------+------------+----------+----------------+
| user         | host       | max_conn | account_locked |
+--------------+------------+----------+----------------+
| shop_app     | 172.17.0.% |       50 | N              |
| shop_migrate | 172.17.0.% |        0 | N              |
| shop_monitor | 172.17.0.% |        3 | N              |
| shop_report  | 172.17.0.% |        5 | N              |
+--------------+------------+----------+----------------+
mysql> SELECT user, host FROM mysql.user WHERE Super_priv = 'Y' OR Grant_priv = 'Y' OR Create_user_priv = 'Y' ORDER BY user;
+---------------+-----------+
| user          | host      |
+---------------+-----------+
| mysql.session | localhost |
| root          | %         |
| root          | localhost |
+---------------+-----------+
```

The list of powerful roles should be the one you expect. In PostgreSQL that is the superuser only; in MySQL it is `root` and the internal `mysql.session` account. The `root` row with host `%` in this list comes from the container image. On a real server, finding it means somebody still has to restrict it (see [First login]({{ site.baseurl }}{% link _db/05-07-first-login.md %})).

## Row-level security in one page

Table grants are all-or-nothing per table. **Row-level security** (RLS) in PostgreSQL filters rows per role, so one table can serve several tenants or limit a reporting role to some rows. You turn it on per table and add policies:

```
shop=# ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
shop=# CREATE POLICY report_ro_only ON customers FOR SELECT TO shop_report USING (country = 'RO');
$ psql -h 172.17.0.2 -U shop_report -d shop -c "select country, count(*) from customers group by country"
 country | count 
---------+-------
 RO      |     2
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select count(*) from customers"
 count 
-------
     0
$ psql -h 172.17.0.2 -U shop_migrate -d shop -c "select count(*) from customers"
 count 
-------
     8
```

Three rules explain the output. The reporting role sees only the rows its policy allows. The application role has table privileges but no policy, and with RLS on, no policy means no rows (default deny), which is a classic way to break an application on release day. And the table owner (and any superuser or `BYPASSRLS` role) skips the policies unless you set `ALTER TABLE ... FORCE ROW LEVEL SECURITY`. The predefined `pg_read_all_data` role does not bypass policies either. Use RLS for isolation that must hold even when application code is wrong; it is not a substitute for the grants above.

MySQL has no row-level security. The usual substitutes are a view that selects only the permitted rows plus a grant on the view and not on the table, or a column and row filter in the application layer.

## What is left for other sections

Replication needs its own account (`REPLICATION` in PostgreSQL, `REPLICATION SLAVE` in MySQL), and backups need a login that can read everything. Both are covered in the Replication and Backups sections, and both follow this module's rules: one named identity, the minimum privileges, a network-restricted host and TLS.

> **Key idea:** Build the same four identities on every database from day one, give the application no way to change the schema, give the monitor no way to read data, and write a test that logs in as each and checks the matrix. Access that is not tested drifts.
