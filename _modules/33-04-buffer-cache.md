---
title: "Buffer cache"
order: 4
level: page-cache
summary: "Why there is no separate buffer cache any more: block devices are files too, and their data lives in the same page cache. What Buffers in /proc/meminfo counts."
topics: ["buffer cache", "block device", "Buffers", "page cache"]
takeaways:
  - "Linux has one cache, the page cache, with no separate buffer cache; a block is just a piece of a folio."
  - "A block device has its own inode and `address_space`, so raw disk data and file data share the same cache."
  - "`Buffers` in `/proc/meminfo` counts pages owned by block device inodes (metadata, `dd if=/dev/sda`); `Cached` is the rest."
  - "Buffer heads are only labels on pieces of a folio, not a cache."
  - "One cache means no double caching, one LRU and one writeback system, and `mmap()` and `read()` always agree."
---

## Two caches, then one

Old Unix kernels had two caches. The **page cache** held file contents for `read()` and `mmap()`. The **buffer cache** held disk blocks, indexed by device and block number, for filesystem metadata. The same disk block could be cached twice, once in each, and the kernel had to keep the copies in sync.

Linux merged them long ago. The book describes the end of that story, and it is still how things work: there is **one cache**, the page cache. A block is not stored as a separate object. It is a piece of a folio, and the folio belongs to some `address_space`.

## Every cached byte has an owner

| What is cached | Whose `address_space` | Listed in `meminfo` under |
|---|---|---|
| contents of a regular file | the file's inode | `Cached` |
| a directory, a symlink target (on most filesystems) | its inode | `Cached` |
| raw device data: inode tables, bitmaps, journal, `dd if=/dev/sda` | the **block device inode** | `Buffers` |
| tmpfs, shared memory | the shmem inode | `Cached` and `Shmem` |

A block device has an inode too (see [Block devices]({{ site.baseurl }}{% link _modules/31-01-block-devices.md %})). Its `i_mapping` caches the raw bytes of the disk, offset by offset. The code is in `block/bdev.c`: the block device inodes live in a hidden filesystem and the slab cache `bdev_cache`, and their `a_ops` is `def_blk_aops` (`block/fops.c`), with `read_folio`, `readahead` and `writepages` implemented for block devices.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="A file read goes through the file's inode and its address_space, then the filesystem maps offsets to disk blocks. A metadata read, such as an inode table block, goes through the block device's own address_space. Both address_spaces hold folios from the same page cache and both end in the block layer.">
    <defs><marker id="pc-bc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H249" marker-end="url(#pc-bc-head)" />
    <path class="edge" d="M441 40H489" marker-end="url(#pc-bc-head)" />
    <path class="edge" d="M171 140H249" marker-end="url(#pc-bc-head)" />
    <path class="edge" d="M441 140H489" marker-end="url(#pc-bc-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="170" height="40" rx="8" /><text x="86" y="40">read(file)</text></g>
    <g class="node node--call"><rect x="251" y="20" width="190" height="40" rx="8" /><text x="346" y="40">file address_space</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="170" height="40" rx="8" /><text x="86" y="140">fs reads metadata</text></g>
    <g class="node node--call"><rect x="251" y="120" width="190" height="40" rx="8" /><text x="346" y="140">bdev address_space</text></g>
    <g class="node node--ok"><rect x="491" y="20" width="248" height="140" rx="8" /><text x="615" y="85">one page cache</text><text x="615" y="108">same folios, same LRU</text></g>
  </svg>
  <figcaption>File data and block-device data are two address_spaces in the same cache</figcaption>
</figure>

## Where buffer heads fit

A filesystem with 1 KiB blocks on a 4 KiB folio needs to track four blocks per folio: which are mapped, which are dirty. For that it can attach `struct buffer_head` objects to the folio (`fs/buffer.c`). They are just *labels on pieces of a folio*, not a cache. Newer filesystems use `iomap` and keep this information per folio or per file, without them. The details are in [Buffer heads]({{ site.baseurl }}{% link _modules/31-02-buffer-heads.md %}), not repeated here.

When a filesystem such as ext4 reads an inode table block, it asks the block device's mapping for it (`sb_bread()` in `include/linux/buffer_head.h`, built on `fs/buffer.c`). That folio then counts as `Buffers`.

## Buffers is not a leftover

In `fs/proc/meminfo.c`, `Buffers` is `i.bufferram`, filled by `nr_blockdev_pages()` in `block/bdev.c`: the total number of pages cached in all block device inodes. In `free`, it is merged into the *buff/cache* column. `Cached` is everything else in the page cache.

> **Note:** a big `Buffers` after `dd if=/dev/sda` or `mkfs` is normal. Metadata-heavy work (`find /`, `fsck`) also grows it. It is reclaimable like any other cache.

## Why one cache is better

- No double caching: a file and the device under it are different byte ranges, but each is cached once.
- One LRU, one set of limits, one writeback system for everything.
- `mmap()` of a file and `read()` of it see the same folios, so they always agree.

## Try it

```
$ grep -E '^(Buffers|Cached)' /proc/meminfo
Buffers:          412880 kB
Cached:          3180452 kB
$ sudo dd if=/dev/nvme0n1 of=/dev/null bs=1M count=1000
1000+0 records in
1000+0 records out
$ grep -E '^(Buffers|Cached)' /proc/meminfo
Buffers:         1437232 kB
Cached:          3181010 kB
```

`Buffers` grew by about 1 GiB; `Cached` barely moved. Reading a device through its name fills the block device's mapping. Reading a *file* on it, with the same `dd` size, would grow `Cached` instead.

> **Key idea:** Linux has no separate buffer cache. Block devices are files with their own `address_space`, so raw disk data and file data share the page cache; `Buffers` simply counts the pages that belong to block device inodes.
