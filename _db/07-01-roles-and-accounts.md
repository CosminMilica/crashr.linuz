---
title: "Roles & accounts"
order: 1
level: access-control
summary: "Who can connect at all: PostgreSQL roles and their attributes, MySQL user@host accounts and how the server picks one, and how to remove either safely."
topics: ["CREATE ROLE", "CREATE USER", "user@host", "role attributes"]
takeaways:
  - "PostgreSQL has only roles: `CREATE USER` is `CREATE ROLE` with `LOGIN`, and roles are shared by every database in the cluster."
  - "`SUPERUSER`, `CREATEDB` and `CREATEROLE` are attributes of one role: group membership never passes them on."
  - "A MySQL account is `'user'@'host'` and the most specific matching row wins, so `'app'@'localhost'` can shadow `'app'@'%'`."
  - "`GRANT` does not create a MySQL account any more: run `CREATE USER` first or you get error 1410."
  - "Drop a PostgreSQL role with `REASSIGN OWNED`, then `DROP OWNED` in every database, then `DROP ROLE`."
---

## Who is connecting

Every connection to a database server is made as somebody. The server needs a name for that somebody before it can ask for a password or look up privileges. The two engines build the name differently, and the difference causes most "it works from here but not from there" tickets.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 224" role="img" aria-label="Two lanes show how a connection is mapped to an identity. PostgreSQL: the client sends the name shop_app, the server finds the role shop_app, which is shared by the whole cluster, and then reads its attributes and grants. MySQL: the client sends the name shop_app and the address 172.17.0.3, the server picks the first matching user and host row, and then reads the grants of that account.">
    <defs><marker id="a0701-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="0" y="12">PostgreSQL: the name is enough</text>
    <g class="node node--proc"><rect x="0" y="28" width="200" height="40" rx="8" /><text x="100" y="48">psql -U shop_app</text></g>
    <g class="node node--call"><rect x="260" y="28" width="200" height="40" rx="8" /><text x="360" y="48">role shop_app</text></g>
    <g class="node node--ok"><rect x="520" y="28" width="200" height="40" rx="8" /><text x="620" y="48">attributes, grants</text></g>
    <path class="edge" d="M200 48H258" marker-end="url(#a0701-arrow)" />
    <path class="edge" d="M460 48H518" marker-end="url(#a0701-arrow)" />
    <text class="edge-label" x="230" y="90">name</text>
    <text class="edge-label" x="490" y="90">cluster-wide</text>
    <text class="band-label" x="0" y="124">MySQL: the name and the client address</text>
    <g class="node node--proc"><rect x="0" y="140" width="200" height="40" rx="8" /><text x="100" y="160">shop_app, 172.17.0.3</text></g>
    <g class="node node--call"><rect x="260" y="140" width="200" height="40" rx="8" /><text x="360" y="160">first matching row</text></g>
    <g class="node node--ok"><rect x="520" y="140" width="200" height="40" rx="8" /><text x="620" y="160">grants of that row</text></g>
    <path class="edge" d="M200 160H258" marker-end="url(#a0701-arrow)" />
    <path class="edge" d="M460 160H518" marker-end="url(#a0701-arrow)" />
    <text class="edge-label" x="230" y="202">user + host</text>
    <text class="edge-label" x="490" y="202">most specific first</text>
  </svg>
  <figcaption>PostgreSQL decides who you are by name; MySQL decides by name and by where you come from</figcaption>
</figure>

The authentication step that follows (password, certificate, trust) is the next-but-one module, Authentication. Here we only create the identities.

## PostgreSQL roles

PostgreSQL knows one kind of thing: the **role**. A role can be a person, an application, a group, or all three. Roles belong to the whole cluster, not to one database, so a role created while connected to `postgres` exists in `shop` too. What a role may do depends on its **attributes** and on the privileges granted to it (next module, Grants).

```
CREATE ROLE shop_app LOGIN PASSWORD 'app-pw-1';
```

`CREATE USER` is the same command with `LOGIN` switched on by default. A role without `LOGIN` can never connect; it is meant to be a group.

| Attribute | What it allows | Default |
|---|---|---|
| `LOGIN` | connecting as this role | off for `CREATE ROLE`, on for `CREATE USER` |
| `SUPERUSER` | skips every permission check except the right to log in | off |
| `CREATEDB` | creating databases | off |
| `CREATEROLE` | creating roles, and altering or dropping the roles it administers | off |
| `REPLICATION` | starting streaming replication (see the Replication section) | off |
| `BYPASSRLS` | skipping row-level security policies | off |
| `CONNECTION LIMIT n` | at most `n` sessions at once; checked approximately, never for superusers | `-1`, no limit |
| `PASSWORD`, `VALID UNTIL` | the secret and its end date (see Passwords) | no password |

