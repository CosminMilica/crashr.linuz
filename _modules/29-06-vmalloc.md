---
title: "vmalloc"
order: 6
level: memory
summary: "Memory that is contiguous only in kernel virtual addresses: how vmalloc() builds it from scattered pages, what it costs, and when it is the right tool."
topics: ["vmalloc()", "vfree()", "page tables", "/proc/vmallocinfo"]
takeaways:
  - "`vmalloc()` takes pages from anywhere and maps them into one straight run of kernel virtual addresses."
  - "It costs page-table work, TLB misses and flushes on free, and rounds up to whole pages."
  - "It is process context only, and its memory is not usable for DMA."
  - "Use `kmalloc()` for small objects and anything a device touches; `vmalloc()` for big CPU-only buffers."
  - "Not sure? `kvmalloc()` tries `kmalloc()` first and falls back to `vmalloc()`; `VMAP_STACK` also puts kernel stacks here."
---

## Contiguous where it counts

`kmalloc()` needs a block of physically adjacent pages, which is hard to find once memory is fragmented. But most code doesn't care where the bytes are in RAM, only that `buf[0]` to `buf[n-1]` is a straight run of addresses. `vmalloc()` gives exactly that: it takes pages from wherever they are free and **maps them next to each other in kernel virtual space**.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 270" role="img" aria-label="Two allocations compared. kmalloc: one virtual range maps to one run of adjacent physical pages. vmalloc: one virtual range in the vmalloc area maps through page table entries to four physical pages that are far apart.">
    <defs><marker id="vm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="1" y="14">kmalloc(16 KiB)</text>
    <text class="band-label" x="1" y="144">vmalloc(16 KiB)</text>
    <text class="edge-label" x="85" y="40">virtual</text>
    <text class="edge-label" x="505" y="14">physical RAM</text>
    <g class="node node--proc"><rect x="120" y="24" width="190" height="40" rx="8" /><text x="215" y="44">4 pages, in a row</text></g>
    <path class="edge" d="M310 44H438" marker-end="url(#vm-head)" />
    <g class="node node--call"><rect x="440" y="24" width="75" height="40" rx="0" /><text x="477" y="44">p</text></g>
    <g class="node node--call"><rect x="515" y="24" width="75" height="40" rx="0" /><text x="552" y="44">p+1</text></g>
    <g class="node node--call"><rect x="590" y="24" width="75" height="40" rx="0" /><text x="627" y="44">p+2</text></g>
    <g class="node node--call"><rect x="665" y="24" width="74" height="40" rx="0" /><text x="702" y="44">p+3</text></g>
    <text class="edge-label" x="85" y="170">virtual</text>
    <g class="node node--proc"><rect x="120" y="150" width="190" height="26" rx="4" /><text x="215" y="163">page 0</text></g>
    <g class="node node--proc"><rect x="120" y="178" width="190" height="26" rx="4" /><text x="215" y="191">page 1</text></g>
    <g class="node node--proc"><rect x="120" y="206" width="190" height="26" rx="4" /><text x="215" y="219">page 2</text></g>
    <g class="node node--proc"><rect x="120" y="234" width="190" height="26" rx="4" /><text x="215" y="247">page 3</text></g>
    <path class="edge" d="M310 163H540" marker-end="url(#vm-head)" />
    <path class="edge" d="M310 191C420 191 560 215 640 222" marker-end="url(#vm-head)" />
    <path class="edge" d="M310 219C400 219 400 138 440 138" marker-end="url(#vm-head)" />
    <path class="edge" d="M310 247H640" marker-end="url(#vm-head)" />
    <g class="node node--ok"><rect x="542" y="150" width="60" height="26" rx="0" /><text x="572" y="163">b</text></g>
    <g class="node node--ok"><rect x="642" y="209" width="60" height="26" rx="0" /><text x="672" y="222">c</text></g>
    <g class="node node--ok"><rect x="642" y="236" width="60" height="26" rx="0" /><text x="672" y="249">d</text></g>
    <g class="node node--ok"><rect x="442" y="125" width="60" height="26" rx="0" /><text x="472" y="138">a</text></g>
  </svg>
  <figcaption>The CPU's page tables make scattered pages look like one run</figcaption>
</figure>

| | `kmalloc()` | `vmalloc()` |
|---|---|---|
| physical pages | adjacent | anywhere |
| virtual range | the kernel's direct map of RAM | the separate **vmalloc area** |
| size limit | `KMALLOC_MAX_SIZE`; fragmentation bites above a few pages | as much free memory as you have |
| granularity | size classes, small objects | whole pages (rounded up) |
| usable for DMA | yes | no |
| context | any, with the right flags | process context only; it can sleep |

## How it works

`vmalloc()` lives in `mm/vmalloc.c`, with the declarations in `include/linux/vmalloc.h`. It does four things:

