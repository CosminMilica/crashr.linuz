---
title: "Working memory"
order: 3
level: tuning
summary: "Per-query memory in both engines: why work_mem multiplies, how to see a spill in a plan and in the counters, maintenance_work_mem, and MySQL's per-session sort, join and temporary-table buffers."
topics: ["work_mem", "hash_mem_multiplier", "maintenance_work_mem", "sort_buffer_size"]
takeaways:
  - "`work_mem` (4 MB default) is a limit per sort or hash node, so one query, times sessions, can use many times the setting."
  - "A hash node may use `work_mem` times `hash_mem_multiplier` (default 2.0); parallel workers each get their own share."
  - "Spills show as `external merge Disk` or `Batches` above 1 in `EXPLAIN ANALYZE`, and in `temp_files` and `log_temp_files`."
  - "A 35 MB spill needed 96 MB of `work_mem` to sort in memory, because the in-memory form is larger than the data on disk."
  - "In MySQL raise `sort_buffer_size` and friends per session; `Sort_merge_passes` fell from 161 to 0 as the buffer grew from 256 KB."
---

## Memory per operation

The cache of the last lesson is shared and fixed: you allocate it once. **Working memory** is the opposite: it is taken and freed by each query while it runs, for sorting, hashing and building temporary tables. A server that looks fine at rest can run out of memory when many sessions sort at once, which is why this is the setting most often over-tuned.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 184" role="img" aria-label="One PostgreSQL query plan in which four nodes each hold their own work_mem allowance: two sorts that feed a merge join, then an incremental sort, then a top-N sort. Below, the worst case is the number of sessions times the number of nodes times work_mem.">
    <defs><marker id="a1303-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="160" height="40" rx="8" /><text x="80" y="20">Sort 6 MB</text></g>
    <g class="node node--call"><rect x="0" y="60" width="160" height="40" rx="8" /><text x="80" y="80">Sort 15 MB</text></g>
    <g class="node node--muted"><rect x="210" y="30" width="150" height="40" rx="8" /><text x="285" y="50">Merge Join</text></g>
    <g class="node node--call"><rect x="410" y="30" width="190" height="40" rx="8" /><text x="505" y="50">Incremental Sort</text></g>
    <g class="node node--call"><rect x="640" y="30" width="100" height="40" rx="8" /><text x="690" y="50">Top-N</text></g>
    <path class="edge" d="M160 20L208 40" marker-end="url(#a1303-head)" />
    <path class="edge" d="M160 80L208 60" marker-end="url(#a1303-head)" />
    <path class="edge" d="M360 50H408" marker-end="url(#a1303-head)" />
    <path class="edge" d="M600 50H638" marker-end="url(#a1303-head)" />
    <g class="node node--proc"><rect x="0" y="130" width="740" height="40" rx="8" /><text x="370" y="150">worst case = sessions x nodes x work_mem</text></g>
  </svg>
  <figcaption>The limit is per node, not per query and not per session: each sort or hash can claim up to <code>work_mem</code></figcaption>
</figure>

## PostgreSQL: work_mem

`work_mem` is the memory one sort or hash table may use before it writes temporary files. The default is 4 MB. Sorting (`ORDER BY`, `DISTINCT`, merge joins) uses it as it is. Hash-based nodes (hash joins, hash aggregation, memoize) get `work_mem` times `hash_mem_multiplier`, which defaults to 2.0. Parallel workers (see the Connections lesson) each apply the limit on their own.

A real plan from the lab: a self-join of two slices of a 2,000,000-row table, grouped and sorted, with `work_mem` at 16 MB, trimmed to the sort nodes:

```
Limit
  ->  Sort
        Sort Method: top-N heapsort  Memory: 25kB
        ->  GroupAggregate
              ->  Incremental Sort
                    Full-sort Groups: 19553  Sort Method: quicksort  Average Memory: 25kB  Peak Memory: 25kB
                    ->  Merge Join
                          ->  Sort
                                Sort Method: quicksort  Memory: 6145kB
                          ->  Sort
                                Sort Method: quicksort  Memory: 15224kB
```

Four nodes hold memory at once, and the biggest took 15 MB of its 16 MB allowance. At 4 MB, the default, both inputs would have spilled. With 100 sessions each running a plan like this, the worst case is `100 x 4 x 16 MB`, which is 6.4 GB. So the rule for choosing a value is arithmetic: how many sessions run such queries at once, and how many nodes does a typical one have?

### See a spill

A spill is a sort or a hash that did not fit and went to temporary files. `EXPLAIN (ANALYZE)` shows it directly. The lab sorted 2,000,000 narrow rows (`customer_id`, `id`) with parallel workers off:

```
SET work_mem = '4MB';
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, BUFFERS OFF)
SELECT customer_id, id FROM sales ORDER BY customer_id, id;
```

| `work_mem` | Sort method | Time |
|---|---|---|
| 4 MB | `external merge  Disk: 35320kB` | 365 ms |
| 64 MB | `external merge  Disk: 35240kB` | 350 ms |
| 128 MB | `quicksort  Memory: 96028kB` | 318 ms |
| 256 MB | `quicksort  Memory: 96028kB` | 314 ms |

Two lessons are in that table. First, the spill was 35 MB, yet 64 MB of `work_mem` still spilled: in memory the rows take far more room than the compact files on disk, so you must overshoot. The `Memory:` figure of the first in-memory run (96 MB) is the true need. Second, the times barely moved. The lab's temporary files live in RAM, so a spill was cheap here. On a slow disk the same spill costs much more, and a hash join with many batches costs more still.

