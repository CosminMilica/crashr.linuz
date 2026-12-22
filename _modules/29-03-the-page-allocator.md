---
title: "The page allocator"
order: 3
level: memory
summary: "The buddy allocator that hands out physical pages in power-of-two blocks, the alloc_pages() family, and the per-CPU lists that keep the common case fast."
topics: ["buddy allocator", "alloc_pages()", "folio_alloc()", "per-CPU page lists"]
takeaways:
  - "The page allocator hands out blocks of 2^order pages and keeps one free list per order; `MAX_PAGE_ORDER` is 10."
  - "Allocation splits a bigger block; free merges a block with its free buddy, found by flipping bit `order`."
  - "The price of buddies is external fragmentation: free pages exist but no block of the order you need."
  - "`get_zeroed_page()` is the right call if the page may reach user space; free with a matching order."
  - "Per-CPU lists serve small requests without the zone lock, and orders above 3 are the first to fail."
---

## Blocks of 2^order pages

Everything else in this section sits on top of one allocator: the **page allocator**, in `mm/page_alloc.c`. It gives out whole pages, and only in blocks of 2^**order** pages:

| Order | Pages | Size with 4 KiB pages |
|---|---|---|
| 0 | 1 | 4 KiB |
| 1 | 2 | 8 KiB |
| 3 | 8 | 32 KiB |
| 10 (`MAX_PAGE_ORDER`) | 1024 | 4 MiB |

`MAX_PAGE_ORDER` is 10 unless an architecture changes it (`include/linux/mmzone.h`). The book calls it `MAX_ORDER` and says it means "one more than the largest"; since the rename it is the largest order itself, and the free lists have `NR_PAGE_ORDERS` (11) entries.

## The buddy system

Each zone keeps one list of free blocks per order (`free_area[]` in `struct zone`, one `struct free_area` per order, which also counts free blocks in `nr_free`). A block's **buddy** is the neighbour of the same size that it was split from: two blocks are buddies when they are the same size, side by side, and together form a correctly aligned block of the next order up.

**Allocate.** Look at the list for the requested order. If it is empty, take a block from the next order up and split it in half: one half is used or split again, the other half goes on the lower list. The kernel code is `__rmqueue_smallest()` and `expand()`.

**Free.** Put the block back, then look at its buddy. If the buddy is also free, merge the pair into one block of the next order and repeat. This is `__free_one_page()`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 280" role="img" aria-label="Four pages in a row. At the top they are one free block of order 2. To allocate one page, the kernel splits the block into two blocks of order 1, then splits one of those into two single pages and hands out the first. The result is one page allocated, one free page of order 0, and one free block of order 1. When the allocated page is freed, its buddy is free, so they merge into order 1, which merges with the other order 1 block back into the order 2 block.">
    <defs><marker id="pa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="110" y="42">start</text>
    <text class="edge-label" x="110" y="122">after allocating 1 page</text>
    <text class="edge-label" x="110" y="232">after freeing it</text>
    <g class="node node--ok"><rect x="220" y="20" width="400" height="40" rx="8" /><text x="420" y="40">free block, order 2 (4 pages)</text></g>
    <path class="edge" d="M420 62V94" marker-end="url(#pa-head)" />
    <text class="edge-label" x="570" y="84">split into 2 + 2, then 1 + 1</text>
    <g class="node node--call"><rect x="220" y="100" width="100" height="40" rx="8" /><text x="270" y="120">in use</text></g>
    <g class="node node--ok"><rect x="320" y="100" width="100" height="40" rx="8" /><text x="370" y="120">free, o0</text></g>
    <g class="node node--ok"><rect x="420" y="100" width="200" height="40" rx="8" /><text x="520" y="120">free, order 1</text></g>
    <path class="edge" d="M420 142V204" marker-end="url(#pa-head)" />
    <text class="edge-label" x="590" y="184">free: buddy is free, merge, merge</text>
    <g class="node node--ok"><rect x="220" y="210" width="400" height="40" rx="8" /><text x="420" y="230">free block, order 2 again</text></g>
  </svg>
  <figcaption>Splitting costs a few list operations; merging on free fights fragmentation</figcaption>
