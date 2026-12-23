---
title: "System variables"
order: 5
level: configuration
summary: "MySQL system variables at runtime: global and session scope, SET GLOBAL, SET PERSIST and mysqld-auto.cnf, and the trap of a persisted value that outlives your option file."
topics: ["SET GLOBAL", "SET PERSIST", "mysqld-auto.cnf", "RESET PERSIST"]
takeaways:
  - "`SET GLOBAL` lasts until restart, `SET PERSIST` also writes `mysqld-auto.cnf`, `SET PERSIST_ONLY` writes the file only."
  - "A new connection copies the global value; an open session keeps its own value."
  - "`mysqld-auto.cnf` is read last, so a persisted value beats your option file and even the command line."
  - "`RESET PERSIST name` removes an entry but leaves the running value alone until the next restart."
  - "Runtime `SET` takes no `K/M/G` suffix, and a value out of range is clamped with only a warning."
---

## Global and session

Every MySQL **system variable** has a global value, a session value, or both. The global value is the server's setting. When a client connects, the server copies the current global values into that connection's session values; after that the two are separate.

```
SHOW VARIABLES LIKE 'max_connections';
SELECT @@global.sort_buffer_size, @@session.sort_buffer_size;
SET GLOBAL sort_buffer_size = 524288;
SELECT @@global.sort_buffer_size, @@session.sort_buffer_size;
```

```
+-----------------+-------+
| Variable_name   | Value |
+-----------------+-------+
| max_connections | 300   |
+-----------------+-------+
+---------------------------+----------------------------+
| @@global.sort_buffer_size | @@session.sort_buffer_size |
+---------------------------+----------------------------+
|                    262144 |                     262144 |
+---------------------------+----------------------------+
+---------------------------+----------------------------+
| @@global.sort_buffer_size | @@session.sort_buffer_size |
+---------------------------+----------------------------+
|                    524288 |                     262144 |
+---------------------------+----------------------------+
```

After `SET GLOBAL`, the connection that ran it still has the old session value. A **new** connection starts with the new one:

```
$ mysql -e "SELECT @@global.sort_buffer_size, @@session.sort_buffer_size"
+---------------------------+----------------------------+
| @@global.sort_buffer_size | @@session.sort_buffer_size |
+---------------------------+----------------------------+
|                    524288 |                     524288 |
+---------------------------+----------------------------+
```

 That matters for connection pools: a long-lived pooled connection keeps the values it had when it was opened.

`SHOW VARIABLES` shows the session value; add `GLOBAL` (`SHOW GLOBAL VARIABLES LIKE ...`) to see the server value. The same data is in `performance_schema.global_variables` and `session_variables`, which you can join and filter like tables. Variable names are written with underscores at runtime (dashes only work as startup options).

## Dynamic or read-only

Most variables are **dynamic**: `SET` changes them while the server runs. The rest are read-only and need a restart. The manual states `Dynamic: Yes` or `No` on each variable's page, and the server answers when you try:

```
SET GLOBAL datadir = '/tmp/x';
ERROR 1238 (HY000): Variable 'datadir' is a read only variable
SET max_connections = 5;
ERROR 1229 (HY000): Variable 'max_connections' is a GLOBAL variable and should be set with SET GLOBAL
SET GLOBAL max_allowed_packet = 16M;
ERROR 1232 (42000): Incorrect argument type to variable 'max_allowed_packet'
SET GLOBAL max_allowed_packet = 16*1024*1024;   -- works
```

Note the last two lines. In an option file `16M` is fine; in a runtime `SET` the suffix is an error, but an expression works. A value outside the allowed range is not refused, it is **clamped** and you get a warning that is easy to miss:

```
SET GLOBAL max_connections = 100000000;
SHOW WARNINGS;
```

```
+---------+------+--------------------------------------------------------+
| Level   | Code | Message                                                |
+---------+------+--------------------------------------------------------+
| Warning | 1292 | Truncated incorrect max_connections value: '100000000' |
+---------+------+--------------------------------------------------------+
```

