---
title: "Services"
order: 6
level: installing
summary: "Starting, stopping and reading the logs of a database server under systemd: unit names, the PostgreSQL shutdown modes, the MySQL shutdown steps, and the start-up errors you will meet."
topics: ["systemd", "pg_ctl", "shutdown modes", "error log"]
takeaways:
  - "PostgreSQL stops in three modes: smart waits for sessions, fast (default) aborts them, immediate forces crash recovery."
  - "A manual PostgreSQL unit should set `TimeoutSec=infinity` so systemd does not kill a server that is still in crash recovery."
  - "On Debian the units are `postgresql` and `mysql`; on the RHEL family `postgresql-19` and `mysqld`."
  - "MySQL file-descriptor and nice settings go in a systemd `override.conf` (`LimitNOFILE`), not in `my.cnf`."
  - "A `postmaster.pid` lock error or `Unable to lock ./ibdata1` means a second server is on the same data directory."
---

## Let the service manager run it

On a server a database should be started by the service manager, not from a shell: it starts at boot, restarts after a crash if you tell it to, runs as the right user and sends logs to the right place. Systemd basics are in [systemd]({{ site.baseurl }}{% link _modules/06-03-systemd.md %}), and reading the journal in [Logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %}); here are only the database-specific parts.

| Install | PostgreSQL unit | MySQL unit |
|---|---|---|
| Debian and Ubuntu packages | `postgresql` (all clusters) and `postgresql@19-main` (one cluster) | `mysql` |
| RHEL family packages | `postgresql-19` | `mysqld` |
| Hand-made | your own unit, see below | your own unit |

```
systemctl status mysql
sudo systemctl restart postgresql-19
sudo journalctl -u mysqld --since "1 hour ago"
```

Use the package's unit when there is one. A package unit already knows the right paths, user, signals and timeouts, and the packaging tools (`pg_ctlcluster` on Debian) depend on it. If you start a server by other means the unit does not know about it.

## A PostgreSQL unit for a hand-built install

For a tarball or source build, the manual gives a unit file. The settings that matter:

```
[Unit]
Description=PostgreSQL database server
After=network-online.target
Wants=network-online.target

[Service]
Type=notify
User=postgres
ExecStart=/usr/local/pgsql/bin/postgres -D /usr/local/pgsql/data
ExecReload=/bin/kill -HUP $MAINPID
KillMode=mixed
KillSignal=SIGINT
Restart=on-failure
TimeoutSec=infinity

[Install]
WantedBy=multi-user.target
```

| Line | Why |
|---|---|
| `Type=notify` | systemd waits until the server says it is ready; needs a build with systemd support |
| `ExecReload=... -HUP` | `systemctl reload` re-reads the configuration without a restart |
| `KillSignal=SIGINT` | a stop is a **fast** shutdown, not an abrupt kill |
| `KillMode=mixed` | the signal goes to the main process, which relays it to its children |
| `TimeoutSec=infinity` | systemd's default 90 seconds would kill a server that is replaying WAL after a crash, and make the next start longer |

## MySQL and systemd

The packages ship `mysqld.service` (RPM) or `mysql.service` (Debian). The server runs as `Type=notify` and systemd is told when it is ready. Settings that systemd itself must know cannot come from `my.cnf`: put them in a drop-in file.

```
sudo systemctl edit mysqld
```

```
[Service]
LimitNOFILE=65535
```

```
sudo systemctl daemon-reload
sudo systemctl restart mysqld
```

| Need | Where |
|---|---|
| more open files | `LimitNOFILE` in the drop-in (not `open_files_limit`) |
| scheduling priority, core file size | `Nice`, `LimitCore` in the drop-in |
| time zone, an allocator library | `Environment=` lines in the drop-in, or `/etc/sysconfig/mysql` |
| a one-off server option | `systemctl set-environment MYSQLD_OPTS="--general_log=1"`, then restart; undo with `unset-environment` |
| do not initialize an empty datadir | `NO_INIT=true` in `/etc/sysconfig/mysql` |

