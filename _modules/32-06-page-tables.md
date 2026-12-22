---
title: "Page tables"
order: 6
level: address-space
summary: "How a virtual address becomes a physical one: the PGD-to-PTE walk, the TLB, what a page fault does, and huge pages."
topics: ["page tables", "TLB", "page fault", "huge pages"]
takeaways:
  - "Page tables are a tree (PGD, PUD, PMD, PTE on x86-64); branches for unmapped ranges simply don't exist."
  - "A 4-level x86-64 address is four 9-bit indexes plus a 12-bit offset; each table is one 4 KiB page of 512 entries."
  - "The TLB caches finished translations; after changing a PTE the kernel must flush stale entries on every CPU using that `mm`."
  - "A page fault is normal: `handle_mm_fault()` maps a zero page, reads a file page, swaps in or copies on write."
  - "A minor fault needs no I/O, a major one reads storage; a PMD-level huge page maps 2 MiB with one TLB entry."
---

## Why a tree

Translating every address through one table is impossible: a 47-bit space with 4 KiB pages needs 2^35 entries, far too many to keep per process. Page tables are a **tree** instead. Branches for ranges nobody maps simply don't exist, so a small process needs only a few tables, and the kernel builds them lazily.

The kernel's generic code uses up to five levels. Names, top to bottom, from `include/linux/pgtable.h`:

| Level | Name | x86-64, 4-level | Covers (each entry) |
|---|---|---|---|
| 1 | **PGD** page global directory | yes: `mm->pgd` | 512 GiB |
| 2 | **P4D** | folded away (used with 5-level paging) | 512 GiB; a PGD entry then covers 256 TiB |
| 3 | **PUD** page upper directory | yes | 1 GiB |
| 4 | **PMD** page middle directory | yes | 2 MiB |
| 5 | **PTE** page table entry | yes | 4 KiB |

A level the hardware doesn't have is "folded": the code is the same but the level has one entry and costs nothing. That is how one `pgd_offset()` / `p4d_offset()` / `pud_offset()` / `pmd_offset()` chain works on every architecture.

## Anatomy of an address

On x86-64 with 4-level paging, a 48-bit virtual address is cut into four 9-bit table indexes and a 12-bit offset. Each table is exactly one 4 KiB page of 512 eight-byte entries:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>   PGD   </code><small>bits 47-39</small></span>
    <span class="part part--2"><code>   PUD   </code><small>bits 38-30</small></span>
    <span class="part part--3"><code>   PMD   </code><small>bits 29-21</small></span>
    <span class="part part--4"><code>   PTE   </code><small>bits 20-12</small></span>
    <span class="part part--plain"><code>  offset  </code><small>bits 11-0</small></span>
  </div>
  <figcaption>A 4-level x86-64 virtual address. With 5-level paging a P4D index (bits 47-39) is inserted and the PGD index moves to bits 56-48</figcaption>
</figure>

The macros in `include/linux/pgtable.h` do that slicing: `pgd_index()`, `pmd_index()`, `pte_index()`.

## The walk

The CPU does this in hardware on every access that misses its cache of translations:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 170" role="img" aria-label="The page-table register points to the PGD. The PGD index selects an entry pointing to a PUD table, the PUD index to a PMD table, the PMD index to a PTE table, and the PTE index to the physical page frame. The offset then picks the byte inside the page.">
    <defs><marker id="as-pt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 40H123" marker-end="url(#as-pt-head)" />
    <path class="edge" d="M233 40H255" marker-end="url(#as-pt-head)" />
    <path class="edge" d="M365 40H387" marker-end="url(#as-pt-head)" />
    <path class="edge" d="M497 40H519" marker-end="url(#as-pt-head)" />
    <path class="edge" d="M629 40H641" marker-end="url(#as-pt-head)" />
    <text class="edge-label" x="112" y="85">PGD idx</text>
    <text class="edge-label" x="244" y="85">PUD idx</text>
    <text class="edge-label" x="376" y="85">PMD idx</text>
    <text class="edge-label" x="508" y="85">PTE idx</text>
    <text class="edge-label" x="635" y="85">offset</text>
    <g class="node node--muted"><rect x="1" y="20" width="100" height="40" rx="8" /><text x="51" y="40">CR3 / TTBR</text></g>
    <g class="node node--proc"><rect x="125" y="20" width="108" height="40" rx="8" /><text x="179" y="40">PGD</text></g>
    <g class="node node--proc"><rect x="257" y="20" width="108" height="40" rx="8" /><text x="311" y="40">PUD</text></g>
    <g class="node node--proc"><rect x="389" y="20" width="108" height="40" rx="8" /><text x="443" y="40">PMD</text></g>
    <g class="node node--proc"><rect x="521" y="20" width="108" height="40" rx="8" /><text x="575" y="40">PTE</text></g>
    <g class="node node--ok"><rect x="643" y="20" width="96" height="40" rx="8" /><text x="691" y="40">page</text></g>
    <text class="edge-label" x="370" y="140">4 memory reads per translation, unless the TLB already knows the answer</text>
  </svg>
  <figcaption>Each level's entry holds the physical address of the next table, plus permission bits</figcaption>
</figure>

