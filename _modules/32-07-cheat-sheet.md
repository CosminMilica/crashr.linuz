---
title: "Cheat sheet"
order: 7
level: address-space
summary: "Section 32 on one page: address spaces, mm_struct, VMAs, the maple tree, mmap and munmap, page tables and faults."
topics: ["cheat sheet"]
---

## Address space on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/32-01-address-spaces.md %}">Address spaces</a></h3>
    <dl>
      <dt>x86-64 user range</dt><dd>47 bits (128 TiB); 56 bits with 5-level paging</dd>
      <dt>kernel half</dt><dd>top of the range, same in every process</dd>
      <dt>layout, low to high</dt><dd>text, data, bss, heap, mmap area, stack, vDSO</dd>
      <dt><code>[vvar]</code> <code>[vdso]</code></dt><dd>kernel-provided pages for fast <code>clock_gettime()</code></dd>
      <dt>ASLR</dt><dd><code>/proc/sys/kernel/randomize_va_space</code>: 0 off, 1 mmap+stack, 2 plus heap</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/32-02-mm-struct.md %}">mm_struct</a></h3>
    <dl>
      <dt><code>mm_mt</code></dt><dd>maple tree of all VMAs</dd>
      <dt><code>pgd</code></dt><dd>top-level page table</dd>
      <dt><code>mm_users</code> / <code>mm_count</code></dt><dd>users of the memory / holders of the struct</dd>
      <dt><code>mmget()</code> <code>mmput()</code></dt><dd>last <code>mmput()</code> runs <code>exit_mmap()</code></dd>
      <dt><code>CLONE_VM</code></dt><dd>share the <code>mm_struct</code>; without it, <code>dup_mm()</code></dd>
      <dt>kernel thread</dt><dd><code>mm == NULL</code>, borrows <code>active_mm</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/32-03-vmas.md %}">VMAs</a></h3>
    <dl>
      <dt><code>vm_start</code> / <code>vm_end</code></dt><dd>range, end is exclusive</dd>
      <dt><code>vm_flags</code></dt><dd><code>VM_READ</code> <code>VM_WRITE</code> <code>VM_EXEC</code> <code>VM_SHARED</code> <code>VM_GROWSDOWN</code> <code>VM_IO</code> <code>VM_PFNMAP</code></dd>
      <dt><code>vm_ops</code></dt><dd><code>open</code>, <code>close</code>, <code>fault</code>, <code>huge_fault</code>, <code>map_pages</code>, <code>page_mkwrite</code></dd>
      <dt><code>vm_file</code> / <code>vm_pgoff</code></dt><dd>backing file and page offset; <code>NULL</code> if anonymous</dd>
      <dt><code>/proc/PID/maps</code></dt><dd>one line per VMA; <code>smaps</code> adds sizes and <code>VmFlags</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/32-04-finding-areas.md %}">Finding areas</a></h3>
    <dl>
      <dt><code>vma_lookup()</code></dt><dd>VMA containing the address, or <code>NULL</code></dd>
      <dt><code>find_vma()</code></dt><dd>first VMA ending above the address: may be the next one</dd>
      <dt><code>find_vma_intersection()</code></dt><dd>first VMA overlapping a range</dd>
      <dt><code>VMA_ITERATOR</code> + <code>for_each_vma()</code></dt><dd>ordered walk</dd>
      <dt><code>lock_vma_under_rcu()</code></dt><dd>per-VMA read lock: faults skip <code>mmap_lock</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/32-05-mmap-and-munmap.md %}">mmap &amp; munmap</a></h3>
    <dl>
      <dt>path</dt><dd><code>mmap()</code> → <code>do_mmap()</code> → <code>mmap_region()</code></dd>
      <dt><code>MAP_PRIVATE</code> / <code>MAP_SHARED</code></dt><dd>copy-on-write / visible to all mappers</dd>
      <dt><code>MAP_FIXED_NOREPLACE</code></dt><dd>exact address, fail if taken</dd>
      <dt>merge / split</dt><dd>adjacent same-flag areas merge; unmapping the middle splits</dd>
      <dt><code>munmap()</code></dt><dd><code>do_vmi_munmap()</code> → <code>unmap_region()</code></dd>
      <dt><code>max_map_count</code></dt><dd><code>/proc/sys/vm/max_map_count</code>: limit on VMAs per process</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/32-06-page-tables.md %}">Page tables</a></h3>
    <dl>
      <dt>levels</dt><dd>PGD, (P4D), PUD, PMD, PTE: 9 bits each, 12-bit offset</dd>
      <dt>TLB</dt><dd>caches translations; <code>flush_tlb_mm_range()</code> after changes</dd>
      <dt>fault path</dt><dd><code>exc_page_fault()</code> → <code>handle_mm_fault()</code></dd>
      <dt>minor / major</dt><dd>no I/O / <code>VM_FAULT_MAJOR</code>; <code>pgfault</code>, <code>pgmajfault</code> in <code>/proc/vmstat</code></dd>
      <dt>THP</dt><dd><code>/sys/kernel/mm/transparent_hugepage/enabled</code>: always, madvise, never</dd>
    </dl>
  </section>
</div>
