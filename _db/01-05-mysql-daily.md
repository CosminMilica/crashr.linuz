---
title: "mysql daily"
order: 5
level: relational-basics
summary: "The mysql client: SHOW and DESCRIBE, client commands such as USE, SOURCE and \\G, output formats, and safe script runs."
topics: ["mysql", "SHOW", "DESCRIBE", "SOURCE"]
takeaways:
  - "`SHOW DATABASES`, `USE`, `SHOW TABLES`, `DESCRIBE t` and `SHOW CREATE TABLE t` are the whole orientation kit."
  - "End a statement with `\\G` instead of `;` to print rows vertically, one field per line."
  - "`mysql` prints a table on a terminal but tab-separated text when piped or run with `-e`; `-t` forces the table."
  - "A script run through `mysql` stops at the first error with exit 1; `--force` continues and exits 0."
  - "`--safe-updates` makes `UPDATE` and `DELETE` without a key in `WHERE` fail with error 1175."
---

## Client commands and SQL

Like `psql`, the `mysql` client mixes two kinds of input. **SQL** goes to the server and ends with `;`. **Client commands** are run by `mysql` itself. Each has a long form (`source`, case-insensitive) and a short form (`\.`, case-sensitive); the short form takes no semicolon.

| Command | Short | Does | Closest in psql |
|---|---|---|---|
| `help` | `\h` | list client commands; `help CREATE TABLE` reads the server-side manual | `\?`, `\h` |
| `use shop` | `\u` | choose the default database | `\c shop` |
| `source file.sql` | `\.` | run a script file | `\i file.sql` |
| `status` | `\s` | version, user, connection type, character sets, uptime | `\conninfo` |
| `\G` | | end a statement and print rows vertically | `\x` |
| `pager less -S` | `\P` | send results through a pager | `\pset pager` |
| `tee out.txt` | `\T` | copy everything shown to a file | `\o out.txt` |
| `prompt \u@\h [\d]> ` | `\R` | change the prompt | `\set PROMPT1` |
| `system ls` | `\!` | run a shell command | `\!` |
| `exit` | `\q` | leave | `\q` |

`pager`, `tee` and `prompt` need an interactive session. `use` is both: it is understood by the client, and the server also knows the `USE` statement.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="How the mysql client shows a result. If it is attached to a terminal the result is an ASCII table. If the input or output is a pipe, or you used the -e option, the result is tab separated text with a header line. Option -t forces the table, option -N removes the header, and ending the statement with backslash G prints one field per line.">
    <defs><marker id="b05-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 100H231V40H311" marker-end="url(#b05-head)" />
    <path class="edge" d="M181 100H231V160H311" marker-end="url(#b05-head)" />
    <path class="edge" d="M521 40H561" marker-end="url(#b05-head)" />
    <path class="edge" d="M521 160H561" marker-end="url(#b05-head)" />
    <text class="edge-label" x="271" y="30">terminal</text>
    <text class="edge-label" x="271" y="150">pipe, -e</text>
    <g class="node node--proc"><rect x="1" y="70" width="180" height="60" rx="8" /><text x="91" y="92">a result set</text><text x="91" y="114">from the server</text></g>
    <g class="node node--ok"><rect x="311" y="10" width="210" height="60" rx="8" /><text x="416" y="32">ASCII table</text><text x="416" y="54">boxes and borders</text></g>
    <g class="node node--muted"><rect x="311" y="130" width="210" height="60" rx="8" /><text x="416" y="152">tab-separated</text><text x="416" y="174">easy for scripts</text></g>
    <g class="node node--call"><rect x="561" y="10" width="180" height="60" rx="8" /><text x="651" y="32">\G</text><text x="651" y="54">one field a line</text></g>
    <g class="node node--call"><rect x="561" y="130" width="180" height="60" rx="8" /><text x="651" y="152">-t table</text><text x="651" y="174">-N no header</text></g>
  </svg>
  <figcaption>The format follows where the output goes; options and <code>\G</code> override it</figcaption>
</figure>

## Looking around

```
mysql> SHOW DATABASES;
+--------------------+
| Database           |
+--------------------+
| information_schema |
| mysql              |
| performance_schema |
| shop               |
| sys                |
+--------------------+
mysql> USE shop;
mysql> SHOW TABLES;
+----------------+
| Tables_in_shop |
+----------------+
| customers      |
| order_items    |
| orders         |
| products       |
+----------------+
mysql> DESCRIBE orders;
+-------------+-----------------+------+-----+-------------------+-------------------+
| Field       | Type            | Null | Key | Default           | Extra             |
+-------------+-----------------+------+-----+-------------------+-------------------+
| id          | bigint unsigned | NO   | PRI | NULL              | auto_increment    |
| customer_id | bigint unsigned | NO   | MUL | NULL              |                   |
| status      | varchar(20)     | NO   |     | new               |                   |
| ordered_at  | datetime        | NO   |     | CURRENT_TIMESTAMP | DEFAULT_GENERATED |
+-------------+-----------------+------+-----+-------------------+-------------------+
```

