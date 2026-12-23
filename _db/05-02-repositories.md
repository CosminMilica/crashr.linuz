---
title: "Repositories"
order: 2
level: installing
summary: "Installing PostgreSQL and MySQL from the vendor repositories on Debian, Ubuntu and the RHEL family, and what each package manager does for you and what it leaves undone."
topics: ["PGDG", "MySQL APT", "MySQL Yum", "pg_lsclusters"]
takeaways:
  - "Debian and Ubuntu create and start a PostgreSQL cluster for you; on the RHEL family you run the setup step and enable it."
  - "`pg_lsclusters` lists every Debian-style cluster with its port, data directory and log file."
  - "The MySQL RPM writes a random root password to the error log: `grep 'temporary password' /var/log/mysqld.log`."
  - "Enable only one MySQL series in the repository; the service is `mysql` on Debian and `mysqld` on the RHEL family."
  - "Once the vendor repository is on, a system-wide upgrade also upgrades the database packages."
---

## What you are doing

Installing from a vendor repository is always the same three moves: add the repository (a source list or a repo file plus the signing key), install the server package, then find out what the package already did and what it left to you. That last part differs between package families, and it is where first installs go wrong.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 262" role="img" aria-label="A grid with four rows and four columns. The rows are PostgreSQL on Debian or Ubuntu, PostgreSQL on the RHEL family, MySQL on Debian or Ubuntu and MySQL on the RHEL family. The columns are add repository, install package, initialize data directory and start. You do the first two columns in every row. For PostgreSQL on Debian and for MySQL on Debian the package initializes and starts the server. For PostgreSQL on the RHEL family you run the setup tool and enable the service. For MySQL on the RHEL family the first start initializes the data directory, and you start it once.">
    <text class="edge-label" x="190" y="12">add repo</text>
    <text class="edge-label" x="330" y="12">install</text>
    <text class="edge-label" x="470" y="12">init data dir</text>
    <text class="edge-label" x="620" y="12">start</text>
    <text class="edge-label" x="0" y="56" style="text-anchor:start">PostgreSQL apt</text>
    <text class="edge-label" x="0" y="116" style="text-anchor:start">PostgreSQL dnf</text>
    <text class="edge-label" x="0" y="176" style="text-anchor:start">MySQL apt</text>
    <text class="edge-label" x="0" y="236" style="text-anchor:start">MySQL dnf</text>
    <g class="node node--call"><rect x="130" y="36" width="120" height="40" rx="8" /><text x="190" y="56">you</text></g>
    <g class="node node--call"><rect x="270" y="36" width="120" height="40" rx="8" /><text x="330" y="56">you</text></g>
    <g class="node node--ok"><rect x="410" y="36" width="120" height="40" rx="8" /><text x="470" y="56">package</text></g>
    <g class="node node--ok"><rect x="550" y="36" width="140" height="40" rx="8" /><text x="620" y="56">package</text></g>
    <g class="node node--call"><rect x="130" y="96" width="120" height="40" rx="8" /><text x="190" y="116">you</text></g>
    <g class="node node--call"><rect x="270" y="96" width="120" height="40" rx="8" /><text x="330" y="116">you</text></g>
    <g class="node node--call"><rect x="410" y="96" width="120" height="40" rx="8" /><text x="470" y="116">you: setup</text></g>
    <g class="node node--call"><rect x="550" y="96" width="140" height="40" rx="8" /><text x="620" y="116">you: enable</text></g>
    <g class="node node--call"><rect x="130" y="156" width="120" height="40" rx="8" /><text x="190" y="176">you</text></g>
    <g class="node node--call"><rect x="270" y="156" width="120" height="40" rx="8" /><text x="330" y="176">you</text></g>
    <g class="node node--ok"><rect x="410" y="156" width="120" height="40" rx="8" /><text x="470" y="176">package</text></g>
    <g class="node node--ok"><rect x="550" y="156" width="140" height="40" rx="8" /><text x="620" y="176">package</text></g>
    <g class="node node--call"><rect x="130" y="216" width="120" height="40" rx="8" /><text x="190" y="236">you</text></g>
    <g class="node node--call"><rect x="270" y="216" width="120" height="40" rx="8" /><text x="330" y="236">you</text></g>
    <g class="node node--ok"><rect x="410" y="216" width="120" height="40" rx="8" /><text x="470" y="236">first start</text></g>
    <g class="node node--call"><rect x="550" y="216" width="140" height="40" rx="8" /><text x="620" y="236">you: once</text></g>
  </svg>
  <figcaption>Teal means the package does it, amber means you do it: PostgreSQL on the RHEL family is the one that leaves the most to you</figcaption>
</figure>

## PostgreSQL on Debian and Ubuntu

Debian and Ubuntu ship their own PostgreSQL, frozen at one version. The PostgreSQL project (PGDG) runs an apt repository with every supported major for the current Debian and Ubuntu releases. The project's own script adds it:

```
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh
sudo apt install postgresql-19
```

The script does what you would otherwise do by hand: it fetches and installs the signing key and writes `/etc/apt/sources.list.d/pgdg.sources` with a suite named `CODENAME-pgdg`, for example `trixie-pgdg` or `noble-pgdg`. Package names carry the major version, so several majors can sit side by side (`postgresql-19`, `postgresql-client-19`, `postgresql-doc-19`).

The Debian packaging is more than a copy of the files. The `postgresql-common` package adds a layer of **cluster tools** that treat each cluster (one data directory, one port, see the Initializing lesson) as a named object, and the install creates a cluster called `main` and starts it:

