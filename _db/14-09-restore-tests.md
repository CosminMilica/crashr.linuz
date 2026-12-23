---
title: "Restore tests"
order: 9
level: backup-restore
summary: "Proving backups work: a ladder of checks from checksum to full point-in-time drill, restore scripts for PostgreSQL and MySQL, how corruption shows up, and a schedule with the numbers you record."
topics: ["restore test", "checksum", "RTO drill", "runbook"]
takeaways:
  - "Until a backup has been restored it is unproven: test on a schedule, on a scratch server, never on production."
  - "Check in layers: readable file, restore without errors, plausible data, a working app, and a point-in-time drill."
  - "A checksum catches a damaged file; `pg_restore --exit-on-error` and a row-count query catch a dump that is complete but wrong."
  - "Time every restore: the measured duration is your real RTO, and it grows with the data."
  - "Write the runbook while calm and run it for real once a quarter, with someone who did not write it."
---

## Why test

Backups fail in quiet ways: the job stopped running months ago, the archive has a gap, the disk filled during the dump and the file is cut short, the encryption key changed, the dump needs a role that does not exist on the new server, or the data is there but nobody knows the procedure. The only evidence that a backup works is a restore that you watched succeed.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 160" role="img" aria-label="A loop. The backup job writes a file and a checksum. A scheduled restore job on a scratch server verifies the checksum, restores into an empty database, runs row count checks, records the time taken and drops the scratch database. A failure or a missing run raises an alert that goes to the on-call engineer.">
    <defs><marker id="a1409-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="30" width="120" height="50" rx="8" /><text x="60" y="60">backup job</text></g>
    <g class="node node--ok"><rect x="160" y="30" width="160" height="50" rx="8" /><text x="240" y="60">file + checksum</text></g>
    <g class="node node--call"><rect x="360" y="30" width="190" height="50" rx="8" /><text x="455" y="60">restore on scratch</text></g>
    <g class="node node--ok"><rect x="590" y="30" width="150" height="50" rx="8" /><text x="665" y="60">checks + time</text></g>
    <g class="node node--call"><rect x="360" y="108" width="190" height="44" rx="8" /><text x="455" y="130">alert on failure</text></g>
    <path class="edge" d="M120 55H160" marker-end="url(#a1409-arrow)" />
    <path class="edge" d="M320 55H360" marker-end="url(#a1409-arrow)" />
    <path class="edge" d="M550 55H590" marker-end="url(#a1409-arrow)" />
    <path class="edge" d="M665 80V130H550" marker-end="url(#a1409-arrow)" />
    <text class="edge-label" x="610" y="122">bad result</text>
  </svg>
  <figcaption>The test is a job like the backup: scheduled, scripted, and alarmed when it fails or does not run</figcaption>
</figure>

## The ladder

Each rung catches different damage. Automate the first four daily or weekly; do the fifth on a calendar.

| Rung | Check | Catches | Tools |
|---|---|---|---|
| 1 | the file exists, is new and readable | a job that stopped, a cut-off file | `sha256sum -c`, `gzip -t`, `pg_restore -l`, `pg_verifybackup` |
| 2 | it restores to an empty database without errors | wrong format, missing roles, version problems | `pg_restore --exit-on-error`, `mysql < dump` on a scratch server |
| 3 | the data is plausible | a complete but empty or stale backup | counts, the newest timestamp, a checksum of a key table |
| 4 | the application works against it | missing extensions, permissions, wrong collation | a smoke test or the test suite pointed at the scratch copy |
| 5 | point-in-time recovery reaches a chosen second | gaps in WAL or binary log, a lost key, an untrained team | the full drill from the previous lessons |

Rungs 1 to 3 need nothing but a scratch server and a script.

## PostgreSQL restore test

