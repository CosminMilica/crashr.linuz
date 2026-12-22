---
title: "Pages & folios"
order: 1
level: memory
summary: "Physical memory in page-sized frames: what struct page records, why it is kept tiny, and why the kernel now handles groups of pages as folios."
topics: ["struct page", "PAGE_SIZE", "struct folio", "compound pages"]
takeaways:
  - "The kernel tracks every physical page frame with one `struct page`, which describes the frame, not its data."
  - "`struct page` stays tiny, 64 bytes on common builds, because there is one per 4 KiB: about 1.6 % of RAM."
  - "Test `PG_*` flag bits with helpers, never by hand; `PG_dirty` means changed in memory, not yet written back."
  - "A folio is never a tail page, so it speaks for a whole compound group and carries one count, lock and dirty bit."
  - "`page_folio(page)` converts once; after that, code works on the whole unit."
---

## The page frame

The CPU's memory management unit translates addresses one **page** at a time, so the kernel manages physical memory in page-sized pieces too. Each piece is a **page frame**. The size is a build choice, `PAGE_SIZE` in `include/vdso/page.h`, set from `CONFIG_PAGE_SHIFT`:

| Architecture | Page sizes you can build |
|---|---|
| x86-64 | 4 KiB |
| arm64 | 4, 16 or 64 KiB (`ARM64_4K_PAGES`, `ARM64_16K_PAGES`, `ARM64_64K_PAGES` in `arch/arm64/Kconfig`) |

The book says most 64-bit machines use 8 KiB. Today 4 KiB is the norm, and larger pages are mostly an arm64 server choice. Distribution kernels differ: some arm64 distributions ship 64 KiB pages. User space can ask with `getconf PAGESIZE`; see [Memory vocabulary]({{ site.baseurl }}{% link _perf/07-01-memory-vocabulary.md %}) for the user's view of pages, faults and swap.

## struct page

The kernel keeps one `struct page` for **every** page frame, in a big array (`vmemmap`). It answers: is this frame free, and if not, who owns it? It is defined in `include/linux/mm_types.h`. A simplified view:

```c
/* simplified from include/linux/mm_types.h: the fields every owner shares */
struct page {
	memdesc_flags_t flags;       /* PG_dirty, PG_locked, PG_lru ... */
	/* a union: the meaning of the next words depends on the owner */
	struct address_space *mapping;   /* page cache: which file */
	unsigned long private;           /* owner-specific; buddy order if free */
	/* ... reference count, map count, memory cgroup pointer ... */
};
```

Two things to notice:

- **It describes the frame, not the data.** The same frame holds a file's data now and an anonymous page later; the `struct page` stays.
- **It is tiny on purpose.** The tree checks at build time that it stays between 56 and 96 bytes (`BUILD_BUG_ON` in `include/linux/mm.h`), and it is 64 on common 64-bit builds. With 4 KiB pages that is 64 bytes per 4096, about 1.6 % of RAM: 16 GiB of RAM costs 256 MiB of `struct page`. Add one byte and a big server loses gigabytes. So most fields live in unions, reused depending on whether the page is free, in the page cache, or part of a bigger unit.

The `flags` word holds the `PG_*` bits from `include/linux/page-flags.h`. You test them with helpers, never by hand:

| Bit | Meaning |
|---|---|
| `PG_locked` | locked, usually during I/O; don't touch |
| `PG_dirty` | changed in memory, not yet written back |
| `PG_lru` | sits on a reclaim list (active or inactive) |
| `PG_referenced` | was used recently: a hint for reclaim |
| `PG_head` | first page of a larger unit (next lesson) |

> **Note:** the book's `struct page` has a `virtual` field and a `_count`. Both are gone. The address comes from arithmetic on the page's number (`page_to_pfn()`, `page_address()`), and the reference count moved into the folio.

## Folios

Many things need more than 4 KiB at a time: a big file read, a huge page, a network buffer. The kernel builds these as **compound pages**: an aligned group of 2^order pages, where the first is the **head** and the rest are **tails**. The old problem: a function that gets a `struct page *` could not tell if it was a head, a tail or a lone page, so everyone had to ask, `compound_head()` all over.

A **folio** (`struct folio`, same header) fixes that by type. A folio is *never* a tail page: it is one page, or the head of a compound page, so it speaks for the whole group.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="A folio of order 2 covers four pages. The first page is the head and holds the flags, reference count and mapping for the whole group. The other three are tail pages that point back to the head. A single struct page is a folio of order 0.">
    <defs><marker id="pf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="250" y="14">one folio, order 2 = 4 pages = 16 KiB</text>
    <path class="edge" d="M390 100C390 140 130 140 130 104" marker-end="url(#pf-head)" />
    <path class="edge" d="M560 100C560 150 130 150 130 104" marker-end="url(#pf-head)" />
    <path class="edge" d="M720 100C720 160 130 160 130 104" marker-end="url(#pf-head)" />
    <g class="node node--call"><rect x="1" y="30" width="260" height="70" rx="8" /><text x="131" y="55">head page</text><text x="131" y="78">flags, refcount, mapping</text></g>
    <g class="node node--muted"><rect x="271" y="30" width="240" height="70" rx="8" /><text x="391" y="65">tail page</text></g>
    <g class="node node--muted"><rect x="521" y="30" width="100" height="70" rx="8" /><text x="571" y="65">tail</text></g>
    <g class="node node--muted"><rect x="631" y="30" width="108" height="70" rx="8" /><text x="685" y="65">tail</text></g>
  </svg>
  <figcaption>Tail pages only point back; the head carries the state for all four</figcaption>
</figure>

What a folio gives you:

| Benefit | How |
|---|---|
| no head/tail guessing | `page_folio(page)` converts once; after that the code works on the whole unit |
| one count, one lock, one dirty bit | for the entire group, not per page |
| size helpers | `folio_order()`, `folio_nr_pages()` |
| fewer pages to track | one LRU entry and one page-cache entry for 64 KiB instead of 16 |

Reference counting is the same idea: `folio_get()` and `folio_put()`. When the last reference goes, `__folio_put()` returns the memory to the allocator.

The move is gradual: a decade of patches turning `struct page *` parameters into `struct folio *`. Page cache, file systems and reclaim are mostly converted. Raw page use remains where a single frame is really the unit, such as page tables (`struct ptdesc`, also in `mm_types.h`, overlaid on `struct page`).

## Try it

```
$ getconf PAGESIZE
4096
$ grep -E 'MemTotal|PageTables' /proc/meminfo
MemTotal:       16318464 kB
PageTables:        27644 kB
```

`/proc/kpageflags` (root) has one 64-bit word per page frame, with the flag bits listed in `Documentation/admin-guide/mm/pagemap.rst`. The first two words, for frames 0 and 1 (the `page-types` tool in `tools/mm/` of the kernel tree decodes the whole file):

```
$ sudo head -c 16 /proc/kpageflags | od -An -tx8
 0000000000000000 0000000000000000
```

> **Key idea:** the kernel tracks every physical page frame with a tiny `struct page`, kept small because there is one per 4 KiB of RAM. A `struct folio` is the same idea for one page or a whole compound group, and it is what modern kernel code takes when the unit is bigger than a page.
