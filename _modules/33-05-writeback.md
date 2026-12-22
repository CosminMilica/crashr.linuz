---
title: "Writeback"
order: 5
level: page-cache
summary: "How dirty folios reach the disk: per-device flusher work on the writeback workqueue, the dirty ratios and timers, throttling writers, sync and fsync, and what happened to laptop mode."
topics: ["writeback", "balance_dirty_pages()", "dirty_ratio", "fsync"]
takeaways:
  - "A per-device flusher on the `writeback` workqueue writes dirty folios, so a slow USB stick cannot hold up NVMe."
  - "Writeback starts on a periodic timer, a background threshold, memory shortage, or `sync`."
  - "`vm.dirty_background_ratio` (10) starts background writeback; `vm.dirty_ratio` (20) is the hard limit where writers wait."
  - "`balance_dirty_pages()` pauses writers longer near `dirty_ratio`, so they run at about disk speed."
  - "`fsync()` returns when data is on stable storage and reports an earlier writeback error once per open file."
---

## The deferred half of write-back

A buffered `write()` only dirties folios (see [Cache operations]({{ site.baseurl }}{% link _modules/33-03-cache-operations.md %})). The folio gets the XArray tag `PAGECACHE_TAG_DIRTY`, the inode goes on its device's dirty list, and something must later write it out. The general theory of this is in [File system caches]({{ site.baseurl }}{% link _perf/08-03-latency-and-caching.md %}).

The book's history in two lines: `bdflush` and `kupdated` were two global threads; `pdflush` replaced them with a pool of threads. Both are gone.

Today the flusher is a **workqueue item per backing device**. Each `struct backing_dev_info` has a `struct bdi_writeback` (`include/linux/backing-dev-defs.h`) with a delayed work `dwork`, whose function is `wb_workfn()` (`fs/fs-writeback.c`). It runs on the workqueue named `writeback`, `bdi_wq` in `mm/backing-dev.c`. See [Work queues]({{ site.baseurl }}{% link _modules/25-04-work-queues.md %}). In `ps` you see kworkers named `kworker/u8:3-flush-8:0`: `flush-` plus the device's major:minor.

One flusher per disk means a slow USB stick cannot hold up the NVMe.

## When does writeback start

Four triggers, from `mm/page-writeback.c` and `fs/fs-writeback.c`:

| Trigger | Reason name in traces | Who |
|---|---|---|
| the periodic timer fires | `periodic` | flusher, every `dirty_writeback_centisecs` |
| dirty data exceeds the background threshold | `background` | flusher, woken by the writer |
| memory is short | `vmscan` | reclaim calls the flusher |
| `sync()` and friends | `sync` | the caller |

The periodic pass writes folios whose inode has been dirty longer than `dirty_expire_centisecs`. The background pass keeps going until dirty memory is under the threshold again.

## The thresholds

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="A bar showing dirty memory as a share of dirtyable memory. From 0 to 10 percent only the timer runs and old data is written after 30 seconds. At 10 percent, dirty_background_ratio, the flusher starts writing in the background. Between about 15 and 20 percent, writers are slowed down in balance_dirty_pages. At 20 percent, dirty_ratio, writers are blocked until the flusher catches up.">
    <defs><marker id="pc-wb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="1" y="30" width="300" height="50" rx="8" /><text x="151" y="55">timer only: old data</text></g>
    <g class="node node--proc"><rect x="301" y="30" width="150" height="50" rx="8" /><text x="376" y="55">flusher</text></g>
    <g class="node node--call"><rect x="451" y="30" width="150" height="50" rx="8" /><text x="526" y="55">writers slowed</text></g>
    <g class="node node--ok"><rect x="601" y="30" width="138" height="50" rx="8" /><text x="670" y="55">writers block</text></g>
    <text class="edge-label" x="10" y="108">0%</text>
    <text class="edge-label" x="301" y="108">10%</text>
    <text class="edge-label" x="301" y="128">dirty_background_ratio</text>
    <text class="edge-label" x="451" y="108">15%</text>
    <text class="edge-label" x="601" y="108">20%</text>
    <text class="edge-label" x="601" y="128">dirty_ratio</text>
    <text class="edge-label" x="370" y="18">dirty memory, as a share of dirtyable memory</text>
  </svg>
  <figcaption>The default limits; the middle is the slow-down zone</figcaption>
