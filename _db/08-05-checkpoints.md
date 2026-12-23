---
title: "Checkpoints"
order: 5
level: storage-internals
summary: "What a PostgreSQL checkpoint is, what triggers one, how to see them in the log and in pg_stat_checkpointer, and a real crash and recovery: the log lines, what is replayed and why nothing is rolled back."
topics: ["checkpoint", "max_wal_size", "crash recovery", "pg_stat_checkpointer"]
takeaways:
  - "A checkpoint flushes every dirty page and records a redo point; crash recovery replays the WAL from the last one."
  - "A checkpoint starts every `checkpoint_timeout` (5 min) or when `max_wal_size` (1 GB) is about to be exceeded, whichever is first."
  - "Many requested checkpoints next to few timed ones in `pg_stat_checkpointer` means `max_wal_size` is too small."
  - "PostgreSQL recovery only replays WAL: uncommitted changes need no undo because their row versions are never visible."
  - "`pg_ctl stop -m immediate` behaves like a crash and is for tests; the normal fast shutdown ends with a checkpoint."
---

## Why checkpoints exist

The WAL lets the server delay writing data pages. But the log cannot grow forever, and recovery after a crash must not have to replay it from the beginning of time. A **checkpoint** draws a line: the server flushes every modified ("dirty") page from shared memory to the data files, then writes a checkpoint record in the WAL. Everything logged before that line is already in the data files, so the log before it is no longer needed for recovery.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -22 752 176" role="img" aria-label="The WAL as a bar. WAL before the redo point is no longer needed for crash recovery and can be recycled. At the redo point the checkpoint begins and flushes the dirty pages. WAL after the checkpoint is what recovery replays after a crash. The crash happens at the end of the log. An arrow under the bar shows recovery replaying from the redo point to the end of the WAL.">
    <defs><marker id="a0805-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="170" height="44" rx="6" /><text x="85" y="22">can be recycled</text></g>
    <g class="node node--ok"><rect x="170" y="0" width="190" height="44" rx="6" /><text x="265" y="22">checkpoint runs</text></g>
    <g class="node node--proc"><rect x="360" y="0" width="260" height="44" rx="6" /><text x="490" y="22">changes since the redo point</text></g>
    <g class="node node--call"><rect x="620" y="0" width="128" height="44" rx="6" /><text x="684" y="22">crash</text></g>
    <text class="edge-label" x="170" y="-8">redo point</text>
    <text class="edge-label" x="620" y="-8">end of WAL</text>
    <path class="edge" d="M170 84H610" marker-end="url(#a0805-arrow)" />
    <text class="edge-label" x="390" y="112">recovery replays this part</text>
    <path class="edge" d="M170 54V74" />
    <path class="edge" d="M620 54V74" />
  </svg>
  <figcaption>The cost of recovery is the WAL written since the last checkpoint began, not the size of the database</figcaption>
</figure>

The location of the last checkpoint is stored in the small file `global/pg_control`, which is the first thing the server reads at startup. In SQL:

```
shop=# SELECT checkpoint_lsn, redo_lsn, checkpoint_time FROM pg_control_checkpoint();
 checkpoint_lsn |  redo_lsn  |    checkpoint_time
----------------+------------+------------------------
 0/0E3B4040     | 0/0E3B3FD0 | 2026-12-23 12:34:27+00
(1 row)
```

`redo_lsn` is where recovery would start. The checkpoint record itself comes slightly later, because pages are flushed in between; with no activity the two are close together, as here.

## What triggers one, and how fast

| Trigger | Setting | Default |
|---|---|---|
| time since the last checkpoint began | `checkpoint_timeout` | 5 min |
| WAL written since the last one is about to exceed | `max_wal_size` | 1 GB |
| you run `CHECKPOINT`, start a base backup, or stop the server | | |

