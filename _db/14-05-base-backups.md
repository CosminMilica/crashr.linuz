---
title: "Base backups"
order: 5
level: backup-restore
summary: "PostgreSQL physical backup: WAL archiving with archive_command, pg_basebackup, the backup manifest and pg_verifybackup, incremental backups with pg_combinebackup, and watching the archiver."
topics: ["pg_basebackup", "archive_command", "pg_verifybackup", "incremental backup"]
takeaways:
  - "Archiving needs `archive_mode = on` and an `archive_command` that exits 0 only when the file is safe."
  - "An archive command must never overwrite an existing file, and a failing one makes `pg_wal` grow until the disk is full."
  - "`pg_basebackup` copies a running cluster and writes a `backup_manifest`; `pg_verifybackup` checks the files against it."
  - "Incremental backups need `summarize_wal = on` and the previous manifest; `pg_combinebackup` restores the whole chain."
  - "Watch `pg_stat_archiver`: a rising `failed_count` or an old `last_archived_time` is your RPO slipping."
---

## Two halves of a physical backup

A physical backup in PostgreSQL has two parts that only work together:

1. A **base backup**: a copy of the data directory, taken while the server runs.
2. The **WAL archive**: every WAL segment produced since the base backup started, copied somewhere safe.

The files in the base backup are not consistent by themselves, because they were copied while the server was writing. Replaying the WAL from the moment the backup started makes them consistent. The [write-ahead log]({{ site.baseurl }}{% link _db/08-04-write-ahead-log.md %}) lesson explains that log; here it becomes the backup's second half.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 238" role="img" aria-label="The primary server writes WAL segments in pg_wal. The archiver process runs archive_command for each completed segment and copies it to the archive. Separately, pg_basebackup copies the data directory into a base backup folder with a backup manifest. The archive and the base backups both live off the primary, on a backup volume or object storage.">
    <defs><marker id="a1405-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="190" height="228" rx="8" /><text x="95" y="24">primary</text></g>
    <g class="node node--muted"><rect x="20" y="50" width="150" height="44" rx="6" /><text x="95" y="72">data files</text></g>
    <g class="node node--muted"><rect x="20" y="150" width="150" height="44" rx="6" /><text x="95" y="172">pg_wal</text></g>
    <g class="node node--call"><rect x="300" y="50" width="170" height="44" rx="8" /><text x="385" y="72">pg_basebackup</text></g>
    <g class="node node--call"><rect x="300" y="150" width="170" height="44" rx="8" /><text x="385" y="172">archive_command</text></g>
    <g class="node node--ok"><rect x="570" y="40" width="190" height="64" rx="8" /><text x="665" y="64">base backups</text><text x="665" y="84">+ backup_manifest</text></g>
    <g class="node node--ok"><rect x="570" y="140" width="190" height="64" rx="8" /><text x="665" y="164">WAL archive</text><text x="665" y="184">one file per segment</text></g>
    <path class="edge" d="M170 72H300" marker-end="url(#a1405-arrow)" />
    <path class="edge" d="M170 172H300" marker-end="url(#a1405-arrow)" />
    <path class="edge" d="M470 72H570" marker-end="url(#a1405-arrow)" />
    <path class="edge" d="M470 172H570" marker-end="url(#a1405-arrow)" />
    <text class="edge-label" x="235" y="64">scheduled</text>
    <text class="edge-label" x="235" y="164">per segment</text>
  </svg>
  <figcaption>Both streams leave the primary: the copy on a schedule, the log continuously</figcaption>
</figure>

## Turn on archiving

