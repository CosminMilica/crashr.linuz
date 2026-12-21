---
title: "Cheat sheet"
order: 12
level: file-systems
summary: "Section 8 on one page: file system concepts, caches, methods, tools, benchmarks and tunables."
topics: ["cheat sheet"]
---

## File systems on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-01-file-system-terms.md %}">File system terms</a></h3>
    <dl>
      <dt>logical I/O</dt><dd>what the application asks the file system for</dd>
      <dt>physical I/O</dt><dd>what the file system sends to the disks</dd>
      <dt>operation</dt><dd>any request: <code>open</code>, <code>read</code>, <code>stat</code>, <code>fsync</code>, ...</dd>
      <dt>record size</dt><dd>the unit the file system stores on disk</dd>
      <dt>VFS</dt><dd>one kernel interface for every file system</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-02-simple-models.md %}">Simple models</a></h3>
    <dl>
      <dt>black box</dt><dd>time each operation from outside</dd>
      <dt>hit</dt><dd>served from RAM, microseconds</dd>
      <dt>miss</dt><dd>read from disk, then cached</dd>
      <dt>second level</dt><dd>flash cache: L2ARC, bcache, dm-cache</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-03-latency-and-caching.md %}">Latency &amp; caching</a></h3>
    <dl>
      <dt>read-ahead</dt><dd><code>read_ahead_kb</code> under <code>/sys/block/DEV/queue</code></dd>
      <dt>write-back</dt><dd>dirty pages flushed after 30 s or at <code>dirty_*</code> limits</dd>
      <dt><code>fsync</code></dt><dd>commit earlier writes; cheaper than <code>O_SYNC</code> per write</dd>
      <dt><code>O_DSYNC</code></dt><dd>each write waits for data on stable storage</dd>
      <dt><code>O_DIRECT</code></dt><dd>skip the page cache; aligned I/O only</dd>
      <dt>Dirty</dt><dd><code>grep Dirty /proc/meminfo</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-04-logical-vs-physical.md %}">Logical vs physical</a></h3>
    <dl>
      <dt>io_uring</dt><dd>modern async I/O (5.1+)</dd>
      <dt><code>O_NONBLOCK</code></dt><dd>no effect on regular files</dd>
      <dt>deflated</dt><dd>cache hits, merged writes, compression</dd>
      <dt>inflated</dt><dd>metadata, journal, record size, RAID</dd>
      <dt><code>relatime</code></dt><dd>default; <code>noatime</code> saves the rest</dd>
      <dt><code>df -h</code> / <code>-i</code></dt><dd>keep space and inodes free</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-05-io-stack.md %}">The I/O stack</a></h3>
    <dl>
      <dt>buffered</dt><dd>syscall → VFS → page cache → fs → block → disk</dd>
      <dt>direct</dt><dd>same path without the page cache</dd>
      <dt>raw</dt><dd>block device opened directly, no fs</dd>
      <dt>dcache</dt><dd>path lookups, incl. negative entries</dd>
      <dt>flusher</dt><dd><code>kworker</code> threads named <code>flush-MAJ:MIN</code></dd>
      <dt>COW</dt><dd>write new block, repoint, free old</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-06-types-and-pools.md %}">Types &amp; pools</a></h3>
    <dl>
      <dt>ext4</dt><dd>extents, journal, delayed allocation</dd>
      <dt>XFS</dt><dd>allocation groups for parallel writers</dd>
      <dt>Btrfs</dt><dd>COW, checksums, subvolumes, <code>chattr +C</code></dd>
      <dt>ZFS</dt><dd>pool, COW, ARC, SLOG, L2ARC</dd>
      <dt>volumes</dt><dd>isolated disks per file system (LVM)</dd>
      <dt>pools</dt><dd>every file system on every disk</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-07-analysis-methods.md %}">Analysis methods</a></h3>
    <dl>
      <dt>latency</dt><dd>measure at app, syscall, VFS or fs</dd>
      <dt>% in fs</dt><dd>100 × blocked fs time / request time</dd>
      <dt>bimodal</dt><dd>hits and misses; averages lie</dd>
      <dt>workload</dt><dd>rate, size, read/write, sync, random</dd>
      <dt><code>/proc/PID/io</code></dt><dd><code>rchar</code> logical, <code>read_bytes</code> physical</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-08-classic-tools.md %}">Classic tools</a></h3>
    <dl>
      <dt><code>findmnt</code></dt><dd>mounts and their options</dd>
      <dt><code>free -mw</code></dt><dd>buffers, cache, <code>available</code></dd>
      <dt><code>vmstat 1</code></dt><dd><code>buff</code>, <code>cache</code>, <code>bi</code>, <code>bo</code></dd>
      <dt><code>sar -v</code></dt><dd>dentries, open files, inodes</dd>
      <dt><code>slabtop -o</code></dt><dd>dentry and inode cache sizes; <code>-s c</code> sorts by size</dd>
      <dt><code>strace -ttT -y</code></dt><dd>per-call latency, high overhead</dd>
      <dt><code>fatrace</code></dt><dd>file events via fanotify</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-09-tracing-tools.md %}">Tracing tools</a></h3>
    <dl>
      <dt><code>opensnoop -x</code></dt><dd>failed opens</dd>
      <dt><code>filetop -C</code></dt><dd>busiest files</dd>
      <dt><code>cachestat 1</code></dt><dd>page cache hit ratio</dd>
      <dt><code>ext4dist</code></dt><dd>latency histograms per operation</dd>
      <dt><code>ext4slower 10</code></dt><dd>operations slower than 10 ms</dd>
      <dt><code>kprobe:vfs_*</code></dt><dd>count VFS calls with bpftrace</dd>
      <dt><code>arcstat 1</code></dt><dd>ZFS ARC hits and misses</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-10-fs-benchmarks.md %}">FS benchmarks</a></h3>
    <dl>
      <dt>WSS</dt><dd>fits in RAM: you test the cache</dd>
      <dt><code>iostat -xz 1</code></dt><dd>confirm what reaches the disks</dd>
      <dt><code>conv=fdatasync</code></dt><dd>make <code>dd</code> count the flush</dd>
      <dt><code>fio --direct=1</code></dt><dd>skip the cache</dd>
      <dt><code>--ioengine</code></dt><dd><code>io_uring</code> for async I/O in fio</dd>
      <dt><code>drop_caches</code></dt><dd><code>sync; echo 3 &gt; /proc/sys/vm/drop_caches</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _perf/08-11-fs-tuning.md %}">FS tuning</a></h3>
    <dl>
      <dt><code>FADV_DONTNEED</code></dt><dd><code>posix_fadvise</code>: drop a file range from the cache</dd>
      <dt><code>MADV_RANDOM</code></dt><dd>no read-ahead on a mapping</dd>
      <dt><code>noatime</code></dt><dd>no atime writes on reads</dd>
      <dt><code>commit=N</code></dt><dd>ext4 journal commit interval</dd>
      <dt><code>tune2fs -l</code></dt><dd>ext4 features and defaults</dd>
      <dt><code>recordsize</code></dt><dd>ZFS: match the app's I/O size</dd>
      <dt><code>lz4</code></dt><dd>ZFS compression: cheap, often faster</dd>
    </dl>
  </section>
</div>
