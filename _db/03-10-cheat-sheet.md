---
title: "Cheat sheet"
order: 10
level: changing-data
summary: "Section 3 on one page: INSERT and RETURNING, safe UPDATE and DELETE, upserts, the types to choose, time zones, constraints, identity, ALTER cost, views and collations."
topics: ["cheat sheet"]
---

## Data & schema on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-01-inserting.md %}">Inserting</a></h3>
    <dl>
      <dt><code>INSERT INTO t (a, b) VALUES (...), (...)</code></dt><dd>always name the columns; one statement is all or nothing</dd>
      <dt><code>INSERT ... SELECT</code></dt><dd>copy or summarize; batch big ones by key range</dd>
      <dt>new ids in PostgreSQL</dt><dd><code>RETURNING id</code>, one result row per inserted row</dd>
      <dt>new id in MySQL</dt><dd><code>LAST_INSERT_ID()</code>: the first id of the batch, per connection</dd>
      <dt><code>INSERT IGNORE</code></dt><dd>turns errors into warnings; hides bad data</dd>
      <dt>bulk load</dt><dd><code>COPY</code> (PostgreSQL), <code>LOAD DATA</code> (MySQL)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-02-update-delete.md %}">Update &amp; delete</a></h3>
    <dl>
      <dt>habit</dt><dd><code>SELECT</code> the rows, <code>BEGIN</code>, change, check the count, <code>COMMIT</code></dd>
      <dt>join in an update</dt><dd><code>UPDATE ... FROM</code> (PostgreSQL), <code>UPDATE ... JOIN ... SET</code> (MySQL)</dd>
      <dt>join in a delete</dt><dd><code>DELETE ... USING</code>, <code>DELETE t FROM t JOIN ...</code></dd>
      <dt><code>sql_safe_updates = 1</code></dt><dd>MySQL refuses a keyless <code>UPDATE</code> or <code>DELETE</code> without <code>LIMIT</code></dd>
      <dt>big deletes</dt><dd>about 1000 rows per transaction, repeat until 0 rows</dd>
      <dt><code>TRUNCATE</code></dt><dd>fast, no <code>WHERE</code>; rolls back in PostgreSQL, commits in MySQL</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-03-upserts.md %}">Upserts</a></h3>
    <dl>
      <dt>PostgreSQL</dt><dd><code>ON CONFLICT (key) DO UPDATE SET x = EXCLUDED.x</code></dd>
      <dt>skip duplicates</dt><dd><code>ON CONFLICT DO NOTHING</code></dd>
      <dt>MySQL</dt><dd><code>VALUES (...) AS new ON DUPLICATE KEY UPDATE x = new.x</code></dd>
      <dt>MySQL affected rows</dt><dd>1 inserted, 2 changed, 0 unchanged</dd>
      <dt>same key twice in a batch</dt><dd>PostgreSQL error: remove duplicates first</dd>
      <dt><code>REPLACE</code></dt><dd>delete plus insert; avoid</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-04-core-types.md %}">Core types</a></h3>
    <dl>
      <dt>ids</dt><dd><code>bigint</code>; <code>integer</code> stops at 2,147,483,647</dd>
      <dt>money</dt><dd><code>numeric(10,2)</code> / <code>DECIMAL(10,2)</code>, never float</dd>
      <dt>text</dt><dd><code>text</code> in PostgreSQL; <code>VARCHAR(n)</code> or <code>TEXT</code> in MySQL</dd>
      <dt>MySQL <code>sql_mode</code></dt><dd>keep <code>STRICT_TRANS_TABLES</code>, or bad values are cut with a warning</dd>
      <dt>UUID key</dt><dd><code>uuidv7()</code>; MySQL <code>UUID_TO_BIN(UUID(), 1)</code> in <code>BINARY(16)</code></dd>
      <dt>MySQL <code>BOOLEAN</code></dt><dd>is <code>TINYINT(1)</code>, accepts any number</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-05-time-and-json.md %}">Time &amp; JSON</a></h3>
    <dl>
      <dt>store instants</dt><dd><code>timestamptz</code>; MySQL <code>TIMESTAMP</code> (ends 2038) or UTC <code>DATETIME</code></dd>
      <dt>zone setting</dt><dd><code>SET timezone</code> / <code>SET time_zone</code>; run servers in UTC</dd>
      <dt><code>timestamp</code> (PostgreSQL)</dt><dd>no zone, ignores the session zone</dd>
      <dt>JSON read</dt><dd><code>-&gt;</code> JSON, <code>-&gt;&gt;</code> text; MySQL paths like <code>'$.a.b'</code></dd>
      <dt>JSON change</dt><dd><code>jsonb_set</code> / <code>JSON_SET</code>, <code>JSON_REMOVE</code></dd>
      <dt>rule</dt><dd>promote keys you filter on to real columns</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-06-constraints.md %}">Constraints</a></h3>
    <dl>
      <dt>kinds</dt><dd><code>NOT NULL</code>, <code>UNIQUE</code>, <code>CHECK</code>, <code>FOREIGN KEY</code></dd>
      <dt><code>UNIQUE</code> and NULL</dt><dd>several NULLs allowed; <code>NULLS NOT DISTINCT</code> (PostgreSQL 15+)</dd>
      <dt><code>ON DELETE</code></dt><dd>refuse (default), <code>CASCADE</code>, <code>SET NULL</code></dd>
      <dt>child column index</dt><dd>MySQL adds it; PostgreSQL needs your <code>CREATE INDEX</code></dd>
      <dt>error codes</dt><dd>PostgreSQL <code>23505</code> <code>23503</code> <code>23514</code> <code>23502</code>; MySQL 1062 1452 3819 1048</dd>
      <dt>name them</dt><dd><code>CONSTRAINT table_col_check CHECK (...)</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-07-identity.md %}">Identity</a></h3>
    <dl>
      <dt>column</dt><dd><code>GENERATED BY DEFAULT AS IDENTITY</code> / <code>AUTO_INCREMENT</code></dd>
      <dt>gaps</dt><dd>normal: rollbacks, errors and conflicts burn numbers</dd>
      <dt>fix the counter (PostgreSQL)</dt><dd><code>setval(pg_get_serial_sequence('t','id'), (SELECT max(id) FROM t))</code></dd>
      <dt>fix the counter (MySQL)</dt><dd><code>ALTER TABLE t AUTO_INCREMENT = n</code>; only moves up</dd>
      <dt><code>GENERATED ALWAYS</code></dt><dd>needs <code>OVERRIDING SYSTEM VALUE</code> for explicit ids</dd>
      <dt>watch</dt><dd><code>pg_sequences</code>; <code>sys.schema_auto_increment_columns</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-08-alter-and-views.md %}">Alter &amp; views</a></h3>
    <dl>
      <dt>metadata only</dt><dd>add column with constant default, drop, rename</dd>
      <dt>PostgreSQL rewrite</dt><dd>type change, volatile default; <code>ACCESS EXCLUSIVE</code> lock</dd>
      <dt>MySQL clauses</dt><dd><code>ALGORITHM=INSTANT</code> or <code>INPLACE, LOCK=NONE</code>: fail instead of block</dd>
      <dt><code>MODIFY COLUMN</code></dt><dd>restate the full definition or you lose <code>NOT NULL</code></dd>
      <dt>view</dt><dd>a stored query; renames break MySQL views, not PostgreSQL ones</dd>
      <dt>materialized view</dt><dd>PostgreSQL only; <code>REFRESH ... CONCURRENTLY</code> needs a unique index</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/03-09-collations.md %}">Collations</a></h3>
    <dl>
      <dt>encoding</dt><dd>UTF-8: <code>UTF8</code> / <code>utf8mb4</code>, never <code>utf8</code> (3 bytes)</dd>
      <dt>MySQL default</dt><dd><code>utf8mb4_0900_ai_ci</code>: case and accent insensitive</dd>
      <dt>PostgreSQL default</dt><dd>case-sensitive; use <code>lower()</code>, <code>ILIKE</code>, or a non-deterministic collation</dd>
      <dt>connection</dt><dd><code>--default-character-set=utf8mb4</code>, <code>SET NAMES</code></dd>
      <dt>convert a table</dt><dd><code>ALTER TABLE t CONVERT TO CHARACTER SET utf8mb4</code> (rebuild)</dd>
      <dt>collation version</dt><dd>PostgreSQL <code>pg_database_collation_actual_version</code>; reindex after an OS change</dd>
    </dl>
  </section>
</div>