For a hash node the line to read is `Batches`:

```
HashAggregate  Batches: 5  Memory Usage: 8249kB  Disk Usage: 664kB
```

`Batches: 1` means it fitted. More than 1 means it spilled and is processing in pieces.

You do not need `EXPLAIN` on every query to find spills. Two settings find them for you:

```
log_temp_files = 0          # log every temporary file; use a threshold such as 10MB in production
```

```
LOG:  temporary file: path "base/pgsql_tmp/pgsql_tmp24636.0", size 135741440
```

```
SELECT temp_files, pg_size_pretty(temp_bytes) AS temp_bytes
FROM pg_stat_database WHERE datname = 'postgres';
 temp_files | temp_bytes 
------------+------------
          2 | 260 MB
(1 row)
```

(The two files are from the two parallel workers of one sort.) `log_temp_files` names the statement through `log_line_prefix`; `temp_files` and `temp_bytes` count since the last statistics reset. Alert on a rising rate (the Monitoring section).

### Setting it safely

Do not just raise the global value. Raise it where the need is:

| Where | How | Use for |
|---|---|---|
| one query | `SET LOCAL work_mem = '256MB';` inside the transaction | a known heavy report |
| one role | `ALTER ROLE shop_report SET work_mem = '64MB';` | a reporting user (see [Reload or restart]({{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %})) |
| the server | `work_mem = '16MB'` in the drop-in file | only after you did the multiplication |

If hash nodes are what spills, `hash_mem_multiplier` raises only their share and leaves sorts alone. A server that runs out of memory (and gets the OOM killer) is the usual price of a high global `work_mem` with many connections.

### maintenance_work_mem

`maintenance_work_mem` (64 MB by default) is for `VACUUM`, `CREATE INDEX` and `ALTER TABLE ... ADD FOREIGN KEY`. Only one such command runs per session, so you can set it much higher than `work_mem`. Autovacuum workers use it too, up to `autovacuum_max_workers` times (3 by default), unless you set `autovacuum_work_mem` separately.

The lab built a three-column index on 4,000,000 rows with parallel workers off:

| `maintenance_work_mem` | Build time (two runs) |
|---|---|
| 8 MB | 1,327 ms and 1,221 ms |
| 64 MB | 1,059 ms and 1,209 ms |
| 1 GB | 922 ms and 1,120 ms |
| 1 GB, 2 parallel workers (the default) | 720 ms |

The gain is modest here because the table fits in cache and the temporary data lives in RAM. On a bigger table, the bigger sort area means fewer merge passes, and the parallel workers (`max_parallel_maintenance_workers`, default 2) help more than the memory. Raise it for a big index build or restore in that session only: `SET maintenance_work_mem = '1GB';`.

## MySQL: per-session buffers

MySQL has no single `work_mem`. A few buffers belong to each session and are allocated when a query needs them:

| Variable | Default | Used for | Watch |
|---|---|---|---|
| `sort_buffer_size` | 256 KB | `ORDER BY` and `GROUP BY` sorts | `Sort_merge_passes` |
| `join_buffer_size` | 256 KB | joins without an index, and hash joins | the plan (`Using join buffer`) |
| `read_buffer_size` | 128 KB | `MyISAM` scans and a few sorts; not `InnoDB` scans | rarely matters |
| `tmp_table_size` | 16 MB | the limit of an in-memory internal temporary table before it goes to disk | `Created_tmp_disk_tables` against `Created_tmp_tables` |

The lab sorted 1,000,000 rows of the 120-character `note` with different session values and read `Sort_merge_passes` from a fresh session each time:

```
SET SESSION sort_buffer_size = 8388608;
SELECT COUNT(*) FROM (SELECT note FROM sales ORDER BY note LIMIT 1000000) x;
SHOW SESSION STATUS LIKE 'Sort_merge_passes';
```

| `sort_buffer_size` | `Sort_merge_passes` |
|---|---|
| 256 KB (default) | 161 |
| 8 MB | 5 |
| 64 MB | 1 |
| 512 MB | 0 |

Again the time stayed near 1.8 s, because the lab's disk is RAM. The counter says what would hurt on a real one: merge passes read and write the sort data again.

Do not raise these globally. Each running query takes one buffer of each kind per use, so a 64 MB `sort_buffer_size` on 500 connections can ask for tens of gigabytes. Set them in the session that needs them (`SET SESSION`, or a `SET_VAR` hint inside the statement). A better fix is often an index that makes the sort unnecessary.

## PostgreSQL and MySQL side by side

| Question | PostgreSQL | MySQL |
|---|---|---|
| unit of the limit | per sort or hash node | per buffer, per session, per use |
| main setting | `work_mem` (4 MB) | `sort_buffer_size`, `join_buffer_size`, `tmp_table_size` |
| hash joins | `work_mem` times `hash_mem_multiplier` (2.0) | `join_buffer_size` |
| a spill shows as | `external merge Disk`, `Batches` above 1, `temp_files` | `Sort_merge_passes`, `Created_tmp_disk_tables` |
| log them | `log_temp_files` | no log line; read the status counters before and after |
| index builds and maintenance | `maintenance_work_mem` | `innodb_ddl_buffer_size` (1 MB) for online index builds |
| where to raise it | role, session, `SET LOCAL` | session |

> **Key idea:** Working memory is per operation, so size it by multiplying: sessions times nodes times the limit. Find spills in plans and counters, and raise the value only for the role, session or query that needs it.
