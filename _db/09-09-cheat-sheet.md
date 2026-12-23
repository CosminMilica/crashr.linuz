---
title: "Cheat sheet"
order: 9
level: maintenance
summary: "Section 9 on one page: dead rows, autovacuum, rewrites, statistics, wraparound, reindexing, purge lag and disk space for PostgreSQL and MySQL."
topics: ["cheat sheet"]
---

## Maintenance on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-01-dead-rows.md %}">Dead rows</a></h3>
    <dl>
      <dt>plain cleanup</dt><dd>makes space reusable inside the file; the file does not shrink</dd>
      <dt><code>n_dead_tup</code></dt><dd><code>pg_stat_user_tables</code>: cheap bloat signal; alert on a high dead percentage</dd>
      <dt><code>pgstattuple('t')</code></dt><dd>dead and free percent; reads every page, off-peak</dd>
      <dt><code>pgstattuple_approx</code></dt><dd>quicker estimate using the visibility map</dd>
      <dt><code>innodb_tablespaces</code></dt><dd><code>file_size</code> of <code>schema/table</code>; the real size of the <code>.ibd</code></dd>
      <dt><code>information_schema_stats_expiry</code></dt><dd>86400 s cache; set <code>0</code> in the session to compare numbers</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-02-autovacuum.md %}">Autovacuum</a></h3>
    <dl>
      <dt>vacuum when</dt><dd>dead rows &gt; <code>50 + 0.2 * reltuples</code></dd>
      <dt>analyze when</dt><dd>changed rows &gt; <code>50 + 0.1 * reltuples</code></dd>
      <dt><code>ALTER TABLE t SET (autovacuum_vacuum_scale_factor = 0.02)</code></dt><dd>per-table override for big or hot tables</dd>
      <dt><code>pg_stat_autovacuum_scores</code></dt><dd>19: score above 1 means due; <code>do_vacuum</code>, <code>do_analyze</code></dd>
      <dt>throttle</dt><dd>cost limit 200, delay 2 ms; raise <code>autovacuum_vacuum_cost_limit</code> to go faster</dd>
      <dt><code>log_autovacuum_min_duration</code></dt><dd>10 min default; <code>0</code> logs every run</dd>
      <dt>never</dt><dd>switch autovacuum off</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-03-rewrites.md %}">Rewrites</a></h3>
    <dl>
      <dt><code>REPACK t</code></dt><dd>19: new compact copy, <code>ACCESS EXCLUSIVE</code> for the whole run</dd>
      <dt><code>REPACK (CONCURRENTLY) t</code></dt><dd>lock only at the swap; needs a primary key; not for partitioned tables</dd>
      <dt><code>VACUUM FULL</code></dt><dd>deprecated in 19, same as <code>REPACK</code></dd>
      <dt>disk needed</dt><dd>a second copy of the table and its indexes</dd>
      <dt><code>OPTIMIZE TABLE t</code></dt><dd>InnoDB online rebuild; the "doing recreate + analyze" note is normal</dd>
      <dt>instead</dt><dd><code>TRUNCATE</code>, or drop old partitions</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-04-statistics.md %}">Statistics</a></h3>
    <dl>
      <dt><code>ANALYZE t</code></dt><dd>PostgreSQL: samples 30000 rows at the default target of 100; read-level lock</dd>
      <dt>run by hand after</dt><dd>bulk loads, and on partitioned parents (autovacuum skips them)</dd>
      <dt><code>ALTER TABLE t ALTER COLUMN c SET STATISTICS 500</code></dt><dd>bigger sample for one hard column</dd>
      <dt><code>ANALYZE TABLE t</code></dt><dd>MySQL: refreshes persistent statistics; logged to the binlog</dd>
      <dt><code>innodb_stats_auto_recalc</code></dt><dd>on: recalculated when about 10% changed</dd>
      <dt><code>UPDATE HISTOGRAM ON c</code></dt><dd>MySQL histogram for unindexed columns; refresh by hand</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-05-wraparound.md %}">Wraparound</a></h3>
    <dl>
      <dt><code>age(datfrozenxid)</code></dt><dd>per database; graph it, forced vacuums start at 200 million</dd>
      <dt><code>age(relfrozenxid)</code></dt><dd>per table; find the oldest</dd>
      <dt><code>vacuum_freeze_min_age</code> / <code>_table_age</code></dt><dd>50 million / 150 million</dd>
      <dt><code>vacuum_failsafe_age</code></dt><dd>1.6 billion: vacuum drops throttling and index cleanup</dd>
      <dt>stall</dt><dd>warnings at 100 million left, writes refused at 3 million left</dd>
      <dt>fix</dt><dd>end prepared transactions, old sessions, stale slots; then plain <code>VACUUM</code></dd>
      <dt><code>vacuumdb --min-xid-age=N</code></dt><dd>scheduled freeze for big cold tables</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-06-reindexing.md %}">Reindexing</a></h3>
    <dl>
      <dt><code>pgstatindex('i')</code></dt><dd><code>avg_leaf_density</code> near 90 is healthy; low means bloat</dd>
      <dt><code>REINDEX INDEX CONCURRENTLY i</code></dt><dd>rebuild without blocking writes</dd>
      <dt><code>indisvalid = false</code></dt><dd>failed build leftover (<code>_ccnew</code>); drop it</dd>
      <dt><code>bt_index_check(i)</code></dt><dd>amcheck, routine; <code>bt_index_parent_check</code> blocks writes</dd>
      <dt><code>pg_amcheck -d db</code></dt><dd>check all tables and B-tree indexes</dd>
      <dt><code>CHECK TABLE t</code></dt><dd>MySQL: a corrupt InnoDB page stops the server; run on a replica</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-07-purge-lag.md %}">Purge lag</a></h3>
    <dl>
      <dt><code>trx_rseg_history_len</code></dt><dd>history list length; a rising trend is the alert</dd>
      <dt>counts</dt><dd>undo logs (about transactions), not rows</dd>
      <dt><code>innodb_purge_threads</code></dt><dd>1 by default; 4 above 16 CPUs</dd>
      <dt><code>innodb_max_purge_lag</code></dt><dd>0 by default; set it with <code>innodb_max_purge_lag_delay</code></dd>
      <dt><code>innodb_max_undo_log_size</code></dt><dd>1 GiB; bigger undo tablespaces are cut back to 16 MB</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/09-08-disk-space.md %}">Disk space</a></h3>
    <dl>
      <dt><code>pg_total_relation_size</code></dt><dd>table, indexes and TOAST together</dd>
      <dt>WAL held</dt><dd><code>pg_replication_slots</code>, <code>pg_stat_archiver</code>; cap with <code>max_slot_wal_keep_size</code></dd>
      <dt><code>log_temp_files = 0</code></dt><dd>logs every temp file; <code>temp_file_limit</code> bounds them</dd>
      <dt><code>binlog_expire_logs_seconds</code></dt><dd>30 days; keep it above the worst replica lag</dd>
      <dt><code>PURGE BINARY LOGS TO 'f'</code></dt><dd>safe removal; check each replica first</dd>
      <dt>never</dt><dd>delete <code>pg_wal</code> or binlog files by hand</dd>
    </dl>
  </section>
</div>
