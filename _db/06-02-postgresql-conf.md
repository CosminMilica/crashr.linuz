---
title: "postgresql.conf"
order: 2
level: configuration
summary: "The PostgreSQL configuration files: syntax and units, include_dir drop-ins, ALTER SYSTEM and postgresql.auto.conf, and checking a change before you apply it."
topics: ["postgresql.conf", "ALTER SYSTEM", "include_dir", "pg_file_settings"]
takeaways:
  - "`SHOW config_file` tells you which file the running server reads; never assume a path."
  - "A number without a unit uses the parameter's own unit: `statement_timeout = 30` is 30 milliseconds."
  - "`postgresql.auto.conf` is read after `postgresql.conf` and `include_dir` files, so `ALTER SYSTEM` silently beats your edit."
  - "`pg_file_settings` and `postgres -C` catch typos before a reload or restart does."
  - "A bad value on reload is logged and skipped; on a restart it stops the server from starting."
---

## The file

`postgresql.conf` sits in the data directory unless the installation moved it. Ask the server instead of guessing:

```
SHOW config_file;
SHOW hba_file;
```

```
                  config_file                  
-----------------------------------------------
 /var/lib/postgresql/19/docker/postgresql.conf
(1 row)

                 hba_file                  
-------------------------------------------
 /var/lib/postgresql/19/docker/pg_hba.conf
(1 row)
```

Distribution packages may keep the files outside the data directory (the `config_file` and `hba_file` parameters allow it), which is one more reason to ask. The access file `pg_hba.conf` belongs to the Users & access section.

The file `initdb` writes has 933 lines, almost all of them comments that document each parameter. In a fresh container only 15 lines are active:

```
listen_addresses = '*'
max_connections = 100
shared_buffers = 128MB
dynamic_shared_memory_type = posix
max_wal_size = 1GB
min_wal_size = 80MB
log_timezone = 'Etc/UTC'
autovacuum_worker_slots = 16
datestyle = 'iso, mdy'
timezone = 'Etc/UTC'
...
```

### Syntax

| Rule | Example |
|---|---|
| One setting per line, `=` is optional | `max_connections = 200` |
| `#` starts a comment, also after a value | `work_mem = 16MB  # per sort` |
| Text values need single quotes; a quote inside is doubled | `log_line_prefix = '%m [%p] '` |
| Booleans | `on`, `off`, `true`, `false`, `1`, `0` |
| Units, written in quotes or bare | `'30s'`, `16MB`, `500ms` |
| A repeated parameter: the **last** line wins | |

Memory units are `B`, `kB`, `MB`, `GB`, `TB` and multiply by 1024. Time units are `us`, `ms`, `s`, `min`, `h`, `d`. A bare number uses the parameter's **own** unit, which you can read in the `unit` column of `pg_settings`.

> **Note:** `SET statement_timeout = 30` is 30 **milliseconds**, not seconds. `SHOW statement_timeout` then prints `30ms`, so look at the output after you set a time or size.

## Splitting the file

One 900-line file is hard to review and hard to generate. PostgreSQL can include other files:

| Directive | Effect |
|---|---|
| `include 'file'` | read the file here; an error if it is missing |
| `include_if_exists 'file'` | same, but a missing file is only logged |
| `include_dir 'conf.d'` | read every `*.conf` file in the directory, in file name order; names starting with `.` are skipped |

Relative paths are relative to the file that contains the directive, and an include behaves as if its text were pasted at that spot. The usual pattern is one directive at the end of `postgresql.conf` and one small file per concern, with numbers to set the order:

```
postgresql.conf
postgresql.auto.conf
conf.d/
  00-starter.conf
  10-shop.conf
  30-logging.conf
```

Configuration management (Ansible, a Helm chart, a mounted ConfigMap) then owns the files in `conf.d/` and leaves the generated `postgresql.conf` alone.

## ALTER SYSTEM

`ALTER SYSTEM` changes a cluster-wide default from SQL, with no shell access to the host. It writes the value into `postgresql.auto.conf`, which has the same format as the main file and is read **after** it:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 124" role="img" aria-label="The order PostgreSQL reads a setting, later wins: postgresql.conf with its include files, then postgresql.auto.conf written by ALTER SYSTEM, then options given to postgres with -c, which end as the value in effect.">
    <defs><marker id="a0602-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="60" rx="8" /><text x="85" y="29">postgresql.conf</text><text x="85" y="51">+ include files</text></g>
    <g class="node node--proc"><rect x="206" y="10" width="210" height="60" rx="8" /><text x="311" y="29">postgresql.auto.conf</text><text x="311" y="51">ALTER SYSTEM</text></g>
    <g class="node node--proc"><rect x="452" y="10" width="140" height="60" rx="8" /><text x="522" y="29">postgres -c</text><text x="522" y="51">command line</text></g>
    <g class="node node--ok"><rect x="622" y="10" width="118" height="60" rx="8" /><text x="681" y="40">in effect</text></g>
    <path class="edge" d="M170 40H204" marker-end="url(#a0602-head)" />
    <path class="edge" d="M416 40H450" marker-end="url(#a0602-head)" />
    <path class="edge" d="M592 40H620" marker-end="url(#a0602-head)" />
    <text class="edge-label" x="370" y="104">this is the order of the three files; a later one overrides an earlier one</text>
  </svg>
  <figcaption>Each step overrides the one before it for the same parameter</figcaption>
