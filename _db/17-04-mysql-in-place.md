---
title: "MySQL in place"
order: 4
level: upgrades-and-migrations
summary: "A real MySQL 8.0 to 8.4 upgrade on a data directory: the MySQL Shell upgrade checker, the slow shutdown, what the new server upgrades at startup, the failures that follow a removed setting or account plugin, and rolling upgrades of replicas."
topics: ["util.checkForServerUpgrade", "innodb_fast_shutdown", "8.0 to 8.4", "rolling upgrade"]
takeaways:
  - "`util.checkForServerUpgrade()` in MySQL Shell checks a running 8.0 server against a target version and exits with a count of errors, warnings and notices."
  - "Before shutting down the old server, set `innodb_fast_shutdown` to 0 or 1; the value 2 leaves redo work that the new version should not inherit."
  - "The new server upgrades the data dictionary and system schemas on its first start; a failure later in startup does not undo that."
  - "8.4 refuses to start with the removed `default_authentication_plugin`, and users on `mysql_native_password` get error 1524."
  - "Upgrade replicas first, then switch over and upgrade the old source; a newer source feeding an older replica is not supported."
---

## The shape of an in-place upgrade

An in-place upgrade stops the old server, puts the new binaries on the same data directory and starts them. The new server notices that the data is from an older release and converts what it must, then carries on. For MySQL this is the supported route between 8.0 and 8.4, and between 8.4 releases. Both runs below used one Docker volume for `/var/lib/mysql`, first mounted into a `mysql:8.0` container and then into `mysql:8.4`.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 196" role="img" aria-label="The in-place upgrade of MySQL. Run the upgrade checker against the old server and fix what it reports. Take a backup. Set innodb_fast_shutdown to 0 and stop the old server. Start the new binaries on the same data directory. The new server upgrades the data dictionary, then the system tables and sys schema. Check the data, accounts and error log. There is no way back except the backup.">
    <defs><marker id="b1704-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="2" y="2" width="170" height="40" rx="8" /><text x="87" y="22">1 checker</text></g>
    <g class="node node--proc"><rect x="212" y="2" width="170" height="40" rx="8" /><text x="297" y="22">2 backup</text></g>
    <g class="node node--call"><rect x="422" y="2" width="170" height="40" rx="8" /><text x="507" y="22">3 slow stop</text></g>
    <g class="node node--call"><rect x="632" y="2" width="128" height="40" rx="8" /><text x="696" y="22">4 swap</text></g>
    <path class="edge" d="M172 22H210" marker-end="url(#b1704-head)" />
    <path class="edge" d="M382 22H420" marker-end="url(#b1704-head)" />
    <path class="edge" d="M592 22H630" marker-end="url(#b1704-head)" />
    <path class="edge" d="M696 42V84H590" marker-end="url(#b1704-head)" />
    <g class="node node--ok"><rect x="250" y="64" width="340" height="40" rx="8" /><text x="420" y="84">5 start: dictionary, then server</text></g>
    <path class="edge" d="M250 84H174" marker-end="url(#b1704-head)" />
    <g class="node node--ok"><rect x="2" y="64" width="170" height="40" rx="8" /><text x="87" y="84">6 verify</text></g>
    <g class="node node--muted"><rect x="250" y="142" width="340" height="40" rx="8" /><text x="420" y="162">no way back except 2</text></g>
    <path class="edge" d="M420 104V140" marker-end="url(#b1704-head)" />
  </svg>
  <figcaption>The slow stop leaves InnoDB in a state any release can read; the first start of the new server is the point of no return</figcaption>
</figure>

## 1. The upgrade checker

MySQL Shell (`mysqlsh`, shipped in the `mysql:8.4` image) has a checker that reads the **old** server and tells you what will break when you move to the target version. It changes nothing. Connect to the 8.0 server and name the target:

