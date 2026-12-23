---
title: "PostgreSQL logs"
order: 6
level: configuration
summary: "Where PostgreSQL writes its server log, how to turn on the logging collector, rotate and format lines, and which log settings to know on day one."
topics: ["logging_collector", "log_line_prefix", "jsonlog", "log_destination"]
takeaways:
  - "By default the server logs to standard error only; `logging_collector = on` adds files and rotation, and needs a restart."
  - "`log_line_prefix` sets what every line says: `%m [%p] %q%u@%d app=%a ` adds user, database and app."
  - "Add `jsonlog` to `log_destination` for machine-readable lines; `current_logfiles` names the files in use."
  - "`log_connections`, `log_disconnections` and `log_temp_files` are off by default; `log_checkpoints` and `log_lock_waits` are on."
  - "`log_statement` can write plaintext passwords to the log, so prefer `ddl` over `all`."
---

## Where the log goes

The **server log** is where PostgreSQL reports startup and shutdown, errors, warnings, checkpoints and, if you ask, connections and slow statements. It is the first place to look when something is wrong. The destination is set by `log_destination`, a comma-separated list:

| Value | Output |
|---|---|
| `stderr` | the default: the process's standard error |
| `csvlog` | CSV file with fixed columns (needs the collector) |
| `jsonlog` | one JSON object per line (needs the collector) |
| `syslog` | the host's syslog daemon (you must configure syslog to keep the facility) |

Standard error is fine when something else captures it. In the official container image that something is Docker: `docker logs` is the PostgreSQL log. Under a service manager that captures standard error, the journal holds it (see [System logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %})). On a plain host, you usually want PostgreSQL to write files itself, with the **logging collector**.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="Where PostgreSQL writes its log. Server processes write to standard error. With logging_collector on, the collector writes the text log postgresql-Wed.log and, with jsonlog in log_destination, a JSON file postgresql-Wed.json. With syslog in log_destination the messages go to the syslog daemon instead.">
    <defs><marker id="a0606-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="60" width="170" height="60" rx="8" /><text x="85" y="79">server</text><text x="85" y="101">processes</text></g>
    <g class="node node--call"><rect x="250" y="60" width="190" height="60" rx="8" /><text x="345" y="79">logging</text><text x="345" y="101">collector</text></g>
    <g class="node node--ok"><rect x="500" y="0" width="240" height="44" rx="8" /><text x="620" y="22">log/postgresql-Wed.log</text></g>
    <g class="node node--ok"><rect x="500" y="60" width="240" height="44" rx="8" /><text x="620" y="82">log/postgresql-Wed.json</text></g>
    <g class="node node--muted"><rect x="500" y="150" width="240" height="44" rx="8" /><text x="620" y="172">syslog daemon</text></g>
    <path class="edge" d="M170 90H248" marker-end="url(#a0606-head)" />
    <text class="edge-label" x="209" y="78">stderr</text>
    <path class="edge" d="M440 80H470V22H498" marker-end="url(#a0606-head)" />
    <text class="edge-label" x="470" y="12">stderr</text>
    <path class="edge" d="M440 90H498" marker-end="url(#a0606-head)" />
    <text class="edge-label" x="469" y="112">jsonlog</text>
    <path class="edge" d="M85 120V172H498" marker-end="url(#a0606-head)" />
    <text class="edge-label" x="300" y="164">syslog</text>
  </svg>
  <figcaption>The logging collector gives you rotation and JSON; syslog hands the messages to the host</figcaption>
</figure>

The collector is a background process that reads standard error and writes files. It never drops a message (under extreme load, sessions wait for it), and it is the only way to get `jsonlog` and `csvlog`. Switching it on is a restart, because `logging_collector` has context `postmaster`:

```
# conf.d/30-logging.conf
logging_collector = on
log_destination = 'stderr,jsonlog'
log_directory = 'log'
log_filename = 'postgresql-%a.log'
log_rotation_age = 1d
```

After a reload the server tells you what it could not do, and the view lists what waits for the restart:

```
LOG:  parameter "logging_collector" cannot be changed without restarting the server
```

```
       name        | setting | pending_restart 
-------------------+---------+-----------------
 logging_collector | off     | t
(1 row)
```

After the restart, the file `current_logfiles` in the data directory names the files in use, which is what a log shipper should read:

```
$ cat $PGDATA/current_logfiles
stderr log/postgresql-Wed.log
jsonlog log/postgresql-Wed.json
```

| Setting | Default | Meaning |
|---|---|---|
| `log_directory` | `log` | folder for the files; relative to the data directory |
| `log_filename` | `postgresql-%Y-%m-%d_%H%M%S.log` | a `strftime` pattern; `.csv` or `.json` replaces the suffix for those formats |
| `log_rotation_age` | 24 hours | start a new file after this time (`0` disables) |
| `log_rotation_size` | 10 MB | start a new file after this size (`0` disables) |
| `log_truncate_on_rotation` | off | overwrite a file of the same name when time-based rotation opens it |
| `log_file_mode` | `0600` | permissions; keep the logs private, they can hold data |

## Rotation and cleanup

PostgreSQL rotates files, but with the default name pattern it never deletes old ones, so the disk fills slowly. Two simple designs:

