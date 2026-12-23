---
title: "PostgreSQL PITR"
order: 6
level: backup-restore
summary: "A real point-in-time recovery in PostgreSQL: restore a base backup, replay the archived WAL to the second before a DROP TABLE, and bring one table back into production."
topics: ["recovery_target_time", "restore_command", "recovery.signal", "timelines"]
takeaways:
  - "Recovery is: restore the backup, set `restore_command` and a recovery target, create `recovery.signal`, start the server."
  - "A recovery target (time, name, xid or LSN) chooses where replay stops; the default action is to pause there."
  - "A target after the end of the archive stops the server with `recovery ended before configured recovery target was reached`."
  - "While paused, tables the stopped-before transaction had locked cannot be read; check the result after promotion, or on a copy."
  - "After recovery the cluster starts a new timeline; the safe habit is to recover beside production and copy the lost table back."
---

## The scenario

On the primary from the last lesson there are two backups: a full one taken on Monday (`mon`) and an incremental taken on Tuesday (`tue`). Archiving has been on all along. This is the history:

| Step | What happens |
|---|---|
| Monday | `pg_basebackup` takes `mon` |
| Tuesday | a customer and two orders are added; `pg_basebackup --incremental` takes `tue` |
| Tuesday, later | order 16 is placed |
| **13:09:32** | the last moment you want back |
| right after | someone runs `DROP TABLE order_items` |
| after that | order 17 is placed |

The goal: a database with order 16 and without the mistake. Order 17 is lost; that is the price of going back in time, and one more reason to ask whether another route (extracting only the table, shown at the end) is enough.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 148" role="img" aria-label="Recovery steps from left to right. One: pg_combinebackup merges the full and the incremental backup into a data directory. Two: clear pg_wal, add restore_command and recovery_target_time to postgresql.conf, and create recovery.signal. Three: start the server. It fetches WAL segments from the archive and replays them. Four: it stops before the transaction that is after the target, pauses, and after pg_wal_replay_resume it promotes to a new timeline and accepts writes.">
    <defs><marker id="a1406-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="20" width="160" height="70" rx="8" /><text x="80" y="45">1 combine</text><text x="80" y="65">full + incr</text></g>
    <g class="node node--proc"><rect x="200" y="20" width="170" height="70" rx="8" /><text x="285" y="45">2 configure</text><text x="285" y="65">recovery.signal</text></g>
    <g class="node node--call"><rect x="410" y="20" width="170" height="70" rx="8" /><text x="495" y="45">3 start: replay</text><text x="495" y="65">WAL from archive</text></g>
    <g class="node node--ok"><rect x="620" y="20" width="140" height="70" rx="8" /><text x="690" y="45">4 target met</text><text x="690" y="65">promote</text></g>
    <path class="edge" d="M160 55H200" marker-end="url(#a1406-arrow)" />
    <path class="edge" d="M370 55H410" marker-end="url(#a1406-arrow)" />
    <path class="edge" d="M580 55H620" marker-end="url(#a1406-arrow)" />
    <text class="edge-label" x="285" y="124">restore_command, target</text>
    <text class="edge-label" x="495" y="124">reads the archive</text>
    <text class="edge-label" x="690" y="124">timeline 2</text>
  </svg>
  <figcaption>The server does the replay itself: you only tell it where the archive is and when to stop</figcaption>
</figure>

## Prepare the data directory

Do this on a separate host or container, not on top of production (you will see why at the end). The two backups are merged into one:

```
$ pg_combinebackup /backup/base/mon /backup/base/tue -o /restore/data
$ pg_verifybackup /restore/data
backup successfully verified
```

Then the manual part of the recipe. The combined backup still contains the WAL that was streamed into `tue`; it is older than what the archive holds, so remove it, and tell the server how to fetch segments and where to stop:

```
$ rm -f /restore/data/pg_wal/0*
$ cat >> /restore/data/postgresql.conf <<EOF
restore_command = 'cp /backup/wal/%f %p'
recovery_target_time = '2026-12-23 13:09:32+00'
EOF
$ touch /restore/data/recovery.signal
```

The files must belong to the `postgres` user with mode 700 on the directory. `restore_command` is the mirror of `archive_command`: `%f` is the wanted file name and `%p` where to put it, and it must fail with a non-zero status when the file does not exist. The server asks for files that are not in the archive on purpose, so `cp: cannot stat` lines in the log are normal.

## Replay

```
$ pg_ctl -D /restore/data -l /restore/log -o "-c listen_addresses=''" start
$ cat /restore/log
LOG:  database system was interrupted; last known up at 2026-12-23 13:09:26 UTC
cp: cannot stat '/backup/wal/00000002.history': No such file or directory
LOG:  starting backup recovery with redo LSN 0/04000028, checkpoint LSN 0/04000080, on timeline ID 1
LOG:  restored log file "000000010000000000000004" from archive
LOG:  starting point-in-time recovery to 2026-12-23 13:09:32+00
LOG:  redo starts at 0/04000028
LOG:  restored log file "000000010000000000000005" from archive
LOG:  completed backup recovery with redo LSN 0/04000028 and end LSN 0/04000128
LOG:  consistent recovery state reached at 0/04000128
LOG:  database system is ready to accept read-only connections
cp: cannot stat '/backup/wal/000000010000000000000006': No such file or directory
LOG:  recovery stopping before commit of transaction 677, time 2026-12-23 13:09:34.685273+00
LOG:  pausing at the end of recovery
HINT:  Execute pg_wal_replay_resume() to promote.
```

