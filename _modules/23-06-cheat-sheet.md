---
title: "Cheat sheet"
order: 6
level: data-structures
summary: "Section 23 on one page: lists, kfifo, ID maps, trees and how to choose."
topics: ["cheat sheet"]
---

## Data structures on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/23-01-linked-lists.md %}">Linked lists</a></h3>
    <dl>
      <dt><code>struct list_head</code></dt><dd>embedded in your struct; circular, doubly linked</dd>
      <dt><code>container_of()</code></dt><dd>node pointer back to the owning struct (<code>list_entry()</code>)</dd>
      <dt><code>list_add()</code> / <code>_tail()</code></dt><dd>stack order / queue order, O(1)</dd>
      <dt><code>list_del()</code>, <code>list_move()</code></dt><dd>unlink; unlink and re-insert</dd>
      <dt><code>list_for_each_entry_safe()</code></dt><dd>walk while deleting</dd>
      <dt><code>hlist</code></dt><dd>one-pointer head, for hash buckets; no tail access</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/23-02-kfifo.md %}">kfifo</a></h3>
    <dl>
      <dt>size</dt><dd>power of two; <code>kfifo_alloc()</code> rounds up</dd>
      <dt><code>in</code> / <code>out</code></dt><dd>free-running counters; slot is <code>counter &amp; mask</code></dd>
      <dt><code>kfifo_len()</code></dt><dd><code>in - out</code></dd>
      <dt><code>kfifo_in()</code> / <code>kfifo_out()</code></dt><dd>copy n elements, return how many moved</dd>
      <dt>locking</dt><dd>none for one reader and one writer; <code>_spinlocked</code> forms otherwise</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/23-03-id-maps.md %}">ID maps</a></h3>
    <dl>
      <dt><code>xa_alloc()</code></dt><dd>pick a free ID and store a pointer (<code>DEFINE_XARRAY_ALLOC</code>)</dd>
      <dt><code>xa_load()</code> / <code>xa_erase()</code></dt><dd>look up (RCU-safe) / remove</dd>
      <dt><code>ida_alloc()</code> / <code>ida_free()</code></dt><dd>numbers only, one bit per ID</dd>
      <dt><code>idr_*</code></dt><dd>deprecated wrapper over the XArray</dd>
      <dt>node</dt><dd>64 slots per level, 6 index bits each</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/23-04-trees.md %}">Trees</a></h3>
    <dl>
      <dt><code>rb_node</code> / <code>rb_root</code></dt><dd>red-black tree; you write the search and insert loop</dd>
      <dt><code>rb_link_node()</code> + <code>rb_insert_color()</code></dt><dd>attach, then rebalance</dd>
      <dt><code>rb_root_cached</code></dt><dd>leftmost kept, <code>rb_first_cached()</code> is O(1)</dd>
      <dt>augmented</dt><dd>subtree summary per node; scheduler keeps <code>min_vruntime</code></dd>
      <dt>maple tree</dt><dd>range B-tree; <code>mm-&gt;mm_mt</code> holds the VMAs</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/23-05-choosing.md %}">Choosing</a></h3>
    <dl>
      <dt>walk all</dt><dd>list</dd>
      <dt>key lookup</dt><dd><code>hashtable.h</code> (fixed) or <code>rhashtable</code> (growing)</dd>
      <dt>int to pointer</dt><dd>XArray</dd>
      <dt>sorted, ranges</dt><dd>rbtree, maple tree</dd>
      <dt>flags per number</dt><dd>bitmap</dd>
      <dt>O vs Θ</dt><dd>upper bound vs tight bound; cache misses and small n often decide</dd>
    </dl>
  </section>
</div>
