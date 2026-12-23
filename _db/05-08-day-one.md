---
title: "Day one"
order: 8
level: installing
summary: "A checklist for the first day of a new database server: who can reach it, who can log in, where the data and logs go, what to watch and how to recover, plus the defaults you will soon outgrow."
topics: ["checklist", "defaults", "firewall", "autostart"]
takeaways:
  - "Reaching the server and logging in are two locks: bind address plus firewall, then `pg_hba.conf` or `mysql.user`."
  - "PostgreSQL defaults to `max_connections = 100` and `shared_buffers = 128MB`; MySQL to 151 connections and a 128 MB buffer pool."
  - "Defaults are meant to start anywhere, not to run production: size memory, connections and WAL or redo before real load."
  - "Run a backup and test a restore on day one, before the first real data arrives."
  - "Write down the version, the install method and the paths of data, config and logs where the next operator will find them."
---

## The first-day list

A server that starts is not a server that is ready. The list below is short on purpose: each line is something that is cheap now and expensive after the first incident. The sections of this course that finish each item are named in the last column.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 138" role="img" aria-label="Five stages in a row. Reach: bind address, firewall and port. Authenticate: admin password, access rules and no anonymous users. Persist: a volume of its own, start at boot and disk alerts. Observe: logs on, a monitoring user and time sync. Recover: a backup job, a restore test and a runbook.">
    <defs><marker id="a0508-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="130" height="38" rx="8" /><text x="65" y="19">Reach</text></g>
    <g class="node node--proc"><rect x="153" y="0" width="130" height="38" rx="8" /><text x="218" y="19">Authenticate</text></g>
    <g class="node node--proc"><rect x="306" y="0" width="130" height="38" rx="8" /><text x="371" y="19">Persist</text></g>
    <g class="node node--proc"><rect x="459" y="0" width="130" height="38" rx="8" /><text x="524" y="19">Observe</text></g>
    <g class="node node--ok"><rect x="612" y="0" width="128" height="38" rx="8" /><text x="676" y="19">Recover</text></g>
    <path class="edge" d="M130 19H151" marker-end="url(#a0508-arrow)" />
    <path class="edge" d="M283 19H304" marker-end="url(#a0508-arrow)" />
    <path class="edge" d="M436 19H457" marker-end="url(#a0508-arrow)" />
    <path class="edge" d="M589 19H610" marker-end="url(#a0508-arrow)" />
    <text class="edge-label" x="65" y="64">bind address</text>
    <text class="edge-label" x="65" y="86">firewall</text>
    <text class="edge-label" x="65" y="108">port</text>
    <text class="edge-label" x="218" y="64">admin password</text>
    <text class="edge-label" x="218" y="86">access rules</text>
    <text class="edge-label" x="218" y="108">no anonymous</text>
    <text class="edge-label" x="371" y="64">own volume</text>
    <text class="edge-label" x="371" y="86">start at boot</text>
    <text class="edge-label" x="371" y="108">disk alerts</text>
    <text class="edge-label" x="524" y="64">logs on</text>
    <text class="edge-label" x="524" y="86">monitor user</text>
    <text class="edge-label" x="524" y="108">time sync</text>
    <text class="edge-label" x="676" y="64">backup job</text>
    <text class="edge-label" x="676" y="86">restore test</text>
    <text class="edge-label" x="676" y="108">runbook</text>
  </svg>
  <figcaption>Five questions to answer before real data arrives</figcaption>
</figure>

