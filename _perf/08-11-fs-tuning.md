---
title: "FS tuning"
order: 11
level: file-systems
summary: "Cache hints with posix_fadvise and madvise, ext4 mount options, tune2fs and /sys/fs/ext4, and the ZFS properties that matter."
topics: ["posix_fadvise", "noatime", "tune2fs", "recordsize"]
takeaways:
  - "Remove I/O you do not need first, since workload characterization beats any tunable."
  - "Group writes and call `fsync` once, instead of paying a device round trip with `O_SYNC` on each write."
  - "`posix_fadvise` and `madvise` hint access patterns; a backup tool should use `DONTNEED` so it does not evict hot data."
  - "On ext4, `noatime` and a higher `commit=` cut writes; most systems prefer a weekly `fstrim.timer` to `discard`."
  - "On ZFS, match `recordsize` to the application I/O (16K for InnoDB, 8K for PostgreSQL); `sync=disabled` loses data on a crash."
---

## Tune the work first

The biggest wins usually come from [workload characterization]({{ site.baseurl }}{% link _perf/08-07-analysis-methods.md %}): finding I/O that doesn't need to happen at all. Tunables come after that. What is available depends on the kernel, the file system and the workload. Page cache tunables (`vm.dirty_*`, `vm.swappiness`) belong to the Memory section.

## Application calls

**Group synchronous writes.** Calling `fsync` or `fdatasync` once after a batch of writes is usually much cheaper than opening the file with `O_SYNC` or `O_DSYNC` and paying a device round trip on every write.

**Give cache hints.** The kernel can't know how a file will be used; the application can say so.

`posix_fadvise(fd, offset, len, advice)` works on a range of a file:

| Advice | Meaning | Kernel's response |
|---|---|---|
| `POSIX_FADV_SEQUENTIAL` | will be read in order | larger read-ahead |
| `POSIX_FADV_RANDOM` | will be read in random order | read-ahead off |
| `POSIX_FADV_WILLNEED` | needed soon | starts reading it into the cache now |
| `POSIX_FADV_DONTNEED` | not needed again | drops its clean pages from the cache |
| `POSIX_FADV_NOREUSE` | read once | its pages aren't promoted as "hot" (a no-op before Linux 6.3) |

A backup tool that reads everything once should use `DONTNEED` or `NOREUSE`, so it doesn't push the database's hot data out of the cache.

`madvise(addr, length, advice)` does the same for memory mappings made with `mmap`:

| Advice | Meaning |
|---|---|
| `MADV_SEQUENTIAL` | sequential access: read ahead aggressively, free pages behind |
| `MADV_RANDOM` | random access: no read-ahead |
| `MADV_WILLNEED` | read these pages in now |
| `MADV_DONTNEED` | unmap these pages now |
| `MADV_COLD`, `MADV_PAGEOUT` | (5.4+) mark pages as first to reclaim, or reclaim them right away |

> **Note:** `MADV_DONTNEED` is not just a hint on Linux. It drops the pages from the mapping at once. For a file mapping they are read back from the file on the next access; for private anonymous memory the data is gone and comes back as zeros.

## ext4

You can tune ext4 in four places:

| Where | For |
|---|---|
| mount options (`mount -o`, `/etc/fstab`) | behavior per mount |
| `tune2fs` | features and defaults stored in the superblock |
| `/sys/fs/ext4/DEV/` | live tunables and counters |
| `e2fsck` | offline maintenance, like rebuilding directory indexes |

### Mount options

Mount options live in the fourth field of `/etc/fstab`:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>UUID=3f1c… </code><small>device</small></span>
    <span class="part part--1"><code>/data </code><small>mount point</small></span>
    <span class="part part--3"><code>ext4 </code><small>type</small></span>
    <span class="part part--2"><code>defaults,noatime,commit=30 </code><small>options</small></span>
    <span class="part part--plain"><code>0 2</code><small>dump, fsck order</small></span>
  </div>
  <figcaption>Performance options go in the options field, comma-separated</figcaption>
