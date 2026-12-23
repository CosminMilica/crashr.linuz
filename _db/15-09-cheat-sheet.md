---
title: "Cheat sheet"
order: 9
level: replication
summary: "Section 15 on one page: why replicate, PostgreSQL standbys, slots and synchronous commit, logical replication, the binary log, GTID replicas, semisync, workers and lag."
topics: ["cheat sheet"]
---

## Replication on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-01-why-replicate.md %}">Why replicate</a></h3>
    <dl>
      <dt>replication is not</dt><dd>a backup: a <code>DROP TABLE</code> arrives everywhere in milliseconds</dd>
      <dt>default mode</dt><dd>asynchronous: the last commits can be lost with the primary</dd>
      <dt>PostgreSQL ships</dt><dd>WAL (physical, same major) or decoded rows (logical)</dd>
      <dt>MySQL ships</dt><dd>the binary log, row events by default</dd>
      <dt>replicas scale</dt><dd>reads only; every write still runs on every copy</dd>
      <dt>stale reads</dt><dd>read-your-own-write goes to the primary</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-02-streaming-standby.md %}">Streaming standby</a></h3>
    <dl>
      <dt>role</dt><dd><code>CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD ...</code></dd>
      <dt><code>pg_hba.conf</code></dt><dd><code>host replication replicator CIDR scram-sha-256</code></dd>
      <dt>seed</dt><dd><code>pg_basebackup -h HOST -U replicator -D DIR -R -X stream -C -S name</code></dd>
      <dt>what makes it a standby</dt><dd><code>standby.signal</code> and <code>primary_conninfo</code></dd>
      <dt>check</dt><dd><code>pg_is_in_recovery()</code>, <code>pg_stat_replication</code>, <code>pg_stat_wal_receiver</code></dd>
      <dt>sized alike</dt><dd><code>max_connections</code>, <code>max_wal_senders</code> and three more: standby at least as high</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-03-slots-and-sync.md %}">Slots &amp; sync</a></h3>
    <dl>
      <dt><code>max_slot_wal_keep_size</code></dt><dd>caps WAL held by slots; default <code>-1</code> is unlimited</dd>
      <dt><code>wal_status</code></dt><dd><code>reserved</code>, <code>extended</code>, <code>unreserved</code>, <code>lost</code>: lost means rebuild</dd>
      <dt><code>synchronous_commit</code></dt><dd><code>off</code>, <code>local</code>, <code>remote_write</code>, <code>on</code>, <code>remote_apply</code></dd>
      <dt><code>synchronous_standby_names</code></dt><dd><code>'ANY 1 (a, b)'</code> or <code>'FIRST 1 (a, b)'</code>; empty means async</dd>
      <dt>standby gone</dt><dd>writes hang on <code>SyncRep</code>; one sync standby is a single point of failure</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-04-logical-replication.md %}">Logical replication</a></h3>
    <dl>
      <dt>publisher</dt><dd><code>wal_level = logical</code>, <code>CREATE PUBLICATION p FOR TABLE ...</code></dd>
      <dt>subscriber</dt><dd>tables first (<code>pg_dump --schema-only</code>), then <code>CREATE SUBSCRIPTION s CONNECTION ... PUBLICATION p</code></dd>
      <dt>not copied</dt><dd>DDL, large objects, sequences unless published (19)</dd>
      <dt>keys</dt><dd>primary key or <code>REPLICA IDENTITY</code>, or updates fail</dd>
      <dt>new table</dt><dd><code>GRANT SELECT</code> to the role, then <code>REFRESH PUBLICATION</code></dd>
      <dt>conflict</dt><dd>apply worker stops; fix the row; slot holds WAL meanwhile</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-05-binary-log.md %}">Binary log</a></h3>
    <dl>
      <dt><code>SHOW BINARY LOG STATUS</code></dt><dd>current file and position</dd>
      <dt><code>SHOW BINLOG EVENTS IN 'f' FROM n</code></dt><dd>events: <code>Gtid</code>, <code>Table_map</code>, <code>Update_rows</code>, <code>Xid</code></dd>
      <dt><code>binlog_format</code></dt><dd><code>ROW</code> default; <code>STATEMENT</code> raises warning 1592 for unsafe SQL</dd>
      <dt><code>server_id</code></dt><dd>unique per server</dd>
      <dt>account</dt><dd><code>GRANT REPLICATION SLAVE</code> only</dd>
      <dt>retention</dt><dd><code>binlog_expire_logs_seconds</code>, 30 days; longer than any outage</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-06-gtid-replicas.md %}">GTID replicas</a></h3>
    <dl>
      <dt>settings</dt><dd><code>gtid_mode=ON</code>, <code>enforce_gtid_consistency=ON</code></dd>
      <dt>seed</dt><dd><code>mysqldump --single-transaction --databases shop</code>; <code>RESET BINARY LOGS AND GTIDS</code> on a new replica first</dd>
      <dt>start</dt><dd><code>CHANGE REPLICATION SOURCE TO SOURCE_HOST=..., SOURCE_AUTO_POSITION=1, SOURCE_SSL=1</code>, <code>START REPLICA</code></dd>
      <dt>error 2061</dt><dd>caching_sha2 needs TLS or <code>GET_SOURCE_PUBLIC_KEY=1</code></dd>
      <dt><code>super_read_only</code></dt><dd><code>read_only</code> does not stop <code>SUPER</code>; compare sets with <code>GTID_SUBTRACT</code></dd>
      <dt>error 1236</dt><dd>source purged what the replica needs: provision again</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-07-semisync-and-workers.md %}">Semisync &amp; workers</a></h3>
    <dl>
      <dt>install</dt><dd><code>rpl_semi_sync_source</code> and <code>rpl_semi_sync_replica</code>, enable, restart the I/O thread</dd>
      <dt>waits for</dt><dd>receipt by one replica, not apply</dd>
      <dt>timeout</dt><dd><code>rpl_semi_sync_source_timeout</code> 10000 ms, then silent async</dd>
      <dt>watch</dt><dd><code>Rpl_semi_sync_source_status</code> and <code>_clients</code></dd>
      <dt>workers</dt><dd><code>replica_parallel_workers</code> 4, <code>LOGICAL_CLOCK</code>, commit order kept</dd>
      <dt>PostgreSQL</dt><dd>physical replay is single-threaded</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/15-08-replica-lag.md %}">Replica lag</a></h3>
    <dl>
      <dt>PostgreSQL</dt><dd><code>replay_lag</code>, <code>pg_wal_lsn_diff(sent_lsn, replay_lsn)</code></dd>
      <dt>MySQL</dt><dd><code>Seconds_Behind_Source</code> (<code>NULL</code> if SQL stopped), GTID set difference</dd>
      <dt>both</dt><dd>a heartbeat row, written every second</dd>
      <dt>standby conflicts</dt><dd><code>max_standby_streaming_delay</code> 30 s, <code>hot_standby_feedback</code> bloats the primary</dd>
      <dt>delayed copy</dt><dd><code>recovery_min_apply_delay</code>, <code>SOURCE_DELAY</code></dd>
      <dt>failed apply</dt><dd>fix the cause, <code>START REPLICA SQL_THREAD</code>; skip only with an empty GTID transaction</dd>
    </dl>
  </section>
</div>
