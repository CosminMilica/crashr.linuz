---
title: "Cheat sheet"
order: 8
level: indexes
summary: "Section 10 on one page: B-tree basics and costs, column order, covering indexes, unique, expression and partial indexes, other types, audits and online builds."
topics: ["cheat sheet"]
---

## Indexes on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-01-index-basics.md %}">Index basics</a></h3>
    <dl>
      <dt><code>CREATE INDEX n ON t (c)</code></dt><dd>B-tree in both engines; <code>\d t</code> or <code>SHOW INDEX FROM t</code> lists them</dd>
      <dt>proof it is used</dt><dd><code>Index Scan</code> and fewer buffers, or <code>Index range scan</code>, instead of a full scan</dd>
      <dt>cost</dt><dd>disk, memory and slower writes: 300,000 inserts, 85 ms with none, 790 ms with four</dd>
      <dt>foreign keys</dt><dd>PostgreSQL does not index them, MySQL does; add them yourself in PostgreSQL</dd>
      <dt>low selectivity</dt><dd>reading most of the table, the planner prefers a scan</dd>
      <dt><code>ANALYZE</code></dt><dd>run after big loads so the planner has real statistics</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-02-column-order.md %}">Column order</a></h3>
    <dl>
      <dt>sort order</dt><dd>by the first column, then the second inside it</dd>
      <dt>equality first</dt><dd><code>(status, ordered_at)</code>: <code>=</code> columns, then the range or <code>ORDER BY</code> column</dd>
      <dt>leftmost prefix</dt><dd><code>(a, b, c)</code> serves <code>a</code>, <code>a,b</code>, <code>a,b,c</code></dd>
      <dt>skip scan</dt><dd>PostgreSQL 18+ on few leading values (<code>Index Searches: 11</code>); MySQL only if covering</dd>
      <dt>mixed order</dt><dd><code>(status, ordered_at DESC)</code> for <code>ORDER BY status, ordered_at DESC</code></dd>
      <dt>limits</dt><dd>32 columns in PostgreSQL (with <code>INCLUDE</code>), 16 in MySQL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-03-covering.md %}">Covering</a></h3>
    <dl>
      <dt><code>INCLUDE (col)</code></dt><dd>PostgreSQL payload column, not searchable, not part of uniqueness</dd>
      <dt><code>Index Only Scan</code></dt><dd>needs every column in the index and a set visibility map bit</dd>
      <dt><code>Heap Fetches</code></dt><dd>table visits left in an index-only scan; <code>VACUUM</code> brings it down</dd>
      <dt>MySQL <code>Using index</code></dt><dd>covered; the primary key is in every secondary index</dd>
      <dt>short primary key</dt><dd>InnoDB copies it into all secondary indexes</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-04-shaped-indexes.md %}">Shaped indexes</a></h3>
    <dl>
      <dt><code>UNIQUE</code></dt><dd>is a unique index; many <code>NULL</code>s allowed, <code>NULLS NOT DISTINCT</code> in PostgreSQL</dd>
      <dt><code>(lower(email))</code></dt><dd>expression index; the query must repeat the expression</dd>
      <dt><code>((DATE(col)))</code></dt><dd>MySQL functional key part, double parentheses</dd>
      <dt><code>WHERE status = 'new'</code></dt><dd>PostgreSQL partial index, 232 kB against 21 MB</dd>
      <dt>subset uniqueness</dt><dd>partial unique index; in MySQL a generated column that is <code>NULL</code> outside the subset</dd>
      <dt>case</dt><dd>MySQL <code>_ci</code> collations ignore case; PostgreSQL does not</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-05-other-types.md %}">Other types</a></h3>
    <dl>
      <dt><code>USING gin (col)</code></dt><dd><code>@&gt;</code> on <code>jsonb</code> and arrays; 55.7 ms to 7.1 ms</dd>
      <dt><code>jsonb_path_ops</code></dt><dd>smaller GIN class, containment only</dd>
      <dt><code>((col -&gt;&gt; 'k'))</code></dt><dd>B-tree on one JSON field; GIN does not serve <code>-&gt;&gt;</code> equality</dd>
      <dt><code>USING brin (col)</code></dt><dd>48 kB for 1M rows; needs <code>correlation</code> near 1</dd>
      <dt><code>USING hash (col)</code></dt><dd>equality only, small for long values</dd>
      <dt>MySQL JSON</dt><dd>multi-valued index with <code>MEMBER OF</code>, or a generated column plus index</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-06-unused-indexes.md %}">Unused indexes</a></h3>
    <dl>
      <dt><code>pg_stat_user_indexes</code></dt><dd><code>idx_scan = 0</code> and <code>last_idx_scan</code>; skip unique and primary</dd>
      <dt>duplicates</dt><dd>group <code>pg_index</code> by columns, classes, expressions, predicate</dd>
      <dt><code>sys.schema_unused_indexes</code></dt><dd>MySQL, since server start</dd>
      <dt><code>sys.schema_redundant_indexes</code></dt><dd>prefix duplicates plus <code>sql_drop_index</code></dd>
      <dt><code>ALTER INDEX i INVISIBLE</code></dt><dd>MySQL: hidden from the optimizer, still maintained; <code>VISIBLE</code> undoes it</dd>
      <dt>before dropping</dt><dd>a full business cycle, every replica</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/10-07-online-builds.md %}">Online builds</a></h3>
    <dl>
      <dt><code>CREATE INDEX CONCURRENTLY</code></dt><dd>PostgreSQL, allows writes, not in a transaction</dd>
      <dt><code>pg_stat_progress_create_index</code></dt><dd>shows the phase; <code>waiting for writers</code> means an old transaction</dd>
      <dt><code>NOT indisvalid</code></dt><dd>finds <code>INVALID</code> leftovers; <code>DROP INDEX CONCURRENTLY</code></dd>
      <dt><code>ALGORITHM=INPLACE, LOCK=NONE</code></dt><dd>MySQL online build; fails instead of locking</dd>
      <dt><code>SET lock_timeout</code></dt><dd>give up instead of queueing behind a long transaction</dd>
      <dt>replace an index</dt><dd>build the new one, check plans, then drop the old</dd>
    </dl>
  </section>
</div>
