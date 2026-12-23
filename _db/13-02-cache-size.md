---
title: "Cache size"
order: 2
level: tuning
summary: "Sizing the data cache in both engines: shared_buffers and effective_cache_size in PostgreSQL, innodb_buffer_pool_size and its online resize in MySQL, how to read the hit ratio, and what innodb_dedicated_server does."
topics: ["shared_buffers", "effective_cache_size", "innodb_buffer_pool_size", "hit ratio"]
takeaways:
  - "`shared_buffers` is 128 MB by default and needs a restart; start near 25% of RAM, and PostgreSQL also uses the OS cache."
  - "`effective_cache_size` allocates nothing: it only tells the planner how much cache to expect, and defaults to 4 GB in 19."
  - "With 128 MB the PostgreSQL hit ratio on a 905 MB data set was 63%; with 1 GB it was 99%."
  - "`innodb_buffer_pool_size` (128 MB by default) can be changed live with `SET GLOBAL` and is rounded to a multiple of chunk size times instances."
  - "Read the miss ratio, not the size: `Innodb_buffer_pool_reads` divided by `Innodb_buffer_pool_read_requests` should stay small."
---

## Two designs, one goal

Both engines keep recently used pages in memory, because a page read from RAM is orders of magnitude cheaper than one read from a disk. They differ in who else caches.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="Two cache paths. PostgreSQL: a query reads pages from shared_buffers, which is filled from the operating system page cache, which is filled from the disk, so a page can sit in two caches. MySQL InnoDB: a query reads pages from the buffer pool, which is filled directly from the disk with O_DIRECT, bypassing the operating system cache.">
    <defs><marker id="a1302-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="40" y="14">PostgreSQL</text>
    <g class="node node--proc"><rect x="100" y="0" width="130" height="40" rx="8" /><text x="165" y="20">query</text></g>
    <g class="node node--ok"><rect x="270" y="0" width="190" height="40" rx="8" /><text x="365" y="20">shared_buffers</text></g>
    <g class="node node--call"><rect x="500" y="0" width="130" height="40" rx="8" /><text x="565" y="20">OS cache</text></g>
    <g class="node node--muted"><rect x="660" y="0" width="80" height="40" rx="8" /><text x="700" y="20">disk</text></g>
    <path class="edge" d="M230 20H268" marker-end="url(#a1302-head)" />
    <path class="edge" d="M460 20H498" marker-end="url(#a1302-head)" />
    <path class="edge" d="M630 20H658" marker-end="url(#a1302-head)" />
    <text class="edge-label" x="40" y="114">MySQL</text>
    <g class="node node--proc"><rect x="100" y="100" width="130" height="40" rx="8" /><text x="165" y="120">query</text></g>
    <g class="node node--ok"><rect x="270" y="100" width="260" height="40" rx="8" /><text x="400" y="120">InnoDB buffer pool</text></g>
    <g class="node node--muted"><rect x="660" y="100" width="80" height="40" rx="8" /><text x="700" y="120">disk</text></g>
    <path class="edge" d="M230 120H268" marker-end="url(#a1302-head)" />
    <path class="edge" d="M530 120H658" marker-end="url(#a1302-head)" />
    <text class="edge-label" x="594" y="108">O_DIRECT</text>
  </svg>
  <figcaption>PostgreSQL leans on the OS page cache as well; InnoDB bypasses it by default and relies on its own pool</figcaption>
</figure>

On the lab server `innodb_flush_method` is `O_DIRECT`, which is the default on Linux, so InnoDB reads and writes data files without the OS cache. PostgreSQL reads through the OS, so the same page can be in `shared_buffers` and in the page cache. That is why the PostgreSQL advice is a modest `shared_buffers` and the MySQL advice is a big buffer pool.

## PostgreSQL: shared_buffers

| Setting | Default | Change it when | Needs |
|---|---|---|---|
| `shared_buffers` | 128 MB | the working set is larger and reads show up as misses | restart |
| `effective_cache_size` | 4 GB in 19 | the real cache (shared buffers plus OS cache) is much bigger or smaller | reload |
| `huge_pages` | `try` | `shared_buffers` is several GB (see The OS lesson) | restart |

The documentation's starting point for a dedicated server with at least 1 GB of RAM is **25% of memory**, and it warns that over about 40% rarely pays off because the OS cache already works for you. Larger values also want a larger `max_wal_size`, so that the extra dirty pages are written out over a longer time (the Write path lesson).

`effective_cache_size` is a different kind of setting. It reserves nothing and does not change memory use. It is a number the planner uses to guess whether an index scan will find its pages in cache, so a larger value favours index scans. Set it to what you expect the shared buffers plus the OS cache to hold for this database. A common starting point is half to three quarters of RAM. Keep it honest: if other things share the host, count only the part you will really have.

Check what you have, and how big the set is:

```
SHOW shared_buffers;
SELECT pg_size_pretty(pg_database_size(current_database()));
```

### A real before and after

The lab loaded `pgbench` at scale 60 (905 MB with its indexes) into two fresh servers, one with `shared_buffers = 128MB` and one with 1 GB, and ran the select-only test (`-S`, 8 clients, 15 s) three times on each:

```
$ pgbench -U postgres -S -c 8 -j 4 -T 15 postgres
```

| `shared_buffers` | tps in the three runs | `blks_hit` | `blks_read` | hit ratio |
|---|---|---|---|---|
| 128 MB | 101,845 / 97,466 / 157,127 | 13,683,699 | 7,942,048 | 63.28% |
| 1 GB | 103,552 / 152,136 / 130,009 | 23,142,376 | 237,783 | 98.98% |

