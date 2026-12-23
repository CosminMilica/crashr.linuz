---
title: "Streaming standby"
order: 2
level: replication
summary: "Build a PostgreSQL hot standby: a replication role and pg_hba line, pg_basebackup -R to seed it, what it writes, starting it, and the views that show it streaming."
topics: ["pg_basebackup", "standby.signal", "primary_conninfo", "pg_stat_replication"]
takeaways:
  - "A standby needs a role with `REPLICATION`, a `pg_hba.conf` line for the database keyword `replication`, and an empty data directory."
  - "`pg_basebackup -R -X stream -C -S name` copies the cluster, writes `standby.signal` and `primary_conninfo`, and creates the slot."
  - "`standby.signal` is what makes a server a standby; with `hot_standby` on (the default) it accepts read-only queries."
  - "The default `wal_level`, `max_wal_senders` and `hot_standby` are enough, so no restart of the primary is needed."
  - "On the primary `pg_stat_replication` shows each standby; on the standby `pg_stat_wal_receiver` shows the link."
---

## How a standby works

A **streaming standby** is a second PostgreSQL server that starts from a copy of the primary's files and then replays the primary's WAL, as it is written. Because it applies the same page changes, it is a byte-for-byte twin, and the same major version is required.

<figure class="flow" style="--w: 644px">
  <svg viewBox="-2 -2 648 270" role="img" aria-label="Streaming replication path. On the primary, a backend writes WAL records to pg_wal, and the walsender process reads them. The walsender streams them over TCP to the walreceiver on the standby. The walreceiver writes them to the standby's pg_wal, and the startup process replays them into the data files, which serve read-only queries.">
    <defs><marker id="a1502-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="130" height="44" rx="8" /><text x="65" y="22">backend</text></g>
    <g class="node node--proc"><rect x="220" y="0" width="130" height="44" rx="8" /><text x="285" y="22">pg_wal</text></g>
    <g class="node node--proc"><rect x="440" y="0" width="150" height="44" rx="8" /><text x="515" y="22">walsender</text></g>
    <g class="node node--ok"><rect x="440" y="124" width="150" height="44" rx="8" /><text x="515" y="146">walreceiver</text></g>
    <g class="node node--ok"><rect x="220" y="124" width="130" height="44" rx="8" /><text x="285" y="146">pg_wal</text></g>
    <g class="node node--ok"><rect x="0" y="124" width="130" height="44" rx="8" /><text x="65" y="146">startup</text></g>
    <g class="node node--muted"><rect x="0" y="222" width="300" height="44" rx="8" /><text x="150" y="244">data files, read-only queries</text></g>
    <path class="edge" d="M130 22H210" marker-end="url(#a1502-arrow)" />
    <path class="edge" d="M350 22H430" marker-end="url(#a1502-arrow)" />
    <path class="edge" d="M515 44V114" marker-end="url(#a1502-arrow)" />
    <path class="edge" d="M440 146H360" marker-end="url(#a1502-arrow)" />
    <path class="edge" d="M220 146H140" marker-end="url(#a1502-arrow)" />
    <path class="edge" d="M65 168V212" marker-end="url(#a1502-arrow)" />
    <text class="edge-label" x="170" y="14">WAL</text>
    <text class="edge-label" x="390" y="14">read</text>
    <text class="edge-label" x="525" y="86" style="text-anchor:start">TCP stream</text>
    <text class="edge-label" x="400" y="138">write</text>
    <text class="edge-label" x="180" y="138">replay</text>
    <text class="edge-label" x="75" y="196" style="text-anchor:start">apply</text>
  </svg>
  <figcaption>The walsender and walreceiver move the WAL; the startup process on the standby replays it like crash recovery that never ends</figcaption>
</figure>

## Prepare the primary

The defaults already allow a standby: `wal_level` is `replica`, `max_wal_senders` is 10, `max_replication_slots` is 10. So no restart is needed, only a role and a way in. The `REPLICATION` attribute is explained in [Roles & accounts]({{ site.baseurl }}{% link _db/07-01-roles-and-accounts.md %}) and the file in [Authentication]({{ site.baseurl }}{% link _db/07-04-authentication.md %}).

```
postgres=# CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'repl-pw';
CREATE ROLE
```

Add a line to `pg_hba.conf` and reload. In the database column the word `replication` is not a database name: it matches physical replication connections only.

```
host    replication     replicator      172.23.0.0/16           scram-sha-256
```

```
postgres=# SELECT pg_reload_conf();
 pg_reload_conf 
----------------
 t
(1 row)
```

Use the address range of your standbys, not `0.0.0.0/0`, and a real secret instead of the demo password. The role has no rights on tables: it can read the WAL stream and nothing else.

## Seed the standby

The standby starts from a **base backup**. `pg_basebackup` takes it over a normal replication connection while the primary keeps running; the Backups section uses the same tool for backups, here it only seeds a copy. The target directory must be empty.

```
$ pg_basebackup -h pg-primary -U replicator -D /var/lib/postgresql/19/docker \
    -R -X stream -C -S standby1 -P -v
pg_basebackup: initiating base backup, waiting for checkpoint to complete
pg_basebackup: checkpoint completed
pg_basebackup: write-ahead log start point: 0/02000028 on timeline 1
pg_basebackup: starting background WAL receiver
pg_basebackup: created replication slot "standby1"
31930/31930 kB (100%), 1/1 tablespace
pg_basebackup: write-ahead log end point: 0/0204D4E8
pg_basebackup: waiting for background process to finish streaming ...
pg_basebackup: syncing data to disk ...
pg_basebackup: renaming backup_manifest.tmp to backup_manifest
pg_basebackup: base backup completed
```

