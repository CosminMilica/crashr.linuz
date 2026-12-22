---
title: "Cache operations"
order: 3
level: page-cache
summary: "The address_space_operations table as it is today, which book methods are gone, and the read path from read() through filemap_read() and readahead to the block layer."
topics: ["address_space_operations", "readahead", "filemap_read()", "read_folio"]
takeaways:
  - "The cache is generic; the filesystem fills disk gaps through `a_ops`: `read_folio`, `readahead`, `writepages`, `dirty_folio`."
  - "`read()` becomes `filemap_read()`: serve cached folios, start readahead on a miss, call `read_folio` only to fill gaps."
  - "Readahead doubles its window up to `read_ahead_kb` (128 KiB default) and fetches the next window early, asynchronously."
  - "A buffered `write()` goes `write_begin`, copy, `write_end`, `dirty_folio`, and returns with no disk I/O yet."
  - "`O_DIRECT` skips the cache by talking to the block layer, flushing and invalidating the range."
---

## The method table

The cache itself is generic. Everything that touches the disk is delegated to the filesystem through `a_ops`, a `struct address_space_operations` (`include/linux/fs.h`). The book lists `readpage`, `writepage` and `set_page_dirty`. All three are gone, replaced by folio versions:

| Method | When it is called | Book name |
|---|---|---|
| `read_folio` | fill one folio from disk (a cache miss) | `readpage` |
| `readahead` | fill a run of folios in one go | `readpages` |
| `writepages` | write dirty folios of this file out | `writepage`, `writepages` |
| `dirty_folio` | a folio was modified: mark it dirty | `set_page_dirty` |
| `write_begin`, `write_end` | around a buffered `write()` into a folio | same |
| `invalidate_folio` | truncate: part of a folio is going away | `invalidatepage` |
| `release_folio` | reclaim wants to free a folio that has private data | `releasepage` |
| `migrate_folio` | move the contents to another folio (compaction) | `migratepage` |
| `direct_IO` | `O_DIRECT` reads and writes, bypassing the cache | same |

The change from `writepage` is the biggest: a filesystem now writes dirty data only in batches, through `writepages`, which is far better for disk order and for large folios. Many filesystems fill the table from generic helpers. For example, a block device uses `block_dirty_folio()` and `blkdev_read_folio()` in `block/fops.c`; filesystems built on `iomap` use `iomap_*` helpers.

## The read path

`read()` on a regular file reaches `filemap_read()` in `mm/filemap.c`, normally through `generic_file_read_iter()`. It works in batches:

<figure class="flow" style="--w: 790px">
  <svg viewBox="0 0 790 200" role="img" aria-label="read() enters filemap_read, which calls filemap_get_pages. If the folios are in the cache and up to date, the data is copied to the user buffer. If not, page_cache_sync_ra starts readahead, which allocates folios and calls the filesystem's readahead or read_folio, which submits bios to the block layer; the reader sleeps until the folio is up to date and then copies. If a hit folio carries the readahead flag, async readahead is started for later pages.">
    <defs><marker id="pc-rd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 40H199" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M391 40H439" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M631 40H689" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M536 60V103" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M439 125H391" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M221 125H171" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M740 190V62" marker-end="url(#pc-rd-head)" />
    <path class="edge" d="M86 147V190H740" />
    <text class="edge-label" x="565" y="86">miss</text>
    <text class="edge-label" x="660" y="30">hit</text>
    <text class="edge-label" x="430" y="182">sleep until the folio is up to date, then copy</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">read()</text></g>
    <g class="node node--call"><rect x="201" y="20" width="190" height="40" rx="8" /><text x="296" y="40">filemap_read()</text></g>
    <g class="node node--call"><rect x="441" y="20" width="190" height="40" rx="8" /><text x="536" y="40">in the cache?</text></g>
    <g class="node node--ok"><rect x="691" y="20" width="98" height="40" rx="8" /><text x="740" y="40">copy out</text></g>
    <g class="node node--call"><rect x="441" y="105" width="190" height="40" rx="8" /><text x="536" y="125">page_cache_sync_ra</text></g>
    <g class="node node--call"><rect x="221" y="105" width="170" height="40" rx="8" /><text x="306" y="125">a_ops-&gt;readahead</text></g>
    <g class="node node--muted"><rect x="1" y="105" width="170" height="40" rx="8" /><text x="86" y="125">block layer, disk</text></g>
  </svg>
  <figcaption>A hit is a memory copy; a miss goes through readahead to the block layer and the reader sleeps until the data arrives</figcaption>
</figure>

In words, `filemap_get_pages()` does the work:

1. `filemap_get_read_batch()` collects the cached folios for the requested range.
2. Nothing found: `page_cache_sync_ra()` starts readahead and the batch is retried; if that still finds nothing, `filemap_create_folio()` reads one folio via `read_folio`.
3. A folio that is not up to date: wait for it (`filemap_update_page()`).
4. A folio with the *readahead flag* set: `page_cache_async_ra()` starts the next window **before** the reader gets there.
5. The data is copied to the user buffer, and `folio_mark_accessed()` feeds the LRU.

## Readahead in one paragraph

`mm/readahead.c` watches the access pattern per open file (`struct file_ra_state` in `file->f_ra`). When reads are sequential it reads ahead a window of folios, and doubles the window up to `read_ahead_kb` of the device, 128 KiB by default. One folio in the window carries a marker; when the reader reaches it, the next window is fetched asynchronously, so the disk stays busy while the program computes. Random reads shrink the window to nothing. The window is then handed to the filesystem with `a_ops->readahead` in `read_pages()`, which can build a few big bios instead of many small ones. A program can hint with `posix_fadvise()` or `madvise()`.

## Writes

A buffered `write()` goes through `generic_perform_write()`: `write_begin` finds or creates the folio (reading it first if only part of it is overwritten), the bytes are copied in, `write_end` marks it dirty with `dirty_folio`, and the call returns. No disk I/O yet. See [Writeback]({{ site.baseurl }}{% link _modules/33-05-writeback.md %}).

> **Note:** `O_DIRECT` skips all of this. `direct_IO` (or `iomap_dio`) talks to the block layer directly, and the cache is only flushed and invalidated for the range, so the two views stay consistent.

## Try it

Read a file twice and watch the cache work. As root, drop the cache first:

```
# sync; echo 1 > /proc/sys/vm/drop_caches
$ time cat /var/tmp/big.iso > /dev/null
real    0m2.114s
$ time cat /var/tmp/big.iso > /dev/null
real    0m0.201s
```

The second read is ten times faster: no disk I/O. Check the readahead size of a disk:

```
$ cat /sys/block/sda/queue/read_ahead_kb
128
```

And watch the cache calls with tracing (needs root):

```
# bpftrace -e 'kprobe:page_cache_sync_ra { @sync = count(); } kprobe:page_cache_async_ra { @async = count(); } interval:s:5 { exit(); }'
@async: 412
@sync: 37
```

> **Key idea:** `read()` becomes `filemap_read()`: serve cached folios, start readahead on a miss, and call the filesystem's `read_folio` and `readahead` only to fill gaps. The write side goes through `write_begin`, `write_end` and `dirty_folio`, and the disk write is deferred.
