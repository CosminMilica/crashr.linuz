---
title: "Cheat sheet"
order: 8
level: access-control
summary: "Section 7 on one page: roles and accounts, grants, group roles, authentication, passwords, TLS and the standard set."
topics: ["cheat sheet"]
---

## Users & access on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-01-roles-and-accounts.md %}">Roles & accounts</a></h3>
    <dl>
      <dt><code>CREATE ROLE r LOGIN</code></dt><dd>PostgreSQL login; <code>CREATE USER</code> adds <code>LOGIN</code> itself</dd>
      <dt><code>\du</code></dt><dd>roles and attributes in psql</dd>
      <dt><code>CREATEROLE</code></dt><dd>manages roles it made; no superusers, no <code>REPLICATION</code></dd>
      <dt><code>DROP ROLE r</code></dt><dd>after <code>REASSIGN OWNED</code> and <code>DROP OWNED</code> in each database</dd>
      <dt><code>'user'@'host'</code></dt><dd>MySQL account; most specific host row wins</dd>
      <dt><code>user()</code> <code>current_user()</code></dt><dd>who you said you are vs the row that matched</dd>
      <dt><code>CREATE USER</code></dt><dd>required before <code>GRANT</code> in MySQL (error 1410)</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-02-grants.md %}">Grants</a></h3>
    <dl>
      <dt>read chain</dt><dd><code>CONNECT</code> on db, <code>USAGE</code> on schema, <code>SELECT</code> on table</dd>
      <dt><code>REVOKE ALL ON DATABASE d FROM PUBLIC</code></dt><dd>closes the default <code>CONNECT</code></dd>
      <dt><code>ALL TABLES IN SCHEMA</code></dt><dd>existing tables only</dd>
      <dt><code>ALTER DEFAULT PRIVILEGES FOR ROLE x</code></dt><dd>covers what <code>x</code> creates later</dd>
      <dt><code>\dp</code> <code>\ddp</code></dt><dd>show grants and default grants</dd>
      <dt><code>GRANT ... ON shop.*</code></dt><dd>MySQL: includes future tables</dd>
      <dt><code>SHOW GRANTS FOR</code></dt><dd>read an account's grants; <code>TRUNCATE</code> needs <code>DROP</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-03-group-roles.md %}">Group roles</a></h3>
    <dl>
      <dt><code>GRANT g TO m</code></dt><dd>membership; options <code>INHERIT</code>, <code>SET</code>, <code>ADMIN</code></dd>
      <dt><code>SET ROLE g</code></dt><dd>act as the group; attributes are never inherited</dd>
      <dt><code>pg_monitor</code></dt><dd>read settings and statistics, no data</dd>
      <dt><code>pg_read_all_data</code></dt><dd>read every table; still obeys RLS</dd>
      <dt><code>pg_signal_backend</code></dt><dd>cancel or terminate other sessions</dd>
      <dt><code>SET DEFAULT ROLE</code></dt><dd>MySQL: roles are not active at login without it</dd>
      <dt><code>SHOW GRANTS ... USING</code></dt><dd>expand a role's privileges</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-04-authentication.md %}">Authentication</a></h3>
    <dl>
      <dt>first match wins</dt><dd>order the lines of <code>pg_hba.conf</code> narrow first, <code>reject</code> last</dd>
      <dt><code>pg_hba_file_rules</code></dt><dd>file contents and an <code>error</code> column, before reload</dd>
      <dt><code>no pg_hba.conf entry</code></dt><dd>nothing matched</dd>
      <dt><code>rejects connection</code></dt><dd>a <code>reject</code> line matched</dd>
      <dt><code>scram-sha-256</code></dt><dd>the password method; set the password again after MD5</dd>
      <dt><code>caching_sha2_password</code></dt><dd>MySQL default; first login needs TLS or RSA exchange</dd>
      <dt><code>mysql_native_password</code></dt><dd>disabled in 8.4</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-05-passwords.md %}">Passwords</a></h3>
    <dl>
      <dt><code>\password r</code></dt><dd>PostgreSQL: hashed on the client, nothing in logs</dd>
      <dt><code>VALID UNTIL</code></dt><dd>PostgreSQL end date; log says <code>expired password</code></dd>
      <dt><code>CONNECTION LIMIT n</code></dt><dd>PostgreSQL sessions per role</dd>
      <dt><code>PASSWORD EXPIRE INTERVAL n DAY</code></dt><dd>MySQL expiry; not for service accounts</dd>
      <dt><code>FAILED_LOGIN_ATTEMPTS n</code></dt><dd>with <code>PASSWORD_LOCK_TIME</code> (days)</dd>
      <dt><code>RETAIN CURRENT PASSWORD</code></dt><dd>two valid passwords; end with <code>DISCARD OLD PASSWORD</code></dd>
      <dt><code>ACCOUNT UNLOCK</code></dt><dd>ends a failed-login block</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-06-tls.md %}">TLS</a></h3>
    <dl>
      <dt><code>ssl = on</code></dt><dd>PostgreSQL, with cert and key; key mode <code>0600</code></dd>
      <dt><code>hostssl</code> / <code>hostnossl</code></dt><dd>force TLS per role in <code>pg_hba.conf</code></dd>
      <dt><code>sslmode</code></dt><dd><code>prefer</code> is the default; use <code>verify-full</code> and <code>sslrootcert</code></dd>
      <dt><code>pg_stat_ssl</code></dt><dd>one row per session: TLS or not</dd>
      <dt><code>require_secure_transport</code></dt><dd>MySQL: TLS for all TCP clients</dd>
      <dt><code>REQUIRE SSL</code></dt><dd>MySQL per account; failure looks like access denied</dd>
      <dt><code>--ssl-mode</code></dt><dd><code>VERIFY_IDENTITY</code> needs your own CA certificate</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/07-07-standard-set.md %}">Standard set</a></h3>
    <dl>
      <dt><code>shop_migrate</code></dt><dd>owns the schema; the pipeline uses it</dd>
      <dt><code>shop_app</code></dt><dd><code>SELECT</code>, <code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code> only</dd>
      <dt><code>shop_report</code></dt><dd><code>SELECT</code> only</dd>
      <dt><code>shop_monitor</code></dt><dd><code>pg_monitor</code>; or <code>PROCESS</code>, <code>REPLICATION CLIENT</code> and <code>performance_schema</code></dd>
      <dt>test it</dt><dd>log in as each and try read, insert, create, server setting</dd>
      <dt><code>ENABLE ROW LEVEL SECURITY</code></dt><dd>no policy means no rows; owners bypass unless <code>FORCE</code></dd>
    </dl>
  </section>
</div>
