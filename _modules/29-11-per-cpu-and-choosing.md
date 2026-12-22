---
title: "Per-CPU & choosing"
order: 11
level: memory
summary: "Dynamic per-CPU memory with alloc_percpu(), and a decision ladder and table for picking between every kernel allocator."
topics: ["alloc_percpu()", "per_cpu_ptr()", "kvmalloc()", "mempool"]
takeaways:
  - "`alloc_percpu()` gives one zeroed copy per CPU; update with `this_cpu_inc()`, read all copies with `per_cpu_ptr()` in a loop."
  - "It costs memory times CPUs, and a sum over CPUs is approximate; use `percpu_counter` for exact counts."
  - "A `__percpu` pointer is an offset, not an address: never dereference it directly."
  - "`kmalloc()` unless you have a reason; `kvmalloc()` when the size may be big; a slab cache for many equal objects."
  - "A `mempool` keeps a reserve of objects for paths that must make progress when RAM is short."
---

## Dynamic per-CPU memory

The [Preemption & per-CPU]({{ site.baseurl }}{% link _modules/27-09-preemption-and-per-cpu.md %}) module covered the static kind: `DEFINE_PER_CPU()`, one copy of a variable per CPU, fixed at build time. A driver that creates many counters at run time (one set per network device, per cgroup, per open file system) needs the dynamic kind, from `include/linux/percpu.h`:

```c
struct stats { u64 hits; u64 misses; };

struct stats __percpu *st = alloc_percpu(struct stats);  /* zeroed, may sleep */
if (!st)
	return -ENOMEM;

this_cpu_inc(st->hits);          /* hot path: touch this CPU's copy only */

u64 total = 0;                   /* slow path: add up every CPU's copy */
int cpu;
for_each_possible_cpu(cpu)
	total += per_cpu_ptr(st, cpu)->hits;

free_percpu(st);
```