The server ended up with `max_connections = 100000`, the maximum. `performance_schema.variables_info` lists `MIN_VALUE` and `MAX_VALUE` for each numeric variable, and `SELECT @@global.name` after every `SET GLOBAL` is a good habit.

Some variables can also be set for a single statement with the `SET_VAR` hint, without changing the session:

```
SELECT /*+ SET_VAR(sort_buffer_size = 4194304) */ @@session.sort_buffer_size;
```

Returns `4194304` for that one statement; the session keeps its own value afterwards.

## Three ways to SET a global

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 194" role="img" aria-label="Three forms of SET for a global variable. SET GLOBAL changes only the running server. SET PERSIST changes the running server and writes mysqld-auto.cnf. SET PERSIST_ONLY writes mysqld-auto.cnf only.">
    <defs><marker id="a0605-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="250" height="40" rx="8" /><text x="125" y="20">SET GLOBAL</text></g>
    <g class="node node--proc"><rect x="0" y="60" width="250" height="40" rx="8" /><text x="125" y="80">SET PERSIST</text></g>
    <g class="node node--call"><rect x="0" y="140" width="250" height="40" rx="8" /><text x="125" y="160">SET PERSIST_ONLY</text></g>
    <g class="node node--ok"><rect x="450" y="0" width="290" height="64" rx="8" /><text x="595" y="21">running server</text><text x="595" y="43">value in memory</text></g>
    <g class="node node--ok"><rect x="450" y="116" width="290" height="64" rx="8" /><text x="595" y="137">mysqld-auto.cnf</text><text x="595" y="159">read at next start</text></g>
    <path class="edge" d="M250 20H448" marker-end="url(#a0605-head)" />
    <path class="edge" d="M250 80H350V44H448" marker-end="url(#a0605-head)" />
    <path class="edge" d="M250 80H350V136H448" marker-end="url(#a0605-head)" />
    <path class="edge" d="M250 160H448" marker-end="url(#a0605-head)" />
  </svg>
  <figcaption>PERSIST_ONLY is the way to set a startup-only variable without logging in to the host</figcaption>
</figure>

| Statement | Running server | `mysqld-auto.cnf` | Use it for |
|---|---|---|---|
| `SET GLOBAL name = v` | changed now | untouched | a temporary change during an incident |
| `SET PERSIST name = v` | changed now | written | a dynamic variable you want to keep |
| `SET PERSIST_ONLY name = v` | untouched | written | a read-only variable, applied at the next start |

All three need the `SYSTEM_VARIABLES_ADMIN` privilege (or the legacy `SUPER`), and `PERSIST_ONLY` also needs `PERSIST_RO_VARIABLES_ADMIN`. Without the second one:

```
ERROR 3630 (42000): Access denied; you need SYSTEM_VARIABLES_ADMIN and PERSIST_RO_VARIABLES_ADMIN privileges for this operation
```

A few variables cannot be persisted at all (the manual lists them: `datadir`, `hostname`, `log_bin` and others), and some, like `bind_address`, need an administrator who connects over TLS with a certificate that matches `persist_only_admin_x509_subject`.

```
SET GLOBAL max_connections = 300;
SET PERSIST max_connections = 500;
SET PERSIST_ONLY innodb_read_io_threads = 8;
SELECT * FROM performance_schema.persisted_variables;
SELECT @@global.max_connections, @@global.innodb_read_io_threads;
```

```
+------------------------+----------------+
| VARIABLE_NAME          | VARIABLE_VALUE |
+------------------------+----------------+
| max_connections        | 500            |
| innodb_read_io_threads | 8              |
+------------------------+----------------+
+--------------------------+---------------------------------+
| @@global.max_connections | @@global.innodb_read_io_threads |
+--------------------------+---------------------------------+
|                      500 |                               7 |
+--------------------------+---------------------------------+
```

`max_connections` runs at `500` already; `innodb_read_io_threads` still runs at `7` and the new `8` waits for a restart. The server wrote the file `mysqld-auto.cnf` in the data directory, in JSON with who and when:

