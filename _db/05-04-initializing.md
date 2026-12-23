---
title: "Initializing"
order: 4
level: installing
summary: "Creating a new data directory by hand with initdb and mysqld --initialize: what each creates, the choices you cannot change later, and the errors you will meet."
topics: ["initdb", "mysqld --initialize", "locale", "data checksums"]
takeaways:
  - "`initdb` refuses to run as root and refuses a non-empty directory; `mysqld --initialize` also aborts on a directory with files."
  - "Locale, encoding and WAL segment size are chosen at `initdb` time; the template locale cannot change later."
  - "Data checksums are on by default in PostgreSQL 19; `pg_checksums` can change them only on a cleanly stopped cluster."
  - "`mysqld --initialize` writes a random expired root password to the error log; `--initialize-insecure` leaves root with none."
  - "`lower_case_table_names` must be set before `mysqld --initialize`; starting later with another value aborts."
---

## When you do this yourself

Package installs and container images run initialization for you (see the previous lessons). You run it by hand when you install from a tarball, when you need a second instance on the same host, when you want a data directory on a specific disk, or when you rebuild a replica's base. It is also the moment where a few choices are made for good, so it is worth understanding what the commands do.

<figure class="flow" style="--w: 730px">
  <svg viewBox="-2 -2 734 154" role="img" aria-label="Two lanes. PostgreSQL: initdb creates a cluster with three databases, then you start the server, then you check pg_hba.conf. MySQL: mysqld with --initialize creates the data directory with a random root password in the error log, then you start the server, then you set the root password with ALTER USER.">
    <defs><marker id="a0504-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="10" style="text-anchor:start">PostgreSQL</text>
    <g class="node node--proc"><rect x="0" y="22" width="160" height="40" rx="8" /><text x="80" y="42">initdb</text></g>
    <g class="node node--proc"><rect x="190" y="22" width="160" height="40" rx="8" /><text x="270" y="42">cluster + 3 dbs</text></g>
    <g class="node node--ok"><rect x="380" y="22" width="160" height="40" rx="8" /><text x="460" y="42">start server</text></g>
    <g class="node node--call"><rect x="570" y="22" width="160" height="40" rx="8" /><text x="650" y="42">check pg_hba</text></g>
    <text class="edge-label" x="0" y="94" style="text-anchor:start">MySQL</text>
    <g class="node node--proc"><rect x="0" y="106" width="160" height="40" rx="8" /><text x="80" y="126">--initialize</text></g>
    <g class="node node--proc"><rect x="190" y="106" width="160" height="40" rx="8" /><text x="270" y="126">random root pw</text></g>
    <g class="node node--ok"><rect x="380" y="106" width="160" height="40" rx="8" /><text x="460" y="126">start server</text></g>
    <g class="node node--call"><rect x="570" y="106" width="160" height="40" rx="8" /><text x="650" y="126">ALTER USER</text></g>
    <path class="edge" d="M160 42H188" marker-end="url(#a0504-arrow)" />
    <path class="edge" d="M350 42H378" marker-end="url(#a0504-arrow)" />
    <path class="edge" d="M540 42H568" marker-end="url(#a0504-arrow)" />
    <path class="edge" d="M160 126H188" marker-end="url(#a0504-arrow)" />
    <path class="edge" d="M350 126H378" marker-end="url(#a0504-arrow)" />
    <path class="edge" d="M540 126H568" marker-end="url(#a0504-arrow)" />
  </svg>
  <figcaption>Initialization only creates files; the server is not running yet, and the accounts still need your attention</figcaption>
</figure>

## PostgreSQL: initdb

A **database cluster** in PostgreSQL is one data directory managed by one server process. It holds many databases. `initdb` creates the directory structure, the shared catalogs and three databases: `postgres` (a default for tools and users), and `template1` and `template0`, which are copied by every later `CREATE DATABASE`.

Rules the command enforces:

- Run it as the **operating-system user that will own the server**. It refuses to run as root.
- It refuses a directory that already contains files, so it cannot overwrite a cluster by accident.
- The directory is created `0700`, readable only by the owner. `--allow-group-access` (`-g`) makes it group-readable, useful for a backup user.

```
$ initdb -D /tmp/shop-data
initdb: error: cannot be run as root
initdb: hint: Please log in (using, e.g., "su") as the (unprivileged) user that will own the server process.

$ initdb -D /tmp/c1
initdb: error: directory "/tmp/c1" exists but is not empty
initdb: hint: If you want to create a new database system, either remove or empty the directory "/tmp/c1" or run initdb with an argument other than "/tmp/c1".
```

A production-minded run puts the choices on the command line. Here the WAL goes to its own directory, the WAL segment is 64 MB, the locale is the built-in `C.UTF-8`, and the access rules are strict from the first start:

```
initdb -D /tmp/shop-data -X /tmp/shop-wal \
  --auth-local=peer --auth-host=scram-sha-256 --pwfile=/tmp/shop-pw \
  --locale-provider=builtin --locale=C.UTF-8 --wal-segsize=64
```

```
The database cluster will be initialized with this locale configuration:
  locale provider:   builtin
  default collation: C.UTF-8
  ...
Data page checksums are enabled.

creating directory /tmp/shop-data ... ok
creating directory /tmp/shop-wal ... ok
creating subdirectories ... ok
...
syncing data to disk ... ok

Success. You can now start the database server using:

    pg_ctl -D /tmp/shop-data -l logfile start
```

```
postgres|C.UTF-8|b
template0|C.UTF-8|b
template1|C.UTF-8|b
```

