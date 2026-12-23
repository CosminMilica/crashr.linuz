---
title: "MySQL error log"
order: 7
level: configuration
summary: "The MySQL error log: where it goes, how to read a line, verbosity and suppression, the JSON sink, the error_log table, and rotation with FLUSH ERROR LOGS."
topics: ["log_error", "log_error_verbosity", "error_log table", "FLUSH ERROR LOGS"]
takeaways:
  - "`log_error` names the file; `stderr` (the container default) means the log is whatever captures standard error."
  - "`log_error_verbosity` 1, 2, 3 means errors, plus warnings (default), plus notes; a failed login is only a note."
  - "The error log holds server events, not queries; the slow query log is separate and is covered in Monitoring."
  - "`performance_schema.error_log` lets you read recent events with SQL, from a fixed-size memory buffer."
  - "MySQL never rotates the error log by itself: rename the file, then run `FLUSH ERROR LOGS`."
---

## What the error log is

MySQL keeps several logs. The **error log** is the one you always have: it records startup and shutdown, errors, warnings and notes about what the server is doing (crash recovery, a corrupt table, a failed replication thread, the TLS certificate it loaded). It does **not** contain your queries. The slow query log and the general log are separate files and belong to the Monitoring section; the binary log is covered by Backups and Replication.

Each line has the same shape:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>2026-12-23T11:42:14.872317Z</code><small>time, UTC</small></span>
    <span class="part part--plain"><code> </code><small></small></span>
    <span class="part part--2"><code>0</code><small>thread</small></span>
    <span class="part part--plain"><code> </code><small></small></span>
    <span class="part part--4"><code>[Warning]</code><small>priority</small></span>
    <span class="part part--plain"><code> </code><small></small></span>
    <span class="part part--3"><code>[MY-010068]</code><small>error code</small></span>
    <span class="part part--plain"><code> </code><small></small></span>
    <span class="part part--1"><code>[Server]</code><small>subsystem</small></span>
  </div>
  <figcaption>The message text follows: here "CA certificate ca.pem is self signed."</figcaption>
</figure>

Priorities are `System` (always logged), `Error`, `Warning` and `Note`. The error code `MY-010068` is stable: it is what you search for in the manual and what you put in a suppression list.

```
2026-12-23T11:42:14.486091Z 0 [System] [MY-015015] [Server] MySQL Server - start.
2026-12-23T11:42:14.668033Z 0 [System] [MY-010116] [Server] /usr/sbin/mysqld (mysqld 8.4.13) starting as process 1039
2026-12-23T11:42:14.670450Z 1 [System] [MY-013576] [InnoDB] InnoDB initialization has started.
2026-12-23T11:42:14.770985Z 1 [System] [MY-013577] [InnoDB] InnoDB initialization has ended.
2026-12-23T11:42:14.872317Z 0 [Warning] [MY-010068] [Server] CA certificate ca.pem is self signed.
2026-12-23T11:42:14.878029Z 0 [System] [MY-010931] [Server] /usr/sbin/mysqld: ready for connections. Version: '8.4.13'  socket: '/srv/my2/mysqld.sock'  port: 3307  MySQL Community Server - GPL.
```

Timestamps are UTC by default. `log_timestamps = SYSTEM` switches to the host's zone, which is rarely what you want on a fleet.

## Where it goes

The variable `log_error` holds the destination, set by the `--log-error` option:

| Setting | Result |
|---|---|
| no `log-error` | standard error (`log_error` shows `stderr`); this is how the official image runs, so `docker logs` is the error log |
| `log-error` with no name | `HOSTNAME.err` in the data directory |
| `log-error=/var/log/mysql/error.log` | that file; a relative name is placed under the data directory |

Packages usually set a file under `/var/log`. If the server cannot write there, it cannot create the file after a flush, so give `mysql` write access to the directory. The server also reads the previous crash trace from this file at startup.

```
SELECT @@log_error, @@log_error_services, @@log_error_verbosity, @@log_timestamps;
```

```
+-------------+----------------------------------------+-----------------------+------------------+
| @@log_error | @@log_error_services                   | @@log_error_verbosity | @@log_timestamps |
+-------------+----------------------------------------+-----------------------+------------------+
| stderr      | log_filter_internal; log_sink_internal |                     2 | UTC              |
+-------------+----------------------------------------+-----------------------+------------------+
```

## Filters and sinks

The error log is a small pipeline of **components**, named in `log_error_services`: filters decide which events survive, sinks write them somewhere. Order matters.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 218" role="img" aria-label="The MySQL error log pipeline. Every server event passes the filter component log_filter_internal and then reaches the sink components: log_sink_internal writes the traditional error.log or standard error, log_sink_json writes error.log.00.json, and the error_log table in performance_schema is filled too.">
    <defs><marker id="a0607-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="70" width="150" height="60" rx="8" /><text x="75" y="89">server</text><text x="75" y="111">event</text></g>
    <g class="node node--call"><rect x="210" y="70" width="230" height="60" rx="8" /><text x="325" y="89">log_filter_internal</text><text x="325" y="111">log_error_verbosity</text></g>
    <g class="node node--ok"><rect x="520" y="0" width="220" height="56" rx="8" /><text x="630" y="17">log_sink_internal</text><text x="630" y="39">error.log or stderr</text></g>
    <g class="node node--muted"><rect x="520" y="78" width="220" height="56" rx="8" /><text x="630" y="95">log_sink_json</text><text x="630" y="117">error.log.00.json</text></g>
    <g class="node node--ok"><rect x="520" y="156" width="220" height="56" rx="8" /><text x="630" y="173">performance_schema</text><text x="630" y="195">.error_log table</text></g>
    <path class="edge" d="M150 100H208" marker-end="url(#a0607-head)" />
    <path class="edge" d="M440 100H480V28H518" marker-end="url(#a0607-head)" />
    <path class="edge" d="M440 100H480V106H518" marker-end="url(#a0607-head)" />
    <path class="edge" d="M440 100H480V184H518" marker-end="url(#a0607-head)" />
  </svg>
  <figcaption>Filters decide what is kept, sinks decide where it goes; the default pipeline is one filter and one sink</figcaption>
