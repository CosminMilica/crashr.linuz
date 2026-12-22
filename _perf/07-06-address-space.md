---
title: "Address space"
order: 6
level: memory
summary: "The segments of a process address space, why the heap only seems to grow, and how kernel and user-space allocators like glibc malloc, jemalloc and tcmalloc work."
topics: ["heap", "mmap", "malloc", "slab"]
takeaways:
  - "An address space is split into segments: text (read-only code), data, heap, per-thread stacks and libraries."
  - "`free()` usually hands memory back to the allocator, not the kernel, so RSS stays at its high-water mark without a leak."
  - "`munmap()`, glibc heap trimming (128 KB by default) or a re-exec really return memory to the kernel."
  - "Kernel slab caches (`slabtop`) reuse freed objects; SLUB is the only slab allocator since kernel 6.8."
  - "glibc malloc can bloat threaded programs with arenas; cap them with `MALLOC_ARENA_MAX`, or try jemalloc or TCMalloc."
---

## The segments

A process address space is a range of virtual pages, split into **segments** (also called mappings). On x86-64, user space gets the lower half (up to `0x00007fffffffffff`) and the kernel the upper half (addresses starting `0xffff...`):

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 352" role="img" aria-label="From high addresses to low: kernel space, the main thread stack growing down, unmapped space, the mmap area with libraries, mapped files, thread stacks and large allocations, more unmapped space, the heap growing up, then data and bss, and the program text at the bottom.">
    <defs><marker id="as-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 78V100" marker-end="url(#as-head)" />
    <path class="edge" d="M120 260V238" marker-end="url(#as-head)" />
    <text class="edge-label" x="64" y="94">grows</text>
    <text class="edge-label" x="64" y="254">grows</text>
    <text class="edge-label" x="64" y="20">high</text>
    <text class="edge-label" x="64" y="342">low</text>
    <g class="node node--call"><rect x="140" y="4" width="240" height="36" rx="8" /><text x="260" y="22">kernel</text></g>
    <g class="node node--proc"><rect x="140" y="48" width="240" height="36" rx="8" /><text x="260" y="66">stack</text></g>
    <g class="node node--muted"><rect x="140" y="92" width="240" height="36" rx="8" /><text x="260" y="110">unmapped</text></g>
    <g class="node node--proc"><rect x="140" y="136" width="240" height="56" rx="8" /><text x="260" y="164">mmap area</text></g>
    <g class="node node--muted"><rect x="140" y="200" width="240" height="36" rx="8" /><text x="260" y="218">unmapped</text></g>
    <g class="node node--proc"><rect x="140" y="244" width="240" height="36" rx="8" /><text x="260" y="262">heap</text></g>
    <g class="node node--muted"><rect x="140" y="288" width="240" height="24" rx="8" /><text x="260" y="300">data, bss</text></g>
    <g class="node node--ok"><rect x="140" y="316" width="240" height="32" rx="8" /><text x="260" y="332">text</text></g>
    <text class="edge-label" x="555" y="26">not accessible from user mode</text>
    <text class="edge-label" x="555" y="70">main thread's stack</text>
    <text class="edge-label" x="555" y="158">shared libraries, mapped files,</text>
    <text class="edge-label" x="555" y="176">thread stacks, large malloc()</text>
    <text class="edge-label" x="555" y="266">small malloc(), grown with brk()</text>
    <text class="edge-label" x="555" y="304">initialized and zeroed globals</text>
    <text class="edge-label" x="555" y="336">code: read-only, executable</text>
  </svg>
  <figcaption>Addresses are randomized at every start (ASLR), but the layout stays the same</figcaption>
</figure>

| Segment | Contents | Backed by |
|---|---|---|
| **text** | the program's instructions. Read and execute, no write | the executable file |
| **data** | initialized globals. Read and write, **private**: changes never reach the file | the file, copied on write |
| **heap** | the program's working memory | anonymous |
| **stacks** | one per thread, read and write | anonymous |
| **libraries** | their own text and data segments | text shared by all processes using the library; each process has a private copy of the data |

`pmap` lists them for a live process (see [Classic tools]({{ site.baseurl }}{% link _perf/07-08-classic-tools.md %})).

## Why the heap only grows

