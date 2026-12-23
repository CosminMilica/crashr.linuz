---
title: "Backup policy"
order: 8
level: backup-restore
summary: "The rules around the tools: the 3-2-1 layout, retention that keeps the WAL and binary logs you need, least-privilege backup accounts, encryption, and a small script for each engine."
topics: ["3-2-1", "retention", "backup account", "encryption"]
takeaways:
  - "Keep three copies, on two kinds of storage, with one off-site and out of reach of the credentials that run the database."
  - "Retention follows chains: keep WAL back to the oldest base backup and binary logs back to the oldest dump."
  - "Use a dedicated backup login: `pg_read_all_data` plus `REPLICATION` in PostgreSQL, a short grant list in MySQL."
  - "Encrypt before the backup leaves the host and store the key somewhere else than the backups."
  - "A backup script must fail loudly: `set -euo pipefail`, test the file, write a checksum, alert on the age of the newest."
---

## 3-2-1

The classic rule has three numbers:

| Number | Meaning | Protects against |
|---|---|---|
| **3** copies of the data | the live database plus two backups | a bad copy, a single failed disk |
| **2** kinds of storage | for example local disk and object storage | one technology or vendor failing |
| **1** copy off-site | another region, account or provider | fire, flood, a compromised cloud account |

Add one more line for modern threats: at least one copy must be **out of reach of the credentials the database host holds**. If the server can delete its own backups, so can whoever takes over the server. Object storage with write-only access for the backup job, a separate account, or an immutable copy gives you that.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 178" role="img" aria-label="The primary database writes backups to a local backup volume on the same network, which is copy one. A job then copies them to object storage in another account, which is copy two, and a third copy goes to another region. The primary also streams the WAL archive and binary logs to the same places. The backup credentials on the primary can add objects but cannot delete them in the other account.">
    <defs><marker id="a1408-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="50" width="150" height="60" rx="8" /><text x="75" y="75">primary</text><text x="75" y="95">live data</text></g>
    <g class="node node--ok"><rect x="310" y="50" width="200" height="60" rx="8" /><text x="410" y="75">backup volume</text><text x="410" y="95">copy 2, fast restore</text></g>
    <g class="node node--call"><rect x="590" y="0" width="170" height="60" rx="8" /><text x="675" y="25">object storage</text><text x="675" y="45">other account</text></g>
    <g class="node node--call"><rect x="590" y="100" width="170" height="60" rx="8" /><text x="675" y="125">second region</text><text x="675" y="145">copy 3, off-site</text></g>
    <path class="edge" d="M150 80H310" marker-end="url(#a1408-arrow)" />
    <path class="edge" d="M510 65L590 30" marker-end="url(#a1408-arrow)" />
    <path class="edge" d="M510 95L590 130" marker-end="url(#a1408-arrow)" />
    <text class="edge-label" x="230" y="70">dump, base</text>
    <text class="edge-label" x="230" y="102">WAL, binlog</text>
    <text class="edge-label" x="540" y="22">sync</text>
    <text class="edge-label" x="540" y="156">sync</text>
  </svg>
  <figcaption>The restore path you will use most is the nearest copy; the farthest copy is the one that survives the worst day</figcaption>
</figure>

The managed-service version of this idea (automated backups, snapshots, copies to another Region) is in the AWS course; this section is about the self-managed case.

## Retention follows chains

A backup is useless without what it depends on. Decide retention in terms of what you want to be able to restore, then keep the whole chain for each point.

| Item | Keep | Delete when |
|---|---|---|
| logical dumps | daily for 7 to 14 days, weekly for a month or two, monthly for a year (your numbers, set by the business) | older than the schedule |
| PostgreSQL base backups | as many as the schedule keeps; an incremental also keeps the backups it builds on | a newer full backup replaces it **and** no incremental still depends on it |
| PostgreSQL WAL archive | every segment from the oldest base backup you keep | older than the oldest kept backup's first segment |
| MySQL binary logs | every file from the position in your oldest dump | older than the oldest dump's position |

`pg_archivecleanup` removes archive files older than a given one. Give it the name of the backup history file of the oldest backup you keep; `-n` shows what would go:

```
$ pg_archivecleanup -n /backup/wal 000000010000000000000004.00000028.backup
pg_archivecleanup: executing in dry-run mode
pg_archivecleanup: detail: No files will be removed.
/backup/wal/000000010000000000000003
/backup/wal/000000010000000000000002
/backup/wal/000000010000000000000001
$ pg_archivecleanup -d /backup/wal 000000010000000000000004.00000028.backup
pg_archivecleanup: keeping WAL file "/backup/wal/000000010000000000000004" and later
pg_archivecleanup: removing file "/backup/wal/000000010000000000000003"
...
```

That run also shows why you check what is removed first: a segment before the one named is gone for good, so a recovery that starts from an older backup now fails. In MySQL, set `binlog_expire_logs_seconds` to cover the age of your oldest dump plus a margin, or ship the log files away and let the server purge its own copy. Keep the small `.history` files (PostgreSQL) forever; they cost nothing.

Also keep what the backups do not contain: configuration (`postgresql.conf`, `pg_hba.conf`, `my.cnf`), TLS certificates, the roles dump (`pg_dumpall --globals-only`), the list of extensions and plugins, and the backup scripts themselves. In version control is the best place.

