---
title: "Cheat sheet"
order: 9
level: query-plans
summary: "Section 11 on one page: the planner and its costs, EXPLAIN options, reading a plan, join methods, MySQL EXPLAIN columns, estimate fixes, the usual slow-query patterns, N+1 and auto_explain."
topics: ["cheat sheet"]
---

## Query plans on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-01-the-planner.md %}">The planner</a></h3>
    <dl>
      <dt><code>cost=a..b rows=n width=w</code></dt><dd>startup cost, total cost, estimated rows, row size in bytes</dd>
      <dt>cost unit</dt><dd>abstract, one sequential page read is 1; compare only plans of the same query</dd>
      <dt>PostgreSQL costs</dt><dd><code>seq_page_cost</code> 1, <code>random_page_cost</code> 4, <code>cpu_tuple_cost</code> 0.01, <code>cpu_operator_cost</code> 0.0025</dd>
      <dt>estimates come from</dt><dd><code>pg_stats</code> in PostgreSQL; index cardinality and histograms in MySQL</dd>
      <dt>MySQL guess</dt><dd>a filter without index or histogram keeps 10% (<code>filtered: 10.00</code>)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-02-explain-options.md %}">EXPLAIN options</a></h3>
    <dl>
      <dt><code>EXPLAIN</code></dt><dd>plans only, nothing runs</dd>
      <dt><code>EXPLAIN ANALYZE</code></dt><dd>runs the statement; wrap writes in <code>BEGIN ... ROLLBACK</code></dd>
      <dt><code>(ANALYZE, VERBOSE, SETTINGS)</code></dt><dd>a good default; <code>BUFFERS</code> is on with <code>ANALYZE</code></dd>
      <dt><code>(GENERIC_PLAN)</code></dt><dd>plan a statement with <code>$1</code>; not with <code>ANALYZE</code></dd>
      <dt><code>FORMAT=TREE</code> / <code>JSON</code></dt><dd>MySQL formats; <code>EXPLAIN ANALYZE</code> is always tree, only <code>SELECT</code> and multi-table writes</dd>
      <dt><code>EXPLAIN ... FOR CONNECTION id</code></dt><dd>MySQL: the plan of a running statement</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-03-reading-plans.md %}">Reading plans</a></h3>
    <dl>
      <dt>order</dt><dd>deepest node first, rows flow up; read bottom up</dd>
      <dt><code>actual rows</code> vs <code>rows</code></dt><dd>10x or more apart means a wrong estimate</dd>
      <dt><code>loops=N</code></dt><dd>time and rows are per loop; multiply by N</dd>
      <dt><code>Rows Removed by Filter</code></dt><dd>large next to a small result: an index condition is missing</dd>
      <dt><code>Sort Method</code></dt><dd><code>quicksort</code> memory, <code>top-N heapsort</code> with a <code>LIMIT</code>, <code>external merge  Disk:</code> spilled past <code>work_mem</code></dd>
      <dt><code>Buffers</code></dt><dd><code>shared hit</code> cached, <code>read</code> fetched, <code>temp</code> spill files</dd>
      <dt>scans</dt><dd><code>Seq</code>, <code>Index</code>, <code>Index Only</code> (watch <code>Heap Fetches</code>), <code>Bitmap Heap</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-04-join-methods.md %}">Join methods</a></h3>
    <dl>
      <dt>Nested Loop</dt><dd>outer rows times one inner lookup; few rows plus an index inside</dd>
      <dt>Hash Join</dt><dd>hash one side, scan the other; <code>Batches</code> above 1 means a spill</dd>
      <dt>Merge Join</dt><dd>both sides sorted; PostgreSQL only</dd>
      <dt>semi and anti</dt><dd><code>EXISTS</code> and <code>NOT EXISTS</code> become <code>Hash Semi Join</code> and <code>Hash Anti Join</code></dd>
      <dt>MySQL</dt><dd>nested loop, and hash join since 8.0.18 when no index fits (<code>Using join buffer (hash join)</code>)</dd>
      <dt>join order</dt><dd>PostgreSQL searches all orders up to <code>join_collapse_limit</code> (8)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-05-mysql-explain.md %}">MySQL EXPLAIN</a></h3>
    <dl>
      <dt><code>type</code></dt><dd><code>const</code>, <code>eq_ref</code>, <code>ref</code>, <code>range</code>, <code>index</code>, <code>ALL</code>: best to worst</dd>
      <dt><code>key</code>, <code>key_len</code></dt><dd>index chosen and bytes used (8 for <code>BIGINT</code>, 5 for <code>DATETIME</code>)</dd>
      <dt><code>rows</code>, <code>filtered</code></dt><dd>rows examined; percent kept after the table's conditions</dd>
      <dt><code>Extra</code></dt><dd><code>Using index</code> good; <code>Using filesort</code> and <code>Using temporary</code> mean a sort or temp table</dd>
      <dt><code>SHOW WARNINGS</code></dt><dd>after <code>EXPLAIN</code>: the rewritten query and type-conversion warnings</dd>
      <dt>hints</dt><dd><code>USE</code>, <code>IGNORE</code>, <code>FORCE INDEX</code>: a last resort</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-06-estimates.md %}">Estimates</a></h3>
    <dl>
      <dt><code>ANALYZE</code></dt><dd>first fix for a stale estimate</dd>
      <dt><code>ALTER TABLE ... SET STATISTICS n</code></dt><dd>larger sample for a skewed column</dd>
      <dt><code>CREATE STATISTICS s ON a, b FROM t</code></dt><dd>PostgreSQL: related columns, then <code>ANALYZE t</code></dd>
      <dt><code>\d t</code>, <code>pg_stats_ext</code></dt><dd>list and inspect extended statistics</dd>
      <dt><code>UPDATE HISTOGRAM ON col</code></dt><dd>MySQL: fixes one skewed column, not correlation</dd>
      <dt>composite index</dt><dd>MySQL: gives a real estimate for correlated columns</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-07-usual-fixes.md %}">Usual fixes</a></h3>
    <dl>
      <dt>missing index</dt><dd><code>Seq Scan</code> or <code>type: ALL</code> with few rows out; PostgreSQL does not index foreign keys</dd>
      <dt>function on column</dt><dd><code>date_trunc(...) = x</code> becomes a range on the bare column</dd>
      <dt>type mismatch</dt><dd><code>(customer_id)::numeric</code> in <code>Filter:</code>; MySQL warning 1739; send the column's type</dd>
      <dt>big <code>OFFSET</code></dt><dd>reads and drops all earlier rows; use <code>WHERE id &gt; last</code></dd>
      <dt>row comparison</dt><dd>PostgreSQL <code>(a, b) &gt; (x, y)</code>; MySQL write <code>a &gt; x OR (a = x AND b &gt; y)</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/11-08-n-plus-one.md %}">N+1 and auto_explain</a></h3>
    <dl>
      <dt>N+1</dt><dd>one query per row of a list; fast each, slow in sum</dd>
      <dt>find it</dt><dd><code>pg_stat_statements.calls</code>, MySQL digest <code>COUNT_STAR</code></dd>
      <dt>fix it</dt><dd>a <code>JOIN</code>, <code>= ANY($1)</code> or <code>IN (...)</code>, or ORM eager loading</dd>
      <dt><code>auto_explain.log_min_duration</code></dt><dd>logs plans slower than this; <code>-1</code> is off</dd>
      <dt><code>auto_explain.log_analyze</code></dt><dd>times every statement; use <code>sample_rate</code> or <code>log_timing = off</code></dd>
      <dt>load it</dt><dd><code>session_preload_libraries</code> for new sessions, no restart</dd>
    </dl>
  </section>
</div>
