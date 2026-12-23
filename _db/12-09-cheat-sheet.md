---
title: "Cheat sheet"
order: 9
level: monitoring
summary: "Section 12 on one page: the signals to watch, PostgreSQL statistics views and pg_stat_statements, the MySQL Performance Schema and status variables, slow logs, exporters and alerts."
topics: ["cheat sheet"]
---

## Monitoring on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-01-what-to-watch.md %}">What to watch</a></h3>
    <dl>
      <dt>signals</dt><dd>connections, throughput, latency, cache hits, locks, old transactions, disk, replication lag</dd>
      <dt>counters</dt><dd>read twice, divide the difference by the seconds; <code>rate()</code> in Prometheus</dd>
      <dt>connections</dt><dd><code>pg_stat_activity</code> with <code>backend_type = 'client backend'</code>; <code>Threads_connected</code></dd>
      <dt>PostgreSQL TPS</dt><dd><code>xact_commit + xact_rollback</code> in <code>pg_stat_database</code>, <code>\gset</code> and <code>pg_sleep</code></dd>
      <dt>MySQL throughput</dt><dd><code>Questions</code> from <code>performance_schema.global_status</code></dd>
      <dt>oldest transaction</dt><dd><code>xact_start</code> / <code>information_schema.innodb_trx</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-02-statistics-views.md %}">Statistics views</a></h3>
    <dl>
      <dt>lifetime</dt><dd>in shared memory, flushed about each second, kept after a clean stop, zero after a crash</dd>
      <dt>cached</dt><dd>one transaction sees one value; <code>pg_stat_clear_snapshot()</code> refreshes</dd>
      <dt><code>pg_stat_activity</code></dt><dd>state, <code>wait_event</code>, <code>xact_start</code>, last <code>query</code></dd>
      <dt><code>pg_stat_user_tables</code></dt><dd><code>seq_tup_read</code> finds scans, <code>n_dead_tup</code> finds bloat</dd>
      <dt>cluster views</dt><dd><code>pg_stat_io</code>, <code>pg_stat_checkpointer</code>, <code>pg_stat_wal</code>, <code>pg_stat_lock</code> (new in 19)</dd>
      <dt>progress</dt><dd><code>pg_stat_progress_create_index</code>, <code>_vacuum</code>, <code>_copy</code>, <code>_repack</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-03-statements.md %}">Statements</a></h3>
    <dl>
      <dt>enable</dt><dd><code>shared_preload_libraries = 'pg_stat_statements'</code>, restart, <code>CREATE EXTENSION</code></dd>
      <dt>top by time</dt><dd><code>ORDER BY total_exec_time DESC</code>: time is calls times mean</dd>
      <dt>other sorts</dt><dd><code>calls</code> chatty, <code>temp_blks_written</code> spills, <code>wal_bytes</code> writers</dd>
      <dt>identity</dt><dd>constants become <code>$1</code>; <code>queryid</code> is unstable across major versions</dd>
      <dt>limits</dt><dd><code>pg_stat_statements.max</code> 5000; watch <code>dealloc</code></dd>
      <dt>reset</dt><dd><code>pg_stat_statements_reset()</code> before and after a fix</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-04-performance-schema.md %}">Performance Schema</a></h3>
    <dl>
      <dt>always on</dt><dd><code>performance_schema</code> is read only at runtime and empty after a restart</dd>
      <dt>digests</dt><dd><code>events_statements_summary_by_digest</code>; times in picoseconds</dd>
      <dt>first view</dt><dd><code>sys.statement_analysis</code>; <code>*</code> in <code>full_scan</code> means no index</dd>
      <dt>tables</dt><dd><code>sys.schema_table_statistics</code>, <code>sys.schema_tables_with_full_table_scans</code></dd>
      <dt><code>x$</code> views</dt><dd>raw numbers for scripts; plain views are formatted for people</dd>
      <dt>reset</dt><dd><code>TRUNCATE TABLE</code> on a summary table</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-05-live-status.md %}">Live status</a></h3>
    <dl>
      <dt>who runs what</dt><dd><code>SHOW FULL PROCESSLIST</code> (needs <code>PROCESS</code>), <code>sys.session</code></dd>
      <dt>load</dt><dd><code>Threads_running</code>; capacity <code>Threads_connected</code>; peak <code>Max_used_connections</code></dd>
      <dt>errors</dt><dd><code>Aborted_connects</code>, <code>Aborted_clients</code>, <code>Connection_errors_max_connections</code></dd>
      <dt>locks</dt><dd><code>Innodb_row_lock_waits</code>, <code>Innodb_row_lock_time</code> (ms)</dd>
      <dt>engine report</dt><dd><code>SHOW ENGINE INNODB STATUS</code>: history list length, hit rate, row operations</dd>
      <dt>as a table</dt><dd><code>information_schema.innodb_metrics</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-06-slow-queries.md %}">Slow queries</a></h3>
    <dl>
      <dt>PostgreSQL</dt><dd><code>log_min_duration_statement = 500ms</code>; <code>-1</code> off, <code>0</code> all</dd>
      <dt>sampling</dt><dd><code>log_min_duration_sample</code> with <code>log_statement_sample_rate</code></dd>
      <dt>spills</dt><dd><code>log_temp_files = 0</code> logs every temporary file</dd>
      <dt>MySQL</dt><dd><code>slow_query_log = ON</code>, <code>long_query_time = 0.5</code>, <code>log_slow_extra = ON</code></dd>
      <dt>filters</dt><dd><code>min_examined_row_limit</code>, <code>log_queries_not_using_indexes</code> with a throttle</dd>
      <dt>summarise</dt><dd>awk on the PostgreSQL log; <code>mysqldumpslow -s t -t 5</code>; SQL on <code>mysql.slow_log</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-07-exporters.md %}">Exporters</a></h3>
    <dl>
      <dt>PostgreSQL user</dt><dd><code>LOGIN</code>, <code>CONNECTION LIMIT 3</code>, <code>GRANT pg_monitor</code></dd>
      <dt>MySQL user</dt><dd><code>PROCESS, REPLICATION CLIENT, SELECT ON *.*</code>, <code>MAX_USER_CONNECTIONS 3</code></dd>
      <dt>ports</dt><dd><code>postgres_exporter</code> 9187, <code>mysqld_exporter</code> 9104, path <code>/metrics</code></dd>
      <dt>secrets</dt><dd>files or environment (<code>--datasource.pass-file</code>, <code>.my.cnf</code>), never flags</dd>
      <dt>expensive</dt><dd><code>stat_statements</code> in its own job with <code>collect[]</code> and a longer interval</dd>
      <dt>check names</dt><dd><code>curl -s host:9187/metrics</code> before you write a rule</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/12-08-alerts.md %}">Alerts</a></h3>
    <dl>
      <dt>page</dt><dd>down, exporter down, connections above 85 percent, disk fills in hours, replication, xid age</dd>
      <dt>ticket</dt><dd>long or idle transactions, deadlocks, cache drop, dead tuples, purge lag, slots</dd>
      <dt>always <code>for:</code></dt><dd>2 minutes for down, 5 for connections, 15 for ratios</dd>
      <dt>blind</dt><dd><code>up == 0</code> is separate from <code>pg_up == 0</code></dd>
      <dt>tune</dt><dd>four weeks of graphs, then count the pages that needed no action</dd>
    </dl>
  </section>
</div>