</figure>

| Component | Role |
|---|---|
| `log_filter_internal` | the default filter: applies `log_error_verbosity` and `log_error_suppression_list` |
| `log_filter_dragnet` | rule-based filter for per-code or per-subsystem rules (rarely needed) |
| `log_sink_internal` | the traditional text format shown above |
| `log_sink_json` | one JSON object per line, in a second file |
| `log_sink_syseventlog` | the host's system log (syslog, or the Windows Event Log) |

A sink such as JSON is a component you install, then add to the list. It writes to `FILE_NAME.NN.json`, based on the name of `log_error`:

```
INSTALL COMPONENT 'file://component_log_sink_json';
SET GLOBAL log_error_services = 'log_filter_internal; log_sink_internal; log_sink_json';
```

```
$ tail -n 1 /srv/my2/error.log.00.json
{ "prio" : 3, "err_code" : 10926, "component" : "sha256_password", "subsystem" : "Server", "source_file" : "sql_authentication.cc", "function" : "login_failed_error", "msg" : "Access denied for user 'root'@'localhost' (using password: YES)", "time" : "2026-12-23T11:36:23.997295Z", "ts" : 1798025783997, "thread" : 17, "err_symbol" : "ER_ACCESS_DENIED_ERROR_WITH_PASSWORD", "SQL_state" : "HY000", "label" : "Note" }
```

If `log_error` is `stderr`, every sink also writes to the console. For a Kubernetes or Docker setup that is what you want: leave the pipeline alone and let the platform collect the standard error.

## Verbosity and noise

`log_error_verbosity` sets how much the default filter keeps:

| Value | Keeps |
|---|---|
| 1 | errors |
| 2 | errors and warnings (the default) |
| 3 | errors, warnings and notes |

It is dynamic, so you can raise it for an investigation. Notes include failed logins, which is why they matter for security checks:

```
SET GLOBAL log_error_verbosity = 3;
$ mysql -uroot -pbad -e 'select 1'
ERROR 1045 (28000): Access denied for user 'root'@'localhost' (using password: YES)
$ tail -n 1 /srv/my2/error.log
2026-12-23T11:42:33.745408Z 11 [Note] [MY-010926] [Server] Access denied for user 'root'@'localhost' (using password: YES)
```

At the default level `2` that line is **not** written, so an error log at the default level will not show a password-guessing attempt. Put it back to `2` when the investigation ends: level 3 is noisy.

A warning you have looked at and accepted, like the self-signed CA certificate in a lab, can be suppressed by code with `log_error_suppression_list`:

```
SET PERSIST log_error_suppression_list = 'MY-010068';
```

After the next start the `MY-010068` warning is gone from the log. Do this only for known noise, and never for errors.

## Read it with SQL

The `error_log` table in `performance_schema` keeps the most recent events in memory in a fixed-size ring buffer, so you can read the log through a normal database account instead of the file system. Older events are discarded when it is full, so it is not an archive.

```
SELECT LOGGED, PRIO, ERROR_CODE, SUBSYSTEM, LEFT(DATA, 60) AS DATA
FROM performance_schema.error_log
WHERE LOGGED > NOW() - INTERVAL 5 MINUTE ORDER BY LOGGED DESC LIMIT 4;
```

```
+----------------------------+--------+------------+-----------+--------------------------------------------------------------+
| LOGGED                     | PRIO   | ERROR_CODE | SUBSYSTEM | DATA                                                         |
+----------------------------+--------+------------+-----------+--------------------------------------------------------------+
| 2026-12-23 11:42:32.962580 | System | MY-010931  | Server    | /usr/sbin/mysqld: ready for connections. Version: '8.4.13'   |
| 2026-12-23 11:42:32.955504 | System | MY-013602  | Server    | Channel mysql_main configured to support TLS. Encrypted conn |
| 2026-12-23 11:42:32.848024 | System | MY-013577  | InnoDB    | InnoDB initialization has ended.                             |
| 2026-12-23 11:42:32.754171 | System | MY-013576  | InnoDB    | InnoDB initialization has started.                           |
+----------------------------+--------+------------+-----------+--------------------------------------------------------------+
```

That makes it easy to give an application team or a monitoring user read access to the log (`GRANT SELECT ON performance_schema.error_log`) without giving them a shell. The structured columns also help a query such as "warnings and errors in the last hour".

## Rotation

The server does not rotate the error log and never deletes it. The documented way is: rename the file, then ask the server to reopen it.

```
$ mv /srv/my2/error.log /srv/my2/error.log.1
$ mysqladmin flush-logs error          # or SQL: FLUSH ERROR LOGS
$ ls -l /srv/my2/error.log
-rw-r----- 1 mysql mysql 0 Dec 23 11:42 /srv/my2/error.log
```

After the rename the server still writes to the renamed file, because it holds the open file; the flush makes it create a new file under the old name. A `logrotate` rule does the same two steps on a schedule (the [System logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %}) lesson explains `logrotate`). When `log_error` is `stderr` there is no file and nothing to rotate: the platform owns the log.

> **Key idea:** Know where `log_error` points, keep verbosity at 2, remember that failed logins only show at level 3, and rotate with rename plus `FLUSH ERROR LOGS`.
