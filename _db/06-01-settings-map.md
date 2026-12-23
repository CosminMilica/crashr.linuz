---
title: "Settings map"
order: 1
level: configuration
summary: "Where a database setting can come from in PostgreSQL and MySQL, which source wins, and how to ask a running server where a value came from."
topics: ["parameters", "system variables", "pg_settings", "variables_info"]
takeaways:
  - "PostgreSQL calls a setting a parameter and MySQL a system variable; both load defaults, then files, then runtime changes."
  - "The closer a setting is to the session, the higher it wins: file, command line, role or database default, then `SET`."
  - "`pg_settings.source` and `performance_schema.variables_info` show which layer set the value you see."
  - "Replacing the whole config file in a container drops every default the image wrote into it."
---

## Two engines, one problem

A database server has hundreds of settings: how much memory to use, how many clients to accept, what to write to the log. Every setting has a built-in default, and you override a few of them. The real work is knowing **where** an override lives, **who wins** when two places disagree, and **when** a change takes effect.

| Idea | PostgreSQL | MySQL |
|---|---|---|
| A setting is called | parameter (also GUC) | system variable; the matching startup flag is an option |
| Main file | `postgresql.conf` in the data directory | option file, usually `/etc/my.cnf` or a file in `/etc/mysql/conf.d/` |
| Machine-written file | `postgresql.auto.conf` (from `ALTER SYSTEM`) | `mysqld-auto.cnf` (from `SET PERSIST`) |
| Change while running | `SET`, or reload after editing a file | `SET GLOBAL`, `SET SESSION` |
| Scope of a runtime change | session, role, database, or the whole cluster | session, or the whole server (global) |
| Ask the server | `SHOW name`, view `pg_settings` | `SHOW VARIABLES LIKE ...`, table `performance_schema.variables_info` |

The rest of this section takes the two engines apart one at a time. This lesson is the map.

## Who wins

Think of a ladder. Each rung can set the same setting, and the rung nearest the session wins.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 334" role="img" aria-label="Two ladders of where a setting can come from, lowest priority at the bottom. PostgreSQL: built-in default, postgresql.conf with its include files, postgresql.auto.conf, postgres -c on the command line, ALTER ROLE and ALTER DATABASE, then PGOPTIONS and SET in the session. MySQL: compiled default, option files where the last one wins, the command line, mysqld-auto.cnf written by SET PERSIST, SET GLOBAL while running, then SET SESSION or a SET_VAR hint.">
    <defs><marker id="a0601-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="180" y="14">PostgreSQL</text>
    <text class="edge-label" x="560" y="14">MySQL</text>
    <g class="node node--call"><rect x="0" y="30" width="360" height="34" rx="8" /><text x="180" y="47">SET / PGOPTIONS</text></g>
    <g class="node node--call"><rect x="0" y="80" width="360" height="34" rx="8" /><text x="180" y="97">ALTER ROLE / DATABASE</text></g>
    <path class="edge" d="M180 80 V64" marker-end="url(#a0601-head)" />
    <g class="node node--proc"><rect x="0" y="130" width="360" height="34" rx="8" /><text x="180" y="147">postgres -c on the command line</text></g>
    <path class="edge" d="M180 130 V114" marker-end="url(#a0601-head)" />
    <g class="node node--proc"><rect x="0" y="180" width="360" height="34" rx="8" /><text x="180" y="197">postgresql.auto.conf</text></g>
    <path class="edge" d="M180 180 V164" marker-end="url(#a0601-head)" />
    <g class="node node--proc"><rect x="0" y="230" width="360" height="34" rx="8" /><text x="180" y="247">postgresql.conf + includes</text></g>
    <path class="edge" d="M180 230 V214" marker-end="url(#a0601-head)" />
    <g class="node node--muted"><rect x="0" y="280" width="360" height="34" rx="8" /><text x="180" y="297">built-in default</text></g>
    <path class="edge" d="M180 280 V264" marker-end="url(#a0601-head)" />
    <g class="node node--call"><rect x="380" y="30" width="360" height="34" rx="8" /><text x="560" y="47">SET SESSION / SET_VAR hint</text></g>
    <g class="node node--call"><rect x="380" y="80" width="360" height="34" rx="8" /><text x="560" y="97">SET GLOBAL (until restart)</text></g>
    <path class="edge" d="M560 80 V64" marker-end="url(#a0601-head)" />
    <g class="node node--proc"><rect x="380" y="130" width="360" height="34" rx="8" /><text x="560" y="147">mysqld-auto.cnf (SET PERSIST)</text></g>
    <path class="edge" d="M560 130 V114" marker-end="url(#a0601-head)" />
    <g class="node node--proc"><rect x="380" y="180" width="360" height="34" rx="8" /><text x="560" y="197">command line</text></g>
    <path class="edge" d="M560 180 V164" marker-end="url(#a0601-head)" />
    <g class="node node--proc"><rect x="380" y="230" width="360" height="34" rx="8" /><text x="560" y="247">option files, last one wins</text></g>
    <path class="edge" d="M560 230 V214" marker-end="url(#a0601-head)" />
    <g class="node node--muted"><rect x="380" y="280" width="360" height="34" rx="8" /><text x="560" y="297">compiled default</text></g>
    <path class="edge" d="M560 280 V264" marker-end="url(#a0601-head)" />
  </svg>
  <figcaption>In both engines the closer a setting is to the running session, the higher it wins</figcaption>
</figure>

PostgreSQL in words:

