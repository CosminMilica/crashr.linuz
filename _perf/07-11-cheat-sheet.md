---
title: "Cheat sheet"
order: 11
level: memory
summary: "Section 7 on one page: memory terms, paging, reclaim, allocators, methods, tools and tunables."
topics: ["cheat sheet"]
---

## Memory on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-01-memory-vocabulary.md %}">Vocabulary</a></h3>
    <dl>
      <dt>RSS</dt><dd>resident: the pages in RAM now</dd>
      <dt>virtual size</dt><dd>everything allocated, wherever it is</dd>
      <dt>anonymous</dt><dd>heap and stacks; can only go to swap</dd>
      <dt>file-backed</dt><dd>code, libraries, mapped files, page cache</dd>
      <dt>swapping</dt><dd>on Linux: paging anonymous memory out</dd>
      <dt><code>getconf PAGE_SIZE</code></dt><dd>4096 on x86</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-02-paging.md %}">Paging</a></h3>
    <dl>
      <dt>minor fault</dt><dd>first touch, mapped from RAM: cheap</dd>
      <dt>major fault</dt><dd>needs disk I/O: slow</dd>
      <dt>file paging</dt><dd>normal; clean pages are just dropped</dd>
      <dt>anon paging</dt><dd>swap; a sign memory is short</dd>
      <dt>overcommit</dt><dd>allocate more than RAM + swap; OOM if used</dd>
      <dt><code>Committed_AS</code></dt><dd>memory promised so far</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-03-counting-memory.md %}">Counting memory</a></h3>
    <dl>
      <dt><code>MemAvailable</code></dt><dd>watch this, not <code>MemFree</code></dd>
      <dt>utilization</dt><dd><code>1 - MemAvailable / MemTotal</code></dd>
      <dt>saturation</dt><dd>scanning, swapping, OOM kills, PSI</dd>
      <dt>PSS</dt><dd>private + shared ÷ sharers; sums correctly</dd>
      <dt>USS</dt><dd>private only: freed by a kill</dd>
      <dt>WSS</dt><dd>memory touched often; no standard metric</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-04-memory-hardware.md %}">Hardware</a></h3>
    <dl>
      <dt>DRAM miss</dt><dd>about 100 ns, more on a remote node</dd>
      <dt><code>numactl -H</code></dt><dd>NUMA nodes and distances</dd>
      <dt>bandwidth</dt><dd>channels × MT/s × 8 bytes</dd>
      <dt>TLB reach</dt><dd>entries × page size</dd>
      <dt>page sizes</dt><dd>4 KB, 2 MB, 1 GB on x86</dd>
      <dt>CXL</dt><dd>memory-only NUMA node, slower tier</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-05-reclaim.md %}">Reclaim</a></h3>
    <dl>
      <dt>order</dt><dd>free lists, page cache, swap, shrinkers, OOM</dd>
      <dt>kswapd</dt><dd>wakes below low, sleeps above high</dd>
      <dt>direct reclaim</dt><dd>at min: the app frees pages itself and waits</dd>
      <dt><code>/proc/zoneinfo</code></dt><dd>min, low, high per zone</dd>
      <dt>MGLRU</dt><dd>since 6.1; check <code>lru_gen/enabled</code> in <code>/sys/kernel/mm</code></dd>
      <dt><code>oom_score_adj</code></dt><dd>-1000 never killed … 1000 first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-06-address-space.md %}">Address space</a></h3>
    <dl>
      <dt>text, data</dt><dd>from the binary; code is shared</dd>
      <dt>heap</dt><dd>grows up with <code>brk()</code></dd>
      <dt>mmap area</dt><dd>libraries, files, big <code>malloc()</code></dd>
      <dt><code>free()</code></dt><dd>usually keeps memory in the allocator</dd>
      <dt>SLUB</dt><dd>the kernel's only slab allocator since 6.8</dd>
      <dt>user allocators</dt><dd>glibc, jemalloc, tcmalloc, mimalloc</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-07-memory-methods.md %}">Methods</a></h3>
    <dl>
      <dt>start with</dt><dd>monitoring, USE, characterize usage</dd>
      <dt>U</dt><dd><code>free</code>, <code>sar -r</code>, vs <code>memory.max</code> in containers</dd>
      <dt>S</dt><dd><code>sar -B</code>, <code>vmstat</code> si/so, PSI, OOM log</dd>
      <dt>E</dt><dd><code>ENOMEM</code>, OOM kills, ECC (<code>ras-mc-ctl</code>)</dd>
      <dt>leak or growth?</dt><dd>is it supposed to? then <code>memleak</code></dd>
      <dt>shrinking</dt><dd>lower <code>memory.high</code>, find the knee</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-08-classic-tools.md %}">Classic tools</a></h3>
    <dl>
      <dt><code>vmstat -S M -a 1</code></dt><dd>free, active/inactive, si/so</dd>
      <dt><code>/proc/pressure/memory</code></dt><dd><code>some</code> / <code>full</code> stall %</dd>
      <dt><code>sar -B 1</code></dt><dd><code>pgscand/s</code>, <code>%vmeff</code></dd>
      <dt><code>slabtop -s c</code></dt><dd>biggest kernel caches</dd>
      <dt><code>numastat</code></dt><dd>NUMA hits and misses</dd>
      <dt><code>pmap -X PID</code></dt><dd>mappings with PSS</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-09-tracing-memory.md %}">Tracing</a></h3>
    <dl>
      <dt>page faults</dt><dd><code>perf record -e page-faults -a -g</code>: why RSS grows</dd>
      <dt>green flame graph</dt><dd>stacks counted in pages or bytes</dd>
      <dt><code>drsnoop</code></dt><dd>direct reclaim stalls per process</dd>
      <dt><code>wss</code>, DAMON</dt><dd>working set estimates</dd>
      <dt><code>malloc</code> uprobe</dt><dd>exact but costly: use briefly</dd>
      <dt><code>oomkill</code>, <code>memleak</code></dt><dd>OOM details, unfreed allocations</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/07-10-memory-tuning.md %}">Tuning</a></h3>
    <dl>
      <dt><code>vm.swappiness</code></dt><dd>0 to 200, default 60</dd>
      <dt>overcommit</dt><dd><code>vm.overcommit_memory</code>: 0 heuristic, 1 always, 2 strict</dd>
      <dt>free reserve</dt><dd><code>vm.min_free_kbytes</code>: raise to avoid OOM in bursts</dd>
      <dt>THP</dt><dd><code>always</code>, <code>madvise</code>, <code>never</code></dd>
      <dt><code>numactl</code></dt><dd><code>--membind</code>, <code>--cpunodebind</code>: launch a command on one node</dd>
      <dt><code>memory.high</code> / <code>max</code></dt><dd>throttle / hard limit per cgroup</dd>
    </dl>
  </section>
</div>
