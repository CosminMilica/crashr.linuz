---
title: "The OS"
order: 7
level: tuning
summary: "The operating-system settings that matter to a database host: huge pages with the real numbers, THP, swappiness and overcommit, the OOM killer, flush cost with pg_test_fsync, file limits and containers, with pointers to the Systems Performance course."
topics: ["huge pages", "THP", "OOM killer", "fsync"]
takeaways:
  - "`huge_pages = try` silently falls back to normal pages; check `SHOW huge_pages_status`, and use `on` to fail loudly."
  - "Size the huge page pool with `postgres -C shared_memory_size_in_huge_pages`, then `vm.nr_hugepages`; PostgreSQL discourages THP."
  - "Protect the postmaster from the OOM killer with `oom_score_adj` -1000, and consider `vm.overcommit_memory = 2`."
  - "`pg_test_fsync` measures what a durable flush costs on the disk you really have; a commit cannot be faster than that."
  - "MySQL's effective `max_connections` is capped at `open_files_limit` minus 810, so raise the file limit in the systemd unit too."
---

## The database and its host

A database is a large process that trusts the operating system for four things: memory, disk flushes, files and CPU. Most of the tuning in this section ends at one of those, and most of the settings that matter are few. The Systems Performance course covers the OS side in depth; this lesson lists only what a database host needs, with the checks to run, and links there for the how.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Four layers between the database process and the disk, each with the settings that matter. Memory: huge pages, transparent huge pages, swappiness, overcommit and the OOM killer. Flush path: wal_sync_method, innodb_flush_method, the file system and the disk write cache. Limits: open files and the cgroup memory limit. CPU: NUMA interleave.">
    <defs><marker id="a1307-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="740" height="40" rx="8" /><text x="370" y="20">database process: postgres backends, mysqld threads</text></g>
    <g class="node node--call"><rect x="0" y="80" width="170" height="50" rx="8" /><text x="85" y="105">memory</text></g>
    <g class="node node--call"><rect x="190" y="80" width="170" height="50" rx="8" /><text x="275" y="105">flush path</text></g>
    <g class="node node--call"><rect x="380" y="80" width="170" height="50" rx="8" /><text x="465" y="105">limits</text></g>
    <g class="node node--call"><rect x="570" y="80" width="170" height="50" rx="8" /><text x="655" y="105">CPU</text></g>
    <path class="edge" d="M85 40V78" marker-end="url(#a1307-head)" />
    <path class="edge" d="M275 40V78" marker-end="url(#a1307-head)" />
    <path class="edge" d="M465 40V78" marker-end="url(#a1307-head)" />
    <path class="edge" d="M655 40V78" marker-end="url(#a1307-head)" />
    <text class="edge-label" x="85" y="156">huge pages, THP</text>
    <text class="edge-label" x="85" y="176">swap, OOM killer</text>
    <text class="edge-label" x="275" y="156">fsync cost, file system</text>
    <text class="edge-label" x="275" y="176">O_DIRECT, write cache</text>
    <text class="edge-label" x="465" y="156">open files</text>
    <text class="edge-label" x="465" y="176">cgroup memory</text>
    <text class="edge-label" x="655" y="156">NUMA interleave</text>
    <text class="edge-label" x="655" y="176">CPU count and pools</text>
  </svg>
  <figcaption>The four places where an operating-system setting limits a database</figcaption>
</figure>

## Huge pages

The kernel manages memory in 4 kB pages. A database with a multi-gigabyte cache needs millions of page-table entries, and the CPU's address cache (the TLB) misses often. **Huge pages** (2 MB here) cut that overhead. For PostgreSQL the shared memory is one big area, so explicit huge pages suit it; for InnoDB the buffer pool is the big area.

The state of the lab host (a Linux VM) before any setup:

```
$ grep -i huge /proc/meminfo
AnonHugePages:   2498560 kB
ShmemHugePages:        0 kB
FileHugePages:         0 kB
HugePages_Total:       0
HugePages_Free:        0
HugePages_Rsvd:        0
HugePages_Surp:        0
Hugepagesize:       2048 kB
Hugetlb:               0 kB
```

