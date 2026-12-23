---
title: "Option files"
order: 4
level: configuration
summary: "How MySQL finds and reads my.cnf style option files: the read order, groups, syntax, includes, and how to validate a file before restarting."
topics: ["my.cnf", "option groups", "--validate-config", "--print-defaults"]
takeaways:
  - "`mysqld` reads `/etc/my.cnf`, `/etc/mysql/my.cnf`, `SYSCONFDIR/my.cnf`, `$MYSQL_HOME/my.cnf`, then `~/.my.cnf`; the last value wins."
  - "Put server settings under `[mysqld]`; `[client]` is for clients and is not read by the server."
  - "`mysqld --validate-config` finds typos and exits non-zero without starting the server."
  - "`mysqld --print-defaults` lists the options in read order, so duplicates show up."
  - "A world-writable option file is ignored with a warning, and a `loose-` prefix hides typos."
---

## Read order

MySQL configuration starts with **option files**: plain text files in `ini` style, read by the server and by every MySQL client program. On Linux, `mysqld` reads these files in this order and **a later file overrides an earlier one**:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 194" role="img" aria-label="The order mysqld reads option files on Linux, later files win: /etc/my.cnf, /etc/mysql/my.cnf, SYSCONFDIR/my.cnf, MYSQL_HOME/my.cnf, the file named by defaults-extra-file, the home directory .my.cnf, and last of all mysqld-auto.cnf in the data directory written by SET PERSIST.">
    <defs><marker id="a0604-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="170" height="56" rx="8" /><text x="85" y="27">/etc/my.cnf</text><text x="85" y="49">global</text></g>
    <g class="node node--proc"><rect x="190" y="10" width="170" height="56" rx="8" /><text x="275" y="27">/etc/mysql/my.cnf</text><text x="275" y="49">global</text></g>
    <path class="edge" d="M170 38H188" marker-end="url(#a0604-head)" />
    <g class="node node--proc"><rect x="380" y="10" width="170" height="56" rx="8" /><text x="465" y="27">SYSCONFDIR/my.cnf</text><text x="465" y="49">build-time dir</text></g>
    <path class="edge" d="M360 38H378" marker-end="url(#a0604-head)" />
    <g class="node node--proc"><rect x="570" y="10" width="170" height="56" rx="8" /><text x="655" y="27">MYSQL_HOME/my.cnf</text><text x="655" y="49">server only</text></g>
    <path class="edge" d="M550 38H568" marker-end="url(#a0604-head)" />
    <g class="node node--proc"><rect x="0" y="124" width="220" height="56" rx="8" /><text x="110" y="141">--defaults-extra-file</text><text x="110" y="163">if given</text></g>
    <g class="node node--proc"><rect x="260" y="124" width="220" height="56" rx="8" /><text x="370" y="141">~/.my.cnf</text><text x="370" y="163">user</text></g>
    <path class="edge" d="M220 152H258" marker-end="url(#a0604-head)" />
    <g class="node node--call"><rect x="520" y="124" width="220" height="56" rx="8" /><text x="630" y="141">mysqld-auto.cnf</text><text x="630" y="163">SET PERSIST</text></g>
    <path class="edge" d="M480 152H518" marker-end="url(#a0604-head)" />
    <path class="edge" d="M665 66V95H110V122" marker-end="url(#a0604-head)" />
  </svg>
  <figcaption>Seven places, read top row first, then bottom row, left to right; the last one to set a value wins</figcaption>
</figure>

| Order | File | Purpose |
|---|---|---|
| 1 | `/etc/my.cnf` | global |
| 2 | `/etc/mysql/my.cnf` | global |
| 3 | `SYSCONFDIR/my.cnf` | global; the directory is chosen when MySQL is built |
| 4 | `$MYSQL_HOME/my.cnf` | server only; `mysqld_safe` sets `MYSQL_HOME` to the base directory if you did not |
| 5 | the file named by `--defaults-extra-file` | extra file, if given |
| 6 | `~/.my.cnf` | the user running the program |
| 7 | `DATADIR/mysqld-auto.cnf` | written by `SET PERSIST` (server only) |

