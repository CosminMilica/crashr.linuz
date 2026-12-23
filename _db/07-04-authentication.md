---
title: "Authentication"
order: 4
level: access-control
summary: "How a server decides whether to let a connection in: the pg_hba.conf rules and methods, the three error messages that tell them apart, and MySQL's authentication plugins."
topics: ["pg_hba.conf", "scram-sha-256", "caching_sha2_password", "pg_hba_file_rules"]
takeaways:
  - "`pg_hba.conf` is read top to bottom and the first line that matches decides, so put narrow lines first and `reject` last."
  - "`no pg_hba.conf entry`: nothing matched. `rejects connection`: a `reject` did. `password authentication failed`: bad password."
  - "A `pg_hba.conf` with a syntax error is not reloaded and the old rules stay; `pg_hba_file_rules` shows the file and its errors."
  - "A role with an old MD5 password fails on a `scram-sha-256` line until you set its password again."
  - "MySQL 8.4 uses `caching_sha2_password`: the first login without TLS needs an RSA exchange, and `mysql_native_password` is off."
---

## Two questions at the door

A server asks two things of a new connection: **may this client even try**, and **can it prove who it is**. PostgreSQL keeps both answers in one file, `pg_hba.conf` ("host-based authentication"). MySQL keeps the first in the account's host part (see Roles & accounts) and the second in a plugin chosen per account. The Installing section's [First login]({{ site.baseurl }}{% link _db/05-07-first-login.md %}) lesson showed how to replace `trust` with a password method; this module explains the file and the rules around it.

## The pg_hba.conf file

Each line is a rule with the same fields:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>host</code><small>connection type</small></span>
    <span class="part part--2"><code>shop</code><small>database</small></span>
    <span class="part part--3"><code>shop_app</code><small>role</small></span>
    <span class="part part--4"><code>172.17.0.0/16</code><small>client address</small></span>
    <span class="part part--1"><code>scram-sha-256</code><small>method</small></span>
  </div>
  <figcaption>A <code>local</code> line has no address field, because Unix-socket clients have none</figcaption>
</figure>

| Field | Values you will use |
|---|---|
| type | `local` (Unix socket), `host` (any TCP, with or without TLS), `hostssl` (TCP with TLS only), `hostnossl`; `hostgssenc` and `hostnogssenc` are the same idea for GSSAPI encryption |
| database | `all`, a name or a comma list, `sameuser`, `replication` (physical replication), `@file`, or a regular expression starting with `/` |
| role | `all`, a name, `+group` (members of a group role), or a regular expression starting with `/` |
| address | `10.0.0.0/8` style CIDR, `all`, `samehost`, `samenet`, or a host name (checked by reverse and forward lookup, so slow and fragile; prefer addresses) |
| method | the next table |

| Method | What it does | Use it for |
|---|---|---|
| `scram-sha-256` | password with a salted challenge, never sent in clear text | every password login |
| `peer` | takes the operating-system user name from the socket (`local` lines only) | the `postgres` administrator on the server itself |
| `cert` | the client TLS certificate is the credential | machine-to-machine, with `hostssl` |
| `reject` | refuse at once | exceptions and the last line |
| `trust` | accept anyone who reaches this line | never on a network line; at most a throwaway container |
| `md5` | older challenge, deprecated; if the stored password is SCRAM it switches to SCRAM | only during a migration |
| `password` | sends the password in clear text | only inside a TLS connection, and even then `scram-sha-256` is better |
| `ldap`, `gss`, `pam`, `oauth` | hand the decision to an external system | central identity; the details belong to that system |

The file shipped inside the official `postgres` image shows why the container is not a model for a real server: trust for every local and loopback connection, and one catch-all password line at the end.

```
local   all             all                                     trust
host    all             all             127.0.0.1/32            trust
host    all             all             ::1/128                 trust
local   replication     all                                     trust
host    replication     all             127.0.0.1/32            trust
host    replication     all             ::1/128                 trust
host all all all scram-sha-256
```

### First match wins

The server reads the lines from the top and stops at the first one whose type, database, role and address all fit. Nothing after it is looked at. A broad `reject` placed above a narrow `allow` therefore blocks the narrow one:

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 138" role="img" aria-label="A connection from shop_app to the shop database is checked against the rules from the top. Line 1, local postgres peer, does not match. Line 2, host all all reject, matches, so the connection is rejected and line 3, which would have allowed shop_app with a password, is never read.">
    <defs><marker id="a0704-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="20" width="130" height="40" rx="8" /><text x="65" y="40">shop_app</text></g>
    <g class="node node--muted"><rect x="180" y="20" width="160" height="40" rx="8" /><text x="260" y="40">1 local peer</text></g>
    <g class="node node--call"><rect x="390" y="20" width="160" height="40" rx="8" /><text x="470" y="40">2 all reject</text></g>
    <g class="node node--muted"><rect x="600" y="20" width="120" height="40" rx="8" /><text x="660" y="40">3 scram</text></g>
    <path class="edge" d="M130 40H178" marker-end="url(#a0704-arrow)" />
    <path class="edge" d="M340 40H388" marker-end="url(#a0704-arrow)" />
    <path class="edge" d="M550 40H598" />
    <text class="edge-label" x="260" y="86">no match, skip</text>
    <text class="edge-label" x="470" y="86">match: stop here</text>
    <text class="edge-label" x="660" y="86">never read</text>
    <text class="edge-label" x="470" y="116">rejects connection</text>
  </svg>
  <figcaption>The order of the lines is part of the rule: the first line that fits is the only one that counts</figcaption>
