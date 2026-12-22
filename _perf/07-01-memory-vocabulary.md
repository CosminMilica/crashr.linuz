---
title: "Memory vocabulary"
order: 1
level: memory
summary: "The words this section uses: main and virtual memory, resident and anonymous memory, pages, faults, paging and swap."
topics: ["RSS", "anonymous memory", "page", "swap"]
takeaways:
  - "Virtual memory is each process's private address space; only the resident part (RSS) is actually in RAM."
  - "Anonymous memory (heap, stacks) has no file behind it, so it can leave RAM only to swap."
  - "File-backed pages that have not changed can simply be dropped and re-read from their file."
  - "With no free pages the kernel pages, burns CPU hunting, or kills a process, and a kill is an outage."
  - "Here swapping means paging anonymous pages to swap, and `getconf PAGE_SIZE` shows your page size."
---

## Why memory matters

Main memory holds the code and data of every process, the kernel's own data and the file system cache. The next place to keep that data is the disk, which is orders of magnitude slower. When memory runs out, three things can happen, all bad for performance:

| What happens | Effect |
|---|---|
| the kernel moves pages to disk and back | every access to a moved page waits for disk I/O |
| the kernel kills a process to free memory | an outage, not just a slowdown |
| the kernel spends CPU hunting for free pages | slower allocations, higher latency |

Memory also costs CPU when it is allocated, copied and mapped, and on servers with several sockets *where* it lives matters too.

## The terms

| Term | Meaning |
|---|---|
| **main memory** | the physical memory, usually DRAM. Also called physical memory or RAM |
| **virtual memory** | the private, nearly unlimited address space the kernel gives each process. It is an abstraction, not real memory |
| **resident memory** | the part of a process's memory that sits in RAM right now (RSS, resident set size) |
| **anonymous memory** | memory with no file behind it: the heap and the stacks of a process |
| **file-backed memory** | memory that holds a copy of a file: program code, libraries, mapped files, the page cache |
| **address space** | one memory context. Each process has its own, and so does the kernel |
| **segment** | an area of an address space with one purpose and set of permissions: code, data, heap, stack |
| **text** | CPU instructions in memory, usually a read-only, executable segment |
| **page** | the unit the kernel and the MMU manage memory in. 4 KB on x86; arm64 kernels can be built with 4, 16 or 64 KB. Larger **huge pages** (2 MB, 1 GB) exist too |
| **page fault** | an access to a page that has no mapping yet. Normal and frequent, because memory is mapped on demand |
| **paging** | moving pages between RAM and storage |
| **swapping** | on Linux: paging **anonymous** pages out to a swap device. On old Unix: moving whole processes out |
| **swap** | the disk area that receives anonymous pages: a swap partition or a swap file |
| **OOM** | out of memory: the kernel can't find free memory and may kill a process |

`getconf PAGE_SIZE` prints your page size. This course uses the Linux meaning of *swapping* everywhere. Some tools call virtual memory "swap", which is wrong and confusing.

## Where a process's pages live

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 180" role="img" aria-label="The process address space maps each page to one of three places: resident pages are in main memory, anonymous pages that were paged out are in swap, and file-backed pages can always be read back from their file on disk.">
    <defs><marker id="vocab-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M222 80H262V30H496" marker-end="url(#vocab-head)" />
    <path class="edge" d="M222 90H496" marker-end="url(#vocab-head)" />
    <path class="edge" d="M222 100H262V150H496" marker-end="url(#vocab-head)" />
    <text class="edge-label" x="380" y="20">resident</text>
    <text class="edge-label" x="380" y="80">anonymous, paged out</text>
    <text class="edge-label" x="380" y="140">file-backed</text>
    <g class="node node--proc"><rect x="1" y="70" width="220" height="40" rx="8" /><text x="111" y="90">process memory</text></g>
    <g class="node node--ok"><rect x="498" y="10" width="220" height="40" rx="8" /><text x="608" y="30">main memory</text></g>
    <g class="node node--call"><rect x="498" y="70" width="220" height="40" rx="8" /><text x="608" y="90">swap (disk)</text></g>
    <g class="node node--muted"><rect x="498" y="130" width="220" height="40" rx="8" /><text x="608" y="150">its file (disk)</text></g>
  </svg>
  <figcaption>A file-backed page can always be read back from its file; an anonymous page needs swap</figcaption>
</figure>

That split explains most of this section. File-backed pages that haven't changed can simply be dropped when memory is short. Anonymous pages can only leave RAM if there is swap; without it, the kernel's last resort is to kill a process.

The basics of virtual memory and page tables are in [The kernel]({{ site.baseurl }}{% link _modules/01-03-the-kernel.md %}), and setting up swap in [Swap]({{ site.baseurl }}{% link _modules/04-03-swap.md %}). The CPU caches and the TLB were covered in the CPUs section.

> **Key idea:** processes see virtual memory; only the resident part is in RAM. Anonymous pages (heap, stacks) can only go to swap, file-backed pages go back to their files.