A PTE holds the page frame number and a few bits the kernel sets and the CPU obeys: present, writable, user-accessible, accessed, dirty, and no-execute (`_PAGE_PRESENT`, `_PAGE_RW`, `_PAGE_USER`, `_PAGE_ACCESSED`, `_PAGE_DIRTY`, `_PAGE_NX` in `arch/x86/include/asm/pgtable_types.h`). `vm_page_prot` from the VMA decides which of them a new PTE gets. The CPU sets accessed and dirty itself; reclaim reads them to learn which pages are hot or must be written back.

## The TLB

Four extra reads per access would be crushing, so the CPU caches finished translations in the **TLB**. A hit costs nothing visible. A miss costs the walk, which is why memory-heavy programs care about TLB reach.

The kernel's job is to keep the cache honest. After it changes or removes a PTE, stale entries must go, on this CPU and on every other CPU running the same `mm`. `flush_tlb_mm_range()` and `flush_tlb_page()` (`arch/x86/include/asm/tlbflush.h`) do it, with inter-processor interrupts where needed. Switching to another process loads a new top-level table; hardware tags (PCID on x86, ASID on arm64) let the TLB keep entries for several address spaces so a switch doesn't flush them all.

> **Note:** on x86, **KPTI** (`CONFIG_MITIGATION_PAGE_TABLE_ISOLATION`, the Meltdown fix) gives each process two page-table trees, one with the kernel half and one nearly without it, and switches on every entry and exit. That is why system calls got dearer on affected CPUs.

## What a page fault does

The kernel fills in page tables lazily, so a fault is normal, not an error. The path on x86 is `exc_page_fault()` → `do_user_addr_fault()` (`arch/x86/mm/fault.c`) → find the VMA ([Finding areas]({{ site.baseurl }}{% link _modules/32-04-finding-areas.md %})) → `handle_mm_fault()` in `mm/memory.c`. If no VMA covers the address, or the access breaks its flags, the process gets `SIGSEGV`. Otherwise `handle_mm_fault()` walks down, allocating missing tables, and ends in one of these:

| PTE state | Handler | What happens |
|---|---|---|
| empty, anonymous VMA | `do_anonymous_page()` | give a zeroed page (the shared zero page for a read) |
| empty, file VMA | `do_fault()` → `vma->vm_ops->fault` | find the page in the page cache, or read it from disk |
| swapped out | `do_swap_page()` | read the page back from swap |
| present, write to read-only | `do_wp_page()` | copy-on-write ([fork & copy-on-write]({{ site.baseurl }}{% link _modules/20-05-fork.md %})), or make it writable |

A **minor** fault is solved without waiting for I/O: the page was already in memory. A **major** fault (`VM_FAULT_MAJOR`) had to read storage. They are counted in the task's `min_flt` and `maj_flt`, and system-wide as `pgfault` and `pgmajfault` in `/proc/vmstat`. Several memory-performance tools build on these counters; see [Address-space performance]({{ site.baseurl }}{% link _perf/07-06-address-space.md %}) for the performance side.

## Huge pages

With 4 KiB pages, a 1 GiB working set needs 262144 PTEs and as many TLB entries. A **huge page** is mapped one level higher: a PMD entry with the `_PAGE_PSE` bit points straight at a 2 MiB page, skipping the PTE level. One TLB entry covers 512 times more, and the walk is a level shorter.

**Transparent huge pages** (THP) do this without the program asking. `do_huge_pmd_anonymous_page()` (`mm/huge_memory.c`) tries to give a whole 2 MiB page on the first touch of an aligned region. The switch is `/sys/kernel/mm/transparent_hugepage/enabled`:

| Value | Meaning |
|---|---|
| `always` | try everywhere |
| `madvise` | only in areas with `MADV_HUGEPAGE` (`VM_HUGEPAGE`) |
| `never` | off |

The trade-off: fewer TLB misses against more memory wasted on sparse use and occasional stalls while the kernel finds or compacts 2 MiB of contiguous RAM. Newer kernels also support in-between sizes (multi-size THP), set per size under `hugepages-<size>kB/`; details are in `Documentation/admin-guide/mm/transhuge.rst`.

## Try it

Per-process fault counters, as `ps` prints them: pages touched for the first time are minor faults, reads from storage are major:

```
$ ps -o min_flt,maj_flt,cmd -p $$
 MINFL  MAJFL CMD
  2431      0 bash
```

System-wide totals since boot, and the THP setting:

```
$ grep -E '^pgfault|^pgmajfault' /proc/vmstat
pgfault 3387441730
pgmajfault 1372907
$ cat /sys/kernel/mm/transparent_hugepage/enabled
[always] madvise never
```

How much of a process is in huge pages, and what its page tables cost (`VmPTE`):

```
$ grep -E 'AnonHugePages' /proc/self/smaps | sort | uniq -c
     17 AnonHugePages:         0 kB
$ grep VmPTE /proc/self/status
VmPTE:	      48 kB
```

Who is faulting right now, per command, in your lab VM ([Your lab]({{ site.baseurl }}{% link _modules/19-04-your-lab.md %})):

```
# bpftrace -e 'kprobe:handle_mm_fault { @[comm] = count(); }'
^C
@[sshd]: 41
@[bash]: 207
@[firefox]: 18340
```

> **Key idea:** page tables are a tree (PGD, PUD, PMD, PTE on x86-64) that the CPU walks and the TLB caches. They are filled lazily by page faults: `handle_mm_fault()` maps a zero page, a file page or a swapped page on demand, and a PMD-level entry gives a 2 MiB huge page.