The throughput numbers overlap, because the lab shares its machine and the "disk" is RAM, so a miss only copies a page out of the OS cache. The counters are clear: with 128 MB more than a third of page requests missed, with 1 GB almost none. On a real disk each of those misses would be a read of its own. This is the lesson of the Method lesson: when throughput is noisy, decide with the counter.

> **Note:** After a restart the cache is empty, and the first minutes are slower. PostgreSQL has a contrib module, `pg_prewarm`, that can reload buffers (and its autoprewarm worker does it at start), so a large `shared_buffers` does not hurt after each restart.

## MySQL: the InnoDB buffer pool

`innodb_buffer_pool_size` is 128 MB by default. The manual's guidance is 50 to 75 percent of memory for the pool in general, and up to 80 percent on a dedicated database server. InnoDB reserves about 10% more for its control structures, and everything else (connections, sort buffers, the OS) needs room too, so on a 16 GB host a pool of 10 to 12 GB is the realistic range.

Unlike `shared_buffers`, it changes **while the server runs**:

```
SET GLOBAL innodb_buffer_pool_size = 1073741824;
```

```
SHOW STATUS LIKE 'Innodb_buffer_pool_resize_status';
+----------------------------------+----------------------------------------------------+
| Variable_name                    | Value                                              |
+----------------------------------+----------------------------------------------------+
| Innodb_buffer_pool_resize_status | Completed resizing buffer pool at 261223 12:57:02. |
+----------------------------------+----------------------------------------------------+
```

The size is a multiple of `innodb_buffer_pool_chunk_size` (128 MB by default) times `innodb_buffer_pool_instances`, and InnoDB rounds up if you ask for something else. Asking for 1,000,000,000 bytes on the lab server gave:

```
SET GLOBAL innodb_buffer_pool_size = 1000000000;
SELECT @@innodb_buffer_pool_size, @@innodb_buffer_pool_size/@@innodb_buffer_pool_chunk_size AS chunks;
+---------------------------+--------+
| @@innodb_buffer_pool_size | chunks |
+---------------------------+--------+
|                1073741824 | 8.0000 |
+---------------------------+--------+
```

| Setting | Default | Notes |
|---|---|---|
| `innodb_buffer_pool_size` | 128 MB | dynamic; the resize runs in the background in chunks |
| `innodb_buffer_pool_instances` | 1 up to 1 GB; above that the smaller of half the chunk count and a quarter of the CPUs (at most 64) | startup only; each instance should be at least 1 GB |
| `innodb_buffer_pool_chunk_size` | 128 MB | startup only |
| `innodb_buffer_pool_dump_at_shutdown`, `innodb_buffer_pool_load_at_startup` | both on | the pool's page list is saved and reloaded, so a restart is not fully cold |

The instance count is fixed at startup: on the lab server (which started at 128 MB) it stayed at 1 after the resize to 1 GB. If you plan a big pool, set the instances in the option file too.

### A real before and after

`bench.sales` is 2,000,000 rows, 314 MB of data and 64 MB of indexes, bigger than the 128 MB pool. Eight clients ran 240,000 random primary-key lookups:

| Pool | Time | Queries per second | Misses in that run |
|---|---|---|---|
| 128 MB | 2.3 s | 102,258 | 179,549 of 904,443 requests (19.9%) |
| 1 GB, first run after the live resize | 1.2 s | 208,257 | 14,756 of 739,507 (2.0%) |
| 1 GB, second run | 0.9 s | 272,249 | 0 of 724,714 |

The miss ratio comes from two status counters, read before and after the run:

```
SELECT VARIABLE_NAME, VARIABLE_VALUE FROM performance_schema.global_status
WHERE VARIABLE_NAME IN ('Innodb_buffer_pool_reads','Innodb_buffer_pool_read_requests');
```

`Innodb_buffer_pool_read_requests` counts logical reads, `Innodb_buffer_pool_reads` the ones that had to go to disk. A well-sized pool on a read-mostly system keeps that second number close to zero after warm-up, as the last row shows.

## innodb_dedicated_server

When MySQL is the only thing on the host (a VM or a container made for it), one switch sizes the two main InnoDB values from the memory it finds:

```
[mysqld]
innodb_dedicated_server = ON
```

| Detected memory | `innodb_buffer_pool_size` |
|---|---|
| under 1 GB | 128 MB |
| 1 GB to 4 GB | 50% of memory |
| over 4 GB | 75% of memory |

The redo log capacity (`innodb_redo_log_capacity`) follows the CPUs: logical processors divided by 2, in GB, with a maximum of 16 GB. Values you set yourself win. Do not use it when the host also runs other programs, and check the result with `SELECT @@innodb_buffer_pool_size, @@innodb_redo_log_capacity` after the restart.

## Sizing, in one table

| | PostgreSQL | MySQL |
|---|---|---|
| main cache | `shared_buffers`, 25% of RAM to start | `innodb_buffer_pool_size`, 50 to 75% of RAM, up to 80% if dedicated |
| second cache | the OS page cache; budget it | none for data files with `O_DIRECT` |
| planner hint | `effective_cache_size` | none |
| change online | no (restart) | yes (`SET GLOBAL`) |
| the number to watch | `blks_hit` against `blks_read` | `Innodb_buffer_pool_reads` against `read_requests` |
| memory beyond the cache | `work_mem` times nodes times sessions, `maintenance_work_mem` | sort, join and temp buffers per session |

The two bottom rows are the next lesson. The OS side of memory (swapping, the OOM killer) is in the [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}) lesson of the Systems Performance course: a pool that makes the host swap is worse than a small one.

> **Key idea:** Give the database the cache its working set needs, no more than the host can spare, and judge the result by the miss counters: PostgreSQL needs a restart to change `shared_buffers`, InnoDB can resize its pool live.
