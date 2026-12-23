---
title: "Data directory"
order: 5
level: installing
summary: "What is inside a PostgreSQL data directory and a MySQL datadir, where packages put them, how to place them on disk, and which files you never touch."
topics: ["PGDATA", "datadir", "pg_wal", "ibdata1"]
takeaways:
  - "A PostgreSQL table is a file named by its filenode under `base/DATABASE_OID/`, and `pg_relation_filepath()` shows the path."
  - "`pg_wal` (PostgreSQL) and `#innodb_redo` with `undo_*` (MySQL) hold crash-safety data; never delete files there to free space."
  - "`postmaster.pid` records the PID, data directory, port and socket directory and stops a second server from starting."
  - "Put the data directory in a subdirectory of the mount point, not at its top, and use an NFS `hard` mount if you must use NFS."
  - "Ask the server where its files are (`SHOW data_directory`, `SELECT @@datadir`) instead of trusting paths from a tutorial."
---

## Two directories, two designs

Both servers keep everything in one directory that only the server's operating-system user may read: `PGDATA` for PostgreSQL and the *datadir* for MySQL. As an operator you need three skills here: recognizing what is inside, finding it on a machine you did not install, and putting it on the right disk.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 258" role="img" aria-label="Two trees. The PostgreSQL data directory PGDATA has four kinds of content: table and index files in base and global, the write-ahead log and commit status in pg_wal and pg_xact, configuration files, and the postmaster.pid lock file. The MySQL datadir has four kinds of content: one directory per schema with the table files, the redo and undo logs, the binary logs, and the identity and TLS files.">
    <defs><marker id="a0505-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="280" y="0" width="180" height="36" rx="8" /><text x="370" y="18">PGDATA</text></g>
    <path class="edge" d="M370 36V54H85V70" marker-end="url(#a0505-arrow)" />
    <path class="edge" d="M370 36V54H275V70" marker-end="url(#a0505-arrow)" />
    <path class="edge" d="M370 36V54H465V70" marker-end="url(#a0505-arrow)" />
    <path class="edge" d="M370 36V54H655V70" marker-end="url(#a0505-arrow)" />
    <g class="node node--proc"><rect x="0" y="72" width="170" height="36" rx="8" /><text x="85" y="90">base/ global/</text></g>
    <g class="node node--ok"><rect x="190" y="72" width="170" height="36" rx="8" /><text x="275" y="90">pg_wal/ pg_xact/</text></g>
    <g class="node node--call"><rect x="380" y="72" width="170" height="36" rx="8" /><text x="465" y="90">*.conf files</text></g>
    <g class="node node--muted"><rect x="570" y="72" width="170" height="36" rx="8" /><text x="655" y="90">postmaster.pid</text></g>
    <g class="node node--muted"><rect x="280" y="146" width="180" height="36" rx="8" /><text x="370" y="164">datadir</text></g>
    <path class="edge" d="M370 182V200H85V216" marker-end="url(#a0505-arrow)" />
    <path class="edge" d="M370 182V200H275V216" marker-end="url(#a0505-arrow)" />
    <path class="edge" d="M370 182V200H465V216" marker-end="url(#a0505-arrow)" />
    <path class="edge" d="M370 182V200H655V216" marker-end="url(#a0505-arrow)" />
    <g class="node node--proc"><rect x="0" y="218" width="170" height="36" rx="8" /><text x="85" y="236">schema dirs</text></g>
    <g class="node node--ok"><rect x="190" y="218" width="170" height="36" rx="8" /><text x="275" y="236">redo and undo</text></g>
    <g class="node node--call"><rect x="380" y="218" width="170" height="36" rx="8" /><text x="465" y="236">binlog.*</text></g>
    <g class="node node--muted"><rect x="570" y="218" width="170" height="36" rx="8" /><text x="655" y="236">*.pem, auto.cnf</text></g>
  </svg>
  <figcaption>Blue is table data, teal is what crash recovery needs, amber is what you configure or replicate from, grey is identity and locks</figcaption>
</figure>

## PostgreSQL: PGDATA

A freshly initialized data directory, as `ls -F` shows it:

```
base/  global/  pg_commit_ts/  pg_dynshmem/  pg_hba.conf  pg_hosts.conf  pg_ident.conf
pg_logical/  pg_multixact/  pg_notify/  pg_replslot/  pg_serial/  pg_snapshots/  pg_stat/
pg_stat_tmp/  pg_subtrans/  pg_tblspc/  pg_twophase/  PG_VERSION  pg_wal/  pg_xact/
postgresql.auto.conf  postgresql.conf  postmaster.opts  postmaster.pid
```

You will work with a short list of them:

| Item | What it is | Operator note |
|---|---|---|
| `PG_VERSION` | the major version that created the directory (`19`) | a server of another major refuses to start on it |
| `base/` | one subdirectory per database, named by its OID | this is where table and index files live |
| `global/` | cluster-wide tables, such as the list of databases and roles | |
| `pg_wal/` | the write-ahead log, 16 MB files by default | never delete files here by hand, even when the disk is full |
| `pg_xact/` | which transactions committed | part of crash recovery |
| `pg_tblspc/` | symbolic links to tablespaces on other paths | backups must include what they point to |
| `postgresql.conf`, `pg_hba.conf`, `pg_ident.conf` | configuration, client access rules, user-name maps | on Debian these live in `/etc` instead |
| `postgresql.auto.conf` | settings written by `ALTER SYSTEM` | do not edit by hand |
| `postmaster.pid` | lock file, present only while the server runs | never remove it while a server is up |

