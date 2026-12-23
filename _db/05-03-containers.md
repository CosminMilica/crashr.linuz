---
title: "Containers"
order: 3
level: installing
summary: "Running PostgreSQL and MySQL from the official Docker images: what the first start does, what each environment variable controls, where data lives and the traps in the defaults."
topics: ["postgres image", "mysql image", "entrypoint", "volumes"]
takeaways:
  - "The entrypoint initializes only an empty data directory; changing `POSTGRES_PASSWORD` later does nothing."
  - "From PostgreSQL 18 on, mount the volume at `/var/lib/postgresql`; `PGDATA` is `/var/lib/postgresql/19/docker`."
  - "`POSTGRES_USER` creates a superuser, and the `postgres` image trusts connections from inside the container."
  - "The `mysql` image creates `root@%` as well as `root@localhost`, so any host that can reach the port can try the root password."
  - "Pin a tag (`postgres:19`, `mysql:8.4`); the `mysql:latest` tag is the Innovation track."
---

## The official images

Both projects publish an official image on Docker Hub, and for containers and Kubernetes these are the normal way to get a server. They are thin: the database binaries plus an **entrypoint script** that prepares the data directory and then starts the server.

| | `postgres` | `mysql` |
|---|---|---|
| Base | Debian 13 (trixie) by default; also bookworm and Alpine variants | Oracle Linux 9 |
| Tags | `19`, `19.0`, `19-trixie`, `latest` (the newest major) | `8.4`, `8.4.13`, `lts`, `9.7`, `innovation`, `latest` |
| Default command | `postgres` | `mysqld` |
| Port | 5432 | 3306, and 33060 for the X protocol |
| Data volume | `/var/lib/postgresql` | `/var/lib/mysql` |
| Stop signal | `SIGINT` (a fast shutdown) | the Docker default, `SIGTERM` |
| Config file in the image | `/usr/share/postgresql/postgresql.conf.sample` | `/etc/my.cnf` (includes `/etc/mysql/conf.d`) |

Always pin a tag. `postgres:19` follows the 19 series and rebuilds with new minors. `mysql:latest` is the **Innovation** track and `lts` currently points at 9.7, so for the 8.4 LTS used in this course write `mysql:8.4`. Pulling a new tag does not change your data, but moving to a different major version is a real upgrade, not a restart.

## What happens on first start

The entrypoint script looks at the data directory. If it is empty, it initializes a new database; if not, it starts the server as it finds it. That one decision explains most surprises.

<figure class="flow" style="--w: 734px">
  <svg viewBox="-2 -2 734 158" role="img" aria-label="The container entrypoint. Docker run leads to a check whether the data directory is empty. If it is empty, the script initializes the database, starts a temporary server that listens only on a socket, creates the user and database from the environment variables, runs the scripts in docker-entrypoint-initdb.d, stops the temporary server and starts the real server. If the directory is not empty, all that is skipped and the real server starts directly.">
    <defs><marker id="a0503-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="160" height="40" rx="8" /><text x="80" y="20">docker run</text></g>
    <g class="node node--call"><rect x="190" y="0" width="160" height="40" rx="8" /><text x="270" y="20">data dir empty?</text></g>
    <g class="node node--proc"><rect x="380" y="0" width="160" height="40" rx="8" /><text x="460" y="20">initialize</text></g>
    <g class="node node--proc"><rect x="570" y="0" width="160" height="40" rx="8" /><text x="650" y="20">temp server</text></g>
    <g class="node node--ok"><rect x="0" y="108" width="160" height="40" rx="8" /><text x="80" y="128">start for real</text></g>
    <g class="node node--proc"><rect x="190" y="108" width="160" height="40" rx="8" /><text x="270" y="128">stop temp server</text></g>
    <g class="node node--proc"><rect x="380" y="108" width="160" height="40" rx="8" /><text x="460" y="128">init scripts</text></g>
    <g class="node node--proc"><rect x="570" y="108" width="160" height="40" rx="8" /><text x="650" y="128">create user, db</text></g>
    <path class="edge" d="M160 20H188" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M350 20H378" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M540 20H568" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M650 40V106" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M570 128H542" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M380 128H352" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M190 128H162" marker-end="url(#a0503-arrow)" />
    <path class="edge" d="M240 40L110 106" stroke-dasharray="6 5" marker-end="url(#a0503-arrow)" />
    <text class="edge-label" x="365" y="54">yes</text>
    <text class="edge-label" x="214" y="82" style="text-anchor:start">no: skip everything</text>
  </svg>
  <figcaption>Everything the environment variables and init scripts do happens once, on an empty data directory</figcaption>