```
{"Version": 2, "mysql_static_variables": {"innodb_read_io_threads": {"Value": "8", "Metadata": {"Host": "localhost", "User": "root", "Timestamp": 1798026117835634}}}, "mysql_dynamic_parse_early_variables": {"max_connections": {"Value": "500", "Metadata": {"Host": "localhost", "User": "root", "Timestamp": 1798026117835062}}}}
```

Leave the file to the server. A hand edit can leave it unparsable, and then the server reports an error and **exits** at start; the recovery is to start with `--persisted-globals-load=OFF` or `--no-defaults`, or to delete the file (which loses all persisted settings).

To apply a persisted read-only variable you need a restart. The SQL statement `RESTART` does it from a client, but only when something supervises `mysqld` (systemd or `mysqld_safe`). Started bare, as in a plain container command, it fails:

```
RESTART;
ERROR 3707 (HY000): Restart server failed (mysqld is not managed by supervisor process).
```

## The trap: persisted values outlive your files

The server reads `mysqld-auto.cnf` after the other files and after the command line. After a restart of the server above, with `max_connections = 250` in `my.cnf` and `300` in `conf.d/50-shop.cnf`:

```
SELECT @@global.max_connections, @@global.innodb_read_io_threads;
SELECT VARIABLE_NAME, VARIABLE_SOURCE, VARIABLE_PATH FROM performance_schema.variables_info
WHERE VARIABLE_NAME IN ('max_connections','innodb_read_io_threads') ORDER BY 1;
```

```
+--------------------------+---------------------------------+
| @@global.max_connections | @@global.innodb_read_io_threads |
+--------------------------+---------------------------------+
|                      500 |                               8 |
+--------------------------+---------------------------------+
+------------------------+-----------------+-------------------------------+
| VARIABLE_NAME          | VARIABLE_SOURCE | VARIABLE_PATH                 |
+------------------------+-----------------+-------------------------------+
| innodb_read_io_threads | PERSISTED       | /srv/my2/data/mysqld-auto.cnf |
| max_connections        | PERSISTED       | /srv/my2/data/mysqld-auto.cnf |
+------------------------+-----------------+-------------------------------+
```

Both option files say 250 and 300; the server runs 500. Edit the files all you like: the persisted entry wins until it is removed. The same applies to a `--max-connections=88` on the command line (the server still ran with 500 in the test). So when a variable "ignores" your `my.cnf`, look at `variables_info` and `persisted_variables` first.

`RESET PERSIST` removes entries. Note the difference between the three forms and that it never changes the running value:

```
RESET PERSIST max_connections;                  -- one entry; error if it is not there
RESET PERSIST IF EXISTS max_connections;        -- no error, only a warning
RESET PERSIST;                                  -- every entry
```

```
RESET PERSIST max_connections;
RESET PERSIST max_connections;
ERROR 3615 (HY000): Variable max_connections does not exist in persisted config file
```

In the test the server kept running with `500` after the first reset and came back with `300` (the `conf.d` value) after the restart.

## Persisting in PostgreSQL terms

| You want | PostgreSQL | MySQL |
|---|---|---|
| a quick value in a session | `SET` | `SET SESSION` |
| a cluster-wide value, kept across restarts, from SQL | `ALTER SYSTEM` + reload | `SET PERSIST` |
| a startup-only value, from SQL | `ALTER SYSTEM`, then restart | `SET PERSIST_ONLY`, then restart |
| a cluster-wide change that is **not** kept | none (reload applies what the files say) | `SET GLOBAL` |
| list what the server wrote itself | `postgresql.auto.conf`, `pg_file_settings` | `performance_schema.persisted_variables` |
| remove it | `ALTER SYSTEM RESET` | `RESET PERSIST` |
| the machine-written file wins over | `postgresql.conf` and `include_dir` files | every option file |

Pick **one owner** for each setting. If Git and Ansible own the option files, tell the team that `SET PERSIST` is for emergencies and that the incident review must end with either moving the value into code or running `RESET PERSIST`.

> **Key idea:** `SET GLOBAL` is a temporary patch, `SET PERSIST` is a hidden file that wins over all your other files, so check `persisted_variables` whenever a setting does not behave.