| Tool | What it does |
|---|---|
| `pg_lsclusters` | list clusters with version, name, port, status, data directory and log file |
| `pg_createcluster 19 shop` | create a new cluster named `shop` (runs `initdb` with safer defaults) |
| `pg_ctlcluster 19 shop start` | start, stop, restart or reload one cluster |
| `pg_dropcluster 19 shop` | delete one |

```
$ pg_createcluster 19 shop -p 5435
Creating new PostgreSQL cluster 19/shop ...
/usr/lib/postgresql/19/bin/initdb -D /var/lib/postgresql/19/shop --auth-local peer --auth-host scram-sha-256 --no-instructions
...
$ pg_ctlcluster 19 shop start
$ pg_lsclusters
Ver Cluster Port Status Owner    Data directory              Log file
19  shop    5435 online postgres /var/lib/postgresql/19/shop /var/log/postgresql/postgresql-19-shop.log
```

Notice the `initdb` line: the package already asks for `peer` authentication on the local socket and `scram-sha-256` over TCP, so the cluster is not wide open. Files are split the Debian way, with configuration under `/etc` and data under `/var/lib`:

```
$ ls /etc/postgresql/19/shop
conf.d  environment  pg_ctl.conf  pg_hba.conf  pg_ident.conf  postgresql.conf  start.conf
```

## PostgreSQL on the RHEL family

The RHEL family ships PostgreSQL as a module or package of its own, and the PostgreSQL Yum repository adds every supported major. The project's download page generates the exact lines for your distribution, version and architecture; the shape is:

```
sudo dnf install -y https://download.postgresql.org/pub/repos/yum/reporpms/EL-9-x86_64/pgdg-redhat-repo-latest.noarch.rpm
sudo dnf -qy module disable postgresql
sudo dnf install -y postgresql19-server
sudo /usr/pgsql-19/bin/postgresql-19-setup initdb
sudo systemctl enable --now postgresql-19
```

Three things to notice. The built-in module has to be disabled or it hides the repository's packages. Package names carry the major (`postgresql19-server`) so majors can coexist. And, by the policy of these distributions, the install does **not** create a database or start the service: initializing and enabling is your job (`postgresql-setup --initdb` is the same step for the distribution's own package). Binaries live under `/usr/pgsql-19/bin`, which is not on the default `PATH`.

## MySQL on Debian and Ubuntu

Oracle publishes a small release package that wires the MySQL APT repository into the system and asks which series you want. One file serves every Debian and Ubuntu release the project supports.

```
sudo dpkg -i mysql-apt-config_W.X.Y-Z_all.deb
sudo apt-get update
sudo apt-get install mysql-server
```

Use the file you downloaded from the MySQL APT repository page; the file name carries the package version. While installing the release package, keep the default series (the LTS) unless you have a reason to choose another. You can change the choice later:

```
sudo dpkg-reconfigure mysql-apt-config
sudo apt-get update
```

The server installs, initializes its data directory and starts. During the install a dialog asks for the root password. If you leave it empty, `root` can connect only through the local Unix socket as the operating-system root (the `auth_socket` plugin) until you set a password. The service is `mysql`, enabled at boot:

```
systemctl status mysql
```

> **Note:** Once the MySQL APT repository is enabled, you can no longer install MySQL packages from the distribution's own repository, and a system-wide `apt-get upgrade` will move the installed MySQL packages to the newest release in the series you picked.

## MySQL on the RHEL family

The release package here is an RPM named `mysql84-community-release-PLATFORM-VERSION.noarch.rpm`; the `mysql84` prefix means the 8.4 LTS series is enabled and the Innovation series is present but disabled. The platform code is `el8`, `el9`, `el10` or `fcNN` for Fedora.

```
sudo yum localinstall mysql84-community-release-el9-VERSION.noarch.rpm
yum repolist enabled | grep mysql.*-community
sudo yum install mysql-community-server
sudo systemctl start mysqld
```

Replace `yum` with `dnf` on systems that use it. A few rules from the repository setup:

- Each series lives in its own sub-repository. Enable **one series at a time**, with `yum-config-manager --enable NAME` and `--disable NAME` (or `dnf config-manager`), or by editing `enabled=0/1` in `/etc/yum.repos.d/mysql-community.repo`. Check the result with `yum repolist enabled | grep mysql`.
- On RHEL 8 and its clones a built-in MySQL module masks the repository: run `sudo yum module disable mysql` first.
- The package pulls in the client, the shared client libraries and the common files as separate packages (`mysql-community-client`, `mysql-community-libs`, `mysql-community-common`).

Unlike PostgreSQL, MySQL initializes itself the first time the service starts with an empty data directory. At that moment the server creates the data files, generates SSL certificates in the data directory, installs and enables the `validate_password` component, creates `root@localhost` with a **random expired password**, and writes that password to the error log:

```
sudo grep 'temporary password' /var/log/mysqld.log
```

You log in with it and must set a new one before anything else works; that step is in the First login lesson. The service name is `mysqld` and it is enabled at boot, so after the first manual start it comes back on its own.

## Before you press enter

| Check | Why |
|---|---|
| Is an older database already installed from the distribution or a third party? | Replacing it is its own procedure: back up first, and read the vendor's replace instructions instead of overlaying packages |
| Does the repository series match your decision from the Versions lesson? | A wrong series is much easier to fix before the first start than after |
| Do you have a maintenance window for later upgrades? | The repository will offer the next minor on the next system update |
| Is the data directory on the disk you intended? | Packages put it under `/var/lib` by default; moving it is covered in the Data directory lesson |

> **Key idea:** A vendor repository gives you the version you choose and the normal `apt` or `dnf` update path. Know which steps your package family does for you: Debian initializes and starts, the RHEL family leaves PostgreSQL initialization to you, and the MySQL RPM prints a one-time root password in the log.
