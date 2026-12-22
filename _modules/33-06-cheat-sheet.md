---
title: "Cheat sheet"
order: 6
level: page-cache
summary: "Section 33 on one page: caching and LRU, address_space, a_ops and readahead, the buffer cache and writeback."
topics: ["cheat sheet"]
---

## The page cache on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/33-01-caching.md %}">Caching</a></h3>
    <dl>
      <dt>policy</dt><dd>write-back: write to RAM, flush to disk later</dd>
      <dt>eviction</dt><dd>LRU per node and memcg, <code>struct lruvec</code>, <code>mm/vmscan.c</code></dd>
      <dt>two lists</dt><dd>inactive and active, anonymous and file, plus unevictable</dd>
      <dt>MGLRU</dt><dd><code>CONFIG_LRU_GEN</code>, up to 4 generations, <code>/sys/kernel/mm/lru_gen/enabled</code></dd>
      <dt><code>free</code></dt><dd>buff/cache = <code>Buffers</code> + <code>Cached</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/33-02-address-space.md %}">address_space</a></h3>
    <dl>
      <dt>one per</dt><dd>inode, via <code>i_mapping</code></dd>
      <dt><code>i_pages</code></dt><dd>XArray: file offset in pages to folio</dd>
      <dt>tags</dt><dd><code>PAGECACHE_TAG_DIRTY</code>, <code>_WRITEBACK</code>, <code>_TOWRITE</code></dd>
      <dt><code>i_mmap</code></dt><dd>tree of mappings of the file</dd>
      <dt>lookup</dt><dd><code>filemap_get_folio()</code>, <code>__filemap_get_folio()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/33-03-cache-operations.md %}">Cache operations</a></h3>
    <dl>
      <dt>read</dt><dd><code>filemap_read()</code>, then <code>read_folio</code> or <code>readahead</code></dd>
      <dt>write</dt><dd><code>write_begin</code>, <code>write_end</code>, <code>dirty_folio</code></dd>
      <dt>flush</dt><dd><code>writepages</code></dd>
      <dt>gone</dt><dd><code>readpage</code>, <code>writepage</code>, <code>set_page_dirty</code></dd>
      <dt>readahead</dt><dd><code>mm/readahead.c</code>, window up to <code>read_ahead_kb</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/33-04-buffer-cache.md %}">Buffer cache</a></h3>
    <dl>
      <dt>design</dt><dd>no separate cache: one page cache</dd>
      <dt>block device</dt><dd>has its own inode and <code>address_space</code> (<code>def_blk_aops</code>)</dd>
      <dt><code>Buffers</code></dt><dd><code>nr_blockdev_pages()</code>, device-inode pages</dd>
      <dt>buffer heads</dt><dd>labels on parts of a folio, legacy</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/33-05-writeback.md %}">Writeback</a></h3>
    <dl>
      <dt>flusher</dt><dd><code>wb_workfn()</code> on workqueue <code>writeback</code>, one per device</dd>
      <dt>background</dt><dd><code>vm.dirty_background_ratio</code> = 10</dd>
      <dt>hard limit</dt><dd><code>vm.dirty_ratio</code> = 20, <code>balance_dirty_pages()</code></dd>
      <dt>timers</dt><dd>expire 3000, wake-up 500 (centiseconds)</dd>
      <dt>sync</dt><dd><code>sync</code>, <code>syncfs</code>, <code>fsync</code>, <code>fdatasync</code></dd>
      <dt>laptop mode</dt><dd>deprecated, setting ignored</dd>
    </dl>
  </section>
</div>