A program frees memory, yet its RSS doesn't shrink. Is that a leak? Usually not: `free()` returns memory to the **allocator**, which keeps it for the next `malloc()` instead of handing it back to the kernel. Resident memory therefore tends to stay at its high-water mark.

Ways to really give memory back:

| Way | How |
|---|---|
| `mmap()` / `munmap()` | memory mapped separately goes back to the kernel when unmapped |
| trimming | glibc's `free()` shrinks the heap with `brk()` when the free space at its top passes `M_TRIM_THRESHOLD` (128 KB by default). `malloc_trim()` also releases free pages from the middle |
| re-exec | `execve()` starts again with an empty address space |

## Allocators

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 180" role="img" aria-label="malloc with a small size is served from the thread's own cache, or else from the bins of an arena, and the arena grows its heap with brk or mmap when it is empty. A request above the mmap threshold, 128 kilobytes by default, gets its own mmap mapping.">
    <defs><marker id="as-malloc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 40H248" marker-end="url(#as-malloc-head)" />
    <path class="edge" d="M422 40H496" marker-end="url(#as-malloc-head)" />
    <path class="edge" d="M620 62V100" marker-end="url(#as-malloc-head)" />
    <path class="edge" d="M76 62V150H496" marker-end="url(#as-malloc-head)" />
    <text class="edge-label" x="200" y="30">small</text>
    <text class="edge-label" x="459" y="30">miss</text>
    <text class="edge-label" x="664" y="86">empty</text>
    <text class="edge-label" x="290" y="140">large: 128 KB or more</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="40" rx="8" /><text x="76" y="40">malloc(n)</text></g>
    <g class="node node--ok"><rect x="250" y="20" width="170" height="40" rx="8" /><text x="335" y="40">thread cache</text></g>
    <g class="node node--muted"><rect x="498" y="20" width="240" height="40" rx="8" /><text x="618" y="40">arena bins</text></g>
    <g class="node node--call"><rect x="498" y="102" width="240" height="30" rx="8" /><text x="618" y="117">grow: brk / mmap</text></g>
    <g class="node node--call"><rect x="498" y="138" width="240" height="30" rx="8" /><text x="618" y="153">own mmap()</text></g>
  </svg>
  <figcaption>glibc's malloc in short; jemalloc and tcmalloc follow the same idea of fast per-thread caches</figcaption>
</figure>

What a good allocator offers:

| Feature | Why it matters |
|---|---|
| a simple API | `malloc()`, `free()`, `realloc()` |
| efficient use | coalesces free regions so memory doesn't fragment into unusable holes |
| speed | few locks, per-thread or per-CPU caches, good locality |
| observability | statistics, debug modes, heap profiles that name the allocating code path |

### In the kernel

| Allocator | How it works |
|---|---|
| **slab** caches | a cache per object type (`task_struct`, `dentry`, `kmalloc-256`...). Freed objects are reused without going back to the page allocator |
| **SLUB** | the Linux implementation of slab caches: simpler, with per-CPU slabs, leaving NUMA placement to the page allocator. Since kernel 6.8 it is the **only** one; the older SLAB and SLOB allocators were removed |

`slabtop` and `/proc/slabinfo` show the caches.

### In user space

| Allocator | Notes |
|---|---|
| **glibc malloc** | the default on most distributions, derived from dlmalloc. Small chunks come from a per-thread cache (tcache) and size-sorted bins inside **arenas**; large ones (128 KB by default, adjusted at runtime) get their own `mmap()`. Up to 8 arenas per CPU on 64-bit, which can bloat memory in very threaded programs: cap them with `MALLOC_ARENA_MAX` |
| **TCMalloc** | Google's thread-caching malloc. Small allocations come from a local cache without locks; the newer version caches per CPU. Unused memory flows back to a central heap |
| **jemalloc** | from FreeBSD. Many arenas, per-thread caches, slabs for small objects; good at limiting fragmentation, with built-in heap profiling |
| **mimalloc** | Microsoft's compact allocator with free lists per memory page. Another drop-in option |

Switching allocators can change memory use and speed of threaded programs a lot. How to try one is in [Memory tuning]({{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}).

> **Key idea:** the heap grows with `brk()`, big blocks and libraries live in mmap'd areas, and `free()` usually keeps memory in the allocator rather than returning it. Allocators matter: per-thread caches make them fast, fragmentation makes them fat.
