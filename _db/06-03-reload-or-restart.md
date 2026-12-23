---
title: "Reload or restart"
order: 3
level: configuration
summary: "How PostgreSQL decides whether a change needs a restart, a reload or neither, and how to set defaults per database, per role and per session."
topics: ["pg_settings.context", "pg_reload_conf", "ALTER ROLE", "SET LOCAL"]
takeaways:
  - "`pg_settings.context` says how a parameter changes: `postmaster` needs a restart, `sighup` a reload, `user` just a `SET`."
  - "After a reload, `pg_settings.pending_restart = t` lists values in the files that the running server has not taken yet."
  - "`ALTER ROLE ... IN DATABASE` beats `ALTER ROLE`, which beats `ALTER DATABASE`; all apply to new sessions only."
  - "`SET` lasts for the session, `SET LOCAL` for one transaction, and `PGOPTIONS` is the client-side way."
---

## Every parameter has a context

PostgreSQL does not make you memorize which settings need a restart. Each parameter carries a **context** in `pg_settings`, ordered here from hardest to easiest to change:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 334" role="img" aria-label="How the context column of pg_settings tells you how to apply a change. postmaster: restart the server. sighup: reload. backend and superuser-backend: reload, only new connections see it. user and superuser: reload, or SET in a session. internal: fixed at build or initdb.">
    <defs><marker id="a0603-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="115" width="200" height="60" rx="8" /><text x="100" y="134">pg_settings</text><text x="100" y="156">context</text></g>
    <g class="node node--call"><rect x="340" y="0" width="400" height="50" rx="8" /><text x="540" y="14">postmaster</text><text x="540" y="36">restart the server</text></g>
    <path class="edge" d="M200 145H270V25H338" marker-end="url(#a0603-head)" />
    <g class="node node--ok"><rect x="340" y="66" width="400" height="50" rx="8" /><text x="540" y="80">sighup</text><text x="540" y="102">reload the configuration</text></g>
    <path class="edge" d="M200 145H270V91H338" marker-end="url(#a0603-head)" />
    <g class="node node--ok"><rect x="340" y="132" width="400" height="50" rx="8" /><text x="540" y="146">backend, superuser-backend</text><text x="540" y="168">reload; new connections only</text></g>
    <path class="edge" d="M200 145H270V157H338" marker-end="url(#a0603-head)" />
    <g class="node node--ok"><rect x="340" y="198" width="400" height="50" rx="8" /><text x="540" y="212">user, superuser</text><text x="540" y="234">reload, or SET in a session</text></g>
    <path class="edge" d="M200 145H270V223H338" marker-end="url(#a0603-head)" />
    <g class="node node--muted"><rect x="340" y="264" width="400" height="50" rx="8" /><text x="540" y="278">internal</text><text x="540" y="300">cannot be changed</text></g>
    <path class="edge" d="M200 145H270V289H338" marker-end="url(#a0603-head)" />
  </svg>
  <figcaption>Read the context of a setting before you plan the change window</figcaption>
</figure>

| `context` | How it changes | Examples | Parameters (19) |
|---|---|---|---|
| `internal` | not changeable; fixed at build or `initdb` | `data_checksums`, `block_size` | 22 |
| `postmaster` | restart the server | `max_connections`, `shared_buffers`, `listen_addresses`, `wal_level` | 72 |
| `sighup` | reload the configuration files | `log_line_prefix`, `autovacuum_naptime`, `max_wal_size` | 116 |
| `superuser-backend`, `backend` | reload, but only connections made afterwards see it | `log_connections` | 4 and 2 |
| `superuser` | reload, or `SET` by a superuser or a role granted that parameter | `log_min_duration_statement`, `log_statement` | 54 |
| `user` | reload, or `SET` by anyone | `work_mem`, `statement_timeout` | 155 |

Ask for a specific one:

```
SELECT name, context FROM pg_settings
WHERE name IN ('max_connections','shared_buffers','listen_addresses','wal_level',
               'log_line_prefix','work_mem','statement_timeout','log_connections','autovacuum_naptime')
ORDER BY context, name;
```

```
        name        |      context      
--------------------+-------------------
 listen_addresses   | postmaster
 max_connections    | postmaster
 shared_buffers     | postmaster
 wal_level          | postmaster
 autovacuum_naptime | sighup
 log_line_prefix    | sighup
 log_connections    | superuser-backend
 statement_timeout  | user
 work_mem           | user
(9 rows)
```

Memorize one rule: **connection and memory-layout settings need a restart, most logging and maintenance settings need a reload, per-query settings need nothing.**

## Reload

A reload makes the postmaster re-read all the files and tell its children. There are three equal ways:

```
SELECT pg_reload_conf();                -- from SQL (superuser)
pg_ctl -D $PGDATA reload                -- from the shell: "server signaled"
kill -HUP <postmaster pid>              -- what the two above do
```