| Option | What it does |
|---|---|
| `-h`, `-U` | the primary's host and the replication role (the password comes from `PGPASSWORD` or `.pgpass`) |
| `-D` | the new data directory, which must be empty |
| `-R` | writes `standby.signal` and the connection settings, so the copy starts as a standby |
| `-X stream` | streams the WAL produced during the copy on a second connection, so the copy is consistent without relying on old WAL |
| `-C -S standby1` | creates a physical replication slot named `standby1` on the primary (see Slots & sync) |
| `-P`, `-v` | progress and verbose output |

A standby is rebuilt the same way whenever it falls too far behind or is damaged: empty the directory and run `pg_basebackup` again.

## What -R wrote

Two things in the new data directory make it a standby:

| File | Content |
|---|---|
| `standby.signal` | an empty file; its presence at startup puts the server in standby mode |
| `postgresql.auto.conf` | `primary_conninfo` (how to reach the primary) and `primary_slot_name` |

```
primary_conninfo = 'user=replicator password=''repl-pw'' channel_binding=prefer host=''pg-primary'' port=5432 sslmode=prefer ...'
primary_slot_name = 'standby1'
```

Here the password was given through `PGPASSWORD`, so it ended up in a file that is readable by anyone who can read the data directory. Keep it out: put a line in the `.pgpass` file of the `postgres` user and name the file in the connection string. The database field in that file is also the word `replication`.

```
$ cat /var/lib/postgresql/.pgpass
pg-primary:5432:replication:replicator:repl-pw
```

```
postgres=# ALTER SYSTEM SET primary_conninfo = 'host=pg-primary user=replicator application_name=standby1';
ALTER SYSTEM
postgres=# SELECT pg_reload_conf();
```

`primary_conninfo` is reloaded without a restart. `application_name` gives the standby a name in the primary's views (the default is `walreceiver`) and is what `synchronous_standby_names` matches later. Running `pg_basebackup -R` again writes the setting back without it, so set it again after a rebuild.

## Start it and look

Start PostgreSQL on the standby as usual (`systemctl start postgresql` on a package install). It finds `standby.signal`, connects and begins to replay.

```
shop=# SELECT pg_is_in_recovery();
 pg_is_in_recovery 
-------------------
 t
(1 row)

shop=# UPDATE products SET active = false WHERE sku = 'KB-001';
ERROR:  cannot execute UPDATE in a read-only transaction
```

With `hot_standby = on`, which is the default, the standby answers read-only queries while it replays. `pg_is_in_recovery()` is how a script tells a standby from a primary.

On the primary, `pg_stat_replication` has one row per connected standby. The four positions are how far the standby has got with the WAL the primary sent: `sent_lsn` was sent, `write_lsn` was written, `flush_lsn` was flushed to disk and `replay_lsn` was applied, so queries can see it.

```
postgres=# SELECT application_name, state, sent_lsn, write_lsn, flush_lsn, replay_lsn, sync_state
postgres-#   FROM pg_stat_replication;
 application_name |   state   |  sent_lsn  | write_lsn  | flush_lsn  | replay_lsn | sync_state 
------------------+-----------+------------+------------+------------+------------+------------
 standby1         | streaming | 0/1C6241E8 | 0/1C6241E8 | 0/1C6241E8 | 0/1C6241E8 | async
(1 row)
```

On the standby, `pg_stat_wal_receiver` shows the other end of the same connection:

```
postgres=# SELECT status, receive_start_lsn, written_lsn, flushed_lsn, slot_name, sender_host
postgres-#   FROM pg_stat_wal_receiver;
  status   | receive_start_lsn | written_lsn | flushed_lsn | slot_name |    sender_host    
-----------+-------------------+-------------+-------------+-----------+-------------------
 streaming | 0/1C000000        | 0/1C6241E8  | 0/1C6241E8  | standby1  | pg-primary
(1 row)
```

`state` is `startup` while the standby catches up on old WAL, then `streaming`. Equal LSNs mean the standby is current. LSNs and the way to turn their difference into bytes are in [Write-ahead log]({{ site.baseurl }}{% link _db/08-04-write-ahead-log.md %}).

| Symptom | Likely cause |
|---|---|
| `no pg_hba.conf entry for replication connection` | the `replication` line is missing, or the address or role does not match |
| `password authentication failed for user "replicator"` | wrong password, or no `.pgpass` line for the database `replication` |
| the standby starts but is not in `pg_stat_replication` | `primary_conninfo` unreachable: read the standby's log |
| `can no longer access replication slot` | the slot was invalidated because the standby stayed away too long: rebuild it (see Slots & sync) |

> **Note:** five settings size shared memory that replay needs, and a standby must have them at least as high as the primary: `max_connections`, `max_prepared_transactions`, `max_locks_per_transaction`, `max_wal_senders` and `max_worker_processes`. When you raise one, raise it on the standbys first; a standby that finds a higher value in the WAL pauses recovery with a warning.

> **Key idea:** a standby is `pg_basebackup -R` plus a replication role and one `pg_hba.conf` line; `standby.signal` makes it follow the primary, `hot_standby` lets it answer reads, and `pg_stat_replication` on the primary is where you check that it streams.
