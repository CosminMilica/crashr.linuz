---
title: "Finding areas"
order: 4
level: address-space
summary: "How the kernel finds the VMA for an address: the maple tree behind mm_mt, find_vma() and vma_lookup(), the VMA iterator, and per-VMA locks that keep page faults off mmap_lock."
topics: ["maple tree", "find_vma()", "VMA iterator", "per-VMA lock"]
takeaways:
  - "All VMAs of a process sit in one maple tree, `mm->mm_mt`, keyed by address range; the old list and rbtree are gone."
  - "`vma_lookup()` returns the VMA containing the address or `NULL`."
  - "`find_vma()` returns the first VMA ending above the address, so check `vm_start <= addr` yourself."
  - "Walk areas in order with `VMA_ITERATOR` and `for_each_vma()` under the lock."
  - "Page faults try a per-VMA lock first (`lock_vma_under_rcu()`), falling back to `mmap_lock`."
---

## The question the kernel asks all the time

Given an address, which VMA contains it? A page fault asks. So does `munmap()`, `mprotect()`, `/proc/PID/maps` and the reverse mapping code. The answer must be fast, even with thousands of areas.

The book keeps VMAs in two structures at once: a linked list for walking them in order and a red-black tree for searching. Both are gone. Today every VMA lives in one **maple tree**, `mm->mm_mt`. It is a range-indexed B-tree: the key is the address range `[vm_start, vm_end - 1]`, the value is the VMA pointer. It does ordered walks and lookups with one structure, and it is friendly to RCU readers. The tree itself is described in [Trees]({{ site.baseurl }}{% link _modules/23-04-trees.md %}).

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="mm_struct holds mm_mt, a maple tree. Its leaves cover address ranges and each leaf entry points to a vm_area_struct. A lookup for an address walks from the root to the entry whose range contains it.">
    <defs><marker id="as-fa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 95H198" marker-end="url(#as-fa-head)" />
    <path class="edge" d="M341 80C370 50 380 30 418 30" marker-end="url(#as-fa-head)" />
    <path class="edge" d="M341 95H418" marker-end="url(#as-fa-head)" />
    <path class="edge" d="M341 110C370 140 380 160 418 160" marker-end="url(#as-fa-head)" />
    <path class="edge" d="M561 30H598" marker-end="url(#as-fa-head)" />
    <path class="edge" d="M561 95H598" marker-end="url(#as-fa-head)" />
    <path class="edge" d="M561 160H598" marker-end="url(#as-fa-head)" />
    <g class="node node--proc"><rect x="1" y="75" width="150" height="40" rx="8" /><text x="76" y="95">mm_struct</text></g>
    <g class="node node--call"><rect x="200" y="75" width="141" height="40" rx="8" /><text x="270" y="95">mm_mt</text></g>
    <g class="node node--muted"><rect x="420" y="10" width="141" height="40" rx="8" /><text x="490" y="30">0x400000-</text></g>
    <g class="node node--muted"><rect x="420" y="75" width="141" height="40" rx="8" /><text x="490" y="95">0x1a3c000-</text></g>
    <g class="node node--muted"><rect x="420" y="140" width="141" height="40" rx="8" /><text x="490" y="160">0x7f3a...-</text></g>
    <g class="node node--ok"><rect x="600" y="10" width="139" height="40" rx="8" /><text x="669" y="30">VMA text</text></g>
    <g class="node node--ok"><rect x="600" y="75" width="139" height="40" rx="8" /><text x="669" y="95">VMA heap</text></g>
    <g class="node node--ok"><rect x="600" y="140" width="139" height="40" rx="8" /><text x="669" y="160">VMA libc</text></g>
  </svg>
  <figcaption>The maple tree maps an address range to the VMA that covers it</figcaption>
</figure>

## The lookup functions

All take the `mm_struct` and need `mmap_lock` held (or an RCU/VMA lock, below). They differ in what happens when the address falls in a gap:

| Function | Returns |
|---|---|
| `vma_lookup(mm, addr)` | the VMA that contains `addr`, or `NULL` if `addr` is in a gap. Usually what you want |
| `find_vma(mm, addr)` | the first VMA that ends **above** `addr`: the one containing it, or the next one up. Check `vm_start <= addr` yourself |
| `find_vma_intersection(mm, start, end)` | the first VMA that overlaps `[start, end)`, or `NULL` |
| `find_vma_prev(mm, addr, &prev)` | like `find_vma()`, plus the VMA below |

`find_vma()` and `find_vma_intersection()` are in `mm/mmap.c`; `vma_lookup()` is an inline wrapper over `mtree_load()` in `include/linux/mm.h`.

> **Note:** `find_vma()` returning a VMA does **not** mean the address is mapped. That trips up new code often. If `addr < vma->vm_start`, you are in a hole.

## Walking all areas: the VMA iterator

To visit VMAs in order, you keep a cursor, a `struct vma_iterator`, and ask for the next:

```c
/* simplified: count the areas of an mm */
struct vm_area_struct *vma;
VMA_ITERATOR(vmi, mm, 0);       /* cursor starting at address 0 */
int n = 0;

mmap_read_lock(mm);
for_each_vma(vmi, vma)          /* ascending address order */
	n++;
mmap_read_unlock(mm);
```

`VMA_ITERATOR` is in `include/linux/mm_types.h`, `for_each_vma` in `include/linux/mm.h`. The iterator wraps a maple tree state, so a walk is cheap and an insert or delete in the middle of the loop can use the same cursor: `mm/vma.c` does exactly that when it splits and merges areas.

## Locks: two levels

The tree is protected by `mmap_lock`, a read/write semaphore (see [Semaphores]({{ site.baseurl }}{% link _modules/27-05-semaphores.md %})). Readers (`mmap_read_lock()`) share it; anything that changes the layout takes `mmap_write_lock()`. Page faults are readers, and in a busy multithreaded program every thread faulting at once contended on that one lock. A single `mmap()` in a writer could stall them all.

So newer kernels add a **per-VMA lock** (`Documentation/mm/process_addrs.rst`):

| Lock | Scope | Taken by |
|---|---|---|
| `mmap_lock` (read or write) | the whole address space | slow paths; any layout change takes it for writing |
| VMA read lock | one VMA | the fast page-fault path: `lock_vma_under_rcu()` finds the VMA under RCU and read-locks only it |
| VMA write lock | one VMA | `vma_start_write()`; needs `mmap_write_lock()` first and is released automatically with it |

The fault handler for x86 (`do_user_addr_fault()` in `arch/x86/mm/fault.c`) tries the fast path first. If the VMA lock can't be had (a writer is changing that area, say), it falls back to `lock_mm_and_find_vma()` and the classic `mmap_lock`. Faults in unrelated areas no longer wait for an `mmap()` elsewhere.

## Try it

Each line of `maps` is one tree entry. Count them and compare with the limit:

```
$ wc -l < /proc/self/maps
17
$ cat /proc/sys/vm/max_map_count
262144
```

Watch a process add areas: every `mmap()` creates or extends one. `strace` shows the calls, `maps` the result:

```
$ python3 -c '
import mmap
F = mmap.MAP_PRIVATE | mmap.MAP_ANONYMOUS
n = lambda: sum(1 for _ in open("/proc/self/maps"))
a = n()
m = [mmap.mmap(-1, 4096, flags=F) for _ in range(3)]
print(a, n())'
38 39
```

Three new maps gave one new area, not three: neighbouring private anonymous mappings with the same flags are merged into one VMA (see [mmap & munmap]({{ site.baseurl }}{% link _modules/32-05-mmap-and-munmap.md %})).

To see the fault fast path at work, count faults and compare with `mmap_lock` waits using a tracer, in your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})):

```
# bpftrace -e 'kprobe:lock_vma_under_rcu { @fast = count(); } kprobe:lock_mm_and_find_vma { @slow = count(); }'
^C
@fast: 482113
@slow: 1207
```

> **Key idea:** every VMA of a process sits in one maple tree, `mm->mm_mt`, keyed by address range, so `vma_lookup()` and the VMA iterator replace the old list and rbtree. Per-VMA locks let page faults read a single area without touching the address-space-wide `mmap_lock`.