`HugePages_Total: 0` means no reserved pool. (`AnonHugePages` are the kernel's transparent huge pages, below.) The size to reserve comes from the server itself, which can compute it before it starts:

```
$ postgres -C shared_memory_size_in_huge_pages -D /path/to/data
```

On the running lab server, with the default 128 MB of `shared_buffers`:

```
SHOW shared_memory_size;
 155MB
SHOW shared_memory_size_in_huge_pages;
 78
SHOW huge_pages_status;
 off
```

The shared memory area is bigger than `shared_buffers` (155 MB here), and 78 pages of 2 MB hold it. `huge_pages_status` is `off`: the setting is `try`, there was no pool, and PostgreSQL started with normal pages without saying anything. That is the trap: a server you believe uses huge pages may not. Check it after every change. To make a missing pool a startup error instead, set `huge_pages = on`:

```
FATAL:  could not map anonymous shared memory: Cannot allocate memory
HINT:  This error usually means that PostgreSQL's request for a shared memory segment exceeded available memory, swap space, or huge pages. ...
```

(That was the lab server refusing to start with `huge_pages = on` and no pool.) The reservation steps from the manual:

```
# sysctl -w vm.nr_hugepages=78
# echo 'vm.nr_hugepages = 78' > /etc/sysctl.d/90-postgres.conf
```

Round up with room to spare if other programs use huge pages, reserve them early after boot (fragmented memory cannot always provide them later), and allow the database user to use them (`vm.hugetlb_shm_group`, or `ulimit -l` memory-lock limit as needed). After restarting PostgreSQL, `huge_pages_status` should say `on`.

MySQL has the same mechanism for the buffer pool: `large_pages` is `OFF` on the lab server and is set at startup (`large-pages` in the option file, with `vm.nr_hugepages` of about `innodb_buffer_pool_size` divided by `Hugepagesize`, plus some). It needs a restart, so measure first.

### Transparent huge pages

THP is the kernel doing it automatically, with no reservation:

```
$ cat /sys/kernel/mm/transparent_hugepage/enabled
[always] madvise never
```

The lab VM runs with `always`, which is why `AnonHugePages` above is 2.4 GB. The PostgreSQL manual says THP has been known to cause performance problems for some users on some kernels and discourages it, unlike the explicit huge pages above. The usual advice is `madvise` or `never` on database hosts; see the [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}) lesson of the Systems Performance course for the modes and how to set them at boot. Change it, run your baseline again, and keep the mode that is not worse.

## Swap, overcommit and the OOM killer

The kernel may kill a process when memory runs out, and the largest process on a database host is the database. The PostgreSQL manual warns that the kernel may terminate the postmaster itself, which ends every connection. Three layers of defence:

| Layer | Setting | Effect |
|---|---|---|
| fit | the memory settings of the previous lessons | a host whose settings add up to less than its RAM never needs the rest |
| overcommit | `vm.overcommit_memory = 2` (with `vm.overcommit_ratio`) | the kernel refuses allocations that it cannot back, instead of killing later; lowers the chance of the OOM killer |
| protect | `echo -1000 > /proc/self/oom_score_adj` in the start script, then `PG_OOM_ADJUST_FILE=/proc/self/oom_score_adj` and `PG_OOM_ADJUST_VALUE=0` | the postmaster is never chosen; the children keep a normal score |

The manual recommends the last two for PostgreSQL. The script must run as root, and a systemd unit can do the same with `OOMScoreAdjust=-1000` (units are explained in [systemd]({{ site.baseurl }}{% link _modules/06-03-systemd.md %})). Strict overcommit can make `fork` fail on a host with little swap, so test it first.

`vm.swappiness` (60 on the lab host) controls how readily the kernel moves application memory to swap in favour of keeping page cache. Databases usually want application memory to stay in RAM, so a lower value is common, and the Memory tuning lesson explains the range. Do not remove swap completely: a small swap area lets the kernel move out truly idle pages, and a host that starts swapping heavily is telling you the settings do not fit: look at `si` and `so` in `vmstat`.