</figure>

```
local   all     postgres                          peer
host    all     all         172.17.0.0/16         reject
host    shop    shop_app    172.17.0.0/16         scram-sha-256
```

```
$ psql -h 172.17.0.2 -U shop_app -d shop
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  pg_hba.conf rejects connection for host "172.17.0.2", user "shop_app", database "shop", no encryption
```

Swap lines 2 and 3, add a line for the read-only group, and keep a closing `reject`:

```
local   all     postgres                          peer
host    shop    shop_app    172.17.0.0/16         scram-sha-256
host    shop    +shop_ro    172.17.0.0/16         scram-sha-256
host    all     all         172.17.0.0/16         reject
```

Each client now meets the line meant for it:

```
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select current_user"
 current_user 
--------------
 shop_app
$ psql -h 172.17.0.2 -U shop_app -d shop -c "select 1"        # wrong password
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  password authentication failed for user "shop_app"
$ psql -h 172.17.0.2 -U shop_app -d postgres -c "select 1"    # right password, other database
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  pg_hba.conf rejects connection for host "172.17.0.2", user "shop_app", database "postgres", no encryption
$ psql -h 172.17.0.2 -U ana -d shop -c "select current_user"  # a member of shop_ro
 current_user 
--------------
 ana
$ psql -h 172.17.0.2 -U ops_admin -d shop -c "select 1"       # nobody's line
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  pg_hba.conf rejects connection for host "172.17.0.2", user "ops_admin", database "shop", no encryption
```

### Three messages, three causes

| Message | What happened | Where to look |
|---|---|---|
| `no pg_hba.conf entry for host ... user ... database ...` | no line matched | add a line, or fix the address, role or database in an existing one |
| `pg_hba.conf rejects connection for host ...` | a `reject` line matched first | the order of the lines |
| `password authentication failed for user ...` | a line matched and its method said no | the password, its expiry, its hash type; the server log has the reason |

With the closing `reject` removed, a client that nothing matches gets the first message:

```
$ psql -h 172.17.0.2 -U ana -d shop -c "select current_user"
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  no pg_hba.conf entry for host "172.17.0.2", user "ana", database "shop", no encryption
```

The trailing words say whether the connection used TLS. A rule for `hostssl` never matches a "no encryption" connection, and the error text tells you which one it was.

### Check before you trust it