```
$ mysqlsh --js --uri root@my-old:3306 -e "util.checkForServerUpgrade('root@my-old:3306', {targetVersion: '8.4', password: 'pw'})"
The MySQL server at my-old:3306, version 8.0.46 - MySQL Community
Server - GPL, will now be checked for compatibility issues for upgrade to MySQL
8.4.10.

1) Removed system variables (removedSysVars)
   No issues found

2) System variables with new default values (sysVarsNewDefaults)
   Warning: Following system variables that are not defined in your
   configuration file will have new default values. ...
   innodb_adaptive_hash_index - default value will change from ON to OFF.
   innodb_change_buffering - default value will change from all to none.
   innodb_io_capacity - default value will change from 200 to 10000.
   ...
5) Check for deprecated or invalid user authentication methods.
(authMethodUsage)
   Warning: The following users are using the 'mysql_native_password'
   authentication method which is deprecated as of MySQL 8.0.34 and will be
   removed in a future release. ...
   - legacy@%
...
11) Checks for user privileges that will be removed (invalidPrivileges)
   Notice: The following users have the SET_USER_ID privilege which will be
   removed as part of the upgrade process:
   - 'root'@'%'
   - 'root'@'localhost'
...
Errors:   0
Warnings: 21
Notices:  2
```

(The shop tables passed every check. The `legacy` account was added on purpose to show an authentication warning.) Each numbered block has a name in brackets that you can search for. Read the three levels like this:

| Level | Meaning | Action |
|---|---|---|
| Error | the upgrade will fail or the server will not start | fix before the window |
| Warning | behavior changes, or something deprecated | decide, and note it |
| Notice | information | read it |

The warnings about **new defaults** are the long list you should read slowly. If you rely on the old value (a tuned `innodb_io_capacity`, say), write it into your option file before the upgrade so that it stays. The manual lists the 8.4 changes, among them the adaptive hash index switched off, change buffering off, a much higher I/O capacity, a bigger log buffer and `O_DIRECT` flushing.

The checker can also read your option file, which is how it finds removed settings. With `default_authentication_plugin=mysql_native_password` in a file passed through `configPath`, block 7 becomes an error and the summary ends with:

```
7) Check for deprecated or invalid default authentication methods in system
variables. (deprecatedDefaultAuth)
   The following variables have problems with their set authentication method:

   Error: default_authentication_plugin - mysql_native_password authentication
      method was removed and it must be corrected before upgrading to 8.4.0
      release.
...
Errors:   1
ERROR: 1 errors were found. Please correct these issues before upgrading to avoid compatibility issues.
```

The manual also asks for two checks outside the tool: `mysqlcheck --all-databases --check-upgrade` for obsolete data types and orphan files, and a look for partitioned tables whose engine does not support partitioning natively (only InnoDB does). Also look for new reserved words that your tables or queries use as names.

## 2. Backup and slow shutdown

Take a backup that includes the `mysql` schema (the Backups section). Then set the shutdown mode on the running old server, so that InnoDB finishes its background work and leaves nothing for the new version to interpret:

```
mysql> SET GLOBAL innodb_fast_shutdown = 0;
```

| Value | Shutdown | Use for upgrades |
|---|---|---|
| `0` | slow: purge and change-buffer merge complete first | yes, the cleanest, can take long on a busy server |
| `1` | fast, the default | yes |
| `2` | cold, only flushes the log | no, set it back to 0 or 1 first |

If you use XA transactions, run `XA RECOVER` first and commit or roll back what it lists. Then stop the server cleanly (`mysqladmin shutdown`, `systemctl stop mysqld`, or `docker stop` with a generous timeout, because the default 10 seconds is short for a slow shutdown).

## 3. Start the new version

Swap the packages (or the image tag) and start on the same data directory. In a container that is the same volume, a new tag. The first start does the upgrade itself, in two ordered steps that you can read in the error log:

```
[System] [MY-011090] [Server] Data dictionary upgrading from version '80023' to '80300'.
[System] [MY-013413] [Server] Data dictionary upgrade from version '80023' to '80300' completed.
[System] [MY-013381] [Server] Server upgrade from '80046' to '80413' started.
[System] [MY-013381] [Server] Server upgrade from '80046' to '80413' completed.
```