| Function | Does |
|---|---|
| `alloc_percpu(type)` | one zeroed `type` per possible CPU; sized and aligned for the type |
| `alloc_percpu_gfp(type, gfp)` | the same, with your GFP flags (`GFP_ATOMIC` if you can't sleep) |
| `per_cpu_ptr(ptr, cpu)` | the address of one CPU's copy |
| `this_cpu_ptr(ptr)`, `this_cpu_inc()`, `this_cpu_add()` | the current CPU's copy, safe against preemption for a single operation |
| `free_percpu(ptr)` | release all copies |

The pointer is marked `__percpu`: it is not a real address, only an offset that `per_cpu_ptr()` and `this_cpu_ptr()` resolve. Dereference it directly and the checker, **sparse**, complains.

Three things to remember:

- **It costs memory times CPUs.** A 16-byte struct on a 256-CPU machine takes 4 KiB. The `Percpu` line of `/proc/meminfo` counts it.
- **The sum is approximate.** Other CPUs keep writing while you add. For an exact count use a `percpu_counter` (`include/linux/percpu_counter.h`), which keeps a per-CPU delta and a shared total.
- **Why bother:** no lock and no shared cache line, so the update scales with the number of CPUs. The cost moves to the rare reader.

## Choosing an allocator

There are several allocators, and most of the time the right one is obvious from what you need. Walk down the ladder and stop at the first yes:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 -2 740 396" role="img" aria-label="A decision ladder. Many objects of one type: slab cache. One copy per CPU: alloc_percpu. Must not fail under memory pressure: mempool. Device DMA or big contiguous region: dma_alloc_coherent or CMA. Whole pages: alloc_pages. Small and physically contiguous: kmalloc. Otherwise big and only the CPU touches it: kvmalloc.">
    <defs><marker id="mm-pick-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M195 40V60" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M195 100V120" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M195 160V180" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M195 220V240" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M195 280V300" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M195 340V360" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M391 20H438" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M391 80H438" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M391 140H438" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M391 200H438" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M391 260H438" marker-end="url(#mm-pick-head)" />
    <path class="edge" d="M391 320H438" marker-end="url(#mm-pick-head)" />
    <text class="edge-label" x="415" y="12">yes</text>
    <text class="edge-label" x="217" y="54">no</text>
    <g class="node node--proc"><rect x="1" y="0" width="390" height="40" rx="8" /><text x="196" y="20">many objects of one type?</text></g>
    <g class="node node--proc"><rect x="1" y="60" width="390" height="40" rx="8" /><text x="196" y="80">one copy per CPU?</text></g>
    <g class="node node--proc"><rect x="1" y="120" width="390" height="40" rx="8" /><text x="196" y="140">must not fail under memory pressure?</text></g>
    <g class="node node--proc"><rect x="1" y="180" width="390" height="40" rx="8" /><text x="196" y="200">a device will DMA to it?</text></g>
    <g class="node node--proc"><rect x="1" y="240" width="390" height="40" rx="8" /><text x="196" y="260">you need whole pages?</text></g>
    <g class="node node--proc"><rect x="1" y="300" width="390" height="40" rx="8" /><text x="196" y="320">small, physically contiguous?</text></g>
    <g class="node node--muted"><rect x="1" y="360" width="390" height="32" rx="8" /><text x="196" y="376">otherwise: big, only the CPU touches it</text></g>
    <g class="node node--ok"><rect x="440" y="0" width="299" height="40" rx="8" /><text x="589" y="20">slab cache</text></g>
    <g class="node node--ok"><rect x="440" y="60" width="299" height="40" rx="8" /><text x="589" y="80">alloc_percpu()</text></g>
    <g class="node node--ok"><rect x="440" y="120" width="299" height="40" rx="8" /><text x="589" y="140">mempool</text></g>
    <g class="node node--ok"><rect x="440" y="180" width="299" height="40" rx="8" /><text x="589" y="200">dma_alloc_coherent(), CMA</text></g>
    <g class="node node--ok"><rect x="440" y="240" width="299" height="40" rx="8" /><text x="589" y="260">alloc_pages()</text></g>
    <g class="node node--ok"><rect x="440" y="300" width="299" height="40" rx="8" /><text x="589" y="320">kmalloc()</text></g>
    <g class="node node--ok"><rect x="440" y="360" width="299" height="32" rx="8" /><text x="589" y="376">kvmalloc()</text></g>
  </svg>
  <figcaption>The first question that fits decides; each answer is detailed in the table below</figcaption>
</figure>

| Allocator | Gives you | Physically contiguous | Sleeps | Use for |
|---|---|---|---|---|
| `alloc_pages()`, `__get_free_pages()` | 2^order whole pages | yes | with `GFP_KERNEL` | page-sized buffers, your own page-level cache |
| `kmalloc()`, `kzalloc()` | bytes, rounded up to a size class | yes | with `GFP_KERNEL`; `GFP_ATOMIC` does not | the default for small, short or medium objects |
| `kvmalloc()`, `kvfree()` | bytes; tries `kmalloc()`, then falls back to `vmalloc()` | not guaranteed | normally with `GFP_KERNEL`; not from interrupt context | buffers whose size depends on the user, or may be large |
| `vmalloc()` | bytes, in whole pages | no | yes | large, rarely allocated, CPU-only data (module memory) |
| slab cache | objects of one type | yes | like `kmalloc()` | many equal objects: `KMEM_CACHE()` |
| `alloc_percpu()` | one copy per CPU | per copy | `GFP_KERNEL` yes | counters and statistics updated on hot paths |
| `mempool` | a reserve of objects that is kept back for emergencies | follows the backing allocator | may wait for a free element | I/O paths that must make progress even when RAM is short |
| `dma_alloc_coherent()`, CMA | memory a device can read and write; large contiguous blocks | yes | yes | device buffers (the DMA API is in the driver chapters) |

Two points from the table deserve a line each:

- **`kvmalloc()` is the safest "I don't know how big this will be".** Small sizes stay in `kmalloc()`; big ones fall back to `vmalloc()` when fragmentation prevents a contiguous block. Free it with `kvfree()`, which knows which one it was.
- **A `mempool` is not magic.** It pre-allocates `min_nr` objects at creation (`mempool_create()`, or `mempool_create_slab_pool()` backed by a slab cache) and hands them out when the normal allocation fails. Use it where failing means the system can't finish writing out pages to free memory.

> **Note:** the book's rule of thumb still holds: `kmalloc()` unless you have a reason not to. Reasons are a hot type that deserves its own cache, a one-per-CPU statistic, or a size that can't be physically contiguous.

## Try it

How much memory each kind of allocator holds right now:

```
$ grep -E 'Slab|SReclaimable|SUnreclaim|KernelStack|Percpu|VmallocUsed' /proc/meminfo
Slab:            2283392 kB
SReclaimable:    2025024 kB
SUnreclaim:       258368 kB
KernelStack:       14608 kB
Percpu:            14448 kB
VmallocUsed:       23940 kB
```

`Slab` is every slab cache and `kmalloc`, `KernelStack` is the task stacks, `Percpu` is `alloc_percpu()` and the static per-CPU areas, and `VmallocUsed` is `vmalloc()`, including the vmapped stacks.

The allocator functions are real symbols in the running kernel. Since memory-allocation profiling, the exported names carry a `_noprof` suffix and the plain names are macros:

```
$ sudo grep -wE '__kvmalloc_node_noprof|pcpu_alloc_noprof|mempool_alloc_noprof' /proc/kallsyms | cut -c 1-50
ffffffff8a1d4f60 T __kvmalloc_node_noprof
ffffffff8a2c0b10 T pcpu_alloc_noprof
ffffffff8a1b3d30 T mempool_alloc_noprof
```

(Addresses are masked to zeros without root.)

> **Key idea:** pick the allocator by what you need: a slab cache for many objects of one type, `alloc_percpu()` for per-CPU data, `kmalloc()` for ordinary small buffers, `kvmalloc()` when the size may be big, `alloc_pages()` for pages, and `mempool` where allocation must not fail.