These settings go in `postgresql.conf` (and `archive_mode` needs a restart, the rest a reload; the [reload or restart]({{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %}) lesson has the contexts):

```
wal_level = replica
archive_mode = on
archive_command = 'test ! -f /backup/wal/%f && cp %p /backup/wal/%f'
archive_timeout = 60
summarize_wal = on
```

| Setting | Does | Note |
|---|---|---|
| `wal_level` | detail written to WAL | `replica` is the default and enough; `minimal` cannot be archived |
| `archive_mode` | turns the archiver on | `on` or `always` (also from standbys) |
| `archive_command` | shell command per completed segment; `%p` is the path, `%f` the file name | runs as the postgres user; must exit 0 only on success |
| `archive_library` | a loadable module instead of a shell command | faster, but you must write or install one |
| `archive_timeout` | switch to a new segment at least this often | bounds how stale the archive is; each switched segment is still 16 MB |
| `summarize_wal` | keeps the block summaries incremental backups need | `on` before you take the first full backup |

Three rules for the command, all from the documentation:

- **Never overwrite.** The `test ! -f` half refuses to replace a file that already exists. If two clusters ever write to the same directory, this stops one from destroying the other's archive. If the file exists and is identical (the server may re-archive after a crash), the command should report success.
- **Exit 0 only when the file is safe.** PostgreSQL deletes or recycles the segment as soon as the command succeeds. A `cp` to a network mount that did not flush is a lie. Production commands use a tool that checksums, fsyncs and uploads (pgBackRest and WAL-G are two such tools), not a bare `cp`.
- **Protect the directory.** The archive is the whole database in WAL form: no group or world access.

The command runs only on **completed** segments, so on a quiet server the last transactions can sit in an open segment for a long time. `archive_timeout` (a minute is common) and `SELECT pg_switch_wal()` close the segment on demand.

What the archive does not hold: `postgresql.conf`, `pg_hba.conf` and `pg_ident.conf`. Keep those in version control or configuration management.

## Taking a base backup

`pg_basebackup` connects with the replication protocol and copies a consistent image of the whole cluster while the server runs:

```
$ pg_basebackup -U postgres -D /backup/base/mon --checkpoint=fast --label=mon -v
pg_basebackup: initiating base backup, waiting for checkpoint to complete
pg_basebackup: checkpoint completed
pg_basebackup: write-ahead log start point: 0/02000028 on timeline 1
pg_basebackup: starting background WAL receiver
pg_basebackup: created temporary replication slot "pg_basebackup_115"
pg_basebackup: write-ahead log end point: 0/02000128
pg_basebackup: waiting for background process to finish streaming ...
pg_basebackup: syncing data to disk ...
pg_basebackup: renaming backup_manifest.tmp to backup_manifest
pg_basebackup: base backup completed
```

The role needs the `REPLICATION` attribute (or be a superuser), and `pg_hba.conf` needs a line for the special database name `replication` for the connecting host. Options you will use:

| Option | Does | Default |
|---|---|---|
| `-D dir` | where to write | required |
| `-F p` or `-F t` | plain files, or tar files | plain |
| `-z` or `--compress=` | compress tar output (`gzip`, `lz4`, `zstd`) | none |
| `-X stream` | also stream the WAL generated during the backup, in parallel | `stream` |
| `--checkpoint=fast` | do not wait for a spread checkpoint | `spread` |
| `--label` | name stored in `backup_label` | a timestamp |
| `--incremental=manifest` | incremental against an earlier backup | off |
| `-R` | write `standby.signal` and connection settings (for standbys) | off |

The default `spread` checkpoint is gentle on the server and can take minutes (up to `checkpoint_timeout`); `fast` is what you want in a script that is waiting. Because of `-X stream`, the copy carries the WAL it needs to be consistent on its own, which is why the temporary replication slot appears in the output.

Two files in the copy matter. `backup_label` tells recovery where to start:

```
START WAL LOCATION: 0/02000028 (file 000000010000000000000002)
CHECKPOINT LOCATION: 0/02000080
BACKUP METHOD: streamed
BACKUP FROM: primary
START TIME: 2026-12-23 13:09:08 UTC
LABEL: mon
START TIMELINE: 1
```

and `backup_manifest` lists every file with its size and checksum, plus the WAL range. A **history file** is also archived, named after the first segment the backup needs (`000000010000000000000002.00000028.backup`). Everything in the archive older than that segment is no longer needed for this backup.

### Check it

```
$ pg_verifybackup /backup/base/mon
backup successfully verified
```

`pg_verifybackup` compares every file with the manifest (presence, size, checksum) and then reads the WAL the backup needs to be sure it parses. Run it on every backup, ideally from a different host than the one that took it, and keep the manifest copy somewhere the backup itself cannot damage.

## Incremental backups

Since PostgreSQL 17 a backup can contain only the blocks that changed since an earlier backup. It needs `summarize_wal = on` (the server then keeps small summaries of which blocks each stretch of WAL touched, in `pg_wal/summaries`) and the manifest of the backup to build on:

```
$ pg_basebackup -U postgres -D /backup/base/tue --checkpoint=fast --label=tue \
    --incremental=/backup/base/mon/backup_manifest
```

```
$ du -sh /backup/base/mon /backup/base/tue
47M	/backup/base/mon
24M	/backup/base/tue
$ ls /backup/base/tue/base/16384/INCREMENTAL.112
/backup/base/tue/base/16384/INCREMENTAL.112
$ sed -n 6,9p /backup/base/tue/backup_label
LABEL: tue
START TIMELINE: 1
INCREMENTAL FROM LSN: 0/02000028
INCREMENTAL FROM TLI: 1
```

Relation files that changed are replaced by `INCREMENTAL.<name>` files holding only the changed blocks; everything else is copied whole. On this tiny database most of both backups is the WAL segment streamed into each (16 MB) and the template databases; on a large database with slow-changing data the saving is large. An incremental that has no earlier backup to refer to, or whose summaries have been removed, fails.

To restore, combine the chain into one ordinary backup:

```
$ pg_combinebackup /backup/base/mon /backup/base/tue -o /restore/data
$ pg_verifybackup /restore/data
backup successfully verified
```

List the backups oldest first, the incremental last. The output directory is a normal full backup that you recover like any other. Two cautions: **PostgreSQL does not track dependencies**, so deleting `mon` while `tue` still needs it makes `tue` useless, and you must keep that bookkeeping in your script. And for a database that is small or changes everywhere, the documentation's advice is simpler: take full backups.

## Watch the archiver

The archiver reports in `pg_stat_archiver`:

```
shop=# SELECT archived_count, last_archived_wal, last_failed_wal, failed_count
shop-#   FROM pg_stat_archiver;
 archived_count |    last_archived_wal     | last_failed_wal | failed_count
----------------+--------------------------+-----------------+--------------
              7 | 000000010000000000000005 |                 |            0
(1 row)
```

To see what failure looks like, make the destination disappear (here by renaming the directory) and force a segment switch. The server log fills with:

```
LOG:  archive command failed with exit code 1
DETAIL:  The failed archive command was: test ! -f /backup/wal/00000001000000000000000E && cp pg_wal/00000001000000000000000E /backup/wal/00000001000000000000000E
```

```
shop=# SELECT archived_count, last_archived_wal, last_failed_wal, failed_count FROM pg_stat_archiver;
 archived_count |    last_archived_wal     |     last_failed_wal      | failed_count
----------------+--------------------------+--------------------------+--------------
             15 | 00000001000000000000000D | 00000001000000000000000E |            6
(1 row)

shop=# SELECT name FROM pg_ls_archive_statusdir() WHERE name LIKE '%.ready';
              name
--------------------------------
 00000001000000000000000E.ready
(1 row)
```

A `.ready` file in `pg_wal/archive_status` is a segment waiting to be archived. PostgreSQL retries, with a pause after a few failed attempts, and **keeps every segment it has not archived**. Put the directory back and the backlog drains on its own; leave it broken and `pg_wal` fills the disk, and a full `pg_wal` stops the database (see [disk space]({{ site.baseurl }}{% link _db/09-08-disk-space.md %})).

Alert on two things: `failed_count` growing, and `now() - last_archived_time` larger than your RPO plus the `archive_timeout`. The Monitoring section has the alert rules; the archiver's age is the one specific to backups.

> **Key idea:** A PostgreSQL physical backup is a base copy from `pg_basebackup` plus every WAL segment from the archive; verify each copy with `pg_verifybackup`, keep incrementals together with their chain, and alert on `pg_stat_archiver` before `pg_wal` fills the disk.