Running sessions pick up the new values after they finish the command they are executing. The reload is asynchronous: the function returns `t` immediately, so check `pg_settings` a moment later, not in the same breath. Your service manager may offer a reload action as well; the [systemd lesson]({{ site.baseurl }}{% link _modules/06-03-systemd.md %}) explains reload against restart.

If you reload a file that also contains a startup-only change, the good lines are applied and the startup-only value waits. The view shows which ones wait:

```
SELECT name, setting, unit, source, pending_restart
FROM pg_settings WHERE name IN ('work_mem','max_connections') ORDER BY name;
```

```
      name       | setting | unit |       source       | pending_restart 
-----------------+---------+------+--------------------+-----------------
 max_connections | 100     |      | configuration file | t
 work_mem        | 32768   | kB   | configuration file | f
(2 rows)
```

`setting` is what the server runs now (100); the files say 200. `pending_restart = t` is your to-do list for the next restart window: `SELECT name FROM pg_settings WHERE pending_restart` should be empty after it.

A restart closes every connection, so plan it like a deployment, with a fast shutdown (`pg_ctl restart -m fast`) and clients that reconnect. Trying to `SET` a startup-only parameter is refused:

```
SET shared_buffers = '1GB';
ERROR:  parameter "shared_buffers" cannot be changed without restarting the server
```

## Defaults per database and per role

Some settings belong to a workload, not to the server. A web app should give up after seconds; a reporting job may run for minutes and use more sort memory. Attach the setting to the database or the role:

```
ALTER DATABASE shop SET statement_timeout = '30s';
ALTER ROLE shop_report SET statement_timeout = '5min';
ALTER ROLE shop_report IN DATABASE shop SET work_mem = '128MB';
```

`\drds` in `psql` (or the catalog `pg_db_role_setting`) lists them:

```
                List of settings
    Role     | Database |        Settings        
-------------+----------+------------------------
 shop_report | shop     | work_mem=128MB
 shop_report |          | statement_timeout=5min
             | shop     | statement_timeout=30s
(3 rows)
```

The most specific entry wins: role in database, then role, then database, then the server-wide value. Two sessions in database `shop` show it:

```
 current_user | statement_timeout | work_mem 
--------------+-------------------+----------
 shop_app     | 30s               | 32MB
(1 row)

 current_user | statement_timeout | work_mem 
--------------+-------------------+----------
 shop_report  | 5min              | 128MB
(1 row)
```

`shop_app` has no role entry, so it gets the database value, and its `work_mem` is the cluster-wide one. `shop_report` gets its role value (5 minutes beats the database's 30 seconds) plus `work_mem` for this database. Connected to another database, `shop_report` would still get `5min` but `32MB`.

Three rules:

- These defaults are applied **when a session starts**. Existing sessions, including long-lived pooled connections, keep their old values until they reconnect.
- They only work for parameters that a session may set, which excludes `postmaster` and `sighup` ones.
- `ALTER ROLE ... RESET name` and `ALTER DATABASE ... RESET name` remove an entry.

A tidy pattern is one role per workload (`shop_app`, `shop_report`, a migration role) and the timeouts on the role. The Users & access section builds those roles.

## In a session

`SET` changes the value for the rest of the session. `SET LOCAL` lasts until the end of the current transaction, which is the safe way to give one batch job more memory without leaving it behind:

```
BEGIN;
SET LOCAL work_mem = '256MB';
SHOW work_mem;     -- 256MB
COMMIT;
SHOW work_mem;     -- back to the role's 128MB
```

`RESET name` returns to the value the session started with. `current_setting('name')` and `set_config()` do the same from inside a query, which is how many drivers and frameworks set them.

Clients can also pass settings when they connect, without a SQL statement. With `libpq`-based tools the environment variable is `PGOPTIONS`:

```
$ PGOPTIONS="-c statement_timeout=2min" psql -U shop_report -d shop
```

In `pg_settings` that value has `source = client`, which beats the role's `user` default; a `SET` in the session shows `session`.

## Who may change what

| Context | Who can `SET` it |
|---|---|
| `user` | any role |
| `superuser` | superusers, and roles granted it with `GRANT SET ON PARAMETER name TO role` |
| `postmaster`, `sighup`, `internal` | nobody in a session; use the files or `ALTER SYSTEM` |

```
SET log_statement = 'all';
ERROR:  permission denied to set parameter "log_statement"

GRANT SET ON PARAMETER log_statement TO shop_report;
GRANT ALTER SYSTEM ON PARAMETER work_mem TO shop_report;
```

The first grant lets the role set `log_statement` in its own sessions; the second lets it persist `work_mem` with `ALTER SYSTEM`. Grant them parameter by parameter and rarely: a role that can switch `log_statement` can fill the disk with logs, and one that can use `ALTER SYSTEM` changes every connection.

> **Key idea:** Read `pg_settings.context` first: restart for `postmaster`, reload for `sighup`, and put workload limits on roles and databases so every new session starts with the right values.
