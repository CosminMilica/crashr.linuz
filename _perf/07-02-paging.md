---
title: "Paging on demand"
order: 2
level: memory
summary: "Virtual memory, the two kinds of paging, demand paging and page faults, overcommit, and why Linux never swaps whole processes."
topics: ["page faults", "demand paging", "overcommit", "swapping"]
takeaways:
  - "Memory is mapped on first touch: `malloc()` only reserves addresses, and a page fault maps the real page."
  - "A minor fault needs no disk I/O; a major fault reads a file or swap and makes the thread wait."
  - "File paging is normal; anonymous paging (swapping) is the bad kind and a sign that memory is short."
  - "VSZ counts every allocated page and is often far above RSS, which counts only pages in RAM."
  - "`vm.overcommit_memory=0` lets you allocate past RAM; if everything is touched, the OOM killer steps in."
---

## Virtual memory

Every process gets a large, linear, private address space. The kernel decides where each page really lives: in RAM, in swap, or nowhere yet. This gives you three things:

| Benefit | Why |
|---|---|
| simpler programs | code never deals with physical addresses |
| isolation | one process can't see another's memory |
| oversubscription | processes together can use more memory than the machine has |

The kernel may cap oversubscription, usually at RAM plus swap. Past that cap, allocations fail with an "out of memory" error even though "virtual memory" sounds unlimited. Linux can also skip the cap entirely: that is **overcommit**, below.

## Two kinds of paging

Paging moves pages in (**page-in**) and out (**page-out**) of RAM, one small page at a time. A page-out only means the page left RAM; it may or may not involve a disk write.

| | File system paging | Anonymous paging (swapping) |
|---|---|---|
| pages | from memory-mapped files and the page cache | heap and stacks: no file behind them |
| page-out | clean page: just dropped. Dirty (modified) page: written to its file first | written to swap. Impossible without swap |
| page-in | read back from the file | read back from swap, while the process **blocks** |
| verdict | normal, "good" paging | "bad" paging: a sign memory is short |

Page-outs often happen in the background and don't hurt the application directly. Anonymous page-ins do: the thread waits for the disk. Performance is best with no anonymous paging at all, so keep applications within the RAM you have and watch for swapping.

> **Note:** swap on fast storage, or compressed swap in RAM (**zram**, or **zswap** in front of a disk), costs far less than swap on a slow disk. Fedora uses zram swap by default. It still means memory is tight.

## Demand paging

Allocating memory doesn't map it. The kernel maps a page the first time the process touches it:

1. `malloc()` returns an address range: virtual memory only.
2. The process writes to a new address.
3. The MMU finds no mapping for that page and raises a **page fault**.
4. The kernel picks a free page of RAM, maps it, and the write is retried.
5. Later, under memory pressure, the kernel may page it out again.

| Fault | Needs disk I/O? | Examples |
|---|---|---|
| **minor** | no | first touch of new heap memory, mapping a library page that is already in RAM |
| **major** | yes | touching a mapped file that isn't cached, or a page that was swapped out |

So any page of virtual memory is in one of four states:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="A page starts unallocated. malloc or mmap makes it allocated but not mapped. The first touch maps it into RAM with a minor fault. Under memory pressure it can be paged out to swap, and touching it again brings it back into RAM with a major fault.">
    <defs><marker id="paging-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 40H296" marker-end="url(#paging-head)" />
    <path class="edge" d="M462 40H596" marker-end="url(#paging-head)" />
    <path class="edge" d="M700 62V150H462" marker-end="url(#paging-head)" />
    <path class="edge" d="M420 128V100H640V64" marker-end="url(#paging-head)" />
    <text class="edge-label" x="229" y="30">malloc, mmap</text>
    <text class="edge-label" x="529" y="30">first touch</text>
    <text class="edge-label" x="529" y="62">minor fault</text>
    <text class="edge-label" x="530" y="92">touch: major fault</text>
    <text class="edge-label" x="580" y="142">page-out</text>
    <g class="node node--muted"><rect x="1" y="20" width="160" height="40" rx="8" /><text x="81" y="40">unallocated</text></g>
    <g class="node node--proc"><rect x="298" y="20" width="162" height="40" rx="8" /><text x="379" y="40">allocated</text></g>
    <g class="node node--ok"><rect x="598" y="20" width="160" height="40" rx="8" /><text x="678" y="40">in RAM</text></g>
    <g class="node node--call"><rect x="298" y="130" width="162" height="40" rx="8" /><text x="379" y="150">in swap</text></g>
  </svg>
  <figcaption>RSS counts the pages in RAM; virtual size counts allocated + in RAM + in swap</figcaption>
</figure>

| Size | Counts | Shown as |
|---|---|---|
| **resident set size** (RSS) | pages in RAM | `RSS` in `ps`, `RES` in `top` |
| **virtual memory size** | every allocated page, wherever it is | `VSZ` in `ps`, `VIRT` in `top` |

Virtual size is often many times RSS, and that is fine. Counting faults per process is shown in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}).

## Overcommit

Because pages cost nothing until touched, Linux lets processes allocate more than RAM plus swap: **overcommit**. Programs can reserve generously and use sparsely, and `malloc()` rarely fails.

The catch: if they do touch it all, there is nothing left to give, and the kernel's answer is the **OOM killer** (see [Reclaiming memory]({{ site.baseurl }}{% link _perf/07-05-reclaim.md %})).

| `vm.overcommit_memory` | Behavior |
|---|---|
| `0` (default) | heuristic: refuse only obviously impossible requests |
| `1` | always say yes |
| `2` | strict: refuse past `CommitLimit` (swap + a share of RAM set by `vm.overcommit_ratio`, 50% by default). `malloc()` then fails with `ENOMEM` |

`grep Commit /proc/meminfo` shows `CommitLimit` and `Committed_AS`, the memory already promised.

## Process swapping

Original Unix swapped out **whole processes**: heap, open file table, everything, and needed many disk reads to bring one back. It made sense with 64 KB processes. Linux never does this; it only pages. When this course says swapping, it means paging anonymous memory.

> **Key idea:** memory is mapped page by page when first touched (minor faults); major faults mean disk I/O. File pages can just be dropped, anonymous pages need swap, and overcommit trades failed `malloc()` calls for the OOM killer.
