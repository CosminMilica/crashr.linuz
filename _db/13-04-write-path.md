---
title: "Write path"
order: 4
level: tuning
summary: "Tuning commits and checkpoints: synchronous_commit, max_wal_size and checkpoint spacing in PostgreSQL, redo capacity, innodb_flush_log_at_trx_commit and sync_binlog in MySQL, with real numbers for what each durability trade-off buys and costs."
topics: ["synchronous_commit", "max_wal_size", "innodb_redo_log_capacity", "sync_binlog"]
takeaways:
  - "A commit waits for a disk flush; `synchronous_commit = off` cut that wait and took pgbench from about 9,300 to 16,000 tps."
  - "Turning `synchronous_commit` off loses the last moments after a crash but cannot corrupt the database; the window is at most three times `wal_writer_delay`."
  - "In MySQL the binary log flush (`sync_binlog = 1`) and the redo flush (`innodb_flush_log_at_trx_commit = 1`) are two separate costs."
  - "A `max_wal_size` of 64 MB forced 33 requested checkpoints in 20 s and wrote 1,056 MB of WAL; 4 GB forced none and wrote 130 MB."
  - "`innodb_redo_log_capacity` (100 MB by default) can be resized live; measure redo per minute with the LSN and size it above that."
---

## What a commit costs

Every durable commit ends in a flush of a log to disk. That flush is the slowest step of a small transaction, and it is the part you can trade away. Behind the commit, a second, slower job writes the changed pages to the data files: the **checkpoint** in PostgreSQL and the page flushing of InnoDB. Tuning the write path means two decisions: how much safety each commit buys, and how far apart the heavy page writes may be.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 274" role="img" aria-label="The write path in both engines. PostgreSQL: a commit writes WAL records to the WAL buffer, flushes the WAL to disk (controlled by synchronous_commit), and returns; later the checkpointer writes dirty pages to the data files, paced by max_wal_size and checkpoint_timeout. MySQL: a commit writes the redo log (innodb_flush_log_at_trx_commit) and the binary log (sync_binlog), then returns; dirty pages are flushed later under the redo capacity.">
    <defs><marker id="a1304-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="36" y="14">PostgreSQL</text>
    <g class="node node--proc"><rect x="90" y="0" width="140" height="40" rx="8" /><text x="160" y="20">COMMIT</text></g>
    <g class="node node--call"><rect x="260" y="0" width="190" height="40" rx="8" /><text x="355" y="20">WAL flush</text></g>
    <g class="node node--ok"><rect x="480" y="0" width="120" height="40" rx="8" /><text x="540" y="20">returns</text></g>
    <path class="edge" d="M230 20H258" marker-end="url(#a1304-head)" />
    <path class="edge" d="M450 20H478" marker-end="url(#a1304-head)" />
    <text class="edge-label" x="355" y="62">synchronous_commit</text>
    <g class="node node--muted"><rect x="260" y="78" width="480" height="40" rx="8" /><text x="500" y="98">later: checkpoint writes dirty pages</text></g>
    <text class="edge-label" x="500" y="140">max_wal_size, checkpoint_timeout</text>
    <text class="edge-label" x="36" y="184">MySQL</text>
    <g class="node node--proc"><rect x="90" y="170" width="140" height="40" rx="8" /><text x="160" y="190">COMMIT</text></g>
    <g class="node node--call"><rect x="260" y="170" width="110" height="40" rx="8" /><text x="315" y="190">redo</text></g>
    <g class="node node--call"><rect x="390" y="170" width="130" height="40" rx="8" /><text x="455" y="190">binlog</text></g>
    <g class="node node--ok"><rect x="540" y="170" width="120" height="40" rx="8" /><text x="600" y="190">returns</text></g>
    <path class="edge" d="M230 190H258" marker-end="url(#a1304-head)" />
    <path class="edge" d="M370 190H388" marker-end="url(#a1304-head)" />
    <path class="edge" d="M520 190H538" marker-end="url(#a1304-head)" />
    <text class="edge-label" x="315" y="232">flush_log_at_trx_commit</text>
    <text class="edge-label" x="560" y="232">sync_binlog</text>
    <text class="edge-label" x="370" y="262">later: page flushing, paced by innodb_redo_log_capacity</text>
  </svg>
  <figcaption>The orange boxes are the flushes a commit waits for; the checkpoint or page flush happens in the background</figcaption>
</figure>

How the log and the checkpoints work inside is in the Storage internals section ([Write-ahead log]({{ site.baseurl }}{% link _db/08-04-write-ahead-log.md %}), [Checkpoints]({{ site.baseurl }}{% link _db/08-05-checkpoints.md %}) and [Buffer pool & redo]({{ site.baseurl }}{% link _db/08-07-buffer-pool-and-redo.md %})). Here we only turn the knobs.