(The last block is `select datname, datcollate, datlocprovider from pg_database` after starting the new cluster: the `b` is the built-in provider.)

### Choices you make now

| Option | What it sets | Can you change it later? |
|---|---|---|
| `-D` or `PGDATA` | the data directory | move it, with the server stopped |
| `--auth-local`, `--auth-host` (`-A` for both) | the method written to `pg_hba.conf` | yes, edit the file and reload; the default is `trust`, so always set it |
| `--pwfile` or `-W` | password of the bootstrap superuser | yes, `ALTER ROLE` |
| `--locale`, `--locale-provider` (`libc`, `icu`, `builtin`), `--encoding` | default sort order and character set of the template databases | not for the templates without dropping and recreating them; new databases can differ |
| `-X`, `--waldir` | where the WAL lives | by moving it and leaving a symbolic link |
| `--wal-segsize` | size of each WAL file, 1 to 1024 MB, a power of 2; default 16 | **no**, only at initialization |
| `--data-checksums` / `--no-data-checksums` | page checksums that detect silent corruption; on by default in this version | yes, but only offline with `pg_checksums`, on a cleanly stopped cluster |

The locale deserves care. With the `libc` provider, the sort order comes from the operating system's C library, and index order depends on it. A cluster cannot move to an incompatible library version by a snapshot restore, by binary replication or by an operating-system upgrade without risking broken indexes. The `builtin` provider (`C.UTF-8`) is part of PostgreSQL itself, so its ordering does not change with the operating system, which is why many teams pick it on purpose. Locales other than `C` also cost some performance.

> **Note:** Do not put `--auth-local=trust` on a shared host. Anyone with a login can then connect to the cluster, and from there become the database superuser. Use `peer` or a password method and keep `--pwfile` outside the data directory; delete the file afterwards.

## MySQL: mysqld --initialize

An **instance** in MySQL is one server process with one data directory (a *datadir*). `mysqld --initialize` creates it: the data dictionary, the `mysql` system schema with the grant tables, the `sys` and `performance_schema` schemas, the InnoDB system tablespace and redo log, and the `root@localhost` account.

```
mysqld --initialize --user=mysql --datadir=/var/lib/mysql
```

The two variants differ only in the root account:

| Option | Root account | When |
|---|---|---|
| `--initialize` | random password, marked **expired**, written to the error log | the safe default |
| `--initialize-insecure` | no password at all | only if you set one before the server is reachable; the container image does this internally |

The server writes its messages, including the password, to its error log or to standard error:

```
$ mysqld --initialize --datadir=/tmp/m/d1 --log-error=/tmp/m/init.log
$ cat /tmp/m/init.log
...
[System] [MY-013576] [InnoDB] InnoDB initialization has started.
[System] [MY-013577] [InnoDB] InnoDB initialization has ended.
[Note] [MY-010454] [Server] A temporary password is generated for root@localhost: 1BbVT0oppG&Q
[System] [MY-015018] [Server] MySQL Server Initialization - end.
```

(The timestamps are cut from these lines.) Rules and traps:

- Run it as the `mysql` user, or as root with `--user=mysql`, so the files are owned by the account that runs the server.
- A directory that already holds files is refused; the data already there is left alone:

```
[ERROR] [MY-010457] [Server] --initialize specified but the data directory has files in it. Aborting.
[ERROR] [MY-013236] [Server] The designated data directory /tmp/m/d1/ is unusable. You can remove all files that the server added to it.
```

- Give `--initialize` only the options that decide where files go (`--basedir`, `--datadir`, `--user`) and put everything else in an option file for the normal start. The exceptions are settings that are fixed at this moment.
- **`lower_case_table_names`** is one of them. Starting the server with a different value than the data dictionary was created with aborts:

```
$ mysqld --initialize-insecure --lower-case-table-names=1 --datadir=/tmp/m/d2
$ mysqld --datadir=/tmp/m/d2 ...
[ERROR] [MY-011087] [Server] Different lower_case_table_names settings for server ('0') and data dictionary ('1').
[ERROR] [MY-010020] [Server] Data Dictionary initialization failed.
```

  The default on Linux is `0`, table names are case sensitive. On Debian and Ubuntu with APT the server is initialized during installation, so the setting has to be preseeded with `debconf-set-selections` before you install.
- InnoDB file layout options such as `innodb_data_file_path` must be in the option file before you initialize, because the system tablespace is created now.
- The time zone tables are created empty. Fill them with `mysql_tzinfo_to_sql` if the application uses named time zones.

## PostgreSQL vs MySQL

| | PostgreSQL | MySQL |
|---|---|---|
| Command | `initdb -D DIR` | `mysqld --initialize --datadir=DIR` |
| Unit | cluster: one directory, many databases | instance: one directory, many schemas (databases) |
| Initial accounts | the bootstrap superuser (name of the OS user, `postgres` by default) | `root@localhost` plus internal locked accounts |
| Default access rule | `trust` for local connections unless you set `--auth-*` | random expired root password |
| Fixed at this moment | WAL segment size, template locale, (checksums offline only) | `lower_case_table_names`, InnoDB system tablespace layout |
| Where the log goes | standard output of `initdb` | error log or standard error |

> **Key idea:** Initialization creates the files, a few databases or schemas and one privileged account, and fixes a handful of choices for good: locale and WAL segment size in PostgreSQL, `lower_case_table_names` and the system tablespace in MySQL. Decide them first, and set the access method or the root password in the same breath.
