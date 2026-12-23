---
title: "pg_upgrade"
order: 2
level: upgrades-and-migrations
summary: "An in-place PostgreSQL major upgrade with pg_upgrade, run for real from 18 to 19: the dry run, copy, link, clone and swap modes, what the tool does not carry over, and how to go back."
topics: ["pg_upgrade", "--check", "--link", "vacuumdb"]
takeaways:
  - "`pg_upgrade --check` is safe on a running old server and reports what would block the upgrade; run it first, with the mode flag you plan to use."
  - "Always run the pg_upgrade binary of the new version, with the old and new `bin` and data directories given explicitly."
  - "`--link` made an 18 to 19 upgrade of the shop database take under two seconds, but after the new server starts the old one is gone."
  - "Optimizer statistics are carried over, but the cumulative counters are not: run the two `vacuumdb` commands the tool prints."
  - "Columns of types like `regconfig` or `regproc` block the upgrade; drop or convert them in the old cluster first."
---

## What pg_upgrade does

A PostgreSQL major version changes its system catalogs but rarely the format of the table files. `pg_upgrade` uses that: it builds fresh catalogs in a new, empty cluster from a schema-only dump of the old one, and then makes the user data files of the old cluster the files of the new one, by copying, linking or cloning them. Big tables are not read row by row, so the time depends on the number of objects and not on the amount of data.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 234" role="img" aria-label="The pg_upgrade steps. The old cluster is stopped cleanly. A new cluster is created with initdb. pg_upgrade checks both, dumps the old schema into the new cluster, and moves the data files by copy, link, clone or swap. The new server is started, statistics are rebuilt with vacuumdb, and the old data directory is deleted when you are satisfied.">
    <defs><marker id="b1702-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="2" y="2" width="170" height="40" rx="8" /><text x="87" y="22">old: stop</text></g>
    <g class="node node--proc"><rect x="212" y="2" width="170" height="40" rx="8" /><text x="297" y="22">new: initdb</text></g>
    <g class="node node--call"><rect x="422" y="2" width="170" height="40" rx="8" /><text x="507" y="22">pg_upgrade</text></g>
    <path class="edge" d="M172 22H210" marker-end="url(#b1702-head)" />
    <path class="edge" d="M382 22H420" marker-end="url(#b1702-head)" />
    <path class="edge" d="M507 42V96" marker-end="url(#b1702-head)" />
    <text class="edge-label" x="640" y="74">--check stops before this</text>
    <g class="node node--call"><rect x="212" y="96" width="380" height="40" rx="8" /><text x="402" y="116">copy, link, clone or swap files</text></g>
    <path class="edge" d="M592 116H676V180" marker-end="url(#b1702-head)" />
    <g class="node node--ok"><rect x="592" y="182" width="168" height="40" rx="8" /><text x="676" y="202">new: start</text></g>
    <g class="node node--ok"><rect x="2" y="182" width="540" height="40" rx="8" /><text x="272" y="202">vacuumdb: statistics, then delete the old cluster</text></g>
    <path class="edge" d="M590 202H544" marker-end="url(#b1702-head)" />
  </svg>
  <figcaption>The tool needs both versions installed and both clusters stopped while it moves the files</figcaption>
</figure>

## Prepare the new side

You need four things before you run it:

1. **New binaries** installed next to the old ones. The PGDG packages are version-specific (`/usr/lib/postgresql/18/bin`, `/usr/lib/postgresql/19/bin`), so both can exist at once.
2. **A new, empty cluster** made with `initdb`, with options compatible with the old one (encoding, locale, data checksums). Do not start it.
3. **The same extension files** for the new version. Install the packages, but do not run `CREATE EXTENSION`: the extensions arrive with the schema.
4. **Matching configuration.** The new cluster starts with default settings, so carry over `postgresql.conf` and `pg_hba.conf` changes afterwards (the Configuration section covers them). During the upgrade itself, make local access easy (`peer` or a `~/.pgpass`), because the tool connects several times.

