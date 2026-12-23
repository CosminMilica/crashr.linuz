---
title: "PostgreSQL dumps"
order: 2
level: backup-restore
summary: "pg_dump and its four formats, restoring with psql and pg_restore, parallel jobs, restoring a single table, pg_dumpall for roles, and the options you use every day."
topics: ["pg_dump", "pg_restore", "pg_dumpall", "dump formats"]
takeaways:
  - "`pg_dump` is an online, one-snapshot dump of one database; roles are not in it, so add `pg_dumpall --globals-only`."
  - "Use the custom (`-Fc`) or directory (`-Fd`) format: `pg_restore` can list it, pick one table and, with `-j`, restore in parallel."
  - "Only the directory format can be dumped in parallel (`-j`); the plain format restores only through `psql`."
  - "Restore into a new database with `--exit-on-error` (or `psql -v ON_ERROR_STOP=1`), or a failed statement is skipped silently."
  - "A dump is a single moment in time: it cannot give you the state at 14:03, which is the job of the WAL archive."
---

## One command

`pg_dump` is an ordinary client: it connects like `psql` does, reads one database through a single snapshot, and writes it out. It can run from any machine that can reach the server. Nothing is locked against writers; the dump sees the database as it was when it started.

```
$ pg_dump -U postgres shop > shop.sql
```

That is the **plain** format: a script of `CREATE TABLE`, `COPY` and `ALTER TABLE ... ADD CONSTRAINT` statements. Look at the top and you will see something new in PostgreSQL 19 dumps:

```
--
-- PostgreSQL database dump
--

\restrict nAFzXbaKHl8shvg3FwwRaMc4kXdiBA5DE5DlNp40DYB9EPfG1KLGoHbZBEwa4XW

-- Dumped from database version 19.0 (Debian 19.0-2.pgdg13+1)
-- Dumped by pg_dump version 19.0 (Debian 19.0-2.pgdg13+1)
```

`\restrict` and `\unrestrict` are `psql` commands that stop a hostile server from smuggling in meta-commands that would run on the machine doing the restore. Leave them in, and let `pg_dump` pick the random key.

The whole path, with the tool each step uses:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="The shop database is read by pg_dump through one snapshot. pg_dump writes either a plain SQL file, which only psql can load, or a custom or directory archive, which pg_restore loads, optionally with parallel jobs, into a new database. pg_dumpall writes the roles to a separate globals file that is loaded first.">
    <defs><marker id="a1402-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="40" width="120" height="44" rx="8" /><text x="60" y="62">shop</text></g>
    <g class="node node--call"><rect x="170" y="40" width="130" height="44" rx="8" /><text x="235" y="62">pg_dump</text></g>
    <g class="node node--muted"><rect x="350" y="0" width="150" height="44" rx="8" /><text x="425" y="22">plain .sql</text></g>
    <g class="node node--ok"><rect x="350" y="80" width="150" height="44" rx="8" /><text x="425" y="102">custom or dir</text></g>
    <g class="node node--call"><rect x="550" y="0" width="100" height="44" rx="8" /><text x="600" y="22">psql</text></g>
    <g class="node node--call"><rect x="550" y="80" width="130" height="44" rx="8" /><text x="615" y="102">pg_restore</text></g>
    <g class="node node--proc"><rect x="700" y="40" width="60" height="44" rx="8" /><text x="730" y="62">new</text></g>
    <g class="node node--muted"><rect x="170" y="144" width="200" height="40" rx="8" /><text x="270" y="164">pg_dumpall -g</text></g>
    <path class="edge" d="M120 62H170" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M300 54L350 24" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M300 70L350 100" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M500 22H550" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M500 102H550" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M650 22L700 50" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M680 102L710 84" marker-end="url(#a1402-arrow)" />
    <path class="edge" d="M370 164H730V84" marker-end="url(#a1402-arrow)" />
    <text class="edge-label" x="520" y="156">roles: load first</text>
  </svg>
  <figcaption>Plain text goes back through psql; the archive formats go through pg_restore, which can pick objects and work in parallel</figcaption>