A fresh cluster has one superuser, usually named `postgres`. Make the others the smallest role that can do the job:

```
postgres=# CREATE ROLE shop_app LOGIN PASSWORD 'app-pw-1';
CREATE ROLE
postgres=# CREATE ROLE ops_admin LOGIN CREATEDB CREATEROLE CONNECTION LIMIT 5 PASSWORD 'ops-pw-1';
CREATE ROLE
postgres=# CREATE ROLE shop_ro NOLOGIN;
CREATE ROLE
postgres=# \du
                             List of roles
 Role name |                         Attributes                         
-----------+------------------------------------------------------------
 ops_admin | Create role, Create DB                                    +
           | 5 connections
 postgres  | Superuser, Create role, Create DB, Replication, Bypass RLS
 shop_app  | 
 shop_ro   | Cannot login
```

The new `shop_app` role can connect but owns nothing and has no privileges, so a first try shows each wall:

```
shop=> select current_user;
 current_user 
--------------
 shop_app
(1 row)

shop=> create role intruder;
ERROR:  permission denied to create role
DETAIL:  Only roles with the CREATEROLE attribute may create roles.
shop=> create database mine;
ERROR:  permission denied to create database
shop=> select * from customers;
ERROR:  permission denied for table customers
```

### CREATEROLE is not a small superuser

`CREATEROLE` lets a role manage the roles it created, so you can hand user management to a provisioning account without handing over the server. It has limits that the superuser does not:

```
shop=> create role contractor login;
CREATE ROLE
shop=> create role boss superuser;
ERROR:  permission denied to create role
DETAIL:  Only roles with the SUPERUSER attribute may create roles with the SUPERUSER attribute.
shop=> alter role postgres password 'x';
ERROR:  permission denied to alter role
DETAIL:  Only roles with the SUPERUSER attribute may alter roles with the SUPERUSER attribute.
shop=> alter role contractor password 'ctr-pw-1';
ALTER ROLE
```

All of that ran as `ops_admin`. When a non-superuser creates a role, the server records a membership that makes the creator the administrator of the new role, but without the privileges of that role. You can see it in the catalog:

```
postgres=# select r.rolname as role, m.rolname as member, g.admin_option as admin, g.inherit_option as inherit, g.set_option as "set" from pg_auth_members g join pg_roles r on r.oid = g.roleid join pg_roles m on m.oid = g.member where r.rolname = 'contractor';
    role    |  member   | admin | inherit | set 
------------+-----------+-------+---------+-----
 contractor | ops_admin | t     | f       | f
```

Even so, `ops_admin` can grant itself membership in `contractor` and then use what `contractor` can use. Treat `CREATEROLE` as "can become any non-superuser role it created", not as a safe, harmless right. Superusers, `REPLICATION` roles and the `BYPASSRLS` attribute stay out of its reach.

### Removing a role

A role that owns objects or holds privileges cannot be dropped, and the error names how many:

```
postgres=# DROP ROLE contractor;
ERROR:  role "contractor" cannot be dropped because some objects depend on it
DETAIL:  1 object in database shop
```

The recipe has three steps. The first two work on one database at a time, so run them in each database of the cluster where the role has anything, then drop the role once:

```
shop=# REASSIGN OWNED BY contractor TO postgres;
REASSIGN OWNED
shop=# DROP OWNED BY contractor;
DROP OWNED
postgres=# DROP ROLE contractor;
DROP ROLE
```

`REASSIGN OWNED` hands the role's objects to a successor you name. `DROP OWNED` then removes whatever is left, including the privileges the role held on other people's objects. Do them in that order, or the objects are deleted instead of kept.

## MySQL accounts

A MySQL account is a pair: a user name and the host the client comes from, written `'user'@'host'`. Two accounts with the same user name and different hosts are two separate accounts, each with its own password and privileges.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>'shop_app'</code><small>user name</small></span>
    <span class="part part--plain"><code>@</code><small></small></span>
    <span class="part part--2"><code>'172.17.0.%'</code><small>host pattern</small></span>
  </div>
  <figcaption>The two parts are quoted separately; a missing host means <code>'%'</code>, any host</figcaption>
</figure>

The host part can be a literal address or name, a pattern with `%` and `_` (the wildcard forms are deprecated but common), or an IPv4 address with a netmask such as `10.0.0.0/255.255.0.0`. Quote the user and the host separately: `'me'@'localhost'` is right, and `'me@localhost'` means a user called `me@localhost` at host `%`.