</figure>

Both images show this in the log. A PostgreSQL container started with a user, a database and a script mounted into `/docker-entrypoint-initdb.d`:

```
docker run -d --name shopdb -e POSTGRES_USER=shopadmin -e POSTGRES_DB=shop \
  -e POSTGRES_PASSWORD=change-me -v "$PWD/init:/docker-entrypoint-initdb.d:ro" \
  -v shopdata:/var/lib/postgresql postgres:19
```

```
$ docker logs shopdb
...
creating configuration files ... ok
running bootstrap script ... ok
...
waiting for server to start....
server started
CREATE DATABASE

/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/10-shop.sql
CREATE TABLE
INSERT 0 1

waiting for server to shut down.... done
server stopped

PostgreSQL init process complete; ready for start up.
...
LOG:  database system is ready to accept connections
```

The temporary server is why a client that connects early gets refused: until the real server is up the container is not ready, so applications and pipelines need a retry loop or a health check.

## Environment variables

| Variable | Image | What it does |
|---|---|---|
| `POSTGRES_PASSWORD` | postgres | superuser password; **required** (the container exits without it, or without `POSTGRES_HOST_AUTH_METHOD=trust`) |
| `POSTGRES_USER` | postgres | name of a superuser to create instead of `postgres` |
| `POSTGRES_DB` | postgres | name of the first database (default: the user name) |
| `POSTGRES_INITDB_ARGS` | postgres | extra arguments for `initdb`, for example `--locale-provider=builtin --locale=C.UTF-8` |
| `POSTGRES_INITDB_WALDIR` | postgres | put the WAL on another path |
| `POSTGRES_HOST_AUTH_METHOD` | postgres | method of the catch-all `host` line in `pg_hba.conf` (default `scram-sha-256`); never `trust` |
| `PGDATA` | postgres | data directory, default `/var/lib/postgresql/19/docker` |
| `MYSQL_ROOT_PASSWORD` | mysql | password of `root` |
| `MYSQL_RANDOM_ROOT_PASSWORD` | mysql | generate one and print it as `GENERATED ROOT PASSWORD` in the log |
| `MYSQL_ALLOW_EMPTY_PASSWORD` | mysql | empty root password: do not |
| `MYSQL_DATABASE` | mysql | create this database |
| `MYSQL_USER`, `MYSQL_PASSWORD` | mysql | create this user with all privileges on `MYSQL_DATABASE` (both are needed) |
| `MYSQL_ROOT_HOST` | mysql | host part for a remote root account |
| `MYSQL_ONETIME_PASSWORD` | mysql | mark the root password expired |
| `*_FILE` | both | read the value from a file, for Docker or Kubernetes secrets: `POSTGRES_PASSWORD_FILE=/run/secrets/pg` |

The MySQL image refuses to start unless one of `MYSQL_ROOT_PASSWORD`, `MYSQL_RANDOM_ROOT_PASSWORD` or `MYSQL_ALLOW_EMPTY_PASSWORD` is set. Boolean MySQL variables count as true for **any** non-empty value, including `0` and `false`.

> **Note:** Prefer `*_FILE` over putting passwords in `-e`. Environment variables show up in `docker inspect`, in process listings of the orchestrator and in crash reports.

### These variables work once

They apply only when the entrypoint initializes an empty directory. Create a volume with one password, delete the container, start a new one on the same volume with another password, and the log says so:

```
$ docker logs shopdb2 | head -2
PostgreSQL Database directory appears to contain a database; Skipping initialization
```

The old password still works and the new one is rejected:

```
password first:
1
password second:
psql: error: connection to server at "172.17.0.10", port 5432 failed: FATAL:  password authentication failed for user "postgres"
```