| Stage | Check | PostgreSQL | MySQL | Finished in |
|---|---|---|---|---|
| Reach | which interfaces listen | `listen_addresses` (default `localhost`; restart to change) | `bind_address` (observed default `*`) | Configuration |
| Reach | who may connect at the network | firewall allows only the application and admin hosts on 5432 | same on 3306 (33060 for the X protocol) | the [firewalls]({{ site.baseurl }}{% link _modules/09-25-firewalls.md %}) lesson |
| Authenticate | a password on the admin account, no open default | `pg_hba.conf` with `scram-sha-256` or `peer` | no empty or remote `root`, no anonymous user | Users & access |
| Persist | data on its own volume and a known path | `SHOW data_directory` | `SELECT @@datadir` | the Data directory lesson |
| Persist | the service starts at boot | `systemctl is-enabled postgresql-19` | `systemctl is-enabled mysqld` | the Services lesson |
| Persist | alerts before the disk fills | data, WAL and logs | data, binary logs and logs | Monitoring |
| Observe | the error log is where you expect | `SHOW log_destination` | `SELECT @@log_error` | Configuration, Monitoring |
| Observe | a clock you can trust | NTP or chrony, see [system time]({{ site.baseurl }}{% link _modules/07-05-system-time.md %}) | the same | |
| Recover | a backup and a tested restore | dumps and base backups | dumps and physical copies | Backups & PITR |

## Prove what you installed

Before you hand the server over, record what is actually running. The answers go to the person who will operate it next.

```
postgres=# select version();
                                                         version
----------------------------------------------------------------------------------------------------------------------------
 PostgreSQL 19.0 (Debian 19.0-2.pgdg13+1) on aarch64-unknown-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
```

```
mysql> select version(), @@version_comment;
+-----------+------------------------------+
| version() | @@version_comment            |
+-----------+------------------------------+
| 8.4.13    | MySQL Community Server - GPL |
+-----------+------------------------------+
```

Also note the install method (which repository, which package or image tag), the data, configuration and log paths from the earlier lessons, and the unit name.

## Defaults you will outgrow

The defaults let the server start on a laptop or a small virtual machine, and they are the same on a 64 GB server. A production server needs them reviewed, which is the Tuning section's job. These are what a fresh server reports:

| Setting | PostgreSQL 19 | MySQL 8.4 |
|---|---|---|
| Connections | `max_connections` = 100 | `max_connections` = 151 |
| Main memory cache | `shared_buffers` = 128MB | `innodb_buffer_pool_size` = 128 MB |
| Write-ahead capacity | WAL segment 16 MB (set at `initdb`); checkpoint settings | `innodb_redo_log_capacity` = 100 MB |
| Character handling | from the locale given to `initdb` (UTF8 here) | `utf8mb4`, collation `utf8mb4_0900_ai_ci` |
| Time zone | from the system at `initdb` (`Etc/UTC` here) | `SYSTEM`, the operating system's |
| Corruption detection | data checksums on | page checksums on (the InnoDB default) |

```
mysql> select @@innodb_buffer_pool_size/1024/1024 as pool_mb, @@max_connections, @@innodb_redo_log_capacity/1024/1024 as redo_mb, @@character_set_server, @@collation_server;
+--------------+-------------------+--------------+------------------------+--------------------+
| pool_mb      | @@max_connections | redo_mb      | @@character_set_server | @@collation_server |
+--------------+-------------------+--------------+------------------------+--------------------+
| 128.00000000 |               151 | 100.00000000 | utf8mb4                | utf8mb4_0900_ai_ci |
+--------------+-------------------+--------------+------------------------+--------------------+
```

> **Note:** Do not raise `max_connections` first when an application complains about connections. Each connection costs memory in both engines, and the better fixes (a pooler, fewer idle connections) are in the Tuning section.

## Decisions to write down now

| Decision | Why it is a day-one decision |
|---|---|
| Who owns the data and config in version control | a server edited by hand and not recorded cannot be rebuilt; keep `postgresql.conf`, `pg_hba.conf` and `my.cnf` in your configuration management |
| How major upgrades will happen | the calendar from the Versions lesson, and a staging copy to try it on |
| What the application connects with | a limited account, never the superuser or `root` (Users & access) |
| What "backed up" means | how often, how long kept, where, and the restore time you can accept |
| Who gets the alerts | a database that pages nobody is not monitored |

> **Key idea:** The first day is for closing doors and leaving notes: reach and login restricted on purpose, data and logs where you decided, a backup that has been restored once, and the defaults recorded as defaults you intend to change.