1. Reserve a free range of virtual addresses in the vmalloc area (`VMALLOC_START` to `VMALLOC_END`: 32 TiB on x86-64 with 4-level paging) and record it in a `struct vm_struct`.
2. Allocate the pages one by one from the [page allocator]({{ site.baseurl }}{% link _modules/29-03-the-page-allocator.md %}), keeping their `struct page` pointers in an array (`vm_struct.pages`). Newer kernels try bigger blocks first when they can.
3. Write page-table entries that map each page at its place in the range (`vmap_pages_range()` in `mm/vmalloc.c`).
4. Return the start of the range.

`vfree()` reverses it: unmap, flush the TLB, free the pages, give back the range. It may sleep when called outside interrupt context, and `vfree_atomic()` is there for places that can't.

```c
/* simplified: a big table, no need for physical contiguity */
struct entry *tbl = vzalloc(nr * sizeof(*tbl));   /* zeroed; may sleep */
if (!tbl)
	return -ENOMEM;
/* ... use tbl[i] like any array ... */
vfree(tbl);
```

The family: `vmalloc()`, `vzalloc()` (zeroed), `vmalloc_user()` (zeroed, and safe to map into user space), `vmalloc_node()` and `vzalloc_node()` (pick a NUMA node), `__vmalloc()` (explicit GFP flags). To turn existing pages into a contiguous mapping, use `vmap()`.

## The price

The book says vmalloc is slower. Here is where the time goes:

| Cost | Why |
|---|---|
| page-table work | one entry per page to write, and to clear again on free |
| TLB misses | the direct map uses big pages, so one TLB entry covers a lot of RAM; vmalloc memory is mapped 4 KiB at a time and each page needs its own entry |
| TLB flushes on free | the old mapping must disappear from every CPU |
| a lock and a search | finding free virtual space takes a tree lookup, not a list pop |
| no sub-page sizes | asking for 100 bytes costs a whole page |

Newer kernels reduce the TLB cost where the architecture supports it by mapping a big vmalloc block with huge pages (`HAVE_ARCH_HUGE_VMALLOC` in `arch/Kconfig`; off with the `nohugevmalloc` boot option). Treat that as a bonus, not a design rule.

So the rule is the book's, still valid: use `kmalloc()` for small objects and anything a device touches; use `vmalloc()` for big buffers that only the CPU reads, and where failing to find contiguous memory would be a worse outcome than slowness. When you don't know, call `kvmalloc()` from the [kmalloc]({{ site.baseurl }}{% link _modules/29-04-kmalloc.md %}) lesson: it tries `kmalloc()`, then falls back to this.

## Where it is used

| User | What |
|---|---|
| `kvmalloc()` fallbacks | big hash tables and arrays that grow with the workload |
| loading a module | the image copied in from user space is a `__vmalloc()` buffer (`kernel/module/main.c`); the final code and data go through `execmem_alloc()`, a close cousin that hands out executable memory |
| kernel stacks | with `CONFIG_VMAP_STACK` (default on) each task's stack is vmalloc memory, so an overflow runs into an unmapped guard page and faults at once instead of overwriting neighbours; see the stack lesson later in this section |
| `ioremap()` | device registers are mapped into the same area |

## Try it

How much vmalloc space the system uses, and one line of the map (root needed for addresses and sizes; the kernel hides pointers from others):

```
$ grep -E 'VmallocUsed|KernelStack|PageTables' /proc/meminfo
KernelStack:       14896 kB
PageTables:        27644 kB
VmallocUsed:       23948 kB
$ sudo head -n 3 /proc/vmallocinfo
0xffffc90000000000-0xffffc90000005000   20480 fork_idle+0x80/0x108 pages=4 vmalloc
0xffffc90000005000-0xffffc90000007000    8192 pcpu_create_chunk+0x4f/0x180 pages=1 vmalloc
0xffffc90000007000-0xffffc90000008000    4096 acpi_os_map_iomem+0x1b8/0x1d0 phys=0x00000000bfffd000 ioremap
```

Each line is one range: address, size, the caller, how many pages and what kind (`vmalloc`, `vmap`, `ioremap`). The 20480-byte line is a vmalloc'd stack: 4 pages for the stack plus one guard page in the range. To see what kinds of mappings the area holds, count the last word of each line (`vm_area` is a mapping set up by the kernel for its own use, not through `vmalloc()`):

```
$ sudo awk '{print $NF}' /proc/vmallocinfo | sort | uniq -c | sort -rn | head -3
   3595 vm_area
   1111 vmalloc
     56 ioremap
```

> **Key idea:** `vmalloc()` trades speed for flexibility: it takes pages from anywhere and maps them into one straight run of kernel addresses, at the cost of page-table work, TLB pressure and process-context-only use. Reach for it for large CPU-only buffers, or let `kvmalloc()` choose.