> **Note:** The numbers below ran on a throwaway server whose data lives on the lab VM's disk (a synced 8 kB write took about 65 microseconds). On a cloud volume with a slower flush, the durable settings cost more and the gains below grow. Durability on tmpfs means nothing, which is why these runs used the disk.

## PostgreSQL: how safe is a commit

`synchronous_commit` is `on` by default: the server returns from `COMMIT` only after the WAL is flushed to disk. It can be set per session or per transaction, which is the useful part: make the bulk of a system durable and relax the one table that holds clicks or logs.

| `synchronous_commit` | After a crash you can lose | Corruption risk |
|---|---|---|
| `on` (default) | nothing that was reported committed | none |
| `off` | the most recent commits, at most about three times `wal_writer_delay` (200 ms default) | none: the database looks as if those transactions had been rolled back |

The other values (`local`, `remote_write`, `remote_apply`) matter with synchronous replicas, which is the Replication section's topic. `fsync = off` is a different, dangerous switch: it can corrupt the cluster. Never use it outside a test that you will throw away.

The lab ran the default `pgbench` write test (scale 10, 8 clients, 15 s) twice with each value:

| `synchronous_commit` | tps | average latency |
|---|---|---|
| on | 9,390 and 9,273 | 0.85 ms |
| off | 17,065 and 15,614 | 0.47 to 0.51 ms |

Nearly twice the throughput for one setting. Whether that is acceptable is a business question, not a technical one: a payment must survive a crash, a page-view counter probably need not. Setting it for one role keeps the safe default everywhere else:

```
ALTER ROLE shop_events SET synchronous_commit = off;
```

### Checkpoint spacing

PostgreSQL starts a checkpoint when `checkpoint_timeout` (5 minutes) has passed or when the WAL since the last one is about to exceed `max_wal_size` (1 GB), whichever comes first. A checkpoint that starts because the WAL is full is **requested**; one that starts on the clock is **timed**. On a busy write system with the default size you will see requested ones all day, and each one writes a burst of pages.

It also has a hidden cost. The first change to a page after a checkpoint writes the whole page into the WAL (a full-page image, see the Storage internals section), so checkpoints that come too often multiply the WAL volume. The lab ran the same 20 second write test with a tiny and a large `max_wal_size`, resetting the counters before each run:

```
ALTER SYSTEM SET max_wal_size = '64MB';
SELECT pg_reload_conf();
SELECT pg_stat_reset_shared('checkpointer');
SELECT pg_stat_reset_shared('wal');
```

```
SELECT num_timed, num_requested, buffers_written FROM pg_stat_checkpointer;
SELECT round(wal_bytes/1048576) AS wal_mb, wal_fpi FROM pg_stat_wal;
```

| `max_wal_size` | requested checkpoints | pages written by checkpoints | WAL written | full-page images |
|---|---|---|---|---|
| 64 MB | 33 | 127,504 | 1,056 MB | 128,584 |
| 4 GB | 0 | 0 | 130 MB | 13,433 |

Eight times the WAL, for the same transactions. The throughput of these runs was no guide: the 4 GB run even measured lower (3,307 tps against 8,058), because other work was using the lab host. That is why the counters, not the tps, are the evidence: see the Method lesson.

PostgreSQL 19 logs checkpoints by default, and it says when they are too frequent:

```
LOG:  checkpoint starting: wal
LOG:  checkpoint complete: wal: wrote 3869 buffers (23.6%), wrote 2 SLRU buffers; 0 WAL file(s) added, 1 removed, 1 recycled; write=0.205 s, sync=0.001 s, total=0.207 s; ...
LOG:  checkpoints are occurring too frequently (0 seconds apart)
```

The word after `starting:` names the trigger: `wal` means `max_wal_size` forced it, `time` means the clock did. The fix is the one the server's hint after that line names: raise `max_wal_size`.

| Setting | Default | What to do |
|---|---|---|
| `max_wal_size` | 1 GB | raise until `num_requested` is about 0 under peak write load. Cost: more disk for `pg_wal` and a longer crash recovery |
| `min_wal_size` | 80 MB | keep as is, or raise it so spare segments are recycled |
| `checkpoint_timeout` | 5 min | longer means fewer full-page images and slower crash recovery; 15 minutes is a common step |
| `checkpoint_completion_target` | 0.9 | leave it: the writes are spread over 90% of the interval |
| `wal_compression` | off | try it when WAL volume (and replication traffic) is the problem and CPU is spare |
| `wal_buffers` | 4 MB here (auto-sized from `shared_buffers`) | rarely worth changing |

The cost of a longer interval is time to recover: after a crash the server replays the WAL since the last checkpoint. Size `max_wal_size` as "enough for the peak between two timed checkpoints", not as large as the disk allows.

## MySQL: two flushes per commit

With the binary log on (the 8.4 default) an InnoDB commit flushes two logs, and each has its own knob:

| Variable | Default | Effect |
|---|---|---|
| `innodb_flush_log_at_trx_commit` | 1 | `1`: write and flush the redo log at every commit. `2`: write at commit, flush once a second. `0`: write and flush once a second |
| `sync_binlog` | 1 | `1`: flush the binary log before the commit completes. `0`: leave it to the OS. `N`: flush every N commit groups |
| `innodb_flush_log_at_timeout` | 1 s | how often the once-a-second flush runs |

`1` and `1` is the only setting where no committed transaction is lost and the binary log (which replicas and point-in-time recovery read) never misses one. The other values give back safety:

- `innodb_flush_log_at_trx_commit = 2` writes to the OS at commit, so a crash of `mysqld` alone loses nothing, but a power cut or kernel crash can lose about a second.
- `0` can lose about a second even when only `mysqld` dies.
- `sync_binlog = 0` or `N` can leave the binary log missing committed transactions after a power cut, and then a replica or a point-in-time restore is missing them too.

The lab ran 120,000 single-row `UPDATE` commits from 8 clients (the loop of the Method lesson), with the binary log on, changing the two values at runtime with `SET GLOBAL`:

| `flush_log_at_trx_commit` | `sync_binlog` | time for 120,000 commits | about commits per second |
|---|---|---|---|
| 1 | 1 | 17.5 s, 15.7 s, 15.9 s | 7,000 |
| 2 | 1 | 10.7 s | 11,000 |
| 1 | 0 | 9.0 s | 13,000 |
| 2 | 0 | 2.6 s and 2.4 s | 47,000 |
| 0 | 0 | 2.6 s | 46,000 |

Both flushes matter, and together they cost a factor of seven here. Relaxing only one of them helped by about a third to a half, because the other flush still ran on every commit. If you must relax one of the two, relax `innodb_flush_log_at_trx_commit` first and keep `sync_binlog = 1`: the binary log feeds the replicas and point-in-time recovery, so a gap in it is harder to repair than a lost second of commits. Never relax either for data you cannot recreate.

Group commit already batches concurrent commits into one flush, so the flush cost falls as concurrency rises; the table above is the worst case for the flushes, with 8 clients.

### Redo capacity

The redo log is circular. When the unflushed part approaches the capacity, InnoDB flushes dirty pages harder and writes can stall (the Storage internals section shows the mechanics). `innodb_redo_log_capacity` is 100 MB by default, small for a busy server. The manual's advice is to make it larger, which cuts checkpoint writes. Its cost is longer crash recovery and more disk. You can change it online, and the server catches up in the background:

```
SET GLOBAL innodb_redo_log_capacity = 2147483648;
SHOW GLOBAL STATUS LIKE 'Innodb_redo_log%';
```

The status variables you read are `Innodb_redo_log_logical_size` (redo that is still needed), `Innodb_redo_log_capacity_resized` (the current capacity), and the two LSN counters. After a write run with the capacity set to 8 MB the lab saw:

```
| Innodb_redo_log_capacity_resized    | 8388608        |
| Innodb_redo_log_logical_size        | 6027776        |
| Innodb_redo_log_physical_size       | 7864320        |
```

6 MB of 8 MB in use: the log is nearly full, so flushing is under pressure. After resizing to 2 GB and running the same load again, the logical size grew to 63,767,040 bytes and the checkpoint position had not moved: there was room. That is the picture you want at peak: logical size well below the capacity.

To size it, measure how fast redo is written. Read `Innodb_redo_log_current_lsn` twice during peak load and subtract:

```
Innodb_redo_log_current_lsn     801125868     (before)
Innodb_redo_log_current_lsn     858865025     (after the 120,000-commit run)
```

That is 57.7 MB for 120,000 single-row updates, about 480 bytes of redo per commit. Take the redo rate at your busiest minute, multiply by the time you want the log to cover (an hour of peak is a comfortable starting point), and compare with `innodb_redo_log_capacity`. `innodb_dedicated_server` (the Cache size lesson) picks a value from the CPU count if you prefer a rule.

## Side by side

| Decision | PostgreSQL | MySQL |
|---|---|---|
| commit durability | `synchronous_commit` (per session, role or transaction) | `innodb_flush_log_at_trx_commit`, `sync_binlog` (global or session) |
| what you may lose with the relaxed value | the last moments, never consistency | about a second of commits; with `sync_binlog` lowered, the binary log may miss transactions |
| log that checkpoints are bounded by | `max_wal_size`, `checkpoint_timeout` | `innodb_redo_log_capacity` |
| how to see pressure | `num_requested` in `pg_stat_checkpointer`, log line `checkpoint starting: wal` | `Innodb_redo_log_logical_size` near the capacity |
| change online | reload | `SET GLOBAL` |

> **Key idea:** Every commit waits for a log flush and you can trade some safety for speed, one setting at a time and never silently; and give the log enough room (`max_wal_size`, redo capacity) that heavy page writes happen on the clock, not because the log is full.