> **Note:** The official `postgres:19` image does not contain the 18 binaries. In this run the 18 `bin`, `lib` and `share` directories were copied out of a `postgres:18` container into a volume (mounted at `/opt/pg18`), which is how you would run `pg_upgrade` inside containers. Since version 18 the image keeps each major in its own directory (`/var/lib/postgresql/18/docker`, `/var/lib/postgresql/19/docker`) under one mount, so `--link` works across them ([Containers]({{ site.baseurl }}{% link _db/05-03-containers.md %}) shows the layout).

The shop database ran on 18.7 in a volume. The new cluster:

```
$ initdb -D /var/lib/postgresql/19/docker
...
Success. You can now start the database server using:
```

## Check first

`--check` does everything except change data. It works while the old server is still running, so you can do it days ahead. Pass the same mode flag you will use, so the mode-specific checks run too:

```
$ pg_upgrade --check --link \
    -b /opt/pg18/lib/postgresql/18/bin -B /usr/lib/postgresql/19/bin \
    -d /var/lib/postgresql/18/docker  -D /var/lib/postgresql/19/docker
Performing Consistency Checks
-----------------------------
Checking cluster versions                                     ok
Checking database connection settings                         ok
Checking for unsupported encodings                            ok
...
Checking for presence of required libraries                   ok
Checking database user is the install user                    ok
Checking for prepared transactions                            ok
Checking new cluster tablespace directories                   ok

*Clusters are compatible*
```

The flags are `-b`/`-B` for the old and new `bin` directories, `-d`/`-D` for the old and new data directories. Always use the `pg_upgrade` program of the **new** version.

A failing check names the file with the details. A table with a column of type `regconfig` stops the upgrade, because the type holds object ids that the tool does not keep:

```
Checking data type usage                                      failed check: Checking for reg* data types in user tables

Data type checks failed: 
Your installation contains one of the reg* data types in user tables.
These data types reference system OIDs that are not preserved by
pg_upgrade, so this cluster cannot currently be upgraded.  You can
drop the problem columns and restart the upgrade.
...
Failure, exiting
```

Other findings you meet in practice are extension libraries that are missing for the new version, and a prepared transaction that is still open. Fix them on the **old** cluster and run `--check` again.

## Pick the file mode

| Flag | What happens to the data files | Speed | Old cluster after | Needs |
|---|---|---|---|---|
| `--copy` (default) | copied | slowest, needs space for a second copy | untouched | nothing special |
| `--link` | hard links to the same files | seconds | unusable once the new server starts | same file system |
| `--clone` | reflink copies | seconds | untouched | Btrfs, XFS with reflinks, or APFS |
| `--copy-file-range` | the kernel copies, sharing blocks where it can | fast on some file systems | untouched | Linux or FreeBSD |
| `--swap` | directories are moved, catalogs replaced | fastest with very many relations | destroyed once the move starts | same file system |

`--jobs` (a good start is the number of CPU cores) processes databases and tablespaces in parallel. `--no-sync` skips the final flush to disk; use it only for rehearsals. For a normal server, `--link` with a tested backup is the common choice, and `--clone` where the file system offers it gives the same speed without burning the old cluster.

## Run it

With both clusters stopped, the same command without `--check`:

```
$ pg_upgrade --link -j 2 \
    -b /opt/pg18/lib/postgresql/18/bin -B /usr/lib/postgresql/19/bin \
    -d /var/lib/postgresql/18/docker  -D /var/lib/postgresql/19/docker
Performing Consistency Checks
...
Creating dump of global objects                               ok
Creating dump of database schemas                             ok
...
Performing Upgrade
------------------
...
Restoring database schemas in the new cluster                 ok
Adding ".old" suffix to old "global/pg_control"               ok

If you want to start the old cluster, you will need to remove
the ".old" suffix from "/var/lib/postgresql/18/docker/global/pg_control.old".
Because "link" mode was used, the old cluster cannot be safely
started once the new cluster has been started.
Linking user relation files                                   ok
...
Upgrade Complete
----------------
Some statistics are not transferred by pg_upgrade.
Once you start the new server, consider running these two commands:
    /usr/lib/postgresql/19/bin/vacuumdb --all --analyze-in-stages --missing-stats-only
    /usr/lib/postgresql/19/bin/vacuumdb --all --analyze-only
Running this script will delete the old cluster's data files:
    ./delete_old_cluster.sh

real	0m1.723s
```