The files for one table are easy to find. Each table and index is a file named by its **filenode**, in the directory of its database; large tables are split in 1 GB pieces (`24578`, `24578.1`, ...), and each table also has a free-space map (`_fsm`) and a visibility map (`_vm`) file. The server will tell you the path:

```
shop=# select oid, datname from pg_database order by oid;
  oid  |  datname
-------+-----------
     1 | template1
     4 | template0
     5 | postgres
 24576 | shop
(4 rows)

shop=# select pg_relation_filepath('customers'), pg_relation_filepath('customers_pkey');
 pg_relation_filepath | pg_relation_filepath
----------------------+----------------------
 base/24576/24578     | base/24576/24585
(1 row)
```

```
$ ls base/24576 | grep ^24578
24578
24578_fsm
```

The table and its primary key index are two separate files. The details of pages and tuples are in the How data is stored section.

The lock file is a small text file that tells you what is running:

```
$ cat /tmp/c1/postmaster.pid
208
/tmp/c1
1798025678
5433
/tmp/w
*
   308983        14
ready
```

From the top: process ID, data directory, start time (seconds since 1970), port, socket directory, listen address, shared memory ID, and the server status. If the server crashes and leaves the file behind, the next start checks whether that PID is still the server before it refuses to run; this is why you do not delete it on a guess.

### Permissions

The data directory is `0700` and the files are `0600`, owned by the server user. `initdb --allow-group-access` switches to `0750` and `0640`, read-only for a group, for example for a backup account. Changing between the two on an existing cluster means stopping the server and setting the modes on **every** file, otherwise a mix remains.

## MySQL: the datadir

```
#ib_16384_0.dblwr  #ib_16384_1.dblwr  #innodb_redo  #innodb_temp  auto.cnf
binlog.000001  binlog.000002  binlog.index  ca-key.pem  ca.pem  client-cert.pem
client-key.pem  ib_buffer_pool  ibdata1  ibtmp1  mysql  mysql.ibd  mysql.sock
mysql_upgrade_history  performance_schema  private_key.pem  public_key.pem
server-cert.pem  server-key.pem  shop  sys  undo_001  undo_002
```

| Item | What it is | Operator note |
|---|---|---|
| a directory per schema (`shop/`, `mysql/`, `sys/`) | one `.ibd` file per InnoDB table (file-per-table, the default) | `shop/customers.ibd` is the table `shop.customers`, with its indexes inside |
| `ibdata1`, `ibtmp1` | the InnoDB system tablespace and the temporary tablespace | `ibdata1` only grows; do not delete |
| `mysql.ibd` | the data dictionary and grant tables | the accounts live here |
| `#innodb_redo/` | the redo log, many files `#ib_redoNNN` | crash recovery needs it |
| `undo_001`, `undo_002` | undo tablespaces | |
| `#ib_16384_*.dblwr` | the doublewrite files | |
| `binlog.NNNNNN`, `binlog.index` | binary logs, on by default in 8.4 | used for replication and point-in-time recovery; they fill disks if you never purge them |
| `auto.cnf` | the server's unique ID (`server_uuid`) | copying a datadir to a new server also copies this: delete the file on the copy so it generates its own |
| `*.pem` | the CA, server and client certificates and keys generated at initialization | clients can already connect with TLS |
| `mysql.sock` | symbolic link to the socket | |

## Where it lives on this machine

Paths depend on how the server got there. Do not guess: ask.

```
postgres=# show data_directory;
postgres=# show config_file;
postgres=# show hba_file;

mysql> select @@datadir, @@socket, @@log_error, @@pid_file;
```

| Install | PostgreSQL data | PostgreSQL config | MySQL datadir | MySQL config |
|---|---|---|---|---|
| Debian and Ubuntu packages | `/var/lib/postgresql/19/main` | `/etc/postgresql/19/main/` | `/var/lib/mysql` | `/etc/mysql/` |
| RHEL family packages | `/var/lib/pgsql/19/data` | inside the data directory | `/var/lib/mysql` | `/etc/my.cnf` |
| Official containers | `/var/lib/postgresql/19/docker` | inside the data directory | `/var/lib/mysql` | `/etc/my.cnf` |

## Putting it on disk

- **A dedicated volume, one level down.** Mount the volume (for example on `/srv/pg`) and create `/srv/pg/19/data` for the cluster. The server user owns the directory below the mount point. If the data directory is the mount point itself, permission problems follow, `pg_upgrade` struggles, and a volume that fails to mount leaves you initializing onto the empty root disk instead of failing cleanly.
- **Any POSIX file system works.** Expect no major difference from changing between mainstream file systems; spend the effort on the disk itself.
- **NFS** is possible for PostgreSQL if it is mounted with `hard`; with `soft`, a network blip becomes an I/O error inside the server. A `hard` mount can hang processes during network trouble, so monitor it. On the NFS server, export with `sync`.
- **Separate the write-ahead log** when you have a faster or separate device: `initdb -X` or a symbolic link for `pg_wal`. A full `pg_wal` volume stops PostgreSQL, and a full MySQL data volume stops writes: put alerts on disk space (the Monitoring section lists them).
- **Never copy the data directory of a running server** as a backup. The Backups section shows tools that give a consistent copy.

> **Note:** MySQL under systemd initializes an **empty** datadir when it starts. If the datadir is a remote or secondary mount that is momentarily missing, the empty mount point looks empty and gets a new database. Put `NO_INIT=true` in `/etc/sysconfig/mysql` to turn that off.

> **Key idea:** A data directory is the server's whole state in one place: table files, the logs that make crashes survivable, and a lock file. Know the few files that must never be touched by hand, ask the server for the paths, and give it a volume of its own.
