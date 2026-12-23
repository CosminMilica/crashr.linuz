---
title: "Cheat sheet"
order: 9
level: transactions
summary: "Section 4 on one page: transaction commands, isolation levels, row and table locks, deadlocks, the lock-wait queries, every timeout and the long-transaction checks."
topics: ["cheat sheet"]
---

## Transactions & locking on one page

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 104" role="img" aria-label="Incident path for a blocked query in four steps: see the wait, find the blocker, decide cancel or terminate, then add timeouts so it cannot repeat.">
    <defs><marker id="a0409-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="20" width="150" height="50" rx="8" /><text x="75" y="42">see the wait</text><text x="75" y="60">Lock / MDL</text></g>
    <g class="node node--proc"><rect x="190" y="20" width="150" height="50" rx="8" /><text x="265" y="42">find blocker</text><text x="265" y="60">blocking_pids</text></g>
    <g class="node node--proc"><rect x="380" y="20" width="150" height="50" rx="8" /><text x="455" y="42">cancel or</text><text x="455" y="60">terminate</text></g>
    <g class="node node--ok"><rect x="570" y="20" width="150" height="50" rx="8" /><text x="645" y="42">set timeouts</text><text x="645" y="60">per role</text></g>
    <path class="edge" d="M150 45H190" marker-end="url(#a0409-arrow)" />
    <path class="edge" d="M340 45H380" marker-end="url(#a0409-arrow)" />
    <path class="edge" d="M530 45H570" marker-end="url(#a0409-arrow)" />
  </svg>
  <figcaption>The path of every lock incident: find the holder, end it if needed, then limit waiting for good</figcaption>