- **Self-cleaning names.** `log_filename = 'postgresql-%a.log'` with `log_rotation_age = 1d` and `log_truncate_on_rotation = on` keeps one file per weekday and overwrites it a week later. Seven days of history, no extra tool. Truncation happens only for time-based rotation, so set `log_rotation_size = 0` with this design: a size trigger would reopen the same name without clearing it.
- **External rotation.** Keep the timestamped names and let `logrotate` or a cleanup job remove old files; the System logs lesson shows `logrotate`.

To rotate right now, for example before you hand a file to someone:

```
SELECT pg_rotate_logfile();
$ pg_ctl -D $PGDATA logrotate
server signaled to rotate log file
```

## What a line says

`log_line_prefix` is a template that starts every line. The default `'%m [%p] '` gives only a time and a process number, which is not enough to find out who ran a slow query. These escapes are the useful ones:

| Escape | Prints |
|---|---|
| `%m` | time with milliseconds (`%t` without) |
| `%p` | process ID of the backend |
| `%u` `%d` | user name, database name |
| `%a` | application name (the client sets it) |
| `%h` `%r` | client host (and port) |
| `%c` | session ID; ties together lines from one connection |
| `%l` | line number within the session |
| `%e` | SQLSTATE error code |
| `%q` | prints nothing but stops the prefix for processes without a session, so background lines have no `user@db` |

A good starting point is `'%m [%p] %q%u@%d app=%a '`. With connections and slow statements switched on, a short session looks like this:

```
2026-12-23 11:39:09.671 UTC [889] LOG:  database system is ready to accept connections
2026-12-23 11:39:14.026 UTC [907] shop_app@shop app=[unknown] LOG:  connection authenticated: user="shop_app" method=trust (/var/lib/postgresql/19/docker/pg_hba.conf:117)
2026-12-23 11:39:14.026 UTC [907] shop_app@shop app=[unknown] LOG:  connection authorized: user=shop_app database=shop application_name=psql
2026-12-23 11:39:14.433 UTC [907] shop_app@shop app=psql LOG:  duration: 403.805 ms  statement: SELECT pg_sleep(0.4)
2026-12-23 11:39:14.434 UTC [907] shop_app@shop app=psql ERROR:  relation "orders" does not exist at character 15
2026-12-23 11:39:14.434 UTC [907] shop_app@shop app=psql STATEMENT:  SELECT * FROM orders
2026-12-23 11:39:14.434 UTC [907] shop_app@shop app=psql LOG:  disconnection: session time: 0:00:00.408 user=shop_app database=shop host=[local]
```

The first line is from a background process, so `%q` cut the prefix there. The application name is `[unknown]` until the client has sent it, which happens after the connection lines. An `ERROR` line is followed by a `STATEMENT` line because `log_min_error_statement` defaults to `error`.

## Settings to know on day one

| Setting | Default | Why you care |
|---|---|---|
| `log_connections` | empty (nothing) | a list: `receipt`, `authentication`, `authorization`, `setup_durations`, or `all`. Failed logins are always logged |
| `log_disconnections` | `off` | adds session time to each disconnect |
| `log_min_duration_statement` | `-1` (off) | log statements slower than this; the Monitoring section shows how to use it |
| `log_lock_waits` | `on` | a message when a session waits longer than `deadlock_timeout` (1 s) for a lock |
| `log_checkpoints` | `on` | one line per checkpoint with buffers written and time spent |
| `log_temp_files` | `-1` (off) | log each temporary file when it is deleted; `0` logs all, a size logs the large ones |
| `log_autovacuum_min_duration` | 10 min | log autovacuum runs longer than this |
| `log_statement` | `none` | `ddl`, `mod` or `all` |
| `log_timezone` | `GMT` built in, usually set by `initdb` | the zone of the timestamps; keep the whole fleet on UTC |
| `log_min_messages` | `warning` | the lowest severity written |

Most of these are `sighup` or `superuser` settings, so a reload is enough; `log_connections` and `log_disconnections` take effect for new connections.

> **Note:** `log_statement` and the statement text in `ERROR` lines can contain **plaintext passwords** (`CREATE ROLE ... PASSWORD '...'`) and customer data. `ddl` is a reasonable value in production; use `all` only for short, deliberate debugging, restrict who can read the log files, and treat the logs as sensitive when you ship them.

## JSON lines

With `jsonlog` each entry is one JSON object with named fields, so a log shipper does not need a regular expression:

```
{"timestamp":"2026-12-23 11:39:14.433 UTC","user":"shop_app","dbname":"shop","pid":907,"remote_host":"[local]","session_id":"6b2bb2e2.38b","line_num":3,"ps":"SELECT","session_start":"2026-12-23 11:39:14 UTC","vxid":"0/0","txid":0,"error_severity":"LOG","message":"duration: 403.805 ms  statement: SELECT pg_sleep(0.4)","application_name":"psql","backend_type":"client backend","query_id":0}
```

`jq` turns that into a quick report from the shell:

```
$ jq -r 'select(.error_severity=="ERROR") | [.timestamp,.user,.message] | @tsv' log/postgresql-Wed.json
```

The Observability course shows how to [collect and query logs]({{ site.baseurl }}{% link _obs/11-02-loki.md %}) in one place. Keep the text log too during a transition: the JSON file is an addition, not a replacement, until your tooling reads it.

> **Key idea:** Decide the log destination, rotation and `log_line_prefix` on day one, because the first outage will be debugged from whatever you chose today.