Writing every dirty page at once would stall the disk, so the checkpointer **spreads** the writes over a share of the interval, `checkpoint_completion_target`, 0.9 by default (90% of `checkpoint_timeout`, or less if the WAL limit comes first). The setting `min_wal_size` (80 MB) is the amount of old WAL the server keeps ready for reuse even when idle.

```
shop=# SELECT name, setting, unit FROM pg_settings
shop-#  WHERE name IN ('checkpoint_timeout', 'checkpoint_completion_target', 'checkpoint_warning', 'max_wal_size', 'min_wal_size', 'log_checkpoints', 'wal_keep_size', 'max_slot_wal_keep_size')
shop-#  ORDER BY 1;
             name             | setting | unit
------------------------------+---------+------
 checkpoint_completion_target | 0.9     |
 checkpoint_timeout           | 300     | s
 checkpoint_warning           | 30      | s
 log_checkpoints              | on      |
 max_slot_wal_keep_size       | -1      | MB
 max_wal_size                 | 1024    | MB
 min_wal_size                 | 80      | MB
 wal_keep_size                | 0       | MB
(8 rows)
```

`max_wal_size` is a target, not a hard limit: a burst of writes, a slow archive or a replication slot can push `pg_wal` above it. Keep disk headroom beyond it.

The trade-off is between disk work and recovery time:

| | Checkpoints more often | Checkpoints less often |
|---|---|---|
| recovery after a crash | faster, less WAL to replay | slower |
| I/O | more flushing, and more full-page images in the WAL | smoother |
| disk used by `pg_wal` | smaller | larger |

For production, `max_wal_size` is usually raised above 1 GB so that load, not the size limit, decides when checkpoints happen; the Tuning section gives the method.

## Watching checkpoints

`log_checkpoints` is on by default, and each checkpoint writes two lines to the server log:

```
LOG:  checkpoint starting: fast force wait
LOG:  checkpoint complete: fast force wait: wrote 1144 buffers (7.0%), wrote 3 SLRU buffers; 0 WAL file(s) added, 0 removed, 1 recycled; write=0.003 s, sync=0.008 s, total=0.013 s; sync files=36, ...; distance=16069 kB, estimate=16069 kB; lsn=0/027107D8, redo lsn=0/02710780
```

The words after "starting" give the reason: `time` for the timer, `wal` when `max_wal_size` forced it, `force` for a `CHECKPOINT` command, `end-of-recovery` after a crash. Useful numbers are the buffers written (how much was dirty), `total` (how long the flush took) and `distance` (WAL since the previous checkpoint). The cumulative counters are in a view:

```
shop=# SELECT num_timed, num_requested, write_time, sync_time, buffers_written FROM pg_stat_checkpointer;
 num_timed | num_requested | write_time | sync_time | buffers_written
-----------+---------------+------------+-----------+-----------------
         0 |             3 |         33 |         3 |           18065
(1 row)
```

`num_timed` counts checkpoints started by the timer, `num_requested` those started by anything else (WAL volume, the command, a backup). On a healthy busy server most are timed. **A high `num_requested` means the WAL limit is reached before the timer**, so checkpoints are squeezed together and the server also logs "checkpoints are occurring too frequently" (`checkpoint_warning`). The fix is a larger `max_wal_size`. (The counters here are small because this server was started minutes ago; `CHECKPOINT` commands count as requested.)

## A real crash

To see recovery you need a server you may kill. The commands below start a second, throwaway cluster on port 5433 and leave a committed batch and an uncommitted batch behind a checkpoint:

```
$ initdb -D /tmp/c1
$ pg_ctl -D /tmp/c1 -o '-p 5433 -k /tmp' -l /tmp/c1a.log start
postgres=# CREATE TABLE t (id int PRIMARY KEY, v text);
postgres=# INSERT INTO t SELECT g, md5(g::text) FROM generate_series(1, 100000) g;
postgres=# CHECKPOINT;
postgres=# INSERT INTO t SELECT g, md5(g::text) FROM generate_series(100001, 150000) g;
```

A second session starts a transaction, inserts 50,000 more rows and does not commit. Then the server is stopped the hard way, as a crash would do:

