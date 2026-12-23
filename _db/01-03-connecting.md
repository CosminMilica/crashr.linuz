---
title: "Connecting"
order: 3
level: relational-basics
summary: "Host, port, user and database for psql and mysql, the localhost trap, connection URIs, and keeping passwords out of the command line."
topics: ["psql", "mysql", ".pgpass", "option files"]
takeaways:
  - "Every connection needs host, port, user and database; both clients fall back to a Unix socket and your OS user name."
  - "In `mysql`, `-h localhost` means the Unix socket; use `-h 127.0.0.1` or `--protocol=tcp` to force TCP."
  - "`.pgpass` (mode 0600) and `~/.my.cnf` or a login path keep passwords out of `ps` and shell history."
  - "libpq accepts `postgresql://user@host:5432/db?sslmode=require`; the classic `mysql` client takes no URI, MySQL Shell does."
  - "Group and world access on `.pgpass` makes psql ignore it; a world-writable `.my.cnf` is ignored too."
---

## The five things a client needs

Whatever the client, a connection is defined by the same few values:

| Value | `psql` | `mysql` | Default when you leave it out |
|---|---|---|---|
| host | `-h` | `-h` | a **Unix socket** on the local machine |
| port | `-p` | `-P` | `5432` / `3306` |
| user | `-U` | `-u` | your operating system user name |
| database | `-d` or the last argument | `-D` or the last argument | PostgreSQL: the user name; MySQL: none |
| password | prompted when the server asks | `-p` (prompt) | none |

```
psql -h db1.internal -p 5432 -U shop_app -d shop
mysql -h db1.internal -P 3306 -u shop_app -p shop
```

The password flags are not alike. `psql` never needs one: the server asks, and `psql` prompts (use `-W` to force a prompt, `-w` to never prompt and fail instead, which is what scripts want). `mysql -p` with nothing after it prompts; `-pSECRET` (no space) puts the password in the process list, so do not.

> **Note:** Use `-w` in cron jobs and scripts. A script that waits for a password prompt hangs forever with no error.

### The localhost trap

When you give no host, or in `mysql` the host `localhost`, the client connects through a **Unix socket file** and not over the network. In `mysql` the word `localhost` is special:

```
$ mysql -u root -h localhost -e "\s" | grep Connection
Connection:		Localhost via UNIX socket
$ mysql -u root -h 127.0.0.1 -e "\s" | grep Connection
Connection:		127.0.0.1 via TCP/IP
```

This matters because the server applies different rules to the two paths. MySQL matches the account against where you come from (a socket connection is `user@localhost`, a TCP client is matched by its address or name), and PostgreSQL's `pg_hba.conf` has separate `local` (socket) and `host` (TCP) rules. If "it works on the server but not from the app", compare the connection type first. Force TCP with `--protocol=tcp` (MySQL) or by giving an address (`psql -h 127.0.0.1`).

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="The client decides the transport from the host value. No host, or localhost in mysql, leads to a Unix socket file on the same machine. Any other host name or address leads to TCP on port 5432 for PostgreSQL or 3306 for MySQL. Both paths reach the server, which then checks the account and password.">
    <defs><marker id="b03-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 100H231V40H331" marker-end="url(#b03-head)" />
    <path class="edge" d="M181 100H231V160H331" marker-end="url(#b03-head)" />
    <path class="edge" d="M541 40H571V90H611" marker-end="url(#b03-head)" />
    <path class="edge" d="M541 160H571V110H611" marker-end="url(#b03-head)" />
    <text class="edge-label" x="281" y="30">no host</text>
    <text class="edge-label" x="281" y="150">host given</text>
    <g class="node node--proc"><rect x="1" y="70" width="180" height="60" rx="8" /><text x="91" y="92">psql / mysql</text><text x="91" y="114">reads the host</text></g>
    <g class="node node--muted"><rect x="331" y="10" width="210" height="60" rx="8" /><text x="436" y="32">Unix socket file</text><text x="436" y="54">same machine only</text></g>
    <g class="node node--call"><rect x="331" y="130" width="210" height="60" rx="8" /><text x="436" y="152">TCP</text><text x="436" y="174">port 5432 or 3306</text></g>
    <g class="node node--ok"><rect x="611" y="70" width="130" height="60" rx="8" /><text x="676" y="92">server</text><text x="676" y="114">checks login</text></g>
  </svg>
  <figcaption>The host value picks the transport, and the server applies different rules to each</figcaption>
</figure>

## Connection strings and URIs

PostgreSQL's client library (libpq) takes a whole connection in one string, in two forms. Every PostgreSQL tool uses it: `psql`, `pg_dump`, `pg_isready`, and drivers built on libpq.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>postgresql://</code><small>scheme (postgres:// also works)</small></span>
    <span class="part part--1"><code>shop_app</code><small>user</small></span>
    <span class="part part--plain"><code>@</code><small></small></span>
    <span class="part part--2"><code>db1.internal:5432</code><small>host and port</small></span>
    <span class="part part--3"><code>/shop</code><small>database</small></span>
    <span class="part part--4"><code>?sslmode=require</code><small>options</small></span>
  </div>
  <figcaption>A PostgreSQL connection URI; the password is left out and comes from <code>.pgpass</code></figcaption>
</figure>

