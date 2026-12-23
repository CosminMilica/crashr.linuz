---
title: "First login"
order: 7
level: installing
summary: "Getting into a new server, finding or replacing the initial password, and closing the open doors each engine leaves: trust lines in PostgreSQL, expired and default root accounts in MySQL."
topics: ["psql", "pg_hba.conf", "ALTER USER", "mysql_secure_installation"]
takeaways:
  - "`initdb` defaults to `trust`: set `scram-sha-256` or `peer` in `pg_hba.conf`, then `SELECT pg_reload_conf()`."
  - "`pg_hba_file_rules` shows the rules the server loaded, with line numbers, so you can check a change before and after."
  - "The MySQL initial root password is expired: connect and run `ALTER USER` before any other statement."
  - "A manual `mysqld --initialize` does not install `validate_password`; the RPM packages do."
  - "Look for `root@%`, anonymous users and empty passwords with `SELECT user, host, plugin FROM mysql.user`."
---

## Getting in the first time

The initial credentials depend on how the server was made.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Five ways to get the first credential lead to one step, set real passwords, and then to checking who can connect. PostgreSQL from a package: log in as the postgres operating-system user with peer authentication. PostgreSQL from initdb: the password you gave with pwfile. MySQL from an RPM: a random password in the error log. MySQL from mysqld initialize: a random password in the error log. MySQL in Docker: the environment variable or the generated password in the container log.">
    <defs><marker id="a0507-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="250" height="34" rx="8" /><text x="125" y="17">PG package: peer login</text></g>
    <g class="node node--muted"><rect x="0" y="44" width="250" height="34" rx="8" /><text x="125" y="61">PG initdb: your pwfile</text></g>
    <g class="node node--muted"><rect x="0" y="88" width="250" height="34" rx="8" /><text x="125" y="105">MySQL RPM: log password</text></g>
    <g class="node node--muted"><rect x="0" y="132" width="250" height="34" rx="8" /><text x="125" y="149">MySQL --initialize: log</text></g>
    <g class="node node--muted"><rect x="0" y="176" width="250" height="34" rx="8" /><text x="125" y="193">MySQL Docker: env or log</text></g>
    <g class="node node--call"><rect x="320" y="88" width="190" height="34" rx="8" /><text x="415" y="105">set real passwords</text></g>
    <g class="node node--ok"><rect x="560" y="88" width="180" height="34" rx="8" /><text x="650" y="105">who can connect?</text></g>
    <path class="edge" d="M250 17H285V105H318" marker-end="url(#a0507-arrow)" />
    <path class="edge" d="M250 61H285V105H318" marker-end="url(#a0507-arrow)" />
    <path class="edge" d="M250 105H318" marker-end="url(#a0507-arrow)" />
    <path class="edge" d="M250 149H285V105H318" marker-end="url(#a0507-arrow)" />
    <path class="edge" d="M250 193H285V105H318" marker-end="url(#a0507-arrow)" />
    <path class="edge" d="M510 105H558" marker-end="url(#a0507-arrow)" />
  </svg>
  <figcaption>Whichever door you came through, finish with a password you chose and a look at the rules that decide who may connect</figcaption>
</figure>

## PostgreSQL

On a package install the superuser is the role `postgres`, and local connections use **peer** authentication: the server trusts the operating-system user name on the Unix socket. So you become that user:

```
sudo -u postgres psql
```

For a cluster you made with `initdb` without `--auth-*`, the generated `pg_hba.conf` says `trust` for every local and loopback line. You can see what the server is really enforcing, with line numbers, in a view:

```
postgres=# select line_number, type, database, user_name, address, auth_method from pg_hba_file_rules order by 1;
 line_number | type  |   database    | user_name |  address  | auth_method
-------------+-------+---------------+-----------+-----------+-------------
         117 | local | {all}         | {all}     |           | trust
         119 | host  | {all}         | {all}     | 127.0.0.1 | trust
         121 | host  | {all}         | {all}     | ::1       | trust
         124 | local | {replication} | {all}     |           | trust
         125 | host  | {replication} | {all}     | 127.0.0.1 | trust
         126 | host  | {replication} | {all}     | ::1       | trust
(6 rows)
```

Set a password for the superuser and change the methods. New passwords are stored as `scram-sha-256` (the default of `password_encryption`). Edit `pg_hba.conf` and tell the server to re-read it:

```
postgres=# alter role postgres password 's3cret-pw';
ALTER ROLE
postgres=# select pg_reload_conf();
 pg_reload_conf
----------------
 t
(1 row)
```