</figure>

## Four formats

| Format | Flag | Output | Restore with | Parallel dump | Pick one object |
|---|---|---|---|---|---|
| plain | `-Fp` (default) | one SQL text file | `psql -f` | no | no (edit the text) |
| custom | `-Fc` | one compressed archive | `pg_restore` | no | yes |
| directory | `-Fd` | a folder, one file per table plus `toc.dat` | `pg_restore` | yes, `-j N` | yes |
| tar | `-Ft` | an uncompressed tar of the directory layout | `pg_restore` | no | yes |

Dump the same database in each format:

```
$ pg_dump -U postgres -Fc shop -f shop.dump
$ pg_dump -U postgres -Fd -j 2 shop -f shop.dir
$ pg_dump -U postgres shop -f shop.sql
$ ls -l
drwx------ 2 root root  4096 Dec 23 13:13 shop.dir
-rw-r--r-- 1 root root  9230 Dec 23 13:13 shop.dump
-rw-r--r-- 1 root root  7684 Dec 23 13:13 shop.sql
$ ls shop.dir
3500.dat.gz
3502.dat.gz
3504.dat.gz
3505.dat.gz
toc.dat
```

The directory holds one compressed file per table (named by object id) and `toc.dat`, the table of contents. For anything beyond a toy, use **custom for a single file you move around, directory when the database is big enough to want parallel dump and restore.** Both compress with gzip by default; `-Z` picks another method such as `-Z zstd:5`. Skip tar: it has no advantage over the other two.

## Restoring

A plain dump goes back through `psql`. Make a failed statement stop the run, because by default `psql` carries on and you end up with half a database:

```
$ createdb -U postgres shop_new
$ psql -U postgres -d shop_new -v ON_ERROR_STOP=1 -f shop.sql
```

The archive formats go through `pg_restore`. It can restore into an existing database, or create it (`-C`, which connects to another database first):

```
$ createdb -U postgres shop_copy
$ pg_restore -U postgres -d shop_copy -j 2 --exit-on-error shop.dump
$ psql -U postgres -d shop_copy -Atc "select count(*) from order_items"
25
```

`-j 2` loads data and builds indexes with two workers at once; on a large database it is the largest single speed-up you have. Choose a number close to the CPU cores the target can spare. `--exit-on-error` makes the first error fatal, the same safety as `ON_ERROR_STOP`.

> **Note:** `pg_restore -j` and `--single-transaction` cannot be combined. For a small dump you want all-or-nothing, use `-1`; for a big one you want speed, use `-j` and test the restore first.

### Look inside, restore a part

`pg_restore -l` prints the table of contents without touching a database:

```
$ pg_restore -l shop.dump
;     Format: CUSTOM
;     Dumped from database version: 19.0 (Debian 19.0-2.pgdg13+1)
;     Dumped by pg_dump version: 19.0 (Debian 19.0-2.pgdg13+1)
;
; Selected TOC Entries:
;
226; 1259 16392 TABLE public customers postgres
231; 1259 16444 TABLE public order_items postgres
...
3505; 0 16444 TABLE DATA public order_items postgres
...
3344; 2606 16455 FK CONSTRAINT public order_items order_items_order_id_fkey postgres
```

The same list, edited, can be fed back with `-L list-file`, so you restore only the lines you keep. For one table there is a shortcut. Suppose someone dropped `order_items` in the copy:

```
$ psql -U postgres -d shop_copy -c "drop table order_items"
DROP TABLE
$ pg_restore -U postgres -d shop_copy -t order_items shop.dump
$ psql -U postgres -d shop_copy -Atc "select count(*) from order_items"
25
```

`-t` restores the table definition, its data, its indexes and constraints. Restoring a table that still exists is an error, which protects you from loading rows twice:

```
$ pg_restore -U postgres -d shop_copy -t customers --data-only shop.dump
pg_restore: error: COPY failed for table "customers": ERROR:  duplicate key value violates unique constraint "customers_email_key"
DETAIL:  Key (email)=(ana.pop@example.com) already exists.
CONTEXT:  COPY customers, line 1
pg_restore: warning: errors ignored on restore: 1
```

The safe way to bring back rows into a live table is to restore into a scratch database, then `INSERT ... SELECT` or `COPY` the rows across.

`--create` re-creates the database too, and fails if it exists (add `--clean --if-exists` to drop it first, and be sure that is what you want):

```
$ pg_restore -U postgres --create -d postgres shop.dump
pg_restore: error: could not execute query: ERROR:  database "shop" already exists
Command was: CREATE DATABASE shop WITH TEMPLATE = template0 ENCODING = 'UTF8' LOCALE_PROVIDER = libc LOCALE = 'en_US.utf8';
```

Note that the encoding and locale come from the dump. The target must be able to provide them (see [collations]({{ site.baseurl }}{% link _db/03-09-collations.md %})).

## Roles are not in the dump

A dump contains one database. Roles and tablespaces belong to the whole cluster, so a restore on a new server finds the tables owned by roles that do not exist. Save them separately:

```
$ pg_dumpall -U postgres --globals-only > globals.sql
$ head -12 globals.sql
--
-- PostgreSQL database cluster dump
--

\restrict Lgi485PYVP8fn7QuuU5RVAfQnCK2AegTFsfbmaMz7I55Iv3M5DNduI4lp4hqgMH

SET default_transaction_read_only = off;

SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;

--
-- Roles
```

The file contains `CREATE ROLE` and `ALTER ROLE ... PASSWORD '<hash>'` statements: the **password hashes**. Treat it as a secret, and restore it **before** the databases. `pg_dumpall` without `--globals-only` dumps every database as plain text, one after another: simple, and neither parallel nor selective, so it suits only small servers.

## Options you will use

| Option | Does | Use when |
|---|---|---|
| `-n schema`, `-N schema` | include or exclude schemas | a multi-tenant or multi-app database |
| `-t table`, `-T table` | include or exclude tables | skipping a huge log table |
| `--exclude-table-data=t` | keep the definition, skip the rows | cache or audit tables |
| `-s` / `--schema-only` | definitions only | seeding a test database, comparing schemas |
| `-a` / `--data-only` | rows only | rarely; the docs advise against data without definitions |
| `-O` / `--no-owner`, `-x` / `--no-privileges` | skip `ALTER OWNER` and `GRANT` | restoring where the roles differ |
| `-j N` | parallel workers (directory format only) | big databases |
| `-Z method:level` | compression | `zstd` is the fast choice; `0` for none |
| `-h`, `-p`, `-U` | connection | dumping from another host; a `~/.pgpass` file avoids the password prompt |

Two rules from the documentation worth keeping. First, when you write an archive format, **do not filter at dump time**: dump everything and select with `pg_restore` later, so a table you did not expect to need is still there. Second, run `pg_dump` as a user who can read everything (usually a superuser or a member of `pg_read_all_data`), or the dump silently contains only what the role may see.

## What a dump does to the server

A dump is a long read transaction, and it behaves like one. It holds a snapshot, so [dead rows]({{ site.baseurl }}{% link _db/09-01-dead-rows.md %}) written after it started cannot be cleaned until it ends. It takes a shared lock on every table it reads, which blocks `ALTER TABLE` and `DROP` on them until it finishes: a migration that starts during the nightly dump waits, and everything behind it waits too. Schedule dumps away from deploys, and set a `lock_timeout` on your migrations (see Upgrades & migrations). With `-j`, workers share one snapshot so the parts still agree with each other.

> **Key idea:** `pg_dump -Fc` or `-Fd` gives you a consistent, online, selectively restorable backup of one database; add `pg_dumpall --globals-only` for the roles, restore with `pg_restore -j --exit-on-error`, and remember it is one moment, not a timeline.