</figure>

| Option | Effect |
|---|---|
| `relatime` | the default: atime is updated at most once a day, or when the file changed |
| `noatime` | no atime updates on reads at all. Saves metadata writes if nothing needs atime |
| `lazytime` | timestamps are updated in memory and written later with other inode changes |
| `data=ordered` | the default journal mode; `data=writeback` is faster but less safe, `data=journal` safest and slowest |
| `commit=N` | how often the journal commits, default 5 s. Higher means fewer, bigger writes and more data lost in a crash |
| `discard` | TRIM on every delete. Most distributions prefer a weekly `fstrim.timer` instead, which costs less during the day |

See [Filesystems & mounts]({{ site.baseurl }}{% link _modules/04-02-filesystems.md %}) for fstab and remounting. The ext4-specific options are in `man 5 ext4`; the current ones are shown by `findmnt /data` and stored defaults by `tune2fs -l /dev/DEV`.

### /sys/fs/ext4

Some tunables can be changed live, per device:

```
# ls /sys/fs/ext4/nvme0n1p2/
delayed_allocation_blocks  err_ratelimit_burst   inode_readahead_blks  mb_stream_req ...
errors_count               extent_max_zeroout_kb lifetime_write_kbytes session_write_kbytes ...
# cat /sys/fs/ext4/nvme0n1p2/inode_readahead_blks
32
```

`inode_readahead_blks` is how many inode table blocks ext4 reads ahead; `lifetime_write_kbytes` is how much was ever written to this file system. Some files are counters, not tunables. All of them are documented in the kernel's `Documentation/admin-guide/ext4.rst`.

### e2fsck

`e2fsck -fD` rebuilds and optimizes the directory indexes, which can help after a directory grew huge and then shrank. Run it only on an **unmounted** file system:

```
# e2fsck -fD /dev/nvme1n1p1
```

## ZFS

ZFS is tuned mostly through **properties** on each dataset, which children inherit:

```
# zfs get recordsize,compression,atime,primarycache,logbias,sync tank/db
NAME     PROPERTY      VALUE     SOURCE
tank/db  recordsize    16K       local
tank/db  compression   lz4       inherited from tank
tank/db  atime         off       inherited from tank
tank/db  primarycache  all       default
tank/db  logbias       latency   default
tank/db  sync          standard  default
# zfs set recordsize=16K tank/db
```

| Property | Values | Use |
|---|---|---|
| `recordsize` | 512 B up to 1 MB or more, default 128 KB | the most important one: match the application's I/O size, e.g. 16K for InnoDB, 8K for PostgreSQL. Only affects files written afterwards |
| `compression` | `off`, `lz4`, `zstd`, `gzip-N`, ... | `lz4` is cheap and usually a net win by cutting disk I/O |
| `atime` | `on`, `off` | `off` avoids writes after reads; with `atime=on`, `relatime=on` limits updates to about once a day |
| `primarycache` | `all`, `metadata`, `none` | keep archives and backups from filling the ARC |
| `secondarycache` | `all`, `metadata`, `none` | the same for the L2ARC |
| `logbias` | `latency`, `throughput` | sync writes go to the SLOG device (`latency`) or straight to the pool |
| `sync` | `standard`, `always`, `disabled` | `disabled` makes `fsync` return without writing: fast, and loses committed data on a crash |

System-wide settings are kernel module parameters in `/sys/module/zfs/parameters/`, such as `zfs_arc_max` (ARC size limit, in bytes) and `zfs_txg_timeout` (seconds between transaction group commits, default 5). The book's `zfs_txg_synctime_ms` no longer exists in OpenZFS.

> **Note:** small files are stored in a single block of their own size, so `recordsize` matters for large files that are read and written in small pieces, like database files.

> **Key idea:** first remove I/O you don't need, then give the kernel hints (`fadvise`, `madvise`), then tune the file system: atime and journal commits on ext4, record size and compression on ZFS.
