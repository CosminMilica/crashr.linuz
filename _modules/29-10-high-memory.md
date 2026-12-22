---
title: "High memory"
order: 10
level: memory
summary: "The 32-bit problem that created high memory, why 64-bit has none, and the one mapping API to use today: kmap_local_page() and kunmap_local()."
topics: ["ZONE_HIGHMEM", "kmap_local_page()", "kunmap_local()", "32-bit"]
takeaways:
  - "High memory is RAM that a 32-bit kernel has no permanent virtual address for, since only about 896 MiB is direct-mapped."
  - "On 64-bit kernels it does not exist: all RAM is direct-mapped and `ZONE_HIGHMEM` is not built."
  - "To touch a page's contents use `kmap_local_page()` and `kunmap_local()`; for low memory they cost nothing."
  - "The local mapping is private to the thread: don't pass it on, store it or use it after return, and unmap in reverse order."
  - "`kmap()` and `kmap_atomic()` are deprecated; converting old code may need explicit `preempt_disable()` or `pagefault_disable()`."
---

## The problem: more RAM than address space

The kernel reads and writes memory through **virtual** addresses. On a 32-bit CPU there are only 4 GiB of them, and the kernel has to share that space with the user process. The classic split gives 3 GiB to the process and 1 GiB to the kernel. Out of that 1 GiB, some is needed for `vmalloc`, device mappings and other things. What remains maps about 896 MiB of RAM permanently, in a straight line (the **direct map**).

A machine with 4 GiB of RAM then has memory the kernel has no address for. That part is **high memory** (`ZONE_HIGHMEM`, the zone you met in the zones module of this section). Low memory is always mapped, so `page_address()` works. For a high-memory page the kernel has to build a temporary mapping first, use it, and tear it down.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 260" role="img" aria-label="On 32-bit, the kernel's 1 GiB of virtual addresses has a permanent direct map of about 896 MiB onto low memory, and a small window of temporary mappings that can point to any high memory page in physical RAM.">
    <defs><marker id="mm-hi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="130" y="16">virtual addresses (32-bit)</text>
    <text class="edge-label" x="590" y="16">physical RAM</text>
    <path class="edge" d="M261 100H438" marker-end="url(#mm-hi-head)" />
    <path class="edge" d="M261 170C340 170 380 210 438 210" marker-end="url(#mm-hi-head)" />
    <text class="edge-label" x="364" y="92">permanent</text>
    <text class="edge-label" x="320" y="236">temporary: kmap_local_page()</text>
    <g class="node node--proc"><rect x="1" y="30" width="260" height="40" rx="8" /><text x="131" y="50">user space, 3 GiB</text></g>
    <g class="node node--call"><rect x="1" y="80" width="260" height="40" rx="8" /><text x="131" y="100">direct map, ~896 MiB</text></g>
    <g class="node node--call"><rect x="1" y="130" width="260" height="40" rx="8" /><text x="131" y="150">vmalloc, devices</text></g>
    <g class="node node--ok"><rect x="1" y="180" width="260" height="40" rx="8" /><text x="131" y="200">small kmap window</text></g>
    <g class="node node--call"><rect x="440" y="80" width="299" height="40" rx="8" /><text x="589" y="100">low memory, always mapped</text></g>
    <g class="node node--ok"><rect x="440" y="190" width="299" height="40" rx="8" /><text x="589" y="210">high memory, mapped on demand</text></g>
  </svg>
  <figcaption>High memory exists only because the kernel's share of the address space is smaller than RAM</figcaption>
</figure>

## 64-bit: it does not exist

On x86-64 the kernel half of the address space alone is 128 TiB, far more than any machine's RAM. The direct map covers all of it, so every page is "low memory" and `ZONE_HIGHMEM` is not built. In the tree, the x86 `HIGHMEM` option exists only for 32-bit (`HIGHMEM4G` has `depends on X86_32` in `arch/x86/Kconfig`), and arm64 has none. 32-bit ARM, and a few other 32-bit ports, still carry it.

You can still meet it in new code, though, because filesystem and driver code is shared. Any code that touches the content of a page-cache page or a user page must work with high memory too, or it won't build for 32-bit targets. The pattern costs nothing on 64-bit.

## The API today

The book teaches `kmap()` and `kmap_atomic()`. Both are deprecated in the tree (`Documentation/mm/highmem.rst`). The one to use is `kmap_local_page()`, with `kunmap_local()` to release it (`include/linux/highmem.h`):

```c
/* simplified: copy a string into a page that may live in high memory */
void *addr = kmap_local_page(page);
memcpy(addr, "hello", 6);
kunmap_local(addr);
```

| Function | Notes |
|---|---|
| `kmap_local_page(page)` | maps one page; the mapping is private to this thread and this CPU |
| `kmap_local_folio(folio, offset)` | the same, for a byte offset inside a folio (see the pages and folios module) |
| `kunmap_local(addr)` | takes the address that was returned; never fails |
| `kmap()`, `kmap_atomic()` | deprecated: global slots, or preemption and page faults disabled |

For a low-memory page, and on any 64-bit kernel, `kmap_local_page()` just returns the direct-map address and `kunmap_local()` does nothing. Only a real high-memory page gets a temporary mapping.

What makes the local variant better than the two older ones:

- It never disables preemption or page faults. If the task is switched out, the mapping is saved and restored for it. You may take a page fault on user memory while it is mapped.
- It has no global slots to run out of or to lock. `kmap()` could sleep waiting for a free slot.

What it asks of you:

- The pointer is **local**: don't hand it to another thread, store it in a structure, or use it after the function returns.
- Unmap in **reverse order** of mapping, because the slots are a stack.

> **Note:** old code converted from `kmap_atomic()` may depend on its side effects: no preemption, no page faults. When you convert it, add `preempt_disable()` or `pagefault_disable()` yourself if the code needs them.

Many callers never need the API directly. Helpers in the same header do the map, access and unmap in one call: `memcpy_to_page()`, `memcpy_from_page()`, `clear_highpage()`, `copy_highpage()`.

## Try it

A 64-bit kernel has no high memory. `/proc/meminfo` has no `HighTotal` line, and the config has no `HIGHMEM` option set:

```
$ grep -E 'HighTotal|HighFree' /proc/meminfo
$ zcat /proc/config.gz | grep -c HIGHMEM
0
```

The first command prints nothing because `fs/proc/meminfo.c` only prints those lines when `CONFIG_HIGHMEM` is set. On a 32-bit machine you would see `HighTotal` and `HighFree` in kB. `/proc/zoneinfo` agrees: there is no `HighMem` zone (an x86-64 machine shows `DMA`, `DMA32`, `Normal` and `Movable`):

```
$ grep '^Node' /proc/zoneinfo
Node 0, zone      DMA
Node 0, zone    DMA32
Node 0, zone   Normal
Node 0, zone  Movable
```

> **Key idea:** high memory is RAM the kernel can't keep mapped, a 32-bit problem only. Code that reads or writes the contents of a page maps it with `kmap_local_page()` and releases it with `kunmap_local()`, on every architecture, so the same code works everywhere.