The service name for the Debian family is `mysql` and for the RHEL family `mysqld`; the manual's examples use `mysqld`, so substitute. Because systemd manages the processes, `mysqld_safe` and `mysqld_multi` are not installed; the template unit (`mysqld@.service` or `mysql@.service`) runs several instances.

## Stopping: PostgreSQL modes

The server stops according to the signal its main process receives, and `pg_ctl stop -m MODE` is a convenient way to send it. If you do not give a mode, `pg_ctl` uses **fast**.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 170" role="img" aria-label="Three PostgreSQL shutdown modes. Smart, signal SIGTERM: refuses new connections, waits for every session to finish, then shuts down cleanly. Fast, signal SIGINT: refuses new connections, aborts transactions and disconnects sessions, writes a checkpoint and shuts down cleanly. Immediate, signal SIGQUIT: stops all processes at once without a checkpoint, so the next start runs crash recovery.">
    <defs><marker id="a0506-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="170" height="44" rx="8" /><text x="85" y="22">SIGTERM</text></g>
    <g class="node node--muted"><rect x="0" y="62" width="170" height="44" rx="8" /><text x="85" y="84">SIGINT</text></g>
    <g class="node node--muted"><rect x="0" y="124" width="170" height="44" rx="8" /><text x="85" y="146">SIGQUIT</text></g>
    <g class="node node--proc"><rect x="230" y="0" width="150" height="44" rx="8" /><text x="305" y="22">smart</text></g>
    <g class="node node--ok"><rect x="230" y="62" width="150" height="44" rx="8" /><text x="305" y="84">fast (default)</text></g>
    <g class="node node--call"><rect x="230" y="124" width="150" height="44" rx="8" /><text x="305" y="146">immediate</text></g>
    <g class="node node--muted"><rect x="440" y="0" width="300" height="44" rx="8" /><text x="590" y="22">waits for all sessions to end</text></g>
    <g class="node node--muted"><rect x="440" y="62" width="300" height="44" rx="8" /><text x="590" y="84">aborts sessions, clean stop</text></g>
    <g class="node node--muted"><rect x="440" y="124" width="300" height="44" rx="8" /><text x="590" y="146">no checkpoint: crash recovery</text></g>
    <path class="edge" d="M170 22H228" marker-end="url(#a0506-arrow)" />
    <path class="edge" d="M170 84H228" marker-end="url(#a0506-arrow)" />
    <path class="edge" d="M170 146H228" marker-end="url(#a0506-arrow)" />
    <path class="edge" d="M380 22H438" marker-end="url(#a0506-arrow)" />
    <path class="edge" d="M380 84H438" marker-end="url(#a0506-arrow)" />
    <path class="edge" d="M380 146H438" marker-end="url(#a0506-arrow)" />
  </svg>
  <figcaption>Use fast for normal stops, smart only when you can wait, immediate only in an emergency</figcaption>
</figure>

With one client running a 60-second query:

```
$ pg_ctl -D /tmp/c2 -m smart -t 3 stop
waiting for server to shut down......pg_ctl: server does not shut down
HINT: The "-m fast" option immediately disconnects sessions rather than
waiting for session-initiated disconnection.
 failed
$ pg_ctl -D /tmp/c2 -m fast stop
waiting for server to shut down.... done
server stopped
```

The client sees this:

```
FATAL:  terminating connection due to administrator command
server closed the connection unexpectedly
```

After an immediate stop the next start has to replay the log:

```
LOG:  database system was not properly shut down; automatic recovery in progress
LOG:  redo is not required
LOG:  database system is ready to accept connections
```

Do not use `SIGKILL` (`kill -9`) on the postmaster: it cannot pass the signal to its children, and it leaves shared memory and semaphores behind. To end one session without stopping the server use `pg_terminate_backend(pid)`.

## Stopping: MySQL

