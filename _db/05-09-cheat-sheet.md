---
title: "Cheat sheet"
order: 9
level: installing
summary: "Section 5 on one page: versions, repositories, images, initialization, data directory, services and first-day checks for PostgreSQL and MySQL."
topics: ["cheat sheet"]
---

## Installing on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-01-versions.md %}">Versions</a></h3>
    <dl>
      <dt>PostgreSQL</dt><dd>one major a year, <strong>5 years</strong> of support, minors at least every 2 months</dd>
      <dt>MySQL LTS</dt><dd>8.4: fixes only, 5 years premier plus 3 extended</dd>
      <dt>MySQL Innovation</dt><dd>new features, supported until the next one</dd>
      <dt>LTS upgrade</dt><dd>one series at a time: 8.4 to 9.7, never skipping</dd>
      <dt>distro package</dt><dd>one frozen version; use the vendor repository</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-02-repositories.md %}">Repositories</a></h3>
    <dl>
      <dt><code>apt.postgresql.org.sh</code></dt><dd>adds the PGDG apt repository</dd>
      <dt><code>apt install postgresql-19</code></dt><dd>installs, creates cluster <code>main</code>, starts it</dd>
      <dt><code>pg_lsclusters</code></dt><dd>clusters, ports, data and log paths (Debian)</dd>
      <dt><code>postgresql-19-setup initdb</code></dt><dd>RHEL family: you initialize, then <code>systemctl enable --now</code></dd>
      <dt><code>dpkg -i mysql-apt-config_*.deb</code></dt><dd>MySQL APT repository; <code>dpkg-reconfigure</code> changes series</dd>
      <dt><code>mysql84-community-release</code></dt><dd>Yum repository, 8.4 LTS on, one series at a time</dd>
      <dt><code>grep 'temporary password' /var/log/mysqld.log</code></dt><dd>first root password on the RPM</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-03-containers.md %}">Containers</a></h3>
    <dl>
      <dt><code>POSTGRES_PASSWORD</code></dt><dd>required; also <code>_USER</code>, <code>_DB</code>, <code>_INITDB_ARGS</code></dd>
      <dt><code>MYSQL_ROOT_PASSWORD</code></dt><dd>or <code>MYSQL_RANDOM_ROOT_PASSWORD</code>; <code>MYSQL_DATABASE</code>, <code>MYSQL_USER</code></dd>
      <dt><code>*_FILE</code></dt><dd>read a secret from a file instead of the environment</dd>
      <dt>empty data dir only</dt><dd>variables and <code>/docker-entrypoint-initdb.d</code> run once</dd>
      <dt>volumes</dt><dd><code>/var/lib/postgresql</code> (18 and later), <code>/var/lib/mysql</code></dd>
      <dt>traps</dt><dd><code>trust</code> inside the postgres image, <code>root@%</code> in the mysql image</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-04-initializing.md %}">Initializing</a></h3>
    <dl>
      <dt><code>initdb -D DIR</code></dt><dd>as the server user; refuses root and a non-empty DIR</dd>
      <dt><code>--auth-local=peer --auth-host=scram-sha-256</code></dt><dd>never leave the default <code>trust</code></dd>
      <dt><code>--pwfile</code> <code>-X</code> <code>--wal-segsize</code></dt><dd>password, WAL directory, WAL file size (fixed later)</dd>
      <dt><code>--locale-provider --locale</code></dt><dd>pick on purpose; templates keep it</dd>
      <dt><code>mysqld --initialize --user=mysql</code></dt><dd>random expired root password in the error log</dd>
      <dt><code>lower_case_table_names</code></dt><dd>set before initializing, never changed after</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-05-data-directory.md %}">Data directory</a></h3>
    <dl>
      <dt><code>SHOW data_directory</code></dt><dd>PostgreSQL: where <code>PGDATA</code> is; also <code>config_file</code></dd>
      <dt><code>SELECT @@datadir</code></dt><dd>MySQL: where the datadir is</dd>
      <dt><code>pg_relation_filepath('t')</code></dt><dd>the file of a table, under <code>base/</code></dd>
      <dt><code>pg_wal</code> <code>#innodb_redo</code></dt><dd>crash safety: never delete by hand</dd>
      <dt><code>postmaster.pid</code></dt><dd>PID, directory, port; do not remove it</dd>
      <dt>mount layout</dt><dd>data in a subdirectory of the mount point; NFS only with <code>hard</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-06-services.md %}">Services</a></h3>
    <dl>
      <dt>unit names</dt><dd><code>postgresql</code>, <code>mysql</code> (Debian); <code>postgresql-19</code>, <code>mysqld</code> (RHEL)</dd>
      <dt><code>pg_ctl stop -m fast</code></dt><dd>default; <code>smart</code> waits, <code>immediate</code> forces recovery</dd>
      <dt><code>TimeoutSec=infinity</code></dt><dd>for a PostgreSQL unit: crash recovery can be long</dd>
      <dt><code>systemctl edit mysqld</code></dt><dd><code>LimitNOFILE</code> and friends go in the drop-in</dd>
      <dt><code>innodb_fast_shutdown=0</code></dt><dd>slow, full shutdown before a major upgrade</dd>
      <dt>second server on one directory</dt><dd><code>lock file "postmaster.pid"</code>, <code>Unable to lock ./ibdata1</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-07-first-login.md %}">First login</a></h3>
    <dl>
      <dt><code>sudo -u postgres psql</code></dt><dd>peer login on a package install</dd>
      <dt><code>select * from pg_hba_file_rules</code></dt><dd>the rules the server loaded</dd>
      <dt><code>select pg_reload_conf()</code></dt><dd>apply <code>pg_hba.conf</code>, no restart</dd>
      <dt><code>mysql --connect-expired-password</code></dt><dd>then <code>ALTER USER 'root'@'localhost' IDENTIFIED BY ...</code></dd>
      <dt><code>select user, host, plugin from mysql.user</code></dt><dd>look for <code>root@%</code>, anonymous, empty</dd>
      <dt><code>mysql_secure_installation</code></dt><dd>password, remote root, anonymous users, test database</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _db/05-08-day-one.md %}">Day one</a></h3>
    <dl>
      <dt>reach</dt><dd><code>listen_addresses</code> / <code>bind_address</code> plus a firewall allow-list</dd>
      <dt>defaults</dt><dd>100 connections and 128 MB cache (PostgreSQL); 151 and 128 MB (MySQL)</dd>
      <dt>persist</dt><dd>own volume, enabled at boot, disk alerts</dd>
      <dt>observe</dt><dd>error log known, monitoring user, clock in sync</dd>
      <dt>recover</dt><dd>a backup job and one tested restore</dd>
      <dt>record</dt><dd>version, install method, paths, unit name</dd>
    </dl>
  </section>
</div>