```
mysql> CREATE USER 'shop_app'@'172.17.0.%' IDENTIFIED BY 'App-pw-1-ok';
mysql> CREATE USER 'shop_app'@'localhost' IDENTIFIED BY 'Local-pw-1-ok';
mysql> SELECT user, host, plugin FROM mysql.user WHERE user NOT LIKE 'mysql.%' ORDER BY user, host;
+----------+------------+-----------------------+
| user     | host       | plugin                |
+----------+------------+-----------------------+
| root     | %          | caching_sha2_password |
| root     | localhost  | caching_sha2_password |
| shop_app | 172.17.0.% | caching_sha2_password |
| shop_app | localhost  | caching_sha2_password |
+----------+------------+-----------------------+
```

### Which row wins

When a client connects, the server sorts the account rows with the most specific host first and uses the first row whose user name and host both match. A literal IP address or host name is most specific, then patterns, and `'%'` is the least specific. Connections over the Unix socket count as coming from `localhost`.

The same name, from two places, therefore lands on two different accounts:

```
$ mysql -h 172.17.0.3 -u shop_app -p
mysql> select current_user(), user();
+---------------------+---------------------+
| current_user()      | user()              |
+---------------------+---------------------+
| shop_app@172.17.0.% | shop_app@172.17.0.3 |
+---------------------+---------------------+
```

`user()` is what the client said and where it came from; `current_user()` is the account row the server matched, and the one whose grants count. Now the socket, using the first password:

```
$ mysql -u shop_app -p
ERROR 1045 (28000): Access denied for user 'shop_app'@'localhost' (using password: YES)
```

It fails because a connection through the socket matches `'shop_app'@'localhost'`, the more specific row, and that account has the other password. The row for `172.17.0.%` is never consulted. With the second password:

```
+--------------------+--------------------+
| current_user()     | user()             |
+--------------------+--------------------+
| shop_app@localhost | shop_app@localhost |
+--------------------+--------------------+
```

This is the standard MySQL surprise: a leftover `'app'@'localhost'` account, or an anonymous account (empty user name, which matches any user), quietly captures connections that you meant for a wider one. When access is denied for an account that "should work", compare `user()` and `current_user()` and list every row for that user name.

> **Note:** The official `mysql` container image runs the server with `skip_name_resolve` on (`SELECT @@skip_name_resolve` gives `1`). Then the server never looks up host names, and only accounts written with IP addresses (or `localhost` for the socket) can match. Do the same on a real server and write addresses, not names, in the host part.

### Creating and removing

`GRANT` no longer creates accounts as a side effect. An account must exist first:

```
mysql> GRANT SELECT ON shop.* TO 'ghost'@'%';
ERROR 1410 (42000): You are not allowed to create a user with GRANT
```

The statements you will use all day:

| Task | Statement |
|---|---|
| create | `CREATE USER 'a'@'h' IDENTIFIED BY '...'`, or `CREATE USER IF NOT EXISTS` in scripts |
| change host or name | `RENAME USER 'a'@'h' TO 'a'@'h2'` |
| change attributes | `ALTER USER 'a'@'h' ...` (passwords, locking and limits are in later modules) |
| remove | `DROP USER 'a'@'h'`, which also removes the account's grants |
| inspect | `SELECT user, host, plugin, account_locked FROM mysql.user`, `SHOW CREATE USER 'a'@'h'` |

Tables belong to a database, not to the account that made them, so dropping an account never strands a table. Views, stored routines and events do remember a `DEFINER` account, and become orphans that may refuse to run once that account is gone. That is one more reason for a single migration account to create them (see Standard set).

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| Identity | role name | `'user'@'host'` |
| Scope | whole cluster | whole server |
| User vs group | the same object, `LOGIN` marks users | accounts and roles are both stored as accounts; roles are locked |
| Where it is stored | `pg_roles`, `pg_authid` | `mysql.user` |
| Who may create identities | `CREATEROLE` (limited) or superuser | the `CREATE USER` privilege |
| Drop with leftovers | `REASSIGN OWNED`, `DROP OWNED` first | `DROP USER` removes grants; tables stay |
| Limit sessions | `CONNECTION LIMIT` | `MAX_USER_CONNECTIONS` (see Standard set) |

> **Key idea:** A login is a role name in PostgreSQL and a name plus client address in MySQL. Give each application its own identity, keep `SUPERUSER` and `CREATEROLE` for a few people, and when a MySQL login behaves oddly compare `user()` with `current_user()`.