</figure>

| Sysctl | Default | Meaning |
|---|---|---|
| `vm.dirty_background_ratio` | 10 | start background writeback at this share of dirtyable memory |
| `vm.dirty_ratio` | 20 | the hard limit: writers must wait |
| `vm.dirty_background_bytes`, `vm.dirty_bytes` | 0 | absolute versions; setting one zeroes its ratio |
| `vm.dirty_expire_centisecs` | 3000 | a dirty inode older than 30 s is written out |
| `vm.dirty_writeback_centisecs` | 500 | the flusher wakes every 5 s |

"Dirtyable memory" is free plus reclaimable memory, not total RAM. On a machine with huge RAM, 20% can be many gigabytes that one `fsync()` then has to flush. Many servers set the `_bytes` forms instead.

## Throttling the writers

If you dirty folios faster than the disk can take them, the cache would fill with dirty data. So `balance_dirty_pages_ratelimited()` is called after buffered writes (the real work is in `balance_dirty_pages()`). It counts dirtied pages per task and, every so many, checks the limits. Past a point halfway between the two thresholds the task is **paused**, for longer the closer it gets to `dirty_ratio`. The pause is tuned to the recent speed of the device, so the writer ends up running at about disk speed. This is why `cp` of a large file slows down to disk speed after the first gigabyte or so.

## sync, fsync, syncfs

| Call | Writes | In the tree |
|---|---|---|
| `sync()` | every dirty file and the metadata, on all filesystems | `ksys_sync()` in `fs/sync.c` |
| `syncfs(fd)` | the filesystem that `fd` is on | `SYSCALL_DEFINE1(syncfs)` |
| `fsync(fd)` | one file's data and metadata, plus a device cache flush | `vfs_fsync_range()` |
| `fdatasync(fd)` | the data and only the metadata needed to read it | same, `datasync=1` |

`fsync()` ends in the file's `->fsync` method, and the data is on stable storage when it returns. If an earlier writeback failed, the `wb_err` error in the `address_space` is returned once to each open file.

## Laptop mode

The book describes `laptop_mode`, which delays writes to let the disk sleep. The sysctl file still exists, but in this tree `laptop_mode_handler()` in `mm/page-writeback.c` only prints a warning: "vm.laptop_mode is deprecated. Ignoring setting." The knob does nothing.

## Try it

```
$ sysctl vm.dirty_ratio vm.dirty_background_ratio vm.dirty_expire_centisecs vm.dirty_writeback_centisecs
vm.dirty_ratio = 20
vm.dirty_background_ratio = 10
vm.dirty_expire_centisecs = 3000
vm.dirty_writeback_centisecs = 500
$ dd if=/dev/zero of=/var/tmp/f bs=1M count=200 && grep -E '^(Dirty|Writeback):' /proc/meminfo
209715200 bytes (210 MB, 200 MiB) copied, 0.33 s, 643 MB/s
Dirty:             45344 kB
Writeback:             0 kB
$ sleep 35; grep -E '^(Dirty|Writeback):' /proc/meminfo
Dirty:               312 kB
Writeback:             0 kB
$ ps -eo pid,comm | grep -E 'kworker.*flush'
 4182 kworker/u8:3-flush-259:0
```

`dd` finishes before the data is on disk; `Dirty` drains within the expire time. Add `conv=fsync` to `dd` and it waits for the disk instead. Watch the reasons live (root):

```
# bpftrace -e 'tracepoint:writeback:writeback_start { @[args->reason] = count(); } interval:s:10 { exit(); }'
```

> **Key idea:** buffered writes only dirty folios; a per-device flusher on the `writeback` workqueue writes them out when the timer, the background threshold or `sync` says so, and `balance_dirty_pages()` slows writers down so dirty data never outruns the disk.
