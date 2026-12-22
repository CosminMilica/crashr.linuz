---
title: "mmap & munmap"
order: 5
level: address-space
summary: "How areas are created, resized and removed: the path from mmap() through do_mmap() and mmap_region(), VMA merging and splitting, munmap, mprotect, brk and madvise."
topics: ["mmap()", "do_mmap()", "VMA merge/split", "munmap()", "brk()"]
takeaways:
  - "`mmap()`, `munmap()`, `mprotect()`, `brk()`, `mremap()` and `madvise()` all change VMAs and take `mmap_lock` for writing."
  - "`do_mmap()` picks a free range top-down, then `mmap_region()` merges or creates a VMA; no page is allocated until first touch."
  - "`MAP_PRIVATE` is copy-on-write, `MAP_SHARED` reaches the file, `MAP_ANONYMOUS` gives zeroed memory."
  - "Prefer `MAP_FIXED_NOREPLACE`: `MAP_FIXED` silently erases whatever was there."
  - "`munmap()` or `mprotect()` in the middle of an area splits it, so `ENOMEM` with free RAM may mean `max_map_count`."
---

## Everything that changes the layout

User space changes its address space with a small family of system calls. All of them find, create, split, merge or delete VMAs, and all of them take `mmap_lock` for writing.

| Call | What it does to the VMAs | Kernel entry |
|---|---|---|
| `mmap()` | create a new area (or grow a neighbour) | `do_mmap()`, `mm/mmap.c` |
| `munmap()` | remove a range, splitting areas at its edges | `do_vmi_munmap()`, `mm/vma.c` |
| `mprotect()` | change `PROT_*` on a range, splitting if needed | `mprotect_fixup()`, `mm/mprotect.c` |
| `brk()` | move the end of the heap: grow or shrink one area | `SYSCALL_DEFINE1(brk)`, `mm/mmap.c` |
| `mremap()` | move or resize an area | `mm/mremap.c` |
| `madvise()` | hint at usage, or drop pages; may set flags such as `VM_HUGEPAGE` | `mm/madvise.c` |

## From mmap() to a VMA

The glibc call `mmap(addr, len, prot, flags, fd, off)` reaches `ksys_mmap_pgoff()`, which looks up the file from `fd`, then `vm_mmap_pgoff()` (`mm/util.c`) takes the write lock and calls `do_mmap()`.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 130" role="img" aria-label="mmap goes to do_mmap, which checks the arguments and picks an address with get_unmapped_area, then mmap_region, which merges with a neighbour or allocates a new VMA, calls the file's mmap callback, and inserts into the maple tree.">
    <defs><marker id="as-mm5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 30H143" marker-end="url(#as-mm5-head)" />
    <path class="edge" d="M293 30H325" marker-end="url(#as-mm5-head)" />
    <path class="edge" d="M475 30H507" marker-end="url(#as-mm5-head)" />
    <path class="edge" d="M620 50V80" marker-end="url(#as-mm5-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="110" height="40" rx="8" /><text x="56" y="30">mmap()</text></g>
    <g class="node node--call"><rect x="145" y="10" width="148" height="40" rx="8" /><text x="219" y="30">do_mmap()</text></g>
    <g class="node node--call"><rect x="327" y="10" width="148" height="40" rx="8" /><text x="401" y="30">pick address</text></g>
    <g class="node node--call"><rect x="509" y="10" width="230" height="40" rx="8" /><text x="624" y="30">mmap_region()</text></g>
    <g class="node node--ok"><rect x="509" y="80" width="230" height="40" rx="8" /><text x="624" y="100">merge, or new VMA</text></g>
    <text class="edge-label" x="219" y="75">check flags, limits</text>
    <text class="edge-label" x="401" y="75">get_unmapped_area</text>
  </svg>
  <figcaption>do_mmap() chooses the address; mmap_region() builds the area</figcaption>
</figure>

`do_mmap()` first validates: the length, the `max_map_count` limit, and that file permissions match `PROT_*`. It turns `PROT_*` and `MAP_*` into `VM_*` flags and asks `get_unmapped_area()` for a free range: by default top-down from `mm->mmap_base`. Then `mmap_region()` in `mm/vma.c` does the work:

1. If the range overlaps an old mapping (only with `MAP_FIXED`), unmap the overlap.
2. Try to **merge** with the neighbours; if that works, no new VMA is needed.
3. Otherwise allocate a `vm_area_struct` and fill it in.
4. For a file, call the file's `mmap` method, which sets `vm_ops` (see [VMAs]({{ site.baseurl }}{% link _modules/32-03-vmas.md %})). For anonymous memory, nothing: `vm_ops` stays `NULL`.
5. Insert it into `mm_mt`.

No page is allocated yet, except with `MAP_POPULATE`: pages arrive on first touch, by page fault ([Page tables]({{ site.baseurl }}{% link _modules/32-06-page-tables.md %})).

