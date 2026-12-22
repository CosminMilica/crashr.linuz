---
title: "Cheat sheet"
order: 6
level: block-io
summary: "Section 31 on one page: block devices, buffer heads and iomap, the bio, blk-mq and the I/O schedulers."
topics: ["cheat sheet"]
---

## Block I/O on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/31-01-block-devices.md %}">Block devices</a></h3>
    <dl>
      <dt>block device</dt><dd>random access in blocks; filesystems live on it</dd>
      <dt>sector</dt><dd>512 bytes, the kernel's unit (<code>SECTOR_SHIFT</code> 9)</dd>
      <dt><code>gendisk</code></dt><dd>one per disk; <code>part0</code> is the whole disk</dd>
      <dt><code>block_device</code></dt><dd>one per disk and per partition: start sector, size</dd>
      <dt>block sizes</dt><dd><code>logical_block_size</code>, <code>physical_block_size</code> in <code>queue/</code></dd>
      <dt><code>/sys/block/&lt;dev&gt;/</code></dt><dd><code>size</code>, <code>queue/</code>, <code>mq/</code>, <code>stat</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/31-02-buffer-heads.md %}">Buffer heads</a></h3>
    <dl>
      <dt><code>buffer_head</code></dt><dd>maps one block of a folio to a disk block; legacy</dd>
      <dt>states</dt><dd><code>BH_Uptodate</code>, <code>BH_Dirty</code>, <code>BH_Mapped</code></dd>
      <dt>still used for</dt><dd>metadata blocks, older filesystems, the block device cache</dd>
      <dt>iomap</dt><dd><code>fs/iomap/</code>: filesystem maps ranges, library does the I/O</dd>
      <dt><code>struct iomap</code></dt><dd><code>addr</code>, <code>offset</code>, <code>length</code>, <code>type</code>, <code>bdev</code></dd>
      <dt>folios</dt><dd>cache units of one to many pages; why per-block structs don't scale</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/31-03-bio.md %}">The bio</a></h3>
    <dl>
      <dt><code>struct bio</code></dt><dd>one I/O: <code>bi_bdev</code>, <code>bi_opf</code>, <code>bi_iter</code>, <code>bi_io_vec</code>, <code>bi_end_io</code></dd>
      <dt><code>struct bio_vec</code></dt><dd><code>bv_page</code>, <code>bv_len</code>, <code>bv_offset</code></dd>
      <dt><code>bvec_iter</code></dt><dd>position: <code>bi_sector</code>, <code>bi_size</code>, <code>bi_idx</code></dd>
      <dt>build and send</dt><dd><code>bio_alloc()</code>, <code>bio_add_page()</code>, <code>submit_bio()</code></dd>
      <dt>reshape</dt><dd>merge in <code>block/blk-merge.c</code>, split with <code>bio_split()</code></dd>
      <dt>done</dt><dd><code>bio_endio()</code> calls <code>bi_end_io</code>; no sleeping</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/31-04-blk-mq.md %}">blk-mq</a></h3>
    <dl>
      <dt>software queue</dt><dd><code>blk_mq_ctx</code>, one per CPU</dd>
      <dt>hardware queue</dt><dd><code>blk_mq_hw_ctx</code>, one per device queue</dd>
      <dt><code>struct request</code></dt><dd>one or more bios plus a <code>tag</code></dd>
      <dt>driver hook</dt><dd><code>blk_mq_ops.queue_rq()</code></dd>
      <dt>plugging</dt><dd><code>blk_start_plug()</code> / <code>blk_finish_plug()</code> batch a task's I/O</dd>
      <dt>polling</dt><dd><code>io_uring</code> with <code>IORING_SETUP_IOPOLL</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _modules/31-05-io-schedulers.md %}">I/O schedulers</a></h3>
    <dl>
      <dt><code>none</code></dt><dd>no scheduler; NVMe and VMs</dd>
      <dt><code>mq-deadline</code></dt><dd>sector order plus expiry; default on single-queue disks</dd>
      <dt><code>bfq</code></dt><dd>per-process budgets, <code>ionice</code>; HDD and desktop</dd>
      <dt><code>kyber</code></dt><dd>queue depth tuned to latency targets; fast flash</dd>
      <dt>switch</dt><dd><code>echo bfq &gt; /sys/block/sda/queue/scheduler</code></dd>
      <dt>gone</dt><dd>Linus elevator, anticipatory, CFQ, old deadline and noop</dd>
    </dl>
  </section>
  <section>
    <h3>Look at it</h3>
    <dl>
      <dt>disks</dt><dd><code>lsblk -o NAME,SIZE,TYPE,ROTA,SCHED</code></dd>
      <dt>counters</dt><dd><code>/proc/diskstats</code>, <code>pgpgin</code> in <code>/proc/vmstat</code></dd>
      <dt>requests</dt><dd><code>tracepoint:block:block_rq_issue</code></dd>
      <dt>latency</dt><dd><code>biolatency</code>, <code>blktrace</code> (lab VM)</dd>
    </dl>
  </section>
</div>