Read it from the top: the server knows it is restoring a backup, finds the start point in `backup_label`, pulls segments 4 and 5 from the archive, reaches a consistent state, then sees that the next commit (transaction 677, the `DROP TABLE`, at 13:09:34) is later than the target and stops **before** it. Segment 6 is not in the archive, which also ends the search. By default the server then **pauses**.

### The pause has a trap

While paused, the server accepts read-only connections, which is meant for checking the result. But the stopped-before transaction was a `DROP TABLE`, and its locks were already replayed. Reading the tables it touched waits:

```
shop=# set lock_timeout = '2s';
shop=# select count(*) from customers;
 count
-------
     9
shop=# select count(*) from orders;
ERROR:  canceling statement due to lock timeout
CONTEXT:  waiting for AccessShareLock on relation 16419 of database 16384
```

`customers` answers; `order_items` and the tables it references (`orders`, `products`) wait. That is a property of the moment, not a fault: they come free as soon as recovery ends. So decide the target carefully, then promote and look at the result:

```
shop=# select pg_wal_replay_resume();
shop=# select pg_is_in_recovery(), (select timeline_id from pg_control_checkpoint());
 pg_is_in_recovery | timeline_id
-------------------+-------------
 f                 |           2
shop=# select id, customer_id, status from orders where id >= 14 order by id;
 id | customer_id | status
----+-------------+--------
 14 |           2 | paid
 15 |           9 | paid
 16 |           9 | new
(3 rows)
```

Order 17 is gone, order 16 is there, `order_items` exists again. The server removed `recovery.signal` when it finished and began **timeline 2**. Set `recovery_target_action = 'promote'` to skip the pause when you are scripting a drill.

## Choosing where to stop

| Setting | Stops at | Use when |
|---|---|---|
| `recovery_target_time` | a timestamp | you know roughly when (from application logs, `log_statement = 'ddl'`, a chat message) |
| `recovery_target_name` | a restore point made with `pg_create_restore_point('name')` | before a risky migration, you drop a marker |
| `recovery_target_xid` | a transaction id | you found the bad transaction in the log |
| `recovery_target_lsn` | a WAL position | you read the position with `pg_walinspect` |
| `recovery_target = 'immediate'` | the first consistent point | you only want the base backup as it was |

By default recovery stops **just after** the target (`recovery_target_inclusive = on`), so for a transaction id or time set it to `off` if the target itself is the bad event. A restore point is the habit worth building: `SELECT pg_create_restore_point('before_cleanup');` costs nothing, and recovering to it:

```
recovery_target_name = 'before_cleanup'
recovery_target_action = 'promote'
```
```
LOG:  recovery stopping at restore point "before_cleanup", time 2026-12-23 13:19:15.295326+00
LOG:  selected new timeline ID: 2
LOG:  archive recovery complete
```

`recovery_target_action` is `pause` (default), `promote` or `shutdown`. Only one target setting may be given.

### When the target is not in the archive

A time later than the last archived segment cannot be reached, and the server refuses to start rather than pretend:

```
LOG:  redo done at 0/07003480
LOG:  last completed transaction was at log time 2026-12-23 13:09:49.174748+00
FATAL:  recovery ended before configured recovery target was reached
LOG:  shutting down due to startup process failure
```

The remedies: a later segment exists on the primary (archive it, or copy it into `pg_wal`), or the target is simply too late; use a time the log shows. The stop point must also be **after** the end time of the base backup: you cannot recover to a moment while the backup was still running (use an earlier backup for that).

## Timelines

Recovery changes history: the cluster now continues from a point in the past. To keep the old future from being overwritten, every recovery completion starts a new **timeline**. The id is the first eight hex digits of a segment file name (`00000002...` from now on) and a `.history` file in the archive records where the branch started. Practical consequences:

- By default recovery follows the latest timeline in the archive. If you try several targets in turn, name the timeline (`recovery_target_timeline`) or you may follow the wrong branch.
- If the restored configuration still has `archive_command`, the new timeline's segments get different names from the old ones, so nothing is overwritten; still, point the copy at its own archive directory.
- Never start the restored copy and the original side by side against the same archive and the same replication clients.

## Bring the table back, not the clock

Replacing production with the restored copy loses every change after the target, for every table, to rescue one. When only one object was damaged, extract it from the restored copy and load it into the live database:

```
$ pg_dump -d shop -t order_items | psql -h production -d shop -v ON_ERROR_STOP=1
...
CREATE TABLE
ALTER TABLE
COPY 28
ALTER TABLE
shop=# select id, status from orders where id >= 15 order by id;
 id | status
----+--------
 15 | paid
 16 | new
 17 | new
```

Order 17 is still there, because the live database was never rolled back. Whole-database recovery is for the cases where everything is damaged, or when the rows you need cannot be told apart from rows that changed since.

A recovery checklist for the real thing:

1. Keep the damaged data directory (rename it) if there is the space; stop the server.
2. Restore backup files with the right owner and mode; verify them.
3. Clear old `pg_wal`; copy any unarchived segments you can still save into it.
4. Put configuration files back from your own configuration management, and temporarily close `pg_hba.conf` to ordinary users.
5. Set the target, create `recovery.signal`, start, read the log.
6. Check the data, then promote and open access.
7. Take a new base backup at once: it starts a clean chain on the new timeline and shortens the next recovery.

> **Key idea:** PITR is `restore_command` plus a recovery target plus `recovery.signal` on a restored base backup; recover on a spare host, check the result, and copy only what you need back into production.
