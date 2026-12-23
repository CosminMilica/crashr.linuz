---
title: "Cheat sheet"
order: 8
level: tuning
summary: "Section 13 on one page: the tuning loop, cache and working memory, durability and checkpoints, connections and pooling, partitions and the OS checks."
topics: ["cheat sheet"]
---

## Tuning on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-01-method.md %}">Method</a></h3>
    <dl>
      <dt>loop</dt><dd>find the limit, baseline, change one thing, measure, keep or revert, log it</dd>
      <dt><code>pgbench -i -s 10</code></dt><dd>load the test schema; <code>-s</code> is the scale (10 = 1,000,000 accounts)</dd>
      <dt><code>pgbench -c 8 -j 4 -T 15</code></dt><dd>8 clients, 4 threads, 15 s; <code>-S</code> select-only, <code>-C</code> reconnect each time</dd>
      <dt>MySQL</dt><dd>parallel <code>mysql &lt; file.sql</code> loops, or <code>mysqlslap</code> where installed</dd>
      <dt>noise</dt><dd>3 runs per variant, alternate A and B, drop the cold first run</dd>
      <dt>counters</dt><dd>trust hit ratio, requested checkpoints, temp files over a single tps number</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-02-cache-size.md %}">Cache size</a></h3>
    <dl>
      <dt><code>shared_buffers</code></dt><dd>128 MB default, restart; start at 25% of RAM, rarely over 40%</dd>
      <dt><code>effective_cache_size</code></dt><dd>planner hint only, 4 GB default in 19, reload</dd>
      <dt>PG hit ratio</dt><dd><code>blks_hit</code> against <code>blks_read</code> in <code>pg_stat_database</code></dd>
      <dt><code>innodb_buffer_pool_size</code></dt><dd>128 MB default; 50 to 75% of RAM, up to 80% if dedicated; <code>SET GLOBAL</code> resizes live</dd>
      <dt>size rounding</dt><dd>a multiple of chunk size (128 MB) times instances</dd>
      <dt>MySQL miss ratio</dt><dd><code>Innodb_buffer_pool_reads</code> over <code>Innodb_buffer_pool_read_requests</code></dd>
      <dt><code>innodb_dedicated_server=ON</code></dt><dd>pool 50% or 75% of RAM, redo from the CPU count; dedicated hosts only</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-03-working-memory.md %}">Working memory</a></h3>
    <dl>
      <dt><code>work_mem</code></dt><dd>4 MB per sort or hash node; total is sessions x nodes x value</dd>
      <dt><code>hash_mem_multiplier</code></dt><dd>2.0: hash nodes get <code>work_mem</code> times this</dd>
      <dt>spill</dt><dd><code>external merge Disk</code>, <code>Batches</code> above 1, <code>temp_files</code>, <code>log_temp_files</code></dd>
      <dt>raise it</dt><dd><code>SET LOCAL</code> or <code>ALTER ROLE</code>, not globally</dd>
      <dt><code>maintenance_work_mem</code></dt><dd>64 MB; for <code>VACUUM</code> and index builds; set per session</dd>
      <dt>MySQL buffers</dt><dd><code>sort_buffer_size</code> and <code>join_buffer_size</code> 256 KB, <code>tmp_table_size</code> 16 MB; per session</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-04-write-path.md %}">Write path</a></h3>
    <dl>
      <dt><code>synchronous_commit=off</code></dt><dd>loses the last moments after a crash, never consistency; settable per role</dd>
      <dt><code>max_wal_size</code></dt><dd>1 GB; raise until <code>num_requested</code> is about 0 under load</dd>
      <dt>log line</dt><dd><code>checkpoint starting: wal</code> means the size forced it; <code>time</code> means the clock</dd>
      <dt><code>checkpoint_timeout</code></dt><dd>5 min; <code>checkpoint_completion_target</code> 0.9</dd>
      <dt>InnoDB durable pair</dt><dd><code>innodb_flush_log_at_trx_commit=1</code> and <code>sync_binlog=1</code></dd>
      <dt><code>innodb_redo_log_capacity</code></dt><dd>100 MB; <code>SET GLOBAL</code>; size from the LSN delta per minute at peak</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-05-connections.md %}">Connections</a></h3>
    <dl>
      <dt><code>max_connections</code></dt><dd>100 in PostgreSQL (restart), 151 in MySQL (dynamic); a cap, not a goal</dd>
      <dt>full</dt><dd><code>sorry, too many clients already</code>; <code>ERROR 1040</code></dd>
      <dt>PgBouncer modes</dt><dd><code>session</code>, <code>transaction</code> (breaks <code>SET</code>, <code>LISTEN</code>), <code>statement</code></dd>
      <dt>PgBouncer pool</dt><dd><code>default_pool_size</code> 20 per user and database; watch <code>cl_waiting</code></dd>
      <dt><code>thread_cache_size</code></dt><dd>MySQL; <code>Threads_created</code> should stop growing</dd>
      <dt>parallel query</dt><dd><code>max_parallel_workers_per_gather</code> 2; each worker uses its own <code>work_mem</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-06-partitions.md %}">Partitions</a></h3>
    <dl>
      <dt>use it for</dt><dd>time-based retention on big tables</dd>
      <dt>PostgreSQL</dt><dd><code>PARTITION BY RANGE (col)</code>, <code>CREATE TABLE ... PARTITION OF</code></dd>
      <dt>MySQL</dt><dd><code>PARTITION BY RANGE COLUMNS (col)</code>, <code>MAXVALUE</code> catch-all</dd>
      <dt>key rule</dt><dd>every unique key contains the partition column</dd>
      <dt>drop old data</dt><dd><code>DETACH PARTITION ... CONCURRENTLY</code> then <code>DROP</code>; <code>ALTER TABLE ... DROP PARTITION</code></dd>
      <dt>pruning</dt><dd>filter on the raw column; no function around it; no foreign keys in MySQL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/13-07-the-os.md %}">The OS</a></h3>
    <dl>
      <dt>huge pages</dt><dd><code>postgres -C shared_memory_size_in_huge_pages</code>, then <code>vm.nr_hugepages</code>; check <code>huge_pages_status</code></dd>
      <dt><code>huge_pages</code></dt><dd><code>try</code> falls back silently; <code>on</code> fails at start</dd>
      <dt>THP</dt><dd><code>/sys/kernel/mm/transparent_hugepage/enabled</code>: avoid <code>always</code> on a database host</dd>
      <dt>OOM</dt><dd><code>oom_score_adj</code> -1000 for the postmaster; <code>vm.overcommit_memory=2</code></dd>
      <dt><code>pg_test_fsync</code></dt><dd>what one flush costs on this disk</dd>
      <dt>limits</dt><dd>MySQL <code>max_connections</code> is capped by <code>open_files_limit</code> minus 810</dd>
    </dl>
  </section>
</div>