In the file, `trust` became `peer` on the `local` lines and `scram-sha-256` on the `host` lines. After the reload, the TCP login that worked a minute ago needs the password:

```
$ psql -w -h 127.0.0.1 -U postgres -Atc "select current_user"
psql: error: connection to server at "127.0.0.1", port 5437 failed: fe_sendauth: no password supplied
$ PGPASSWORD=wrong psql -h 127.0.0.1 -U postgres -Atc "select current_user"
psql: error: connection to server at "127.0.0.1", port 5437 failed: FATAL:  password authentication failed for user "postgres"
$ PGPASSWORD=s3cret-pw psql -h 127.0.0.1 -U postgres -Atc "select current_user"
postgres
```

The rules are read top to bottom and the first match wins; the full syntax and the application, read-only and monitoring roles are in the Users & access section. For now: no `trust` on any line that a remote or untrusted local user can reach, and keep the superuser for administration only.

> **Note:** A `host` line is not enough on its own to let clients in from other machines: the server must also listen on the network (`listen_addresses`, default `localhost`, a restart to change). Together the two settings give you two independent locks.

## MySQL

Find the password the initialization generated. Packages from the Yum repository log it:

```
sudo grep 'temporary password' /var/log/mysqld.log
```

For `mysqld --initialize` it is in the error log or on standard error; in Docker with `MYSQL_RANDOM_ROOT_PASSWORD` it is in `docker logs`. Without a flag the client refuses the expired password, and with the flag you may do one thing:

```
$ mysql -uroot -e "select 1"
Please use --connect-expired-password option or invoke mysql in interactive mode.
$ mysql -uroot --connect-expired-password -e "select 1"
ERROR 1820 (HY000) at line 1: You must reset your password using ALTER USER statement before executing this statement.
$ mysql -uroot --connect-expired-password -e "ALTER USER 'root'@'localhost' IDENTIFIED BY 'N3w-Strong-Pw!'"
```

After that the account works and the password is not expired. The default authentication plugin for new accounts is `caching_sha2_password`; the older `mysql_native_password` is disabled by default in 8.4.

Then audit the accounts, the MySQL equivalent of reading `pg_hba.conf`:

```
mysql> select user, host, plugin, password_expired, account_locked from mysql.user;
+------------------+-----------+-----------------------+------------------+----------------+
| user             | host      | plugin                | password_expired | account_locked |
+------------------+-----------+-----------------------+------------------+----------------+
| mysql.infoschema | localhost | caching_sha2_password | N                | Y              |
| mysql.session    | localhost | caching_sha2_password | N                | Y              |
| mysql.sys        | localhost | caching_sha2_password | N                | Y              |
| root             | localhost | caching_sha2_password | N                | N              |
+------------------+-----------+-----------------------+------------------+----------------+
```

This is a healthy fresh server: the three internal accounts are locked and `root` can only connect from the local host. Things to look for: a `root` row with host `%`, a row with an empty `user` (an anonymous account), an empty password, and accounts nobody remembers creating. The container image trap from the Containers lesson shows up here as a second `root` row.

### Password policy and the helper script

A server initialized by hand has no password-strength check; the RPM packages install and enable the `validate_password` component. You can add it yourself, and then weak passwords are rejected:

```
mysql> INSTALL COMPONENT 'file://component_validate_password';
mysql> CREATE USER 'app'@'%' IDENTIFIED BY 'weak';
ERROR 1819 (HY000): Your password does not satisfy the current policy requirements
```

Its default policy (`MEDIUM`) wants at least 8 characters with a digit, an upper and lower case letter and a special character. The package also ships `mysql_secure_installation`, an interactive script that sets the root password, removes remote root accounts and anonymous users, and removes the `test` database and its open privileges. On a fresh 8.4 server there is little left for it to fix: no anonymous user, no `test` database, no remote root. It matters more on servers that were upgraded or built by someone else.

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| First credential | none for package installs (OS user `postgres` over the socket); your `--pwfile` for `initdb` | random expired password in the error log (or the container variable) |
| Dangerous default | `trust` in a hand-made `pg_hba.conf` | an empty password with `--initialize-insecure`; `root@%` in the Docker image |
| What to check | `pg_hba_file_rules` | `mysql.user` |
| Apply a change | edit file, `pg_reload_conf()` | SQL statements, effective at once |
| Admin tool | `psql`, `\password` | `mysql`, `mysql_secure_installation` |

> **Key idea:** Every new server starts with one very powerful account and a default way to reach it. Replace the initial secret with one you chose, then read the rules that decide who can connect: `pg_hba_file_rules` in PostgreSQL, `mysql.user` in MySQL.
