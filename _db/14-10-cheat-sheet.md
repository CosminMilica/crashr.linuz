---
title: "Cheat sheet"
order: 10
level: backup-restore
summary: "Section 14 on one page: backup kinds, pg_dump, mysqldump, MySQL Shell and clone, base backups and WAL archiving, PITR in both engines, policy and restore tests."
topics: ["cheat sheet"]
---

## Backups & PITR on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-01-backup-kinds.md %}">Backup kinds</a></h3>
    <dl>
      <dt>logical</dt><dd>SQL or rows: one table, any version, slow restore</dd>
      <dt>physical</dt><dd>the files: whole instance, same major, fast restore</dd>
      <dt>change log</dt><dd>WAL archive or binary log: roll a copy forward to any second</dd>
      <dt>RPO</dt><dd>data you may lose; decides how often the log is shipped</dd>
      <dt>RTO</dt><dd>time you may be down; decides logical or physical</dd>
      <dt>replica</dt><dd>not a backup: a <code>DROP TABLE</code> replicates</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-02-postgresql-dumps.md %}">PostgreSQL dumps</a></h3>
    <dl>
      <dt><code>pg_dump -Fc db -f x.dump</code></dt><dd>custom archive; <code>-Fd -j N</code> for a parallel dump</dd>
      <dt><code>pg_restore -d db -j N --exit-on-error x.dump</code></dt><dd>parallel restore; stop at the first error</dd>
      <dt><code>pg_restore -l</code>, <code>-t table</code></dt><dd>list the contents, restore one table</dd>
      <dt><code>pg_dumpall --globals-only</code></dt><dd>roles and tablespaces; contains password hashes</dd>
      <dt><code>psql -v ON_ERROR_STOP=1 -f x.sql</code></dt><dd>restore a plain dump safely</dd>
      <dt><code>-j</code> with <code>-1</code></dt><dd>not allowed together</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-03-mysqldump.md %}">mysqldump</a></h3>
    <dl>
      <dt><code>--single-transaction</code></dt><dd>consistent online dump of InnoDB; no DDL meanwhile</dd>
      <dt><code>--source-data=2</code></dt><dd>binary log file and position as a comment</dd>
      <dt><code>--flush-logs</code></dt><dd>rotate the binary log at the dump</dd>
      <dt><code>--routines --events</code></dt><dd>not on by default; triggers are</dd>
      <dt><code>--no-tablespaces</code></dt><dd>when the user has no <code>PROCESS</code></dd>
      <dt>privileges</dt><dd><code>SELECT</code>, <code>SHOW VIEW</code>, <code>TRIGGER</code>, <code>EVENT</code>, <code>RELOAD</code>, <code>REPLICATION CLIENT</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-04-shell-and-clone.md %}">Shell &amp; clone</a></h3>
    <dl>
      <dt><code>util dump-schemas S --outputUrl=D</code></dt><dd>parallel, chunked, zstd; <code>dump-instance</code> adds accounts</dd>
      <dt><code>util load-dump D --threads=N</code></dt><dd>needs <code>local_infile=ON</code> on the target</dd>
      <dt><code>checksum</code></dt><dd>set on dump and load to verify the rows</dd>
      <dt><code>CLONE LOCAL DATA DIRECTORY = 'd'</code></dt><dd>copy of InnoDB data; directory must not exist</dd>
      <dt>clone limits</dt><dd>same series, InnoDB only, no binary logs, no config</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-05-base-backups.md %}">Base backups</a></h3>
    <dl>
      <dt><code>archive_mode = on</code>, <code>archive_command</code></dt><dd>exit 0 only when the file is safe; never overwrite</dd>
      <dt><code>pg_basebackup -D d --checkpoint=fast</code></dt><dd>full copy plus manifest, WAL streamed</dd>
      <dt><code>pg_verifybackup d</code></dt><dd>files against the manifest, WAL parses</dd>
      <dt><code>--incremental=old/backup_manifest</code></dt><dd>needs <code>summarize_wal = on</code></dd>
      <dt><code>pg_combinebackup a b -o out</code></dt><dd>merge the chain, oldest first</dd>
      <dt><code>pg_stat_archiver</code></dt><dd>watch <code>failed_count</code> and <code>last_archived_time</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-06-postgresql-pitr.md %}">PostgreSQL PITR</a></h3>
    <dl>
      <dt>recipe</dt><dd>restore, <code>restore_command</code>, a target, <code>recovery.signal</code>, start</dd>
      <dt><code>recovery_target_time</code></dt><dd>or <code>_name</code>, <code>_xid</code>, <code>_lsn</code>; one only</dd>
      <dt><code>recovery_target_action</code></dt><dd><code>pause</code> (default), <code>promote</code>, <code>shutdown</code></dd>
      <dt><code>pg_wal_replay_resume()</code></dt><dd>promote after a pause</dd>
      <dt><code>pg_create_restore_point('n')</code></dt><dd>a named marker before risky work</dd>
      <dt>target past the archive</dt><dd><code>FATAL: recovery ended before configured recovery target was reached</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-07-mysql-pitr.md %}">MySQL PITR</a></h3>
    <dl>
      <dt>restore first</dt><dd>load the dump, note its file and position</dd>
      <dt><code>SHOW BINLOG EVENTS IN 'f'</code></dt><dd>find the bad group; its start is the stop position</dd>
      <dt><code>mysqlbinlog --start-position=A --stop-position=B f | mysql</code></dt><dd>replay; several files in one pipe</dd>
      <dt><code>--stop-datetime</code></dt><dd>read in the local time zone of the client; prefer positions</dd>
      <dt><code>binlog_expire_logs_seconds</code></dt><dd>2592000 (30 days); copy logs off the server</dd>
      <dt>image</dt><dd><code>mysql:8.4</code> has no <code>mysqlbinlog</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-08-backup-policy.md %}">Backup policy</a></h3>
    <dl>
      <dt>3-2-1</dt><dd>3 copies, 2 storage types, 1 off-site and out of reach</dd>
      <dt><code>pg_archivecleanup -n dir file.backup</code></dt><dd>dry run of WAL cleanup</dd>
      <dt>PostgreSQL login</dt><dd><code>REPLICATION</code> plus <code>pg_read_all_data</code></dd>
      <dt>encrypt</dt><dd>before it leaves the host; decrypt and compare once</dd>
      <dt>scripts</dt><dd><code>set -euo pipefail</code>, test, checksum, alert on age</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/14-09-restore-tests.md %}">Restore tests</a></h3>
    <dl>
      <dt>rung 1</dt><dd>checksum, <code>gzip -t</code>, <code>pg_restore -l</code>, <code>pg_verifybackup</code></dd>
      <dt>rung 2</dt><dd>restore to a scratch server without errors</dd>
      <dt>rung 3</dt><dd>counts and newest timestamp make sense</dd>
      <dt>rung 4</dt><dd>application smoke test</dd>
      <dt>rung 5</dt><dd>PITR drill each quarter; record the time</dd>
    </dl>
  </section>
</div>