Two seconds for a small database, and the same order of magnitude for a large one, because the table files were only linked. The table file of `orders` now has two names:

```
$ stat -c "%h links %n" /var/lib/postgresql/19/docker/base/16384/16419
2 links /var/lib/postgresql/19/docker/base/16384/16419
```

Both clusters point at the same bytes, which is why starting the new one makes the old one unsafe. The old `pg_control` was renamed to `pg_control.old` so that nobody starts the old server by mistake.

If something goes wrong, the tool leaves its logs in `pg_upgrade_output.d` in the new data directory, and removes that directory only after a successful run.

## After the upgrade

Start the new server, restore your `pg_hba.conf` and settings, and check the data:

```
$ pg_ctl -D /var/lib/postgresql/19/docker start
shop=# SELECT version(), (SELECT count(*) FROM orders) AS orders;
 PostgreSQL 19.0 (Debian 19.0-2.pgdg13+1) ...  |     14
```

The optimizer statistics (`pg_stats`) came across, so plans are sensible at once: the 18 `pg_stats` rows built by `ANALYZE` before the upgrade were still there. What does not come across is the cumulative statistics, the counters behind `pg_stat_user_tables`, so autovacuum has no idea what changed and `n_live_tup` reads zero:

```
shop=# SELECT relname, n_live_tup, last_analyze FROM pg_stat_user_tables ORDER BY 1 LIMIT 3;
   relname   | n_live_tup | last_analyze 
-------------+------------+--------------
 customers   |          0 | 
 order_items |          0 | 
 orders      |          0 | 
```

Run the two commands the tool printed. The first builds minimal statistics for anything missing, in stages, so queries are usable quickly; the second refreshes the rest (see [Statistics]({{ site.baseurl }}{% link _db/09-04-statistics.md %}) for what they feed):

```
$ vacuumdb --all --analyze-in-stages --missing-stats-only
vacuumdb: processing database "shop": Generating default (full) optimizer statistics
...
$ vacuumdb --all --analyze-only
vacuumdb: vacuuming database "shop"
```

The tool may also write SQL scripts for extension updates or index rebuilds; run each with `psql -f` against the database it names. When the application has run happily for a few days, run `./delete_old_cluster.sh` and remove the old packages.

## Going back

| Situation | Old cluster usable? |
|---|---|
| after `--check` only | yes, nothing changed |
| `--copy` or `--clone`, any time | yes, start it as before |
| `--link`, new server never started | yes, after removing the `.old` suffix from `global/pg_control` |
| `--link`, new server started | no: restore the backup |
| `--swap`, after the move began | no: restore the backup |

## Standbys

A streaming standby cannot be upgraded by running `pg_upgrade` on it. After the primary is upgraded, either rebuild each standby from the new primary with `pg_basebackup` (the Replication section), or, in link mode, run the documented `rsync --hard-links` from the primary so that the standby reuses its own files. The first is simple and costs a full copy; the second is fast and needs care. Logical replication slots and subscriptions of version 17 and later are carried over by the tool, with prerequisites (for example that the subscribers have received everything, and that the subscription is disabled during the run).

> **Key idea:** Run `pg_upgrade --check` early and often, upgrade with `--link` or `--clone` for speed, then run `vacuumdb` for statistics. Keep the old cluster until the new one has proved itself, and remember that with `--link` that stops being possible at the first start.