1. The built-in default.
2. `postgresql.conf`, including any file it includes. If a parameter appears twice, the last line wins.
3. `postgresql.auto.conf`, read after the main file, so `ALTER SYSTEM` beats a hand-edited line.
4. `postgres -c name=value` (or `--name=value`) given when the server starts. It beats both files.
5. `ALTER DATABASE ... SET` and `ALTER ROLE ... SET`: defaults applied when a new session starts. They override everything above, and a role-in-database setting beats a role setting, which beats a database setting.
6. `PGOPTIONS` from the client and `SET` inside the session.

MySQL in words:

1. The compiled-in default.
2. Option files, in a fixed read order; the last file that sets a value wins.
3. Options on the `mysqld` command line, which beat the files.
4. `mysqld-auto.cnf`, written by `SET PERSIST`. It is read after everything else, so it beats even the command line.
5. `SET GLOBAL` at runtime: it changes the running server until the next restart.
6. `SET SESSION` for one connection, or a `SET_VAR` hint for one statement.

> **Note:** Rungs 4 and 5 of the MySQL ladder surprise people. A value persisted with `SET PERSIST` keeps winning over the option file you edit later. The System variables lesson shows the trap.

## Ask the server where a value came from

Never guess which file set a value: the server knows. In PostgreSQL the view `pg_settings` has a `source` column and, for file settings, the file and line.

```
SELECT name, setting, unit, source, sourcefile
FROM pg_settings
WHERE name IN ('work_mem','max_connections','listen_addresses','wal_level','log_timezone')
ORDER BY name;
```

```
       name       | setting | unit |       source       |                  sourcefile                   
------------------+---------+------+--------------------+-----------------------------------------------
 listen_addresses | *       |      | configuration file | /var/lib/postgresql/19/docker/postgresql.conf
 log_timezone     | Etc/UTC |      | configuration file | /var/lib/postgresql/19/docker/postgresql.conf
 max_connections  | 100     |      | configuration file | /var/lib/postgresql/19/docker/postgresql.conf
 wal_level        | replica |      | command line       | 
 work_mem         | 4096    | kB   | default            | 
(5 rows)
```

Here `work_mem` was never set (`default`), the first three come from `postgresql.conf`, and `wal_level` was passed with `-c` when the container started. Note that `setting` is shown in the parameter's base unit: `4096` with unit `kB` is 4 MB. `SHOW work_mem` prints the friendlier `4MB`.

The `source` values you will meet:

| `source` | Meaning |
|---|---|
| `default` | nobody set it |
| `configuration file` | `postgresql.conf`, an included file or `postgresql.auto.conf` (see `sourcefile`, `sourceline`) |
| `command line` | `postgres -c` at startup |
| `database`, `user`, `database user` | `ALTER DATABASE` / `ALTER ROLE` default |
| `client` | `PGOPTIONS` or a driver option at connect time |
| `session` | a `SET` in this session |

In MySQL the table `performance_schema.variables_info` records the layer and, for file settings, the path:

```
SELECT VARIABLE_NAME, VARIABLE_SOURCE, VARIABLE_PATH, SET_USER
FROM performance_schema.variables_info
WHERE VARIABLE_NAME IN ('datadir','skip_name_resolve','wait_timeout','sort_buffer_size')
ORDER BY VARIABLE_NAME;
```

```
+-------------------+-----------------+---------------+----------+
| VARIABLE_NAME     | VARIABLE_SOURCE | VARIABLE_PATH | SET_USER |
+-------------------+-----------------+---------------+----------+
| datadir           | GLOBAL          | /etc/my.cnf   | NULL     |
| skip_name_resolve | GLOBAL          | /etc/my.cnf   | NULL     |
| sort_buffer_size  | DYNAMIC         |               | root     |
| wait_timeout      | DYNAMIC         |               | cfg      |
+-------------------+-----------------+---------------+----------+
```

The last two were changed at runtime by `root` and by a user called `cfg` in an earlier test session, which is exactly the information you want during an incident: who changed it. The source names:

| `VARIABLE_SOURCE` | Meaning |
|---|---|
| `COMPILED` | untouched default |
| `GLOBAL` | a global option file such as `/etc/my.cnf` |
| `SERVER`, `USER` | `$MYSQL_HOME/my.cnf`, `~/.my.cnf` |
| `EXPLICIT`, `EXTRA` | a file given with `--defaults-file` or `--defaults-extra-file` |
| `COMMAND_LINE` | a `mysqld` option |
| `PERSISTED` | `mysqld-auto.cnf` |
| `DYNAMIC` | a `SET` at runtime |

## Containers change the picture

With the official images you usually never touch a file inside the container. Three ways to configure, all common:

- **Command arguments.** `postgres -c max_connections=200` and `mysqld --max-connections=200` after the image name. These sit on the command-line rung.
- **A mounted drop-in file.** MySQL reads `/etc/mysql/conf.d/*.cnf` because the image's `/etc/my.cnf` includes that directory. This adds to the image's own settings.
- **A mounted `postgresql.conf` with `-c config_file=...`.** This **replaces** the file the image created. The image's own file contains `listen_addresses = '*'`; a replacement without that line leaves the server listening on `localhost` only, unreachable from other containers. If you replace the file, copy over what you still need.

The Installing section covers the images themselves.

> **Key idea:** A setting is a value plus a source: learn the ladder for each engine, and when a value surprises you, read `pg_settings.source` or `variables_info` instead of searching files.
