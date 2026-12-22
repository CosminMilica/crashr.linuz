---
title: "Cheat sheet"
order: 12
level: memory
summary: "Section 29 on one page: pages and folios, zones, the buddy allocator, kmalloc, GFP flags, vmalloc, slab caches, stacks, high memory and per-CPU memory."
topics: ["cheat sheet"]
---

## Memory on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-01-pages-and-folios.md %}">Pages &amp; folios</a></h3>
    <dl>
      <dt>page frame</dt><dd>4 KiB of RAM on x86-64; 4, 16 or 64 KiB on arm64</dd>
      <dt><code>struct page</code></dt><dd>one per frame, kept small on purpose</dd>
      <dt><code>struct folio</code></dt><dd>one or more pages handled as a unit</dd>
      <dt><code>page_folio()</code></dt><dd>the folio a page belongs to</dd>
      <dt><code>getconf PAGESIZE</code></dt><dd>the page size of this system</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-02-zones-and-nodes.md %}">Zones &amp; nodes</a></h3>
    <dl>
      <dt>node</dt><dd>memory close to one group of CPUs (NUMA)</dd>
      <dt><code>ZONE_DMA</code>, <code>ZONE_DMA32</code></dt><dd>low memory for devices with short address reach</dd>
      <dt><code>ZONE_NORMAL</code></dt><dd>everything else on 64-bit</dd>
      <dt><code>ZONE_MOVABLE</code></dt><dd>pages the kernel can migrate (hotplug, huge pages)</dd>
      <dt><code>ZONE_HIGHMEM</code></dt><dd>32-bit only</dd>
      <dt><code>/proc/zoneinfo</code></dt><dd>free pages and watermarks per zone</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-03-the-page-allocator.md %}">The page allocator</a></h3>
    <dl>
      <dt>buddy</dt><dd>blocks of 2<sup>order</sup> pages, split and merged in pairs</dd>
      <dt><code>MAX_PAGE_ORDER</code></dt><dd>largest order, 10 on x86-64 (4 MiB)</dd>
      <dt><code>alloc_pages(gfp, order)</code></dt><dd>returns a <code>struct page *</code></dd>
      <dt><code>__get_free_pages</code>, <code>get_zeroed_page</code></dt><dd>return an address instead</dd>
      <dt><code>folio_alloc()</code></dt><dd>allocate a folio</dd>
      <dt><code>/proc/buddyinfo</code></dt><dd>free blocks per order</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-04-kmalloc.md %}">kmalloc</a></h3>
    <dl>
      <dt><code>kmalloc</code> / <code>kzalloc</code></dt><dd>small, physically contiguous objects</dd>
      <dt><code>kcalloc</code>, <code>kmalloc_array</code></dt><dd>arrays, with an overflow check</dd>
      <dt><code>kfree</code></dt><dd>free it</dd>
      <dt><code>kvmalloc</code> / <code>kvfree</code></dt><dd>try kmalloc, fall back to vmalloc</dd>
      <dt>size classes</dt><dd><code>kmalloc-64</code>, <code>kmalloc-128</code>, … in <code>/proc/slabinfo</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-05-gfp-flags.md %}">GFP flags</a></h3>
    <dl>
      <dt><code>GFP_KERNEL</code></dt><dd>process context, may sleep: the default</dd>
      <dt><code>GFP_ATOMIC</code></dt><dd>can't sleep: interrupts, spin locks held</dd>
      <dt><code>GFP_NOWAIT</code></dt><dd>can't sleep, and don't dip into reserves</dd>
      <dt><code>memalloc_nofs_save()</code></dt><dd>scoped NOFS, preferred over <code>GFP_NOFS</code></dd>
      <dt><code>__GFP_ZERO</code>, <code>__GFP_NOWARN</code></dt><dd>zero the memory / stay quiet on failure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-06-vmalloc.md %}">vmalloc</a></h3>
    <dl>
      <dt><code>vmalloc</code> / <code>vzalloc</code> / <code>vfree</code></dt><dd>virtually contiguous, physically scattered</dd>
      <dt>cost</dt><dd>new page table entries, more TLB pressure</dd>
      <dt>used for</dt><dd>large buffers, kernel stacks (<code>VMAP_STACK</code>)</dd>
      <dt><code>/proc/vmallocinfo</code></dt><dd>who holds vmalloc space</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-07-slab-caches.md %}">Slab caches</a></h3>
    <dl>
      <dt>SLUB</dt><dd>the only slab allocator left</dd>
      <dt><code>kmem_cache_create</code></dt><dd>a cache of same-sized objects</dd>
      <dt><code>KMEM_CACHE(type, flags)</code></dt><dd>the short form for a struct</dd>
      <dt><code>kmem_cache_alloc</code> / <code>_free</code></dt><dd>get and return one object</dd>
      <dt>sheaves</dt><dd>per-CPU arrays of free objects, the fast path</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-08-slab-in-practice.md %}">Slab in practice</a></h3>
    <dl>
      <dt><code>/proc/slabinfo</code></dt><dd>objects and slabs per cache (root)</dd>
      <dt><code>slabtop</code></dt><dd>the biggest caches, live</dd>
      <dt><code>/sys/kernel/slab/&lt;cache&gt;/</code></dt><dd>one directory per cache</dd>
      <dt><code>slab_debug=</code></dt><dd>boot option for poisoning and red zones</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-09-kernel-stacks.md %}">Kernel stacks</a></h3>
    <dl>
      <dt>size</dt><dd>16 KiB per task on x86-64 and arm64</dd>
      <dt><code>VMAP_STACK</code></dt><dd>stacks in vmalloc space, with guard pages</dd>
      <dt><code>CONFIG_FRAME_WARN</code></dt><dd>build warning for big stack frames</dd>
      <dt>rules</dt><dd>no big arrays, no deep recursion</dd>
      <dt><code>KernelStack</code></dt><dd>total stack memory, in <code>/proc/meminfo</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-10-high-memory.md %}">High memory</a></h3>
    <dl>
      <dt>high memory</dt><dd>RAM a 32-bit kernel can't map all the time</dd>
      <dt>64-bit</dt><dd>none: all RAM is always mapped</dd>
      <dt><code>kmap_local_page</code> / <code>kunmap_local</code></dt><dd>the current API</dd>
      <dt><code>kmap</code>, <code>kmap_atomic</code></dt><dd>deprecated</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/29-11-per-cpu-and-choosing.md %}">Per-CPU &amp; choosing</a></h3>
    <dl>
      <dt><code>alloc_percpu</code> / <code>free_percpu</code></dt><dd>one copy per CPU, at run time</dd>
      <dt><code>per_cpu_ptr(p, cpu)</code></dt><dd>one CPU's copy</dd>
      <dt>small object</dt><dd><code>kmalloc</code>, or a slab cache if you make many</dd>
      <dt>large buffer</dt><dd><code>kvmalloc</code>; <code>vmalloc</code> if it never needs to be contiguous</dd>
      <dt>whole pages</dt><dd><code>alloc_pages</code> / <code>folio_alloc</code></dd>
      <dt>must not fail</dt><dd><code>mempool</code></dd>
    </dl>
  </section>
</div>
