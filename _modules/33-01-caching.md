---
title: "Caching"
order: 1
level: page-cache
summary: "Why Linux keeps file data in RAM, write-back versus write-through, how old pages are chosen for eviction (LRU lists and the multi-gen LRU), and what Cached and Buffers mean."
topics: ["page cache", "write-back", "LRU", "MGLRU"]
takeaways:
  - "Linux caches file data in RAM as folios: a hit is a memory copy, a miss costs one disk I/O plus readahead."
  - "The cache is write-back: a write only marks the folio dirty, so power loss can lose data that was never `fsync()`ed."
  - "Clean folios are simply dropped under pressure; dirty ones are written first."
  - "LRU lists exist per node and memory cgroup; the multi-gen LRU swaps active and inactive for up to four generations."
  - "`buff/cache` in `free` is `Cached` plus `Buffers`, mostly reclaimable, which is why `available` exceeds `free`."
---

## Why cache files

A disk read costs microseconds on an SSD and milliseconds on a spinning disk. A RAM read costs nanoseconds. Programs also read the same data again and again: the same libraries, the same config, the same log tail. So the kernel keeps file data in RAM after the first read. This is the **page cache**. The numbers behind this are in [File system caches]({{ site.baseurl }}{% link _perf/08-03-latency-and-caching.md %}).

Two things must be decided: what happens on a **write**, and what to throw away when RAM is short.

## Hits and misses

| Access | What happens | Cost |
|---|---|---|
| read, **hit** | the folio is in the cache; copy it to the user buffer | a memory copy |
| read, **miss** | allocate a folio, ask the filesystem to fill it from disk, then copy | one disk I/O (plus readahead) |
| write | copy the user data into a folio and mark it dirty | a memory copy; disk comes later |

## Write-through or write-back

A **write-through** cache writes to disk at once and to the cache too. It is simple and safe, but every write waits for the disk. A **write-back** cache only marks the folio *dirty*. A background thread writes it out later (see [Writeback]({{ site.baseurl }}{% link _modules/33-05-writeback.md %})).

Linux uses write-back. Many writes to the same folio become one disk write, and the program does not wait. The price: power loss can lose data that was only in RAM. That is why `fsync()` exists.

## Eviction: which page goes

When free memory runs low, the kernel must drop cached folios. Clean ones are simply forgotten. Dirty ones are written first. Which ones? The ones least likely to be used again.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 145" role="img" aria-label="Two-list LRU: a new folio enters the inactive list. A second access moves it to the active list. When the active list grows too large its oldest folios move back to the inactive list. Reclaim takes folios from the tail of the inactive list.">
    <defs><marker id="pc-lru-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H219" marker-end="url(#pc-lru-head)" />
    <path class="edge" d="M371 40H499" marker-end="url(#pc-lru-head)" />
    <path class="edge" d="M576 60C576 115 330 115 330 62" marker-end="url(#pc-lru-head)" />
    <path class="edge" d="M260 60V105H123" marker-end="url(#pc-lru-head)" />
    <text class="edge-label" x="170" y="30">read once</text>
    <text class="edge-label" x="435" y="30">used again</text>
    <text class="edge-label" x="450" y="124">too many: demote</text>
    <text class="edge-label" x="190" y="98">oldest first</text>
    <g class="node node--muted"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">new folio</text></g>
    <g class="node node--proc"><rect x="221" y="20" width="150" height="40" rx="8" /><text x="296" y="40">inactive list</text></g>
    <g class="node node--call"><rect x="501" y="20" width="150" height="40" rx="8" /><text x="576" y="40">active list</text></g>
    <g class="node node--ok"><rect x="1" y="85" width="120" height="40" rx="8" /><text x="61" y="105">reclaim</text></g>
  </svg>
  <figcaption>The classic two-list scheme: a folio must be used twice to reach the active list</figcaption>
</figure>

The book describes this two-list LRU. The idea survives, but the tree has changed:

- There is not one pair of lists but one set per **node and memory cgroup**. `struct lruvec` in `include/linux/mmzone.h` holds `lists[NR_LRU_LISTS]`, from `enum lru_list`: inactive and active, for anonymous and for file memory, plus `LRU_UNEVICTABLE`.
- The work is done by `kswapd` and direct reclaim in `mm/vmscan.c`: `shrink_active_list()` demotes, `shrink_inactive_list()` evicts, `inactive_is_low()` balances the two.
- When a folio is evicted, a *shadow* entry stays in the cache's XArray. If the folio comes back soon, the kernel sees it was evicted too early and starts it on the active list. That is the working-set code.

## Multi-gen LRU

Newer kernels can replace the two lists with the **multi-generational LRU** (`CONFIG_LRU_GEN`, `Documentation/admin-guide/mm/multigen_lru.rst`). Instead of "active or inactive", each folio belongs to one of up to four **generations**, from youngest to oldest (`MAX_NR_GENS` is 4). Reclaim takes the oldest generation. File folios also get *tiers* by how often they were read through file descriptors, so a streamed file does not crowd out a hot one. It scans page tables in bulk to find recently used memory, which is cheaper than walking one folio at a time.

You switch it at run time with `/sys/kernel/mm/lru_gen/enabled`.

## What free shows

In `free`, **buff/cache** is the sum of two numbers from `/proc/meminfo`: `Cached` (page cache of regular files, plus shmem and tmpfs) and `Buffers` (page cache of block devices, see [Buffer cache]({{ site.baseurl }}{% link _modules/33-04-buffer-cache.md %})). Both are mostly reclaimable, which is why `available` is bigger than `free`.

> **Note:** a big `Cached` is not a problem. Unused RAM is wasted RAM. Worry when `Inactive(file)` is tiny and the system still swaps or stalls.

## Try it

```
$ free -h
               total        used        free      shared  buff/cache   available
Mem:            15Gi       3.1Gi       2.2Gi       210Mi        10Gi        12Gi
$ grep -E '^(Cached|Buffers|Active\(file\)|Inactive\(file\))' /proc/meminfo
Buffers:         1232340 kB
Cached:          8488400 kB
Active(file):     723316 kB
Inactive(file):  5921776 kB
$ cat /sys/kernel/mm/lru_gen/enabled
0x0001
```

`0x0001` means the multi-gen LRU is on; with `0x0000` the kernel uses the classic lists, and a missing file means `CONFIG_LRU_GEN` is off. With MGLRU on, `Active(file)` and `Inactive(file)` are only an approximation.

> **Key idea:** Linux is write-back: reads and writes go through RAM, and the disk catches up later. When RAM is short it drops the folios that were used least recently, tracked by per-node, per-cgroup LRU lists or by the multi-gen LRU.