Heavy memory pressure also shows as slow queries long before a kill. If `work_mem` and the pool fit, none of this fires.

## The flush path

A durable commit ends in a flush (`fsync` or similar) of the log file, so the speed of that call on your disk bounds your commit rate. PostgreSQL ships a tool that measures it. On a server with the data directory on the disk in question:

```
$ pg_test_fsync -s 2
Compare file sync methods using one 8kB write:
        open_datasync                     15482.933 ops/sec      65 usecs/op
        fdatasync                         15539.825 ops/sec      64 usecs/op
        fsync                             10968.112 ops/sec      91 usecs/op
```

On this disk one flush took about 65 microseconds, so one client could commit about 15,000 times a second, which matches the Write path lesson's numbers. A network volume often needs hundreds of microseconds to milliseconds, and then `synchronous_commit` and `sync_binlog` matter far more. `wal_sync_method` (default `fdatasync` on Linux) can be changed after you compare methods this way; keep the default unless the test shows a clear winner.

One warning from the PostgreSQL reliability chapter applies to every database: a drive or controller with a volatile write cache must not report a flush as done until the data is safe (battery-backed and write-through caches qualify). A result far faster than the storage should allow usually means a cache is acknowledging flushes early.

On the MySQL side, `innodb_flush_method` is `O_DIRECT` (the Linux default shown on the lab server), which keeps data files out of the OS cache, and `innodb_use_native_aio` is `ON`. PostgreSQL 19 reads with `io_method = worker` by default (separate I/O worker processes); `io_uring` is available only in a build with that library. Leave the defaults and measure before you change them.

File system choice and mount options (`noatime`, a separate volume for the WAL or redo log) and the I/O scheduler are covered by the [FS tuning]({{ site.baseurl }}{% link _perf/08-11-fs-tuning.md %}) and [Disk tuning]({{ site.baseurl }}{% link _perf/09-13-disk-tuning.md %}) lessons; to find a busy disk use `iostat` and the USE method named in the first lesson of this section.

## Limits and containers

| Limit | Where | What to check |
|---|---|---|
| open files | PostgreSQL: `max_files_per_process` (1,000), and the kernel's per-process limit. MySQL: `open_files_limit` | the effective MySQL `max_connections` is the lesser of the setting and `open_files_limit` minus 810 |
| memory in a container | the cgroup limit (`docker run --memory`, a Kubernetes limit) | the cache, the per-session memory and the OS must fit under it; the OOM killer reads this limit, not the host's RAM |
| CPUs | the number of cores or the CPU quota | worker counts (parallel query, pool sizes) should follow the CPUs you really get |
| NUMA | MySQL `innodb_numa_interleave` | on a multi-socket host it spreads the buffer pool over the memory nodes; start with it off and measure |

Databases in containers are fine when the container has the whole story: a memory limit above the sum of the settings, a persistent volume, and a generous stop timeout, so the server can finish its shutdown checkpoint. The container-limit side is in [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %}).

## A host checklist

| Check | Command | Healthy |
|---|---|---|
| settings fit in RAM | sum of cache, `max_connections` times `work_mem` times nodes, OS | below the RAM or the cgroup limit |
| huge pages on | `SHOW huge_pages_status;` | `on` when planned |
| THP not `always` | `cat /sys/kernel/mm/transparent_hugepage/enabled` | `madvise` or `never`, if the baseline agrees |
| no swapping | `vmstat 5` | `si` and `so` near 0 |
| OOM protection | `cat /proc/PID/oom_score_adj`, with the PID from the first line of `postmaster.pid` | `-1000` on the postmaster |
| flush speed | `pg_test_fsync` | matches the storage you bought |
| file limit | `SHOW VARIABLES LIKE 'open_files_limit'` (MySQL), `ulimit -n` | well above the connections you plan |
| disk busy | `iostat -x 5` | `%util` and await low at peak |

> **Key idea:** The database depends on the kernel for memory, flushes and files: reserve and verify huge pages, keep the OOM killer away from the postmaster, measure what a flush costs on your disk, and make the container or host limit fit the settings.
