---
title: "Cheat sheet"
order: 9
level: configuration
summary: "Section 6 on one page: where settings live in PostgreSQL and MySQL, how to change and check them, and where the logs are."
topics: ["cheat sheet"]
---

## Configuration on one page

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 134" role="img" aria-label="The change loop for any database setting: edit the file or run SET, check it for mistakes, apply it with a reload or restart, then confirm the source and value in the catalog. An arrow returns from confirm to edit for the next change.">
    <defs><marker id="a0609-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="60" rx="8" /><text x="85" y="29">Edit</text><text x="85" y="51">file or SET</text></g>
    <g class="node node--call"><rect x="190" y="10" width="170" height="60" rx="8" /><text x="275" y="29">Check</text><text x="275" y="51">typos, errors</text></g>
    <path class="edge" d="M170 40H188" marker-end="url(#a0609-head)" />
    <g class="node node--call"><rect x="380" y="10" width="170" height="60" rx="8" /><text x="465" y="29">Apply</text><text x="465" y="51">reload / restart</text></g>
    <path class="edge" d="M360 40H378" marker-end="url(#a0609-head)" />
    <g class="node node--ok"><rect x="570" y="10" width="170" height="60" rx="8" /><text x="655" y="29">Confirm</text><text x="655" y="51">source + value</text></g>
    <path class="edge" d="M550 40H568" marker-end="url(#a0609-head)" />
    <path class="edge" d="M655 70V108H85V72" marker-end="url(#a0609-head)" />
    <text class="edge-label" x="370" y="100">next change</text>
  </svg>
  <figcaption>The loop behind every module in this section</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-01-settings-map.md %}">Settings map</a></h3>
    <dl>
      <dt>PostgreSQL ladder</dt><dd>default, <code>postgresql.conf</code>, <code>postgresql.auto.conf</code>, <code>-c</code>, role or database, session</dd>
      <dt>MySQL ladder</dt><dd>default, option files, command line, <code>mysqld-auto.cnf</code>, <code>SET GLOBAL</code>, session</dd>
      <dt>where from?</dt><dd><code>pg_settings.source</code> and <code>variables_info.VARIABLE_SOURCE</code></dd>
      <dt>replaced file</dt><dd>a mounted <code>postgresql.conf</code> drops the image's <code>listen_addresses</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-02-postgresql-conf.md %}">postgresql.conf</a></h3>
    <dl>
      <dt>find it</dt><dd><code>SHOW config_file;</code></dd>
      <dt>units</dt><dd>bare number = the parameter's unit: <code>statement_timeout = 30</code> is 30 ms</dd>
      <dt>split it</dt><dd><code>include_dir 'conf.d'</code>, files in name order</dd>
      <dt>from SQL</dt><dd><code>ALTER SYSTEM SET x = v</code>, then <code>pg_reload_conf()</code>; <code>RESET</code> undoes it</dd>
      <dt>check it</dt><dd><code>pg_file_settings</code> (<code>applied</code>, <code>error</code>), <code>postgres -C name</code></dd>
      <dt>bad value</dt><dd>reload skips it and logs; restart refuses to start</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %}">Reload or restart</a></h3>
    <dl>
      <dt>postmaster</dt><dd>restart: <code>max_connections</code>, <code>shared_buffers</code>, <code>listen_addresses</code></dd>
      <dt>sighup</dt><dd>reload: <code>SELECT pg_reload_conf();</code> or <code>pg_ctl reload</code></dd>
      <dt>pending</dt><dd><code>SELECT name FROM pg_settings WHERE pending_restart;</code></dd>
      <dt>per workload</dt><dd><code>ALTER ROLE r IN DATABASE d SET x = v</code>; role+db beats role beats database</dd>
      <dt>session</dt><dd><code>SET</code>, <code>SET LOCAL</code> (one transaction), <code>PGOPTIONS="-c x=v"</code></dd>
      <dt>permission</dt><dd><code>GRANT SET ON PARAMETER x TO r</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-04-option-files.md %}">Option files</a></h3>
    <dl>
      <dt>read order</dt><dd><code>/etc/my.cnf</code>, <code>/etc/mysql/my.cnf</code>, <code>SYSCONFDIR/my.cnf</code>, <code>$MYSQL_HOME/my.cnf</code>, extra file, <code>~/.my.cnf</code>; last wins</dd>
      <dt>groups</dt><dd><code>[mysqld]</code> server, <code>[client]</code> clients only, <code>[mysqld-8.4]</code> one series</dd>
      <dt>drop-ins</dt><dd><code>!includedir /etc/mysql/conf.d</code>; no order guarantee</dd>
      <dt>validate</dt><dd><code>mysqld --validate-config</code>, exit 0 or 1</dd>
      <dt>show order</dt><dd><code>mysqld --print-defaults</code>, <code>my_print_defaults mysqld</code></dd>
      <dt>careful</dt><dd><code>loose-</code> hides typos; world-writable files are ignored</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-05-system-variables.md %}">System variables</a></h3>
    <dl>
      <dt>temporary</dt><dd><code>SET GLOBAL x = v</code>, lost at restart</dd>
      <dt>keep</dt><dd><code>SET PERSIST x = v</code> (also writes <code>mysqld-auto.cnf</code>)</dd>
      <dt>startup-only</dt><dd><code>SET PERSIST_ONLY x = v</code>, then restart</dd>
      <dt>undo</dt><dd><code>RESET PERSIST x</code>; the running value stays until restart</dd>
      <dt>trap</dt><dd>persisted values beat option files and the command line</dd>
      <dt>look</dt><dd><code>performance_schema.persisted_variables</code>, <code>variables_info</code></dd>
      <dt>one statement</dt><dd>a <code>SET_VAR</code> hint; no <code>K/M/G</code> suffix in runtime <code>SET</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-06-postgresql-logs.md %}">PostgreSQL logs</a></h3>
    <dl>
      <dt>files</dt><dd><code>logging_collector = on</code> (restart), <code>log_directory</code>, <code>log_filename</code></dd>
      <dt>format</dt><dd><code>log_destination = 'stderr,jsonlog'</code>; <code>current_logfiles</code></dd>
      <dt>prefix</dt><dd><code>log_line_prefix = '%m [%p] %q%u@%d app=%a '</code></dd>
      <dt>on by default</dt><dd><code>log_checkpoints</code>, <code>log_lock_waits</code></dd>
      <dt>off by default</dt><dd><code>log_connections</code>, <code>log_disconnections</code>, <code>log_temp_files</code>, <code>log_min_duration_statement</code></dd>
      <dt>rotate now</dt><dd><code>SELECT pg_rotate_logfile();</code> or <code>pg_ctl logrotate</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-07-mysql-error-log.md %}">MySQL error log</a></h3>
    <dl>
      <dt>where</dt><dd><code>SELECT @@log_error;</code> (<code>stderr</code> in the official image)</dd>
      <dt>how much</dt><dd><code>log_error_verbosity</code> 1 errors, 2 + warnings (default), 3 + notes</dd>
      <dt>pipeline</dt><dd><code>log_error_services</code>: filter then sinks, JSON via <code>component_log_sink_json</code></dd>
      <dt>noise</dt><dd><code>log_error_suppression_list = 'MY-010068'</code></dd>
      <dt>with SQL</dt><dd><code>performance_schema.error_log</code>, a memory ring buffer</dd>
      <dt>rotate</dt><dd><code>mv</code> the file, then <code>FLUSH ERROR LOGS</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/06-08-starter-settings.md %}">Starter settings</a></h3>
    <dl>
      <dt>initialization</dt><dd>encoding, locale, checksums; <code>lower_case_table_names</code>, <code>innodb_page_size</code></dd>
      <dt>files</dt><dd>one drop-in file per concern: <code>conf.d/00-starter.conf</code>, <code>50-shop.cnf</code></dd>
      <dt>keep</dt><dd><code>fsync</code>, <code>synchronous_commit</code>, <code>sync_binlog = 1</code>, strict <code>sql_mode</code></dd>
      <dt>network</dt><dd>listen on a private address, never an open <code>*</code></dd>
      <dt>time</dt><dd>UTC for <code>timezone</code>, <code>log_timezone</code>, <code>default_time_zone</code></dd>
      <dt>verify</dt><dd><code>pg_file_settings</code> / <code>--validate-config</code>, then the catalog</dd>
    </dl>
  </section>
</div>