Files that do not exist are skipped. The server can tell you its own list, which depends on how it was built:

```
$ mysqld --verbose --help | grep -B1 -A2 'Default options'
Default options are read from the following files in the given order:
/etc/my.cnf /etc/mysql/my.cnf /usr/etc/my.cnf ~/.my.cnf 
The following groups are read: mysql_cluster mysqld server mysqld-8.4
```

(In this build `SYSCONFDIR` is `/usr/etc`.) Command-line options beat every file except `mysqld-auto.cnf`, with one exception that protects you: for `--user`, the **first** one found is used, so a command-line `--user` cannot be overridden by a file.

Three switches change the list:

| Switch | Effect |
|---|---|
| `--defaults-file=path` | read only that file (the server still reads `mysqld-auto.cnf`) |
| `--defaults-extra-file=path` | read that file in addition, after the global files |
| `--no-defaults` | read no option file at all (only `.mylogin.cnf` for clients) |

On Windows the files are `my.ini` or `my.cnf` in other directories; the rest of this lesson applies unchanged. A last safety rule: on Unix, MySQL **ignores a world-writable option file**, because anyone could change the server's settings through it.

```
mysqld: [Warning] World-writable config file '/srv/my2/conf.d/50-shop.cnf' is ignored.
```

## Groups and syntax

A file is divided into **groups**, each starting with `[name]`. A program reads the groups that match its own name or that it is told to read.

| Group | Read by |
|---|---|
| `[mysqld]` | the server |
| `[server]` | server programs such as `mysqld` |
| `[mysqld-8.4]` | only a server of that release series; useful when a setting differs between versions |
| `[client]` | every MySQL client program, **not** `mysqld` |
| `[mysql]`, `[mysqldump]`, ... | the program with that name |

Put general groups first and specific ones later, so the specific one wins. Syntax rules:

- One option per line, written like the command-line option **without the leading dashes**: `max_connections = 300`. Spaces around `=` are allowed.
- `#` or `;` starts a comment. Empty lines are ignored.
- Dashes and underscores are interchangeable in names: `skip-name-resolve` and `skip_name_resolve` are the same option.
- Size suffixes `K`, `M`, `G` work in files (`innodb_buffer_pool_size = 4G`), but not in a runtime `SET`.
- A value with `#` in it goes in quotes.

> **Note:** Do not put an option in `[client]` unless every client program you use understands it. A program that does not know an option in its group stops with an error.

## Drop-in directories

Two directives pull other files in, wherever they appear:

```
!include /etc/mysql/extra.cnf
!includedir /etc/mysql/conf.d
```

`!includedir` reads every `*.cnf` file in the directory, and MySQL gives **no guarantee about the order** between files. So unlike PostgreSQL's `include_dir`, never rely on `10-` before `20-`: set each option in exactly one file. In an included file only the groups that the current program reads are used. Here is a main file for a test server and its drop-in:

```
# /srv/my2/my.cnf
[mysqld]
datadir=/srv/my2/data
socket=/srv/my2/mysqld.sock
port=3307
mysqlx=OFF
pid-file=/srv/my2/mysqld.pid
log-error=/srv/my2/error.log
max_connections=250

!includedir /srv/my2/conf.d
```

```
# /srv/my2/conf.d/50-shop.cnf
[mysqld]
innodb_buffer_pool_size=256M
max_connections=300
```

The official `mysql` image works the same way: its `/etc/my.cnf` ends with `!includedir /etc/mysql/conf.d/`, so a file you mount there is added to the image's own settings (`skip-name-resolve`, the data directory, the socket) instead of replacing them.

## Check before you restart

The server can tell you what it would do without doing it.

`--print-defaults` shows the options that would be passed, **in read order**. Duplicates are visible, and the last one wins:

```
$ mysqld --defaults-file=/srv/my2/my.cnf --print-defaults
/usr/sbin/mysqld would have been started with the following arguments:
--datadir=/srv/my2/data --socket=/srv/my2/mysqld.sock --port=3307 --mysqlx=OFF --pid-file=/srv/my2/mysqld.pid --log-error=/srv/my2/error.log --max_connections=250 --innodb_buffer_pool_size=256M --max_connections=300
```

The standalone tool `my_print_defaults mysqld` prints the same for the groups you name. After the server starts, `variables_info` confirms which file won:

```
SELECT VARIABLE_NAME, VARIABLE_SOURCE, VARIABLE_PATH
FROM performance_schema.variables_info
WHERE VARIABLE_NAME IN ('max_connections','innodb_buffer_pool_size','port','wait_timeout')
ORDER BY VARIABLE_NAME;
```

```
+-------------------------+-----------------+-----------------------------+
| VARIABLE_NAME           | VARIABLE_SOURCE | VARIABLE_PATH               |
+-------------------------+-----------------+-----------------------------+
| innodb_buffer_pool_size | EXPLICIT        | /srv/my2/conf.d/50-shop.cnf |
| max_connections         | EXPLICIT        | /srv/my2/conf.d/50-shop.cnf |
| port                    | EXPLICIT        | /srv/my2/my.cnf             |
| wait_timeout            | COMPILED        |                             |
+-------------------------+-----------------+-----------------------------+
```

(`EXPLICIT` because the test server was started with `--defaults-file`; a normal install shows `GLOBAL`.)

`--validate-config` reads the options, reports problems and exits with `0` or `1` without starting the server:

```
$ mysqld --defaults-file=/srv/my2/my.cnf --validate-config; echo "exit=$?"
exit=0

$ echo "innodb_buffer_pool_sise=1G" >> /srv/my2/conf.d/50-shop.cnf
$ mysqld --defaults-file=/srv/my2/my.cnf --validate-config; echo "exit=$?"
2026-12-23T11:41:28.881046Z 0 [ERROR] [MY-000067] [Server] unknown variable 'innodb_buffer_pool_sise=1G'.
2026-12-23T11:41:28.881061Z 0 [ERROR] [MY-010119] [Server] Aborting
exit=1
```

Use it in the deployment pipeline before the restart, and after every upgrade: an option that the new version removed makes the server abort at start, exactly like this error.

> **Note:** The prefix `loose-` tells a program to skip an option it does not know instead of failing. With `loose-innodb_buffer_pool_sise=1G` the check above exits `0` and the typo is silently ignored. Use `loose-` only for options that exist in some versions or plugins, never for ordinary settings.

## The client side

Clients read `[client]` and their own group from the same files, then `~/.my.cnf`, which is where a user keeps host, user and default database. The file should be readable by you only (`chmod 600`). `mysql --print-defaults` shows what a client will use; later lines override earlier ones:

```
$ cat ~/.my.cnf
[client]
user=root
socket=/srv/my2/mysqld.sock
database=mysql

[mysql]
prompt="\u@shop-db> "

$ mysql --print-defaults
mysql would have been started with the following arguments:
--socket=/var/run/mysqld/mysqld.sock --user=root --socket=/srv/my2/mysqld.sock --database=mysql --prompt=\u@shop-db>  
```

The first `--socket` comes from the image's `/etc/my.cnf`, the second from the home file, and the second wins. Keep **passwords** out of option files where you can. The encrypted file `~/.mylogin.cnf`, made with `mysql_config_editor set --login-path=name`, stores host, user, password, port and socket under a name that you select with `--login-path=name`. The Relational basics section shows the connecting side.

The last file in the order, `mysqld-auto.cnf`, is not meant to be edited by hand. The next lesson, System variables, covers it.

> **Key idea:** Settings reach MySQL through a fixed list of files read in order, last one wins; run `--validate-config` before every restart and `variables_info` after it.