| Form | Example |
|---|---|
| URI | `psql "postgresql://shop_app@db1.internal:5432/shop?sslmode=require"` |
| key/value | `psql "host=db1.internal port=5432 dbname=shop user=shop_app sslmode=require"` |
| socket in a non-default directory | `psql "postgresql:///shop?host=/var/run/postgresql"` |
| several hosts, first that works | `postgresql://db1:5432,db2:5432/shop?target_session_attrs=read-write` |

Special characters in a URI (`@`, `/`, `:`, space, `=`) must be percent-encoded, for example a space is `%20`. Always quote the string in the shell: `&` and `?` mean something to it.

The classic `mysql` client has no URI form: it takes options only. The URI-like string `mysql://shop_app@db1.internal:3306/shop` belongs to **MySQL Shell** (`mysqlsh`) and to the X DevAPI connectors:

```
$ mysqlsh --sql "mysql://shop_app@db1.internal:3306/shop"
```

## Passwords without the command line

A password typed in the command is visible in `ps`, in shell history and in CI logs. Both engines have a file for it.

### PostgreSQL: `~/.pgpass`

One line per server, five colon-separated fields; `*` matches anything and the **first matching line wins**, so put specific lines first:

```
# host:port:database:user:password
db1.internal:5432:shop:shop_app:s3cret
*:5432:*:backup:another-secret
```

```
$ chmod 0600 ~/.pgpass
```

If group or world can read the file, libpq refuses to use it. This is what `psql` printed with mode 0644, and then it asked for a password:

```
WARNING: password file "/tmp/.pgpass" has group or world access; permissions should be u=rw (0600) or less
psql: error: connection to server at "172.17.0.4", port 5432 failed: fe_sendauth: no password supplied
```

The file's location can be changed with `PGPASSFILE`. Do not use `PGPASSWORD`: environment variables can be visible to other users on some systems, and the docs advise against it.

For a server you use every day, a **service file** (`~/.pg_service.conf`) names the whole connection, so you type `psql service=shop`:

```
[shop]
host=db1.internal
port=5432
dbname=shop
user=shop_app
```

The other environment variables (`PGHOST`, `PGPORT`, `PGUSER`, `PGDATABASE`, `PGSSLMODE`) set defaults for any libpq tool; a flag or a service file overrides them.

### MySQL: option files and login paths

Every MySQL client reads **option files** at start, in this order, so later files win: `/etc/my.cnf`, `/etc/mysql/my.cnf`, your `~/.my.cnf`, plus a `--defaults-extra-file` you name. `mysql --help` lists the exact files it reads, and `mysql --print-defaults` shows what it found:

```
[client]
host=db1.internal
user=shop_app
password=s3cret

[mysql]
database=shop
```

```
$ chmod 600 ~/.my.cnf
$ mysql --print-defaults
mysql would have been started with the following arguments:
--socket=/var/run/mysqld/mysqld.sock --host=172.17.0.5 --user=shop_app --password=***** --database=shop
```

With that file, a bare `mysql` connects. Two rules to remember:

- The `[client]` group is read by **every** client (`mysql`, `mysqldump`, `mysqladmin`), and a client that does not know an option stops with an error. `database` is understood by `mysql` only, so it belongs under `[mysql]`; in `[client]` it broke `mysqladmin` (`unknown variable 'database=shop'`).
- A world-writable option file is ignored with a warning: `[Warning] World-writable config file '/tmp/h/.my.cnf' is ignored.`

To keep the password out of a readable file, use a **login path**: `mysql_config_editor` stores host, user, password, port and socket in the obfuscated file `~/.mylogin.cnf`, and you pick it with `--login-path`:

```
$ mysql_config_editor set --login-path=shop --host=db1.internal --user=shop_app --password
$ mysql --login-path=shop shop
```

> **Note:** `MYSQL_PWD` still works but is deprecated in MySQL 8.4 and insecure; do not set it. `.mylogin.cnf` is obfuscated, not strongly encrypted: it stops casual reading, not a determined user of the same account.

| | PostgreSQL | MySQL |
|---|---|---|
| password file | `~/.pgpass` (per server line) | `~/.my.cnf` `[client]` or `~/.mylogin.cnf` |
| required mode | `0600` or stricter, else ignored | not world-writable, else ignored; use `0600` |
| name a saved connection | `~/.pg_service.conf`, `PGSERVICE` | `--login-path`, `--defaults-group-suffix` |
| URI | `postgresql://...` in all libpq tools | only MySQL Shell and X DevAPI connectors |
| TLS option | `sslmode=` (`require`, `verify-full`) | `--ssl-mode=` (`REQUIRED`, `VERIFY_IDENTITY`) |

> **Note:** MySQL defaults to `PREFERRED`, which falls back to plain text when the server has no TLS. For anything that crosses a network, set `REQUIRED` or stronger, and `verify-full` or `VERIFY_IDENTITY` where you can check the certificate name.

Before blaming credentials, ask the server whether it is up at all. `pg_isready` answers for PostgreSQL and `mysqladmin ping` for MySQL:

```
$ pg_isready
/var/run/postgresql:5432 - accepting connections
$ pg_isready -h 127.0.0.1 -p 5433
127.0.0.1:5433 - no response
$ mysqladmin -u root -p ping
mysqld is alive
```

> **Key idea:** A connection is host, port, user and database; the host value decides socket or TCP, and secrets belong in `.pgpass`, `~/.my.cnf` or a login path with strict modes, never on the command line.