</figure>

```
ALTER SYSTEM SET work_mem = '32MB';
ALTER SYSTEM SET max_connections = 200;
SELECT pg_reload_conf();
```

```
$ cat $PGDATA/postgresql.auto.conf
# Do not edit this file manually!
# It will be overwritten by the ALTER SYSTEM command.
work_mem = '32MB'
max_connections = '200'
```

The server only reads the file at startup and on reload, so follow `ALTER SYSTEM` with `SELECT pg_reload_conf()` (or restart for startup-only parameters). Things to know:

- `ALTER SYSTEM RESET name` removes one entry, `RESET ALL` removes them all.
- It cannot run inside a transaction block: `ERROR:  ALTER SYSTEM cannot run inside a transaction block`.
- Superusers can use it. A role can be granted the right for one parameter: `GRANT ALTER SYSTEM ON PARAMETER work_mem TO shop_report`.
- **It beats your file edits.** Someone runs `ALTER SYSTEM SET work_mem` during an incident, forgets, and months later your change to `work_mem` in `postgresql.conf` has no effect. Always check `postgresql.auto.conf` when a value is not what the file says.
- `allow_alter_system = off` makes the command fail with `ERROR:  ALTER SYSTEM is not allowed in this environment`. Use it when a tool owns the configuration. It is a guard against mistakes, not a security control: a superuser has other ways to write files.

Which way to change a cluster-wide value?

| Method | Good for | Watch out |
|---|---|---|
| Edit a `conf.d` file, then reload | everything that is kept in Git | needs access to the host or the config pipeline |
| `ALTER SYSTEM` | emergency change from a SQL session | invisible to Git; beats the files |
| `postgres -c` in the service or container command | values the image or unit must always have | needs a restart; beats `ALTER SYSTEM` |

## Check before you apply

The view `pg_file_settings` shows every line of every configuration file with `applied` and `error` columns. It reads the files on disk, so it works **before** you reload. Here a drop-in file has one good line, one overridden line and one typo:

```
SELECT sourcefile, sourceline, name, setting, applied, error
FROM pg_file_settings WHERE sourcefile LIKE '%conf.d%' ORDER BY sourceline;
```

```
     sourcefile      | sourceline |            name            | setting | applied |            error             
---------------------+------------+----------------------------+---------+---------+------------------------------
 conf.d/10-shop.conf |          1 | work_mem                   | 8MB     | f       | 
 conf.d/10-shop.conf |          2 | log_min_duration_statement | 500ms   | t       | 
 conf.d/10-shop.conf |          3 | random_page_cost           | fast    | f       | setting could not be applied
(3 rows)
```

`applied = f` with an empty `error` means a later line (here `postgresql.auto.conf`) overrides this one. `applied = f` with an error is either a bad value (`random_page_cost = fast`) or a startup-only parameter you changed while the server runs. The same view, filtered on `name`, answers "which of my lines are being ignored?".

What the server does with an error depends on when it finds it:

| When | Result |
|---|---|
| Reload (`pg_reload_conf()`, `pg_ctl reload`) | the bad line is logged and skipped; every good line is applied |
| Start or restart | the server refuses to start |

The log after the reload above:

```
LOG:  parameter "log_min_duration_statement" changed to "500ms"
LOG:  invalid value for parameter "random_page_cost": "fast"
LOG:  parameter "max_connections" cannot be changed without restarting the server
LOG:  configuration file "/var/lib/postgresql/19/docker/postgresql.auto.conf" contains errors; unaffected changes were applied
```

and when the same typo meets a restart, `pg_ctl` only says that it failed and the reason is in the log:

```
$ pg_ctl -D $PGDATA -l logfile -w start
waiting for server to start.... stopped waiting
pg_ctl: could not start server
Examine the log output.

$ tail -2 logfile
LOG:  invalid value for parameter "random_page_cost": "fast"
FATAL:  configuration file "/var/lib/postgresql/19/docker/conf.d/10-shop.conf" contains errors
```

So a typo that a reload shrugged off at 14:00 stops the database at the next restart in the night. Make `pg_file_settings` (no `error`, no unexpected `applied = f`) a step of every change.

A second check works with the server stopped. `postgres -C name` prints one parameter value and exits, and it fails on a broken file, so a deployment script can run it after writing the files and before restarting:

```
$ postgres -D $PGDATA -C max_connections
200
```

> **Key idea:** Own the files in one place, let `pg_file_settings` approve every change before a reload, and remember that `postgresql.auto.conf` is read last and beats what you wrote.
