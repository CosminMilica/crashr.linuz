---
title: "Cheat sheet"
order: 8
level: upgrades-and-migrations
summary: "Section 17 on one page: upgrade methods, pg_upgrade, the MySQL checker and in-place steps, lock-safe DDL and the expand and contract routine."
topics: ["cheat sheet"]
---

## Upgrades and migrations on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-01-upgrade-plan.md %}">Plan</a></h3>
    <dl>
      <dt>minor</dt><dd>swap binaries, restart; fixes only</dd>
      <dt>major, in place</dt><dd><code>pg_upgrade</code>, or new MySQL binaries on the same data: minutes</dd>
      <dt>major, logical</dt><dd>dump and load: time of the copy</dd>
      <dt>major, replication</dt><dd>new server follows the old: seconds</dd>
      <dt>MySQL paths</dt><dd>8.0 to 8.4 yes; never skip an LTS; no downgrade in 8.4</dd>
      <dt>always</dt><dd>backup, rehearse on a restored copy, write the rollback point</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-02-pg-upgrade.md %}">pg_upgrade</a></h3>
    <dl>
      <dt><code>pg_upgrade --check</code></dt><dd>dry run, safe with the old server running</dd>
      <dt><code>-b -B -d -D</code></dt><dd>old bin, new bin, old data, new data</dd>
      <dt><code>--link</code></dt><dd>seconds; old cluster lost once new one starts</dd>
      <dt><code>--clone</code> / <code>--copy</code></dt><dd>old cluster kept (clone needs reflinks)</dd>
      <dt><code>--swap</code></dt><dd>fastest with many relations; destroys the old one</dd>
      <dt>afterwards</dt><dd><code>vacuumdb --all --analyze-in-stages --missing-stats-only</code>, then <code>--analyze-only</code></dd>
      <dt><code>reg*</code> columns</dt><dd>block the upgrade: drop them first</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-03-logical-cutover.md %}">Logical cutover</a></h3>
    <dl>
      <dt><code>pg_dumpall --globals-only</code></dt><dd>roles and tablespaces</dd>
      <dt><code>pg_dump -Fd -j N</code></dt><dd>parallel dump, with the new version's tool</dd>
      <dt><code>CREATE PUBLICATION p FOR ALL TABLES</code></dt><dd>on the old server, needs <code>wal_level = logical</code></dd>
      <dt><code>pg_dump --schema-only</code></dt><dd>load the schema before subscribing</dd>
      <dt><code>pg_stat_subscription</code></dt><dd>compare <code>received_lsn</code> with the source LSN</dd>
      <dt><code>setval(...)</code></dt><dd>sequences are not copied: set them at cutover</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-04-mysql-in-place.md %}">MySQL in place</a></h3>
    <dl>
      <dt><code>util.checkForServerUpgrade()</code></dt><dd>MySQL Shell checker, target <code>8.4</code>; fix every error</dd>
      <dt><code>SET GLOBAL innodb_fast_shutdown = 0</code></dt><dd>slow stop before the swap (0 or 1, not 2)</dd>
      <dt>first start</dt><dd>data dictionary upgrade, then server upgrade, in the error log</dd>
      <dt>removed setting</dt><dd>server aborts after the upgrade: backup is the only way back</dd>
      <dt>error 1524</dt><dd><code>mysql_native_password</code> not loaded: <code>ALTER USER ... IDENTIFIED WITH caching_sha2_password</code></dd>
      <dt>replicas</dt><dd>upgrade replicas first, then switch over</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-05-waiting-safely.md %}">Waiting safely</a></h3>
    <dl>
      <dt><code>PGOPTIONS="-c lock_timeout=2s"</code></dt><dd>migration session gives up after 2 s</dd>
      <dt><code>SET SESSION lock_wait_timeout = 2</code></dt><dd>MySQL: default is one year</dd>
      <dt>retry loop</dt><dd>a few attempts, then alert; never wait unbounded</dd>
      <dt><code>ALGORITHM=INSTANT</code></dt><dd>metadata only (MySQL, up to 64 row versions)</dd>
      <dt><code>INPLACE, LOCK=NONE</code></dt><dd>rebuild with writes allowed</dd>
      <dt>PG volatile default</dt><dd>rewrites the table: avoid</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-06-constraints.md %}">Constraints online</a></h3>
    <dl>
      <dt><code>ADD CONSTRAINT ... NOT VALID</code></dt><dd>no scan, new rows checked</dd>
      <dt><code>VALIDATE CONSTRAINT</code></dt><dd>scan under <code>SHARE UPDATE EXCLUSIVE</code></dd>
      <dt><code>ADD CONSTRAINT n NOT NULL col NOT VALID</code></dt><dd>PostgreSQL 18 and later</dd>
      <dt>plain <code>ADD CHECK</code></dt><dd><code>ACCESS EXCLUSIVE</code> during the scan</dd>
      <dt>MySQL <code>ALTER CHECK ... ENFORCED</code></dt><dd>table copy: pick a quiet time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/17-07-expand-and-contract.md %}">Expand and contract</a></h3>
    <dl>
      <dt>1 expand</dt><dd>add nullable column, no default</dd>
      <dt>2 migrate</dt><dd>app writes both; backfill 100,000 rows per commit</dd>
      <dt>3 switch</dt><dd>add <code>NOT NULL</code>, read the new column</dd>
      <dt>4 contract</dt><dd>drop the old column weeks later: irreversible</dd>
      <dt>tools</dt><dd>Flyway, Liquibase or framework migrations; review each file</dd>
      <dt>rollback</dt><dd>write it per step; prefer rolling forward</dd>
    </dl>
  </section>
</div>