</figure>

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-01-transactions.md %}">Transactions</a></h3>
    <dl>
      <dt>block</dt><dd><code>BEGIN</code> / <code>START TRANSACTION</code>, then <code>COMMIT</code> or <code>ROLLBACK</code></dd>
      <dt>autocommit</dt><dd>on by default: a lone statement is its own transaction</dd>
      <dt>error inside</dt><dd>PostgreSQL aborts the block; MySQL fails only that statement</dd>
      <dt>savepoint</dt><dd><code>SAVEPOINT s</code>, <code>ROLLBACK TO SAVEPOINT s</code></dd>
      <dt>DDL</dt><dd>rolls back in PostgreSQL; commits at once in MySQL</dd>
      <dt>ids</dt><dd>sequence and <code>AUTO_INCREMENT</code> values are never rolled back</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-02-snapshots.md %}">Snapshots</a></h3>
    <dl>
      <dt>MVCC</dt><dd>plain reads never wait for writers, writers never wait for readers</dd>
      <dt>PostgreSQL</dt><dd>new row version per <code>UPDATE</code>; <code>VACUUM</code> removes dead ones</dd>
      <dt>InnoDB</dt><dd>row changed in place; old version rebuilt from undo; purge cleans</dd>
      <dt>see versions</dt><dd><code>SELECT xmin, xmax, ctid ...</code> in PostgreSQL</dd>
      <dt>writes and <code>FOR UPDATE</code></dt><dd>use the newest row, not your snapshot</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-03-isolation-levels.md %}">Isolation levels</a></h3>
    <dl>
      <dt>defaults</dt><dd>PostgreSQL Read Committed, InnoDB Repeatable Read</dd>
      <dt>Read Committed</dt><dd>new snapshot per statement</dd>
      <dt>Repeatable Read</dt><dd>one snapshot per transaction</dd>
      <dt>PostgreSQL RR conflict</dt><dd><code>could not serialize access due to concurrent update</code></dd>
      <dt>Serializable</dt><dd>PostgreSQL <code>40001</code>; InnoDB deadlock 1213</dd>
      <dt>set it</dt><dd><code>BEGIN ISOLATION LEVEL ...</code> / <code>SET TRANSACTION ISOLATION LEVEL ...</code></dd>
      <dt>retry</dt><dd><code>40001</code>, <code>40P01</code>, 1213, 1205: redo the whole transaction</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-04-row-locks.md %}">Row locks</a></h3>
    <dl>
      <dt>held until</dt><dd>the end of the transaction, not the statement</dd>
      <dt>read, then write</dt><dd><code>FOR UPDATE</code> or <code>SET x = x + 1</code></dd>
      <dt><code>NOWAIT</code></dt><dd>fail now: PostgreSQL <code>could not obtain lock on row</code>, MySQL 3572</dd>
      <dt><code>SKIP LOCKED</code></dt><dd>job queues: each worker takes different rows</dd>
      <dt>InnoDB gaps</dt><dd>next-key and gap locks at Repeatable Read; none at Read Committed</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-05-table-locks.md %}">Table locks</a></h3>
    <dl>
      <dt>blocks <code>SELECT</code></dt><dd>only <code>ACCESS EXCLUSIVE</code>: <code>ALTER TABLE</code>, <code>TRUNCATE</code>, <code>VACUUM FULL</code></dd>
      <dt><code>CREATE INDEX</code></dt><dd>blocks writes; <code>CONCURRENTLY</code> does not</dd>
      <dt>queue effect</dt><dd>a waiting <code>ALTER</code> blocks all later queries</dd>
      <dt>MySQL</dt><dd>metadata lock until the transaction ends; <code>Waiting for table metadata lock</code></dd>
      <dt>app locks</dt><dd><code>pg_advisory_xact_lock(n)</code>, <code>GET_LOCK('name', 0)</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-06-deadlocks.md %}">Deadlocks</a></h3>
    <dl>
      <dt>PostgreSQL</dt><dd><code>deadlock detected</code> after <code>deadlock_timeout</code> (1 s); statements in the server log</dd>
      <dt>InnoDB</dt><dd>error 1213 at once; <code>SHOW ENGINE INNODB STATUS</code> shows the last</dd>
      <dt>log all</dt><dd><code>SET GLOBAL innodb_print_all_deadlocks = ON</code></dd>
      <dt>prevent</dt><dd>same lock order everywhere, short transactions, indexed <code>WHERE</code></dd>
      <dt>count</dt><dd><code>pg_stat_database.deadlocks</code>, <code>lock_deadlocks</code> metric</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-07-lock-waits.md %}">Lock waits</a></h3>
    <dl>
      <dt>PostgreSQL blocker</dt><dd><code>pg_blocking_pids(pid)</code> with <code>pg_stat_activity</code></dd>
      <dt>MySQL blocker</dt><dd><code>sys.innodb_lock_waits</code>, <code>sys.schema_table_lock_waits</code></dd>
      <dt>stop a query</dt><dd><code>pg_cancel_backend(pid)</code> / <code>KILL QUERY id</code></dd>
      <dt>end a session</dt><dd><code>pg_terminate_backend(pid)</code> / <code>KILL id</code></dd>
      <dt>1205 leaves the transaction open</dt><dd>roll back or retry it</dd>
    </dl>
  </section>
  <section>
    <h3>Timeouts</h3>
    <dl>
      <dt>PostgreSQL</dt><dd><code>lock_timeout</code>, <code>statement_timeout</code>, <code>idle_in_transaction_session_timeout</code>, <code>transaction_timeout</code> (all default 0)</dd>
      <dt>MySQL row locks</dt><dd><code>innodb_lock_wait_timeout</code>, 50 s</dd>
      <dt>MySQL metadata locks</dt><dd><code>lock_wait_timeout</code>, 31536000 s</dd>
      <dt>MySQL idle</dt><dd><code>wait_timeout</code>, 28800 s; no idle-in-transaction setting</dd>
      <dt>per role</dt><dd><code>ALTER ROLE app SET ...</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/04-08-long-transactions.md %}">Long transactions</a></h3>
    <dl>
      <dt>PostgreSQL sign</dt><dd><code>dead but not yet removable</code> in <code>VACUUM VERBOSE</code></dd>
      <dt>InnoDB sign</dt><dd>rising <code>History list length</code> (<code>trx_rseg_history_len</code>)</dd>
      <dt>find</dt><dd>oldest <code>xact_start</code> / <code>trx_started</code></dd>
      <dt>batch</dt><dd>delete or update 1000 rows per transaction, commit, repeat</dd>
      <dt>never</dt><dd>keep a transaction open across a network call or user input</dd>
    </dl>
  </section>
</div>