## A backup login

Do not back up as `postgres` or `root`. Give the job its own account with only what it needs:

```
CREATE ROLE backup LOGIN PASSWORD 'change-me' REPLICATION;
GRANT pg_read_all_data TO backup;
```

`pg_read_all_data` lets `pg_dump` read every table and sequence, and `REPLICATION` lets `pg_basebackup` connect. In `pg_hba.conf` allow it only from the backup host, with `scram-sha-256` and TLS; a `replication` database line is needed for `pg_basebackup`. A dump and a base backup as that role both work:

```
$ PGPASSWORD=... pg_dump -h db1 -U backup -Fc shop -f shop.dump && echo dump-ok
dump-ok
$ PGPASSWORD=... pg_basebackup -h db1 -U backup -D /backup/base/wed -X none
```

For MySQL, the grants from the `mysqldump` lesson plus `REPLICATION CLIENT` for the position:

```
CREATE USER backup@localhost IDENTIFIED BY 'change-me';
GRANT SELECT, SHOW VIEW, TRIGGER, EVENT, RELOAD, REPLICATION CLIENT ON *.* TO backup@localhost;
```

Keep the password out of scripts and the process list: a `~/.pgpass` file (mode 600) for PostgreSQL, an option file with `[client]` `user` and `password` (mode 600) for MySQL.

## Encrypt before it leaves

A backup contains everything: customers, password hashes, tokens. Encrypt on the database host, before the copy goes off-site, and keep the key elsewhere (a secrets manager, a hardware token, a printout in a safe). Storage-side encryption at the provider is good in addition, but it does not help against someone who has read access to the bucket. A simple, tool-light form with `openssl`:

```
$ openssl enc -aes-256-cbc -pbkdf2 -salt -pass file:/etc/backup/key \
    -in shop-20261223T132357Z.dump -out shop-20261223T132357Z.dump.enc
$ openssl enc -d -aes-256-cbc -pbkdf2 -pass file:/etc/backup/key \
    -in shop-20261223T132357Z.dump.enc | cmp - shop-20261223T132357Z.dump && echo identical
identical
```

The last line is the point: always decrypt once and compare. A key you cannot find on the day is the same as no backup. WAL and binary log files can be encrypted the same way inside `archive_command` or the copy job; MySQL can also encrypt its own binary logs, which changes how `mysqlbinlog` reads them (see the previous lesson).

## One script per engine

Keep the script short, make it fail loudly, and have it prove its own output:

```
#!/bin/bash
set -euo pipefail
dest=/backups/pg
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$dest"
pg_dump -U backup -Fc --file="$dest/shop-$stamp.dump" shop
pg_restore -l "$dest/shop-$stamp.dump" > /dev/null
( cd "$dest" && sha256sum "shop-$stamp.dump" > "shop-$stamp.dump.sha256" )
find "$dest" -name 'shop-*' -mtime +14 -delete
echo "ok shop-$stamp.dump"
```

```
$ ./backup-shop.sh
ok shop-20261223T132357Z.dump
```

The `pg_restore -l` line fails if the archive cannot be read, `pipefail` catches a failing `pg_dump` inside a pipe, and the checksum file lets the restore job detect damage later. The MySQL version records the binary log position next to the dump, which is the piece people forget:

```
#!/bin/bash
set -euo pipefail
dest=/backups/my
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$dest"
mysqldump --single-transaction --flush-logs --source-data=2 \
  --routines --events --no-tablespaces --databases shop | gzip > "$dest/shop-$stamp.sql.gz"
gzip -t "$dest/shop-$stamp.sql.gz"
zcat "$dest/shop-$stamp.sql.gz" | grep -m1 'CHANGE REPLICATION SOURCE TO' > "$dest/shop-$stamp.position"
( cd "$dest" && sha256sum "shop-$stamp.sql.gz" > "shop-$stamp.sql.gz.sha256" )
find "$dest" -name 'shop-*' -mtime +14 -delete
echo "ok shop-$stamp.sql.gz"
```

```
$ ./backup-shop-my.sh
ok shop-20261223T133340Z.sql.gz
$ cat /backups/my/*.position
-- CHANGE REPLICATION SOURCE TO SOURCE_LOG_FILE='binlog.000004', SOURCE_LOG_POS=158;
```

Run them from `cron` or a systemd timer (see [user timers]({{ site.baseurl }}{% link _modules/07-08-user-timers.md %}) for the unit pair), at a low-load hour, and not during deploys. A script that never ran looks exactly like a script that succeeded, so also alert on **age**: for example "newest file in `/backups/pg` older than 26 hours" and, for PostgreSQL, `now() - last_archived_time` from `pg_stat_archiver`. The alert rules in the [alerts]({{ site.baseurl }}{% link _db/12-08-alerts.md %}) lesson and the Observability course's [alerting rules]({{ site.baseurl }}{% link _obs/09-01-alerting-rules.md %}) show how to turn those into pages.

> **Key idea:** Three copies, two storage types, one out of reach; retention by chain, a least-privilege backup login, encryption with a tested key, and scripts that fail loudly and alert on the age of the newest backup.
