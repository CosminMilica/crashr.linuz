---
title: "Cheat sheet"
order: 9
level: storage-internals
summary: "Section 8 on one page: PostgreSQL pages, row versions, TOAST and maps, WAL and checkpoints; InnoDB clustered index, buffer pool, redo, undo and crash recovery; where the disk goes."
topics: ["cheat sheet"]
---

## How data is stored on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-01-heap-pages.md %}">Heap pages</a></h3>
    <dl>
      <dt>page</dt><dd><strong>8 kB</strong>: 24-byte header, line pointers forward, rows backward</dd>
      <dt>row cost</dt><dd>24-byte header plus 4-byte pointer, whatever the data</dd>
      <dt><code>ctid</code></dt><dd>(page, line pointer); changes on update; never store it</dd>
      <dt><code>get_raw_page</code>, <code>page_header</code></dt><dd><code>pageinspect</code>, superuser only</dd>
      <dt><code>pg_total_relation_size()</code></dt><dd>heap + TOAST + maps + indexes; <code>pg_relation_size()</code> is the main file only</dd>
      <dt><code>SHOW data_checksums</code></dt><dd>on by default; <code>pg_checksums</code> works offline</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-02-row-versions.md %}">Row versions</a></h3>
    <dl>
      <dt><code>xmin</code> / <code>xmax</code></dt><dd>creating and ending transaction of a version</dd>
      <dt>UPDATE</dt><dd>new version, new <code>ctid</code>; old one stays with <code>xmax</code> set</dd>
      <dt>HOT update</dt><dd>no indexed column changed and room on the page: no new index entries</dd>
      <dt><code>lp_flags</code></dt><dd>0 unused, 1 normal, 2 redirect, 3 dead</dd>
      <dt>ROLLBACK</dt><dd>instant; the aborted version waits for <code>VACUUM</code></dd>
      <dt><code>fillfactor</code></dt><dd>spare room per page so updates stay HOT</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-03-toast-and-maps.md %}">TOAST &amp; maps</a></h3>
    <dl>
      <dt>TOAST</dt><dd>rows over ~2 kB: compress (lz4), then ~2 kB chunks in <code>pg_toast</code></dd>
      <dt><code>pg_column_compression()</code></dt><dd>what a value used</dd>
      <dt><code>SET STORAGE EXTERNAL</code></dt><dd>no compression, for slicing big values</dd>
      <dt>free space map <code>_fsm</code></dt><dd>space per page; VACUUM reuses it, file keeps its size</dd>
      <dt>visibility map <code>_vm</code></dt><dd>all-visible and all-frozen bits; writes clear, VACUUM sets</dd>
      <dt>index-only scan</dt><dd><code>Heap Fetches</code> shows pages that were not marked</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-04-write-ahead-log.md %}">Write-ahead log</a></h3>
    <dl>
      <dt>rule</dt><dd>log first; <code>COMMIT</code> returns after the WAL flush</dd>
      <dt>LSN</dt><dd>byte position; <code>pg_current_wal_lsn()</code>, subtract to get bytes</dd>
      <dt><code>pg_get_wal_records_info(a, b)</code></dt><dd><code>pg_walinspect</code>: records between two LSNs</dd>
      <dt><code>pg_ls_waldir()</code></dt><dd>16 MB segments in <code>pg_wal</code>; never delete by hand</dd>
      <dt><code>synchronous_commit = off</code></dt><dd>may lose last commits, no corruption</dd>
      <dt><code>fsync = off</code></dt><dd>can corrupt the cluster: never</dd>
      <dt>full-page image</dt><dd>first touch after a checkpoint logs the whole page</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-05-checkpoints.md %}">Checkpoints</a></h3>
    <dl>
      <dt><code>checkpoint_timeout</code></dt><dd>5 min</dd>
      <dt><code>max_wal_size</code></dt><dd>1 GB, a target not a limit; <code>min_wal_size</code> 80 MB</dd>
      <dt><code>checkpoint_completion_target</code></dt><dd>0.9: writes spread over the interval</dd>
      <dt><code>pg_stat_checkpointer</code></dt><dd>many <code>num_requested</code> vs <code>num_timed</code>: raise <code>max_wal_size</code></dd>
      <dt><code>pg_control_checkpoint()</code></dt><dd>redo point where recovery starts</dd>
      <dt>recovery</dt><dd>replays WAL from the redo point; no undo step</dd>
      <dt><code>pg_ctl stop -m immediate</code></dt><dd>simulated crash, tests only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-06-clustered-index.md %}">Clustered index</a></h3>
    <dl>
      <dt>InnoDB table</dt><dd>B-tree on the primary key, whole rows in the leaves</dd>
      <dt>secondary index</dt><dd>indexed columns plus the primary key; short key = small indexes</dd>
      <dt><code>Using index</code></dt><dd>query answered from the secondary index alone</dd>
      <dt>page, extent</dt><dd>16 KB, 1 MB; <code>.ibd</code> per table; <code>ibdata1</code> system</dd>
      <dt><code>information_schema.innodb_indexes</code></dt><dd>type 3 clustered, 2 unique, 0 plain</dd>
      <dt><code>ANALYZE TABLE</code></dt><dd>refresh cached sizes in <code>information_schema.tables</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-07-buffer-pool-and-redo.md %}">Buffer pool &amp; redo</a></h3>
    <dl>
      <dt><code>innodb_buffer_pool_size</code></dt><dd>page cache; midpoint LRU, 37% old</dd>
      <dt>hit rate</dt><dd><code>Innodb_buffer_pool_reads</code> / <code>_read_requests</code></dd>
      <dt><code>innodb_redo_log_capacity</code></dt><dd>100 MB default, 32 files in <code>#innodb_redo</code>, dynamic</dd>
      <dt><code>Innodb_redo_log_logical_size</code></dt><dd>redo in use; alert when it nears the capacity</dd>
      <dt><code>innodb_flush_log_at_trx_commit</code></dt><dd>1 flush at commit; 0 and 2 lose up to a second</dd>
      <dt>doublewrite</dt><dd><code>#ib_16384_*.dblwr</code>; protects torn pages; keep <code>ON</code></dd>
      <dt><code>SHOW ENGINE INNODB STATUS</code></dt><dd>LOG and BUFFER POOL sections</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/08-08-undo-and-recovery.md %}">Undo &amp; recovery</a></h3>
    <dl>
      <dt>undo log</dt><dd>old versions behind the roll pointer; <code>undo_001</code>, <code>undo_002</code></dd>
      <dt>purge</dt><dd>removes delete-marked rows and old undo; history list length shows lag</dd>
      <dt>big transaction</dt><dd>grows undo files; truncated only above <code>innodb_max_undo_log_size</code></dd>
      <dt>ROLLBACK</dt><dd>InnoDB as slow as the work; PostgreSQL instant</dd>
      <dt>recovery</dt><dd>redo roll-forward, then rollback of unfinished transactions</dd>
      <dt><code>innodb_force_recovery</code></dt><dd>1 to 6, only to dump data from a damaged instance</dd>
      <dt>binary logs</dt><dd>not redo; grow until <code>binlog_expire_logs_seconds</code></dd>
    </dl>
  </section>
</div>
