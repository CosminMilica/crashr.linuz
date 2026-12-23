---
title: "Cheat sheet"
order: 8
level: high-availability
summary: "Section 16 on one page: availability targets, PostgreSQL promotion, timelines and pg_rewind, routing, Group Replication, InnoDB Cluster and the failover drill."
topics: ["cheat sheet"]
---

## High availability on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-01-availability.md %}">Availability</a></h3>
    <dl>
      <dt>99.9% / 99.99% / 99.999%</dt><dd>about 8.8 hours / 53 minutes / 5 minutes of downtime a year</dd>
      <dt>RTO</dt><dd>how long you may be down</dd>
      <dt>RPO</dt><dd>how much committed data you may lose; above zero with asynchronous replication</dd>
      <dt>switchover</dt><dd>planned, old primary stopped cleanly, no loss</dd>
      <dt>failover</dt><dd>reaction to a dead primary, last commits may be lost</dd>
      <dt>voters</dt><dd>2f + 1 tolerate f failures; use three or five, never two</dd>
      <dt>not a backup</dt><dd>a standby copies a <code>DROP TABLE</code> at once</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-02-promotion.md %}">Promotion</a></h3>
    <dl>
      <dt><code>pg_ctl -D $PGDATA promote -w</code></dt><dd>promote a standby, no restart</dd>
      <dt><code>SELECT pg_promote();</code></dt><dd>the same from SQL; <code>wait</code> true, <code>wait_seconds</code> 60</dd>
      <dt>switchover order</dt><dd>stop writes, <code>pg_ctl stop -m fast</code>, check replay LSN, promote</dd>
      <dt><code>pg_last_wal_receive_lsn()</code></dt><dd>on failover promote the standby with the highest value</dd>
      <dt>timeline</dt><dd>new number after each promotion; fork point in <code>pg_wal/*.history</code></dd>
      <dt>repoint a standby</dt><dd>new <code>primary_conninfo</code>, slot on the new primary, <code>pg_reload_conf()</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-03-rewind.md %}">Rewind</a></h3>
    <dl>
      <dt>split brain</dt><dd>two primaries on different timelines; fence the old one first</dd>
      <dt><code>pg_rewind -D $PGDATA --source-server=... -R -P -n</code></dt><dd>dry run; drop <code>-n</code> to rewind</dd>
      <dt>needs</dt><dd>checksums or <code>wal_log_hints</code>, <code>full_page_writes</code>, target cleanly stopped</dd>
      <dt>error without it</dt><dd><code>new timeline 3 forked off current database system timeline 2</code></dd>
      <dt>after rewind</dt><dd>check <code>primary_slot_name</code> and <code>primary_conninfo</code>, copied from the source</dd>
      <dt>if it fails</dt><dd>take a new <code>pg_basebackup</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-04-routing-and-managers.md %}">Routing and managers</a></h3>
    <dl>
      <dt><code>host=a,b,c target_session_attrs=read-write</code></dt><dd>libpq picks the first host that accepts writes</dd>
      <dt>other values</dt><dd><code>any</code>, <code>read-only</code>, <code>primary</code>, <code>standby</code>, <code>prefer-standby</code></dd>
      <dt><code>load_balance_hosts=random</code></dt><dd>shuffle the host list</dd>
      <dt>checked when</dt><dd>only at connect time; old connections must be dropped</dd>
      <dt>Patroni</dt><dd>agent per server plus etcd, Consul or ZooKeeper on 3 or 5 nodes</dd>
      <dt><code>maximum_lag_on_failover</code></dt><dd>bytes a standby may lag and still be promoted</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-05-group-replication.md %}">Group Replication</a></h3>
    <dl>
      <dt>members</dt><dd>3 tolerate 1 failure, 5 tolerate 2</dd>
      <dt>single-primary</dt><dd>secondaries have <code>super_read_only=ON</code>, error 1290 on write</dd>
      <dt>bootstrap</dt><dd>once: <code>group_replication_bootstrap_group=ON</code>, <code>START GROUP_REPLICATION</code>, set it OFF</dd>
      <dt>failure detection</dt><dd>5 s to <code>UNREACHABLE</code>, then <code>group_replication_member_expel_timeout</code> (5)</dd>
      <dt><code>group_replication_set_as_primary(uuid, 60)</code></dt><dd>planned primary change</dd>
      <dt>no quorum</dt><dd>writes block; <code>group_replication_force_members</code> only as last resort</dd>
      <dt>look at</dt><dd><code>performance_schema.replication_group_members</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-06-innodb-cluster.md %}">InnoDB Cluster</a></h3>
    <dl>
      <dt><code>dba.configureInstance()</code></dt><dd>prepare a server and create the cluster admin</dd>
      <dt><code>dba.createCluster('name')</code></dt><dd>start the cluster on the first member</dd>
      <dt><code>cluster.addInstance(uri)</code></dt><dd><code>recoveryMethod</code> clone, incremental or auto</dd>
      <dt><code>cluster.status()</code></dt><dd><code>OK</code>, <code>OK_NO_TOLERANCE_PARTIAL</code>, <code>NO_QUORUM</code></dd>
      <dt><code>cluster.setPrimaryInstance(uri)</code></dt><dd>planned switchover</dd>
      <dt>recovery</dt><dd><code>rejoinInstance</code>, <code>rescan</code>, <code>forceQuorumUsingPartitionOf</code>, <code>rebootClusterFromCompleteOutage</code></dd>
      <dt>Router</dt><dd><code>mysqlrouter --bootstrap</code>; ports 6446 read-write and 6447 read-only by default</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/16-07-drills.md %}">Drills</a></h3>
    <dl>
      <dt>numbers</dt><dd>detect time, writable-primary time, rows lost, client recovery time</dd>
      <dt>faults</dt><dd>clean stop, hard stop, frozen, network cut, one down, two down, all down</dd>
      <dt>afterwards</dt><dd>rewind or rejoin, status <code>OK</code>, no inactive slot, pools normal</dd>
      <dt>alerts</dt><dd>voters below majority, <code>UNREACHABLE</code>, lag, two primaries</dd>
      <dt>ReplicaSet</dt><dd>no automatic failover; <code>forcePrimaryInstance()</code> by hand</dd>
      <dt>managed</dt><dd>RDS Multi-AZ and Aurora do the mechanics; you drill the reconnect</dd>
    </dl>
  </section>
</div>