| Step | Upgrades | Log marker |
|---|---|---|
| Data dictionary | the tables in `mysql` that describe your objects, `performance_schema`, `INFORMATION_SCHEMA` | `Data dictionary upgrading` |
| Server | the other system tables, the `sys` schema, user schemas | `Server upgrade` |

You do not run `mysql_upgrade` any more: the server does both steps. Two things stay manual: the contents of the time zone tables (reload them with the usual `mysql_tzinfo_to_sql` procedure) and, on the 8.4 line, spatial indexes (the manual recommends dropping and recreating them for 8.4.4 and later). The server option `--upgrade` controls the automatic work: `AUTO` (default) does everything, `MINIMAL` does only the dictionary, and `NONE` refuses to start if the dictionary needs an upgrade.

## When the first start fails

The upgrade of the data happened **before** the server read the rest of its configuration. In this run the option file still contained a setting that 8.4 removed:

```
[System] [MY-013381] [Server] Server upgrade from '80046' to '80413' completed.
...
[ERROR] [MY-000067] [Server] unknown variable 'default_authentication_plugin=mysql_native_password'.
[ERROR] [MY-010119] [Server] Aborting
```

The container exited, and the data directory was already an 8.4 one: there is no starting 8.0 on it again. The fix is to delete the line and start 8.4 again, which is what the checker's error was for. The same applies to anything that fails after the dictionary step. So the checker is not optional, and "restore the backup" is the only real rollback.

One more surprise is accounts. In 8.4 the `mysql_native_password` plugin is not loaded by default, so a user created with it cannot log in:

```
$ mysql -ulegacy -ppw1 -e "select 1"
ERROR 1524 (HY000): Plugin 'mysql_native_password' is not loaded
mysql> ALTER USER 'legacy'@'%' IDENTIFIED WITH caching_sha2_password BY 'pw1';
$ mysql -ulegacy -ppw1 -e "select current_user()"
legacy@%
```

Find these accounts before the window (the checker lists them, as `legacy@%` above), and have the application owners change the passwords, since the hash must be recomputed. See the Users and access section for the authentication plugins. After the upgrade, check what changed:

```
mysql> SELECT version(), (SELECT COUNT(*) FROM shop.orders) AS orders;
8.4.13	14
mysql> SELECT @@innodb_buffer_pool_instances, @@innodb_io_capacity;
1	10000
```

Read the whole error log once, then the application's logs, then your monitoring for query times: new optimizer versions occasionally pick other plans, and the Query plans section shows how to compare.

## Replication topologies

A source and its replicas run different versions during the work. The rule is fixed: a replica may be newer than its source, never older. So the order is:

1. Upgrade the replicas, farthest from the source first (replicas of replicas before replicas). Each one stops, gets new binaries, starts (it upgrades itself, with binary logging off during the upgrade) and you run `START REPLICA`.
2. When only the source is left on the old version, switch over: stop client writes, wait until one replica has applied everything, promote it, and make the old source a replica.
3. Upgrade the old source, then add it back.

In a multi-source topology no more than two versions may exist at once. The High availability section shows a switchover; MySQL Group Replication and InnoDB Cluster have their own rolling upgrade procedure, which follows the same replicas-first logic.

## The logical alternative

When the platform changes, or you want a clean data directory, dump and load works between the same two versions, with the new server freshly initialized. Run the dump from the new side:

```
$ mysqldump -h my-old -uroot -p --single-transaction --routines --events --triggers --databases shop | mysql -h my-new -uroot -p
$ mysql -N -e "select version(), count(*) from shop.order_items"
8.4.13	25
```

Include `--routines`, `--events` and `--triggers`, because stored programs are not in a default dump. Dumping the `mysql` schema itself needs care with GTIDs; user accounts are better created with `SHOW CREATE USER` or your configuration management. The Backups section covers the faster MySQL Shell dump and load utilities.

> **Note:** Downgrading is not a supported operation in the 8.4 series, not even between two 8.4 releases. If an upgrade turns out wrong after the first start, your plan B is the backup from before it.

> **Key idea:** Run the Shell checker, fix its errors, stop slowly, start the new binaries on the same data, and read the error log. Once the new server has started on the data there is no way back except a backup.
