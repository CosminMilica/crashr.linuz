---
title: "Counting memory"
order: 3
level: memory
summary: "Why free memory shrinks, how to measure utilization and saturation, and what allocators, shared pages, working set size and word size change."
topics: ["MemAvailable", "PSS", "WSS", "saturation"]
takeaways:
  - "Free memory falls toward zero on purpose because spare RAM is used as file cache; watch `MemAvailable` instead."
  - "High utilization is fine; saturation (scanning, swapping, OOM kills, PSI) is the real problem."
  - "RSS counts shared pages in every process; PSS splits them fairly and USS is what killing the process returns."
  - "The working set (what a process touches often) matters more than RSS, and no standard tool reports it."
  - "Inside a container, compare memory use against the cgroup limit, not the host's RAM."
---

## The cache eats free memory, on purpose

After boot, free memory falls toward zero and stays there. That is the kernel caching files in RAM that would otherwise sit unused: spare memory should do something useful. When a program needs memory, the kernel takes it back from the cache quickly.

So "free" is the wrong number to watch. Linux computes **available** memory (`MemAvailable` in `/proc/meminfo`, the `available` column of `free`, since kernel 3.14): free memory plus the cache and kernel memory it can reclaim without swapping. [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}) shows `free` itself.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 110" role="img" aria-label="Main memory split into four parts: application memory, kernel memory, page cache and free memory. Used memory covers the applications and the kernel. Available memory covers free memory plus most of the page cache.">
    <path class="edge" d="M2 36V26H362V36" />
    <path class="edge" d="M396 36V26H718V36" />
    <text class="edge-label" x="182" y="16">used</text>
    <text class="edge-label" x="557" y="16">available (about)</text>
    <g class="node node--proc"><rect x="2" y="44" width="240" height="44" rx="8" /><text x="122" y="66">applications</text></g>
    <g class="node node--muted"><rect x="246" y="44" width="116" height="44" rx="8" /><text x="304" y="66">kernel</text></g>
    <g class="node node--ok"><rect x="366" y="44" width="220" height="44" rx="8" /><text x="476" y="66">page cache</text></g>
    <g class="node node--muted"><rect x="590" y="44" width="128" height="44" rx="8" /><text x="654" y="66">free</text></g>
  </svg>
  <figcaption>Most of the page cache counts as available: dirty and in-use pages are the exception</figcaption>
</figure>

## Utilization and saturation

| Metric | How to read it |
|---|---|
| **utilization** | used versus total, counting reclaimable cache as unused: roughly `1 - MemAvailable / MemTotal` |
| **saturation** | demand exceeds RAM. The kernel starts page scanning, swapping and, as a last resort, OOM kills. Any of these is a sign. Pressure stall information (PSI) measures the time lost |
| **virtual memory capacity** | matters only when overcommit is off (`vm.overcommit_memory=2`). Then allocations fail with `ENOMEM` once `Committed_AS` reaches `CommitLimit` |

High utilization alone is not a problem; saturation is. Inside a container, measure both against the cgroup's limit, not the host's RAM.

## Allocators

The kernel hands out pages; **allocators** carve them into the objects programs ask for. In user space that is `malloc()` and `free()` from the C library or a replacement; inside the kernel it is the slab allocator. A good allocator speeds things up (per-thread caches, few locks), a bad fit wastes memory through fragmentation. The details are in [Address space]({{ site.baseurl }}{% link _perf/07-06-address-space.md %}).

## Shared memory

Processes share pages: every program using `libc` maps the same copy of its code. That makes per-process numbers tricky:

| Measure | Counts | Catch |
|---|---|---|
| **RSS** | every resident page the process maps, shared or not | summing RSS over all processes counts shared pages many times, and can exceed RAM |
| **PSS** (proportional set size) | private pages, plus each shared page divided by the number of processes sharing it | sums correctly across processes |
| **USS** (unique set size) | private pages only | what you would get back by killing the process |

Example: three processes share a 30 MB library. Each one's RSS includes all 30 MB, but its PSS includes 10 MB. `pmap -X` and `smem` show PSS (see [Classic tools]({{ site.baseurl }}{% link _perf/07-08-classic-tools.md %})).

## Working set size

The **working set size** (WSS) is the memory a process touches frequently to do its work. RSS only says what is resident, not what is used.

| WSS fits in | Result |
|---|---|
| the CPU caches | fastest: few trips to main memory |
| main memory | normal |
| nothing: larger than RAM | constant paging, performance collapses |

No standard tool reports WSS. You estimate it: [Memory methods]({{ site.baseurl }}{% link _perf/07-07-memory-methods.md %}) shows an experiment, and [Tracing memory]({{ site.baseurl }}{% link _perf/07-09-tracing-memory.md %}) the `wss` tool and DAMON.

## Word size

The word size bounds the address space:

| Word size | Address space per process |
|---|---|
| 32-bit | 4 GB in total. Linux usually keeps 1 GB for the kernel, leaving 3 GB |
| 64-bit (x86-64, 4-level page tables) | 48-bit addresses: 128 TB for user space, so the kernel's share no longer matters |

A process that needs more than about 3 GB must be 64-bit. The flip side: 64-bit pointers take twice the space, so pointer-heavy data uses more memory.

> **Key idea:** watch available memory, not free memory, and treat saturation (scanning, swapping, OOM, PSI) as the real problem. Use PSS when processes share memory, and remember that what matters most is the working set.