```
#!/bin/bash
set -euo pipefail
dest=/backups/pg
latest=$(ls -1t "$dest"/shop-*.dump | head -1)
( cd "$dest" && sha256sum -c "$(basename "$latest").sha256" )
dropdb -U postgres --if-exists restore_test
createdb -U postgres restore_test
start=$(date +%s)
pg_restore -U postgres -d restore_test --exit-on-error -j 2 "$latest"
echo "restore took $(( $(date +%s) - start )) s"
psql -U postgres -d restore_test -Atc "
  SELECT 'customers', count(*)::text FROM customers
  UNION ALL SELECT 'orders', count(*)::text FROM orders
  UNION ALL SELECT 'order_items', count(*)::text FROM order_items
  UNION ALL SELECT 'newest order', max(ordered_at)::date::text FROM orders"
dropdb -U postgres restore_test
```

```
$ ./restore-test.sh
shop-20261223T132357Z.dump: OK
restore took 0 s
customers|8
orders|14
order_items|25
newest order|2026-03-26
```

In a real job the expected numbers are not constants: compare with yesterday's counts, or with a minimum, and check that the newest order is not older than the backup's age allows. The `restore took` number is the point. Write it down: that is your RTO for logical restore at today's size.

Run it on a different host from production, and never against the production server: the script drops and creates a database, and a mistyped name is a bad day.

### What damage looks like

Append one stray byte to the dump and the checksum fails before anything runs:

```
sha256sum: WARNING: 1 computed checksum did NOT match
shop-20261223T132311Z.dump: FAILED
```

Cut the file short, which is what a full disk does, and `pg_restore` stops with a message:

```
$ head -c 5000 shop.dump > cut.dump
$ pg_restore -U postgres -d t1 --exit-on-error cut.dump
pg_restore: error: could not read from input file: end of file
```

Both exit non-zero, so a script with `set -e` stops and the scheduler marks the run failed. Without `--exit-on-error`, or without a checksum, partially loaded data can look like success.

For physical backups the equivalent of rung 1 is `pg_verifybackup` (files against the manifest, and the WAL range parses), and of rung 5 the PITR drill.

## MySQL restore test

A MySQL dump made with `--databases` starts with `CREATE DATABASE` and `DROP TABLE IF EXISTS`. Loaded into the production server, it replaces the live tables. So the test must point at a scratch server (a throwaway container or a small instance) every time:

```
$ cd /backups/my
$ f=$(ls -1t shop-*.sql.gz | head -1)
$ sha256sum -c $f.sha256
shop-20261223T133340Z.sql.gz: OK
$ zcat $f | mysql -h my-scratch
$ mysql -h my-scratch -N -e "select 'customers', count(*) from shop.customers
>   union all select 'orders', count(*) from shop.orders
>   union all select 'order_items', count(*) from shop.order_items
>   union all select 'newest order', date(max(ordered_at)) from shop.orders"
customers	8
orders	14
order_items	25
newest order	2026-03-26
```

For MySQL Shell dumps the loader checks the data itself, if the dump was made with `checksum: true`: `util.loadDump(dir, {checksum: true})` prints `3 checksums were verified` and fails loudly otherwise. After the load, `mysqlcheck --all-databases` on the scratch server and a few application queries finish rung 3.

To test point-in-time recovery, finish the replay from the previous lesson on the scratch server and compare against a known marker, such as a row you inserted before the "mistake".

## Schedule and runbook

| What | How often | Record |
|---|---|---|
| backup job and age alert | daily (or as the RPO needs) | start, duration, size, checksum |
| restore test, rungs 1 to 3 | after every full backup, or weekly | duration (your RTO), row counts |
| physical backup verify | every base backup | `pg_verifybackup` result |
| point-in-time drill, rung 5 | quarterly, and after every change of the setup | time to target, what went wrong |
| runbook review | with every drill | who reads it, what was missing |

The size trend matters too: a backup that suddenly halves or doubles has found something. A **runbook** is a numbered page that someone half asleep can follow: where the backups are, where the keys are, the exact commands for each engine, who may approve a restore over production, and how to confirm the result. The drills are how you find out the page is wrong.

> **Key idea:** A backup is proven only by a timed restore on a scratch server: verify the file, restore without errors, check the data, run the drill on a calendar, and alert when the test fails or stops running.