</figure>

Why buddies? Finding a block's buddy is arithmetic on its page number (flip bit `order`), so merging needs no search. The price is **external fragmentation**: free pages scattered so that no block of order 4 exists, even with plenty free in total. The allocator groups pages by **migrate type** (unmovable, movable, reclaimable) so that movable pages, which compaction can shuffle, don't get stuck between pinned ones.

## The interface

Everything is in `include/linux/gfp.h`:

| Call | Returns | Notes |
|---|---|---|
| `alloc_pages(gfp, order)` | `struct page *` | the base call; `alloc_page(gfp)` is order 0 |
| `folio_alloc(gfp, order)` | `struct folio *` | same memory, typed as a folio (see [Pages & folios]({{ site.baseurl }}{% link _modules/29-01-pages-and-folios.md %})); sets up a compound page when `order > 0` |
| `__get_free_pages(gfp, order)` | kernel virtual address (`unsigned long`) | `alloc_pages()` plus `page_address()`; no `struct page` to carry around |
| `get_zeroed_page(gfp)` | address | one page, zero-filled: the right choice if the page may reach user space |
| `alloc_pages_exact(size, gfp)` | address | rounds to pages, gives back the unused tail |

Release with the matching call: `__free_pages(page, order)`, `free_pages(addr, order)`, or `folio_put()` for a folio. The order must match what you allocated. As the book warns, freeing the wrong address or order corrupts memory.

```c
/* simplified: get 4 pages (16 KiB) of physically contiguous, zeroed memory */
struct page *page = alloc_pages(GFP_KERNEL | __GFP_ZERO, 2);
if (!page)
	return -ENOMEM;
void *buf = page_address(page);
/* ... use buf ... */
__free_pages(page, 2);
```

> **Note:** orders above `PAGE_ALLOC_COSTLY_ORDER` (3, so 32 KiB) get much less patient treatment from the allocator: they are the first to fail when memory is fragmented. Ask for small orders, or use vmalloc when the memory need not be physically contiguous (see the vmalloc lesson in this section).

## The per-CPU fast path

Taking a zone lock for every single-page allocation would hurt on many CPUs. So each zone keeps, per CPU, a small list of free pages (`struct per_cpu_pages`, the "pcp" lists). Order-0 and small requests are served from the local CPU's list without taking the zone lock; the list is refilled from the buddy lists in batches, and drained back when it grows beyond its `high` mark. This is also why a page you just freed on one CPU is likely to come back, cache-warm, on the same CPU.

The slow path (when the first try fails) is a staircase: wake `kswapd`, compact memory, reclaim directly, and finally, if the flags permit, the OOM killer. The flags in [GFP flags]({{ site.baseurl }}{% link _modules/29-05-gfp-flags.md %}) control how far down it may go.

## Try it

`/proc/buddyinfo` is the buddy lists: one line per zone, one column per order, counting free blocks. Here, order 0 has 19262 free single pages and order 10 has none:

```
$ cat /proc/buddyinfo
Node 0, zone      DMA   1806   2056   2268   2231   1501    894    270     81     17     25      0
Node 0, zone   Normal  19262  32533  16988   5580    946    127     46     21      4      0      0
```

Free memory in a column of order *n* is count x 2^*n* pages. A healthy system has some blocks in every column; a fragmented one has everything on the left. Watch the allocator work, as root (needs `bpftrace`):

```
# bpftrace -e 'tracepoint:kmem:mm_page_alloc { @[args->order] = count(); }'
Attaching 1 probe...
^C
@[2]: 1840
@[1]: 5313
@[3]: 7741
@[0]: 193452
```

> **Key idea:** the page allocator hands out blocks of 2^order pages and keeps one free list per order. It splits big blocks to serve small requests and merges buddies on free; per-CPU lists keep the common case off the zone lock. Everything else, kmalloc and slabs included, is built on top of it.