Editing the file does nothing until the server re-reads it (`SELECT pg_reload_conf()`, as in [Reload or restart]({{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %})). The view `pg_hba_file_rules` shows the rules found in the file with their line numbers, and an `error` column for lines the server could not parse. It reports the file as it is now, not what the server last loaded, which makes it the right check right after an edit:

```
postgres=# select line_number as line, type, database, user_name, address, netmask, auth_method from pg_hba_file_rules;
 line | type  | database | user_name  |  address   |   netmask   |  auth_method  
------+-------+----------+------------+------------+-------------+---------------
    1 | local | {all}    | {postgres} |            |             | peer
    2 | host  | {all}    | {all}      | 172.17.0.0 | 255.255.0.0 | reject
    3 | host  | {shop}   | {shop_app} | 172.17.0.0 | 255.255.0.0 | scram-sha-256
```

A typo is the case that matters. With `scram-sha256` on line 3, the view flags it, and the server refuses the whole file:

```
postgres=# select line_number as line, user_name, auth_method, error from pg_hba_file_rules;
 line | user_name  |  auth_method  |                    error                     
------+------------+---------------+----------------------------------------------
    1 | {postgres} | peer          | 
    2 | {shop_app} | scram-sha-256 | 
    3 |            |               | invalid authentication method "scram-sha256"
```

```
LOG:  invalid authentication method "scram-sha256"
CONTEXT:  line 3 of configuration file "/var/lib/postgresql/19/docker/pg_hba.conf"
LOG:  /var/lib/postgresql/19/docker/pg_hba.conf was not reloaded
```

The reload quietly keeps the previous rules, so the server goes on behaving like the old file while you believe the new one is live. After every edit run the view, confirm the `error` column is empty, reload, then test with a real client from the right address. (If the file is broken at server start, the server does not start at all.)

### Password hashes and methods

A password in PostgreSQL is stored as a hash in one of two formats, SCRAM or the older MD5. The method on the line must match the stored format, and `password_encryption` decides which format new passwords get (default `scram-sha-256` in current versions). A role whose password was set in the MD5 era fails on a `scram-sha-256` line:

```
postgres=# SET password_encryption = 'md5';
postgres=# CREATE ROLE legacy LOGIN PASSWORD 'old-pw';
WARNING:  setting an MD5-encrypted password
DETAIL:  MD5 password support is deprecated and will be removed in a future release of PostgreSQL.
postgres=# SELECT rolname, left(rolpassword, 3) AS format FROM pg_authid WHERE rolname IN ('legacy', 'shop_app');
 rolname  | format 
----------+--------
 shop_app | SCR
 legacy   | md5
$ psql -h 172.17.0.2 -U legacy -d shop -c "select current_user"
psql: error: connection to server at "172.17.0.2", port 5432 failed: FATAL:  password authentication failed for user "legacy"
```

The client sees the generic message, but the server log says exactly why:

```
DETAIL:  User "legacy" does not have a valid SCRAM secret.
```

The migration is to set the password again while `password_encryption` is `scram-sha-256`; the hash is replaced and the login works:

```
postgres=# ALTER ROLE legacy PASSWORD 'old-pw';
postgres=# select rolname, left(rolpassword, 3) as format from pg_authid where rolname = 'legacy';
 rolname | format 
---------+--------
 legacy  | SCR
```

`SELECT rolname FROM pg_authid WHERE rolpassword LIKE 'md5%'` lists the roles that still need it. Do that before you change any `md5` line to `scram-sha-256`, and make sure the client libraries are recent enough to speak SCRAM.

## MySQL authentication

There is no separate rule file. Who may reach the server is decided by the host part of the account (the first-match rule in Roles & accounts), plus network settings such as `bind_address`. How the account proves itself is the **authentication plugin** stored in its row:

| Plugin | State in 8.4 | Notes |
|---|---|---|
| `caching_sha2_password` | default | SHA-256 hash on the server, a fast cache in memory for repeat logins |
| `sha256_password` | active, deprecated | the older SHA-256 plugin; do not choose it for new accounts |
| `mysql_native_password` | present but disabled | switched on only with `mysql_native_password=ON` in `[mysqld]`; for old clients that cannot be upgraded yet |

```
mysql> SELECT plugin_name, plugin_status FROM information_schema.plugins WHERE plugin_type = 'AUTHENTICATION' ORDER BY 1;
+-----------------------+---------------+
| plugin_name           | plugin_status |
+-----------------------+---------------+
| caching_sha2_password | ACTIVE        |
| mysql_native_password | DISABLED      |
| sha256_password       | ACTIVE        |
+-----------------------+---------------+
mysql> CREATE USER 'old'@'172.17.0.%' IDENTIFIED WITH mysql_native_password BY 'Old-pw-1-ok';
ERROR 1524 (HY000): Plugin 'mysql_native_password' is not loaded
```

An application that fails with an authentication-plugin error after an upgrade to 8.4 is usually an old driver that only knows the native plugin. Upgrade the driver. Enabling `mysql_native_password` again is a stopgap.

### The first login of caching_sha2_password

The server keeps a cache of verified passwords in memory. While an account is in the cache, a login works over any connection. The first login after the account is created, after a server restart, after `ALTER USER` or `RENAME USER` for that account, or after `FLUSH PRIVILEGES` is not cached, and then the password must travel protected: over TLS, a Unix socket, or encrypted with the server's RSA public key. A client that refuses all of those gets:

```
$ mysql -h 172.17.0.3 -u fresh -p --ssl-mode=DISABLED -e "select 'plain' as how"
ERROR 2061 (HY000): Authentication plugin 'caching_sha2_password' reported error: Authentication requires secure connection.
```

The fixes, in order of preference: use TLS (the default `mysql` client does when the server offers it, which is why this usually passes unnoticed), or on a trusted network ask for the server's key with `--get-server-public-key`:

```
$ mysql -h 172.17.0.3 -u fresh -p --ssl-mode=DISABLED --get-server-public-key -e "select 'rsa key exchange' as how"
+------------------+
| how              |
+------------------+
| rsa key exchange |
+------------------+
$ mysql -h 172.17.0.3 -u fresh -p --ssl-mode=DISABLED -e "select 'cached' as how"   # cached now
+--------+
| how    |
+--------+
| cached |
+--------+
```

> **Note:** Fetching a public key from a server you did not authenticate offers no protection against someone in the middle. TLS with certificate verification (next but one module) does.

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| Where the rules live | `pg_hba.conf`, one ordered file | host part of each account, plus the plugin per account |
| Network lock | `host` lines, `listen_addresses` | account host, `bind_address` |
| Password method | `scram-sha-256` | `caching_sha2_password` |
| Old method | `md5`, deprecated | `mysql_native_password`, disabled in 8.4 |
| Check the config | `pg_hba_file_rules`, errors in the `error` column | `mysql.user`, `SHOW CREATE USER` |
| Apply a change | edit, then `pg_reload_conf()` | SQL, effective at once |
| Typical failure | a line in the wrong order | the same user name from two hosts |

> **Key idea:** In PostgreSQL the order of the lines in `pg_hba.conf` is the access policy: check the file with `pg_hba_file_rules` before you reload, and read the three error messages as three different causes. In MySQL the policy is the account list, and the plugin decides how the password is checked.