A stop starts with a `SHUTDOWN` statement (needs the `SHUTDOWN` privilege), `mysqladmin shutdown`, or `SIGTERM` (which is what `systemctl stop` sends). The server then stops accepting connections, closes the others, **rolls back open transactions**, flushes the InnoDB buffer pool and exits. The error log shows it:

```
$ mysqladmin -S /tmp/m/s.sock -uroot shutdown
[System] [MY-013172] [Server] Received SHUTDOWN from user root. Shutting down mysqld (Version: 8.4.13).
[System] [MY-010910] [Server] /usr/sbin/mysqld: Shutdown complete (mysqld 8.4.13)  MySQL Community Server - GPL.
```

How much InnoDB does at the end is set by `innodb_fast_shutdown`:

| Value | What happens | Use it |
|---|---|---|
| `1` (default) | skips the full purge and change-buffer merge: a *fast* shutdown | normal stops |
| `0` | *slow* shutdown: full purge and merge first, can take minutes or hours | before a major version upgrade, so the files are in the best state |
| `2` | flushes the logs and stops as if it had crashed; no committed data is lost but the next start runs crash recovery | an emergency |

## Reading start-up errors

When a server will not start, read the log first: the log file named by your service manager, or the one the server reports. The common cases are short and the messages are clear.

| Message | Meaning | Fix |
|---|---|---|
| PostgreSQL `FATAL: lock file "postmaster.pid" already exists` and `HINT: Is another postmaster (PID 586) running in data directory ...?` | a server is already running on this directory | find it; do not delete the file |
| PostgreSQL `LOG: could not bind IPv4 address "0.0.0.0": Address already in use` | another process has the port | change `port` or stop the other process |
| MySQL `[ERROR] [InnoDB] Unable to lock ./ibdata1 error: 11` repeating, then `Cannot open datafile './ibdata1'` | a second `mysqld` on the same datadir | stop the other one |
| MySQL `Different lower_case_table_names settings for server ('0') and data dictionary ('1')` | the option file changed after initialization | restore the old value |
| PostgreSQL `could not create shared memory segment` or `could not create semaphores: No space left on device` | kernel limits, with System V shared memory or semaphores | lower `shared_buffers` or `max_connections`, or raise the kernel limits (the Tuning section covers the OS side) |

```
$ postgres -D /tmp/c2 -p 5436
FATAL:  lock file "postmaster.pid" already exists
HINT:  Is another postmaster (PID 586) running in data directory "/tmp/c2"?
```

```
[ERROR] [MY-012574] [InnoDB] Unable to lock ./ibdata1 error: 11
[ERROR] [MY-012574] [InnoDB] Unable to lock ./ibdata1 error: 11
...
[ERROR] [MY-012215] [InnoDB] Cannot open datafile './ibdata1'
[ERROR] [MY-010020] [Server] Data Dictionary initialization failed.
[ERROR] [MY-010119] [Server] Aborting
```

(The MySQL server keeps retrying the lock for well over a minute before it gives up, so a start that seems to hang often means this.)

## Where the logs are

| Install | PostgreSQL | MySQL |
|---|---|---|
| Debian and Ubuntu packages | `/var/log/postgresql/postgresql-19-main.log` (shown by `pg_lsclusters`) | under `/var/log/mysql/` |
| RHEL family packages | the journal (`journalctl -u postgresql-19`), plus files if `logging_collector` is on | `/var/log/mysqld.log` |
| Containers | `docker logs NAME` | `docker logs NAME` |
| Any | `SHOW log_destination;` and `SHOW logging_collector;` | `SELECT @@log_error;` (`stderr` means the console or the service manager) |

The Configuration section turns the logging settings into a standard and the Monitoring section covers reading them.

> **Key idea:** Run the database with the service manager and the package's unit. Stop PostgreSQL with fast, never kill -9; let MySQL's shutdown roll back and flush. When a start fails, the first lines of the server's own log almost always name the cause, and two servers on one data directory is the classic.