`DESCRIBE` is short and misses the constraints. `Key` shows `PRI` (primary key), `UNI` (unique) or `MUL` (an indexed column that repeats; here the index behind the foreign key). The complete definition is `SHOW CREATE TABLE`, usually with `\G`:

```
mysql> SHOW CREATE TABLE customers\G
*************************** 1. row ***************************
       Table: customers
Create Table: CREATE TABLE `customers` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `name` varchar(100) NOT NULL,
  `country` char(2) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
```

That output is also what you hand to a colleague who asks "what does that table look like". Note `ENGINE=InnoDB` (the engine you want almost always) and the collation, which decides how text compares and sorts.

| Want to see | Statement |
|---|---|
| databases / tables / columns | `SHOW DATABASES`, `SHOW TABLES`, `SHOW COLUMNS FROM t` |
| table type and engine | `SHOW FULL TABLES`, `SHOW TABLE STATUS LIKE 't'` |
| indexes | `SHOW INDEX FROM t` |
| the exact DDL | `SHOW CREATE TABLE t` |
| rights of an account | `SHOW GRANTS FOR 'shop_app'@'%'` |
| size of every table | `SELECT table_name, ROUND((data_length + index_length) / 1024) AS kb FROM information_schema.tables WHERE table_schema = 'shop'` |
| warnings of the last statement | `SHOW WARNINGS` |
| who am I, which server | `SELECT CURRENT_USER(), @@hostname, @@version, @@port` |

`SHOW ... LIKE 'pattern'` filters by name (`%` and `_` are wildcards). For anything these statements cannot answer, query `information_schema`, which both engines have.

```
mysql> status
--------------
mysql  Ver 8.4.13 for Linux on aarch64 (MySQL Community Server - GPL)

Connection id:		29
Current database:	shop
Current user:		root@localhost
SSL:			Not in use
Server version:		8.4.13 MySQL Community Server - GPL
Connection:		Localhost via UNIX socket
Server characterset:	utf8mb4
Client characterset:	utf8mb4
UNIX socket:		/var/run/mysqld/mysqld.sock
Uptime:			1 min 53 sec
--------------
```

## Running scripts

```
mysql> SOURCE /tmp/shop-my.sql
```

or from the shell:

```
$ mysql -u root -p < shop-my.sql
$ mysql -u root -p shop -e "SELECT COUNT(*) FROM orders"
```

| Option | Effect |
|---|---|
| `-e "SQL"` | run the statement and exit |
| `-t` | table format even when piped |
| `-N` | no column-name header |
| `-B` | batch: tab-separated, no table drawing, no history |
| `-s` | silent: terse output, values only |
| `-E` | vertical output for every statement |
| `-f`, `--force` | keep going after an SQL error |
| `-U`, `--safe-updates` | refuse `UPDATE` and `DELETE` that have no key in `WHERE` |
| `--show-warnings` | print warnings after each statement |
| `-A` | skip the table and column name scan at start, much faster on a server with thousands of tables |

For scripts, `-N -B` gives values only:

```
$ mysql -N -B shop -e "SELECT id, status FROM orders LIMIT 2"
1	delivered
2	delivered
```

Errors work the opposite way from `psql`'s default. By default `mysql` **stops at the first error and exits 1**; with `--force` it continues and exits 0, so a half-failed script looks like a success. Run deploy scripts without `--force`. Compare a three-line file whose second statement names a table that does not exist:

```
$ mysql shop < t.sql; echo "rc=$?"
1
1
ERROR 1146 (42S02) at line 2: Table 'shop.nope' doesn't exist
rc=1
$ mysql --force shop < t.sql; echo "rc=$?"
1
1
ERROR 1146 (42S02) at line 2: Table 'shop.nope' doesn't exist
3
3
rc=0
```

The safe-updates option is a good habit in a production shell. It blocks a `DELETE` or `UPDATE` that would touch every row because you forgot a `WHERE`:

```
$ mysql --safe-updates shop -e 'DELETE FROM orders WHERE status = "new"'
ERROR 1175 (HY000) at line 1: You are using safe update mode and you tried to update a table without a WHERE that uses a KEY column.
```

`status` has no index, so it is refused; `WHERE id = 5` would pass. (Put `safe-updates` in the `[mysql]` group of `~/.my.cnf` to make it the default for your own shell.)

> **Note:** In MySQL, `SELECT 1/0` is not an error: it returns `NULL` and a warning. Division by zero is an error only in data changes under strict mode. When a statement "worked" but the result looks wrong, run `SHOW WARNINGS`.

> **Key idea:** In `mysql`, `SHOW` statements and `DESCRIBE` orient you, `\G` and `-t`/`-N` shape output, and scripts should run without `--force` so the first error stops them.