## The flags that matter

| Flag | Effect |
|---|---|
| `MAP_PRIVATE` | copy-on-write: your writes stay yours and never reach the file |
| `MAP_SHARED` | writes are visible to other mappers and flow back to the file (`VM_SHARED`) |
| `MAP_ANONYMOUS` | no file: zero-filled memory, what `malloc()` uses for big blocks |
| `MAP_FIXED` | use exactly `addr`, silently replacing whatever was there |
| `MAP_FIXED_NOREPLACE` | use exactly `addr`, but fail with `EEXIST` if it's taken |
| `MAP_POPULATE` | pre-fault the pages now instead of on first touch |
| `MAP_STACK`, `MAP_NORESERVE`, `MAP_LOCKED` | stack-friendly placement, skip the overcommit check, `mlock` it |

`MAP_FIXED` is dangerous: a wrong address erases live memory. Prefer `MAP_FIXED_NOREPLACE`.

## Merging and splitting

Two kinds of change keep the VMA count down or up:

| | When | Where |
|---|---|---|
| **merge** | a new or changed area is adjacent to another with identical flags, same file and compatible offset, or both anonymous | `vma_merge_new_range()`, `vma_merge_existing_range()` in `mm/vma.c` |
| **split** | `munmap()` or `mprotect()` hits the *middle* of an area | `__split_vma()` in `mm/vma.c` |

So `munmap()` of a hole in a big area leaves two VMAs, and `mprotect(PROT_NONE)` on one page of a library makes three (this is the `---p` guard you see in `maps`). The sum is bounded by `/proc/sys/vm/max_map_count`; an `ENOMEM` from `mmap()` with plenty of RAM often means that limit.

## munmap

`munmap()` calls `do_vmi_munmap()`, which finds the VMAs in the range, splits the ones at the edges, removes them from the tree, then calls `unmap_region()`: clear the page-table entries, flush the TLB, free the pages (or drop the page references for file pages), free emptied page tables. The VMAs' `close` callbacks run as they go, and the structs are freed.

The book calls the function `do_munmap()`. It still exists as a small wrapper, but the real work moved to the VMA-iterator form `do_vmi_munmap()` with the rest of the VMA code in `mm/vma.c`.

## brk, mprotect, madvise

`brk()` is the old way to grow the heap: `mm->brk` is the end of one anonymous area, and the call moves it (`do_brk_flags()` in `mm/mmap.c`). glibc's `malloc` uses it for small blocks and `mmap()` for large ones. `mprotect()` changes permissions: it checks the new `PROT_*` against the area's `VM_MAY*` bits, then `mprotect_fixup()` splits or merges, updates `vm_page_prot` and rewrites the page-table entries. `madvise()` leaves the area but changes its pages: `MADV_DONTNEED` frees them now, `MADV_FREE` lets reclaim take them later, `MADV_WILLNEED` starts reading ahead, `MADV_HUGEPAGE` sets `VM_HUGEPAGE`.

## Try it

`strace` shows the whole story of one tiny program starting:

```
$ strace -e trace=mmap,munmap,brk,mprotect true 2>&1 | head -8
brk(NULL)                               = 0xaaaafcd77000
mmap(NULL, 8192, PROT_READ|PROT_WRITE, MAP_PRIVATE|MAP_ANONYMOUS, -1, 0) = 0xffffaca9f000
mmap(NULL, 5200, PROT_READ, MAP_PRIVATE, 3, 0) = 0xffffaca9d000
mmap(NULL, 1892240, PROT_NONE, MAP_PRIVATE|MAP_ANONYMOUS|MAP_DENYWRITE, -1, 0) = 0xffffac89b000
mmap(0xffffac8a0000, 1826704, PROT_READ|PROT_EXEC, MAP_PRIVATE|MAP_FIXED|MAP_DENYWRITE, 3, 0) = 0xffffac8a0000
munmap(0xffffac89b000, 20480)           = 0
mprotect(0xffffaca3a000, 77824, PROT_NONE) = 0
```

The dynamic loader reserves a big `PROT_NONE` range, maps libc's segments over it with `MAP_FIXED`, and `munmap()`s the slack. The `---p` area in `/proc/PID/maps` is that `mprotect(PROT_NONE)` gap.

Watch the heap move with `brk` while a program allocates:

```
$ strace -e trace=brk -f ls >/dev/null
brk(NULL)                               = 0xaaab1ca3a000
brk(NULL)                               = 0xaaab1ca3a000
brk(0xaaab1ca5b000)                     = 0xaaab1ca5b000
```

> **Key idea:** `mmap()` goes `do_mmap()` → `mmap_region()`: pick a free range, merge with a neighbour or create a VMA, and let the file set `vm_ops`. No pages are allocated until first touch. `munmap()` and `mprotect()` split areas at the edges, and merging keeps the count low.
