---
title: "Cheat sheet"
order: 10
level: rds
summary: "RDS and Aurora on one page: instances, Multi-AZ, replicas, backups, parameters, upgrades, monitoring, access and Aurora clusters."
topics: ["cheat sheet"]
---

## RDS & Aurora on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-01-managed-database.md %}">Managed database</a></h3>
    <dl>
      <dt>you manage</dt><dd>data, schema, queries, parameters</dd>
      <dt>AWS manages</dt><dd>OS, patching, host, storage plumbing</dd>
      <dt>class</dt><dd><code>db.r8g.xlarge</code>: family, generation, size</dd>
      <dt>storage</dt><dd>gp3 default, io2 for steady IOPS, autoscaling with <code>--max-allocated-storage</code></dd>
      <dt>placement</dt><dd>DB subnet group in two AZs, <code>--no-publicly-accessible</code></dd>
      <dt>safe create</dt><dd><code>--storage-encrypted --deletion-protection</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-02-multi-az.md %}">Multi-AZ</a></h3>
    <dl>
      <dt>instance</dt><dd>sync standby, not readable, 60 to 120 s failover</dd>
      <dt>cluster</dt><dd>writer + 2 readable standbys, under 35 s, MySQL and PostgreSQL</dd>
      <dt>test</dt><dd><code>reboot-db-instance --force-failover</code></dd>
      <dt>clients</dt><dd>connect by DNS name, low TTL, retry</dd>
      <dt>not</dt><dd>a backup, a scale-out tool or a Region plan</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-03-read-replicas.md %}">Read replicas</a></h3>
    <dl>
      <dt>replication</dt><dd>asynchronous, so reads can be stale</dd>
      <dt>create</dt><dd><code>create-db-instance-read-replica</code></dd>
      <dt>watch</dt><dd><code>ReplicaLag</code>; <code>-1</code> is broken</dd>
      <dt>cross-Region</dt><dd>needs <code>--kms-key-id</code> if encrypted</dd>
      <dt>promote</dt><dd><code>promote-read-replica</code>, one way</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-04-backups.md %}">Backups</a></h3>
    <dl>
      <dt>automated</dt><dd>retention 0 to 35 days, PITR to the second</dd>
      <dt>restore</dt><dd>always creates a new instance</dd>
      <dt>snapshot</dt><dd>manual, kept until you delete it</dd>
      <dt>delete</dt><dd><code>--final-db-snapshot-identifier</code> or keep backups</dd>
      <dt>copy</dt><dd><code>copy-db-snapshot</code>, share with an account</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-05-parameter-groups.md %}">Parameter groups</a></h3>
    <dl>
      <dt>custom group</dt><dd>defaults are read-only</dd>
      <dt>dynamic</dt><dd>applies at once</dd>
      <dt>static</dt><dd><code>pending-reboot</code> until restart</dd>
      <dt>options</dt><dd>extra features for some engines</dd>
      <dt>window</dt><dd><code>describe-pending-maintenance-actions</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-06-upgrades.md %}">Upgrades</a></h3>
    <dl>
      <dt>minor</dt><dd>auto minor upgrade in the window</dd>
      <dt>major</dt><dd>manual, test first, run ANALYZE after</dd>
      <dt>old versions</dt><dd>Extended Support is paid</dd>
      <dt>blue/green</dt><dd>staging copy, then <code>switchover-blue-green-deployment</code></dd>
      <dt>limit</dt><dd>not with a managed master password</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-07-monitoring.md %}">Monitoring</a></h3>
    <dl>
      <dt>metrics</dt><dd>every minute, free; alarm on <code>FreeStorageSpace</code></dd>
      <dt>OS view</dt><dd>Enhanced Monitoring, <code>RDSOSMetrics</code></dd>
      <dt>load</dt><dd>Database Insights, average active sessions</dd>
      <dt>logs</dt><dd>export with <code>--cloudwatch-logs-export-configuration</code></dd>
      <dt>events</dt><dd><code>create-event-subscription</code> to SNS</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-08-access.md %}">Access &amp; secrets</a></h3>
    <dl>
      <dt>IAM auth</dt><dd>token 15 min, <code>rds-db:connect</code></dd>
      <dt>PostgreSQL user</dt><dd><code>GRANT rds_iam</code></dd>
      <dt>password</dt><dd><code>--manage-master-user-password</code></dd>
      <dt>pool</dt><dd>RDS Proxy for Lambda and bursts</dd>
      <dt>encryption</dt><dd>chosen at creation, key cannot change</dd>
      <dt>TLS</dt><dd><code>rds.force_ssl</code>, <code>verify-full</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _aws/15-09-aurora.md %}">Aurora</a></h3>
    <dl>
      <dt>storage</dt><dd>shared volume, 6 copies, 3 AZs</dd>
      <dt>endpoints</dt><dd>cluster = writer, reader = balanced connections</dd>
      <dt>failover</dt><dd>promotion tier 0 to 15, under a minute</dd>
      <dt>restore</dt><dd>new cluster has no instance, create one</dd>
      <dt>Serverless v2</dt><dd><code>db.serverless</code>, ACUs, pause at 0</dd>
      <dt>global</dt><dd>up to 10 secondary Regions</dd>
    </dl>
  </section>
</div>
