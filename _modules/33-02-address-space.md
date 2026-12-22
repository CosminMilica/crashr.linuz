---
title: "address_space"
order: 2
level: page-cache
summary: "The object that owns an inode's cached folios: an XArray indexed by file offset, plus the mappings and methods that go with it."
topics: ["address_space", "XArray", "filemap_get_folio()"]
takeaways:
  - "Each inode owns its own cache, a `struct address_space` reached through `i_mapping`; it is not a process address space."
  - "`i_pages` is an XArray mapping page offsets to folios, readable under RCU without a lock."
  - "XArray marks (`PAGECACHE_TAG_DIRTY`, `WRITEBACK`) let the flusher find dirty folios without scanning the file."
  - "`filemap_get_folio()` only looks and returns an error pointer on a miss; `__filemap_get_folio()` with `FGP_CREAT` allocates."
  - "A folio can start before the index you asked for, so use `folio_pos()` and `folio_next_index()`."
---

## One cache per file

The kernel does not have one big page cache. Each **inode** has its own, described by a `struct address_space` (`include/linux/fs.h`). The inode points to it with `i_mapping`, and for ordinary files that points to the `i_data` field inside the inode itself (see [Inodes]({{ site.baseurl }}{% link _modules/30-05-inodes.md %})).

The name is confusing. It is not a process address space. It is the set of pages that *back one file*: the file's own address space, offset 0 up to its size.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="An inode points through i_mapping to its address_space. The address_space holds an XArray called i_pages. The XArray, indexed by file offset in pages, holds pointers to folios; folio 0 holds file bytes 0 to 4095, folio 1 bytes 4096 to 8191, and so on. The address_space also has a_ops, the filesystem's methods, and i_mmap, a tree of processes that map the file.">
    <defs><marker id="pc-as-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 60H229" marker-end="url(#pc-as-head)" />
    <path class="edge" d="M421 55L449 40" marker-end="url(#pc-as-head)" />
    <path class="edge" d="M326 80V120H449" marker-end="url(#pc-as-head)" />
    <path class="edge" d="M326 80V168H449" marker-end="url(#pc-as-head)" />
    <text class="edge-label" x="170" y="50">i_mapping</text>
    <g class="node node--proc"><rect x="1" y="40" width="110" height="40" rx="8" /><text x="56" y="60">inode</text></g>
    <g class="node node--call"><rect x="231" y="40" width="190" height="40" rx="8" /><text x="326" y="60">address_space</text></g>
    <g class="node node--ok"><rect x="451" y="20" width="288" height="40" rx="8" /><text x="595" y="40">i_pages: XArray of folios</text></g>
    <g class="node node--muted"><rect x="451" y="100" width="288" height="40" rx="8" /><text x="595" y="120">a_ops: filesystem methods</text></g>
    <g class="node node--muted"><rect x="451" y="150" width="288" height="36" rx="8" /><text x="595" y="168">i_mmap: who maps the file</text></g>
  </svg>
  <figcaption>Everything the kernel caches for a file hangs off its inode's address_space</figcaption>
</figure>

## The fields that matter

| Field | Job |
|---|---|
| `host` | the inode that owns this mapping (back pointer) |
| `i_pages` | an XArray: index = offset in pages, value = the folio caching it |
| `nrpages` | how many entries are in `i_pages` |
| `a_ops` | the filesystem's methods, see [Cache operations]({{ site.baseurl }}{% link _modules/33-03-cache-operations.md %}) |
| `i_mmap` | an interval tree of every `vm_area_struct` that maps this file, used to find and unmap a page |
| `invalidate_lock` | held while truncating or punching holes, so no folio is added meanwhile |
| `wb_err` | writeback errors, reported once per open file by `fsync()` |

## i_pages is an XArray

The book stores the pages in a **radix tree** and, before that, in a global page hash. Both are gone. Today `i_pages` is an XArray, the same structure as the one in [ID maps]({{ site.baseurl }}{% link _modules/23-03-id-maps.md %}). Lookup by file offset is a short walk down a tree with 64 slots per level, and it is safe under RCU, so readers take no lock.

The XArray has three bonus features that the cache uses:

- **Marks.** Each entry has tag bits. `PAGECACHE_TAG_DIRTY`, `PAGECACHE_TAG_WRITEBACK` and `PAGECACHE_TAG_TOWRITE` live there, so the flusher finds dirty folios without scanning the whole file.
- **Multi-index entries.** A large folio, say 64 KiB, is one entry covering 16 indexes.
- **Shadow entries.** After eviction, the slot keeps a small value instead of a pointer, used by the working-set logic from [Caching]({{ site.baseurl }}{% link _modules/33-01-caching.md %}).

## Looking up a folio

You do not walk the XArray by hand. You call:

```c
/* simplified: the lookup helpers, include/linux/pagemap.h, mm/filemap.c */
struct folio *filemap_get_folio(struct address_space *mapping,
                                pgoff_t index);          /* hit or ERR_PTR */
struct folio *__filemap_get_folio(struct address_space *mapping,
                                  pgoff_t index, fgf_t fgp_flags, gfp_t gfp);
```

`filemap_get_folio()` only looks: it returns the folio with a reference taken, or an error pointer if the offset is not cached. `__filemap_get_folio()` takes flags, such as `FGP_CREAT` to allocate and insert a new folio, or `FGP_LOCK` to return it locked. A write that extends a file uses the creating form. A read uses a batch lookup inside `filemap_read()`.

> **Note:** a folio can be larger than one page, so the lookup of index N may return a folio that *starts* before N. Use `folio_pos()` and `folio_next_index()`, not arithmetic on page counts. More on folios: [Pages and folios]({{ site.baseurl }}{% link _modules/29-01-pages-and-folios.md %}).

## Try it

The number of pages one file occupies in the cache can be read without any tool, by comparing `Cached` before and after a read:

```
$ grep '^Cached' /proc/meminfo
Cached:          5488400 kB
$ cat /var/log/syslog > /dev/null
$ grep '^Cached' /proc/meminfo
Cached:          5493112 kB
```

To see mapped file pages of one process, look at the file-backed lines:

```
$ grep -A3 libc.so /proc/self/smaps | head -4
7f2b1c200000-7f2b1c228000 r--p 00000000 fd:01 1052 /usr/lib/x86_64-linux-gnu/libc.so.6
Size:                160 kB
KernelPageSize:        4 kB
MMUPageSize:           4 kB
```

Those pages come from libc's `address_space` and are shared by every process that maps it.

> **Key idea:** every inode owns an `address_space` whose `i_pages` XArray maps file offsets to cached folios, with tags for dirty and under-writeback. `filemap_get_folio()` is the lookup.