```
$ pg_controldata /tmp/c1 | grep -E 'cluster state|Latest checkpoint location|REDO location'
Database cluster state:               in production
Latest checkpoint location:           0/027107D8
Latest checkpoint's REDO location:    0/02710780
$ pg_ctl -D /tmp/c1 -m immediate stop
waiting for server to shut down.... done
server stopped
$ pg_controldata /tmp/c1 | grep -E 'cluster state|Latest checkpoint location|REDO location'
Database cluster state:               in production
Latest checkpoint location:           0/027107D8
Latest checkpoint's REDO location:    0/02710780
```

The state is still "in production" after the server stopped: it never recorded a clean shutdown. Start it again and read the log:

```
$ pg_ctl -D /tmp/c1 -o '-p 5433 -k /tmp' -l /tmp/c1b.log start
$ psql -p 5433 -h /tmp -d postgres -At -c 'select count(*) from t'
150000
$ cat /tmp/c1b.log
[243] LOG:  database system was interrupted; last known up at 2026-12-23 12:31:05 UTC
[243] LOG:  database system was not properly shut down; automatic recovery in progress
[243] LOG:  redo starts at 0/02710780
[243] LOG:  unexpected pageaddr 0/01694000 in WAL segment 000000010000000000000003, LSN 0/03694000, offset 6897664
[243] LOG:  redo done at 0/03693F98 system usage: CPU: user: 0.02 s, system: 0.00 s, elapsed: 0.03 s
[241] LOG:  checkpoint starting: end-of-recovery fast wait
[241] LOG:  checkpoint complete: end-of-recovery fast wait: wrote 1112 buffers (6.8%), wrote 3 SLRU buffers; ...
[238] LOG:  database system is ready to accept connections
```

Walk through it:

1. The server reads `pg_control`, sees it was not shut down cleanly and starts **automatic recovery**. Nothing for you to do; connections are refused until it ends.
2. `redo starts at 0/02710780`: the redo point from `pg_controldata`. The server replays every WAL record from there, re-applying changes whose pages never reached the data files. It replayed about 15 MB of log here in 0.03 seconds.
3. `unexpected pageaddr ... redo done`: replay stops where the WAL ends. This line looks alarming and is normal; it is how the end of the log is found.
4. An **end-of-recovery checkpoint** makes the recovered state durable, then the server accepts connections.
5. The count is 150,000: the committed rows are back, and the 50,000 uncommitted ones are not there.

Notice what did *not* happen: no rollback. Those 50,000 rows were written into the table pages and are in the WAL, but their transaction never committed, so its rows are never visible, and `VACUUM` will remove them later. PostgreSQL needs no undo phase at recovery, which is the direct consequence of keeping old versions in the table (the Row versions lesson). InnoDB is built the other way, and its recovery has a second, undo, step.

### Shutdown modes

The normal way to stop is not a crash:

| `pg_ctl stop -m` | What happens | Next start |
|---|---|---|
| `fast` (default) | disconnects sessions, rolls back open transactions, checkpoints, exits | clean, no recovery |
| `smart` | waits for all sessions to leave on their own | clean |
| `immediate` | exits without a checkpoint, like a crash | automatic crash recovery |

Use `immediate` only in tests like the one above. A container or pod that is killed before its `fast` shutdown has finished its checkpoint is a crash, and the next start runs recovery. That is a reason to give database containers a generous stop timeout.

> **Note:** Crash recovery protects against a crashed server, not against a lost or damaged disk: the WAL on the same disk is lost with it. For that you need base backups and archived WAL, the Backups & PITR section.

> **Key idea:** A checkpoint is a bookmark in the log: everything before it is on disk, everything after it is replayed after a crash. Keep the checkpoints timed rather than forced, size `max_wal_size` for your write rate, and remember that PostgreSQL recovery is only redo, so recovery time depends on the WAL since the last checkpoint, not on how big the transactions were.