To change a password on a running database you run `ALTER ROLE` or `ALTER USER`, like anywhere else.

## Persisting data

A container's own file system disappears with the container, so the data directory must live in a **volume** or a **bind mount**. Both images declare their data path as a volume, so without a `-v` Docker creates an anonymous volume that you will not find again after re-creating the container.

- **PostgreSQL 18 and later:** the volume path is `/var/lib/postgresql` and `PGDATA` is a version-specific subdirectory, `/var/lib/postgresql/19/docker`. That layout lets a later `pg_upgrade --link` find both the old and the new data on the same mount. For 17 and older the mount point was `/var/lib/postgresql/data`; mounting a volume at the new parent path with an old image does not persist the data.
- **MySQL:** the volume path is `/var/lib/mysql`.

## Configuration without editing the image

Anything the server accepts on its command line can be appended to the container command, because the entrypoint passes it on:

```
docker run -d --name pgc -e POSTGRES_PASSWORD=change-me postgres:19 -c shared_buffers=256MB -c max_connections=200
docker run -d --name myc -e MYSQL_ROOT_PASSWORD=change-me mysql:8.4 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci --max-connections=300
```

```
$ docker exec pgc psql -U postgres -At -c "select name, setting, source from pg_settings where name in ('shared_buffers','max_connections') order by 1"
max_connections|200|command line
shared_buffers|32768|command line
```

(`shared_buffers` is shown in 8 kB pages: 32768 pages is 256 MB.) For more than a few settings, mount a file: a `postgresql.conf` passed with `-c config_file=...`, or a `.cnf` file mounted in `/etc/mysql/conf.d`. The Configuration section covers the settings themselves.

## Traps in the defaults

| Trap | What you see | What to do |
|---|---|---|
| The `postgres` image trusts local connections | inside the container `psql` works with any password, as the image's `pg_hba.conf` has `trust` for the socket and for `127.0.0.1` | do not rely on a password when testing from inside; test over the container's network address |
| The `postgres` image listens on `*` | the sample config sets `listen_addresses = '*'` so other containers can connect | keep the container on a private network and publish the port on loopback only: `-p 127.0.0.1:5432:5432` |
| The `mysql` image creates `root@%` | `select user, host from mysql.user` shows `root` for `%` as well as `localhost` | set a long random password, keep the port private, and drop or restrict that account once the real users exist |
| `docker stop` only waits a few seconds | a big server killed in the middle of shutdown restarts with crash recovery | give it time with `--stop-timeout` and stop it with `docker stop`, not `docker kill` |
| Shared memory | the image documentation asks for an explicit shared-memory limit in Compose (`shm_size: 128mb` in its example) | set `--shm-size` (Compose: `shm_size`) and size it with the server settings |

The `postgres` image really does list the trusted lines. Inside the container `pg_hba_file_rules` shows them:

```
$ docker exec pgc psql -U postgres -At -c "select type, database, user_name, address, auth_method from pg_hba_file_rules"
local|{all}|{all}||trust
host|{all}|{all}|127.0.0.1|trust
host|{all}|{all}|::1|trust
local|{replication}|{all}||trust
host|{replication}|{all}|127.0.0.1|trust
host|{replication}|{all}|::1|trust
host|{all}|{all}|all|scram-sha-256
```

And the MySQL image, with its second `root`:

```
mysql> select user, host from mysql.user;
+------------------+-----------+
| user             | host      |
+------------------+-----------+
| root             | %         |
| mysql.infoschema | localhost |
| mysql.session    | localhost |
| mysql.sys        | localhost |
| root             | localhost |
+------------------+-----------+
```

Running a database in a container is a choice about operations, not only packaging: you still own backups, upgrades and monitoring. How Kubernetes attaches durable storage to a pod is in [Claims and volumes]({{ site.baseurl }}{% link _k8s/15-01-claims-and-volumes.md %}).

> **Key idea:** The official images initialize an empty volume once, from environment variables, and then ignore those variables forever. Mount the data volume at the right path, pin the tag, and check the defaults you inherit: trust inside the PostgreSQL container, `root@%` in the MySQL one.
