---
title: "Collations"
order: 9
level: changing-data
summary: "Character sets and collations: encoding versus sort order, UTF-8 in both engines, why MySQL's default collation treats a and A as equal, the connection character set, and PostgreSQL locale and collation versions."
topics: ["utf8mb4", "collation", "encoding", "locale"]
takeaways:
  - "Use UTF-8 everywhere: `utf8mb4` in MySQL (`utf8` and `utf8mb3` cannot store emoji) and `UTF8` in PostgreSQL."
  - "An encoding says how characters become bytes; a collation says how they compare, sort and match in a unique key."
  - "MySQL 8.4's default `utf8mb4_0900_ai_ci` ignores case and accents, so `ANA@x.com` clashes with `ana@x.com`."
  - "PostgreSQL compares case-sensitively; use `lower()`, `ILIKE` or a non-deterministic collation for the other case."
  - "The client's character set must match what it sends; a latin1 connection to a utf8mb4 table mangles text without an error."
---

## Two settings, two jobs

Text is stored as bytes. Two settings decide what those bytes mean:

| Setting | Question it answers | Example |
|---|---|---|
| **Encoding** (MySQL: character set) | how is each character turned into bytes? | UTF-8: `é` is 2 bytes, an emoji is 4 |
| **Collation** (PostgreSQL also: locale) | which strings are equal, and in what order do they sort? | is `a` before `B`? is `e` equal to `é`? |

The encoding of a database is hard to change later, so choose once: **UTF-8**. It holds every language and is what clients, JSON and the web already speak. Both containers used for this course answer with it:

```
shop=# SELECT datname, pg_encoding_to_char(encoding) AS encoding, datlocprovider AS provider, datcollate, datctype
shop-# FROM pg_database ORDER BY datname;
  datname  | encoding | provider | datcollate |  datctype  
-----------+----------+----------+------------+------------
 postgres  | UTF8     | c        | en_US.utf8 | en_US.utf8
 shop      | UTF8     | c        | en_US.utf8 | en_US.utf8
 template0 | UTF8     | c        | en_US.utf8 | en_US.utf8
 template1 | UTF8     | c        | en_US.utf8 | en_US.utf8
(4 rows)

mysql> SELECT SCHEMA_NAME, DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME
    -> FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = 'shop';
+-------------+----------------------------+------------------------+
| SCHEMA_NAME | DEFAULT_CHARACTER_SET_NAME | DEFAULT_COLLATION_NAME |
+-------------+----------------------------+------------------------+
| shop        | utf8mb4                    | utf8mb4_0900_ai_ci     |
+-------------+----------------------------+------------------------+
```

Compare the byte count with the character count to see UTF-8 at work:

```
shop=# SELECT length('😀'), octet_length('😀'), length('é'), octet_length('é');
 length | octet_length | length | octet_length 
--------+--------------+--------+--------------
      1 |            4 |      1 |            2
(1 row)
```

MySQL's `CHAR_LENGTH` and `LENGTH` do the same split (characters and bytes). This is why a `VARCHAR(255)` in `utf8mb4` can need up to 1020 bytes, and why a limit that counts bytes can cut a name that looks short.

## PostgreSQL: set once per database

The encoding and the default collation are fixed in `CREATE DATABASE` (and, for the cluster, at `initdb`, as the Installing section showed). The `postgres` image above uses `UTF8` with the operating system's `en_US.utf8` locale, taken from the C library (`provider` `c`, meaning libc). You can create a database with other settings, but the encoding must fit the locale, and a different one needs `TEMPLATE template0`:

```
shop=# CREATE DATABASE shop_latin ENCODING 'LATIN1' TEMPLATE template1;
ERROR:  encoding "LATIN1" does not match locale "en_US.utf8"
DETAIL:  The chosen LC_CTYPE setting requires encoding "UTF8".
```

An encoding named `SQL_ASCII` exists, and it is not what the name suggests: the server accepts any bytes and does no checking or conversion, so a database in it can fill with a mix of encodings that no one can undo. Avoid it for new databases.

### Sorting and comparing

The default collation decides `ORDER BY`, comparisons with `<`, and the order of every B-tree index on a text column. It is **case-sensitive**: `'ana@example.com' = 'ANA@example.com'` is false. Sorting depends on the collation:

```
shop=# SELECT word FROM w ORDER BY word;
  word  
--------
 apple
 Apple
 Banana
 cherry
 éclair
 zebra
(6 rows)

shop=# SELECT word FROM w ORDER BY word COLLATE "C";
  word  
--------
 Apple
 Banana
 apple
 cherry
 zebra
 éclair
(6 rows)
```

(`w` is a scratch table with those six words.) The language-aware order puts `apple` and `Apple` together and `éclair` among the e-words, while `"C"` compares raw bytes: all capitals first, and `é` after `z`. `"C"` is faster and never changes, which is why some schemas use it for keys that never need human sorting; use a language collation for text that people read in sorted lists.

For case-insensitive matching you have three tools:

| Tool | How | Catch |
|---|---|---|
| `lower(col)` | compare and index `lower(email)` | every query must use the same expression; add an expression index (Indexes section) |
| `ILIKE` | case-insensitive `LIKE` | plain `LIKE` stays case-sensitive |
| a non-deterministic ICU collation | the column itself compares case-insensitively | slower, and some pattern-matching operations are not possible |

```
shop=# CREATE COLLATION ci (provider = icu, locale = 'und-u-ks-level2', deterministic = false);
CREATE COLLATION
shop=# CREATE TEMP TABLE e (email text COLLATE ci UNIQUE);
shop=# INSERT INTO e VALUES ('ana@example.com');
INSERT 0 1
shop=# INSERT INTO e VALUES ('ANA@example.com');
ERROR:  duplicate key value violates unique constraint "e_email_key"
DETAIL:  Key (email)=(ANA@example.com) already exists.
```

The ICU libraries are built into the official image, so this works there; check `SELECT collname FROM pg_collation WHERE collprovider = 'i'` on your own server. Drop the demo collation when you are done (`DROP COLLATION ci`, after its table is gone).

### Collation versions: the quiet index breaker

An index on text stores values in the order of the collation. If a new C-library or ICU version changes that order for some strings, the old index is silently wrong: lookups miss rows or a unique key allows duplicates. PostgreSQL records the version a database was created with and can compare it with what the operating system provides now:

```
shop=# SELECT datname, datcollversion, pg_database_collation_actual_version(oid) AS actual
shop-# FROM pg_database WHERE datname = 'shop';
 datname | datcollversion | actual 
---------+----------------+--------
 shop    | 2.41           | 2.41
(1 row)
```

Here `2.41` is the C library's version. When the two columns differ (after you move the data directory to a host with a newer glibc, or upgrade the OS under a running cluster), the server also logs a `version mismatch` warning when the collation is used. The fix is to rebuild every index that depends on the collation (`REINDEX DATABASE`, ideally one index at a time with `CONCURRENTLY`), and then run `ALTER DATABASE shop REFRESH COLLATION VERSION`. A physical standby or a restored base backup on a different OS release is the usual way to run into it. The byte-order `C` collation does not depend on any library, which is one reason some teams choose it for keys.

## MySQL: four levels and a connection

MySQL sets a character set and collation at four levels, each defaulting to the one above, plus the connection:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 214" role="img" aria-label="MySQL character set defaults flow downward: the server, then the database, then the table, then the column, each inheriting from the one before unless it says otherwise. Separately, the client sends text through the connection character set, which must match the client so that the bytes land correctly in the column.">
    <defs><marker id="b0309-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 36H196" marker-end="url(#b0309-head)" />
    <path class="edge" d="M362 36H396" marker-end="url(#b0309-head)" />
    <path class="edge" d="M562 36H596" marker-end="url(#b0309-head)" />
    <path class="edge" d="M242 146H276" marker-end="url(#b0309-head)" />
    <path class="edge" d="M502 146H536" marker-end="url(#b0309-head)" />
    <text class="edge-label" x="380" y="108">defaults inherit downward</text>
    <g class="node node--proc"><rect x="2" y="16" width="160" height="40" rx="8" /><text x="82" y="36">server</text></g>
    <g class="node node--proc"><rect x="198" y="16" width="164" height="40" rx="8" /><text x="280" y="36">database</text></g>
    <g class="node node--proc"><rect x="398" y="16" width="164" height="40" rx="8" /><text x="480" y="36">table</text></g>
    <g class="node node--ok"><rect x="598" y="16" width="160" height="40" rx="8" /><text x="678" y="36">column</text></g>
    <g class="node node--muted"><rect x="2" y="126" width="240" height="40" rx="8" /><text x="122" y="146">client bytes</text></g>
    <g class="node node--call"><rect x="278" y="126" width="224" height="40" rx="8" /><text x="390" y="146">connection charset</text></g>
    <g class="node node--ok"><rect x="538" y="126" width="220" height="40" rx="8" /><text x="648" y="146">stored in column</text></g>
  </svg>
  <figcaption>Stored text inherits from server, database and table down to the column; text in transit passes through the connection character set</figcaption>
</figure>

In 8.4 the server default is `utf8mb4` with the collation `utf8mb4_0900_ai_ci`. Set them at the top (`character-set-server` and `collation-server` in `[mysqld]`) and every new database and table follows. The shop scripts name no character set, so the default applies. You can override per column:

```
mysql> CREATE TEMPORARY TABLE cs (
    ->   a VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci,
    ->   b VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs);
mysql> INSERT INTO cs VALUES ('Ana', 'Ana');
mysql> SELECT a = 'ana', b = 'ana', a = 'ÁNA' FROM cs;
+-----------+-----------+------------+
| a = 'ana' | b = 'ana' | a = 'ÁNA'  |
+-----------+-----------+------------+
|         1 |         0 |          1 |
+-----------+-----------+------------+
```

Read a collation name from the right: `ai` accent-insensitive, `as` accent-sensitive, `ci` case-insensitive, `cs` case-sensitive, `bin` plain bytes. The default `utf8mb4_0900_ai_ci` ignores both case and accents, so a unique key on it treats these as one:

```
mysql> INSERT INTO customers (email, name, country) VALUES ('ANA.POP@example.com', 'Ana Again', 'RO');
ERROR 1062 (23000): Duplicate entry 'ANA.POP@example.com' for key 'customers.email'
```

That is usually what you want for an email column, and a surprise when you expect PostgreSQL behavior, where the same insert succeeds. The `0900` collations also compare trailing spaces (`'a'` is not equal to `'a '`); the older `utf8mb4_general_ci` family does not.

### utf8 means utf8mb3

Older MySQL versions and many old schemas use the name `utf8`, which is `utf8mb3`: at most 3 bytes per character. It cannot hold emoji or many rare characters, and the manual marks it deprecated:

```
mysql> CREATE TEMPORARY TABLE t3 (s VARCHAR(10)) CHARACTER SET utf8mb3;
mysql> INSERT INTO t3 VALUES ('😀');
ERROR 1366 (HY000): Incorrect string value: '\xF0\x9F\x98\x80' for column 's' at row 1
mysql> ALTER TABLE t3 CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
mysql> INSERT INTO t3 VALUES ('😀');
Query OK, 1 row affected (0.00 sec)
```

`CONVERT TO CHARACTER SET` rebuilds the table and converts every text column. Plan it as a heavy change on a big table, and check index sizes: an index on a `VARCHAR(255)` grows by a third in `utf8mb4`.

### The connection character set

The server stores text as the column says, but the client sends bytes in its own character set, and the connection setting tells the server how to read them. When the two disagree, the data is wrong and no error is raised. A `mysql` client started where the shell has no locale (a bare container or a cron job) used `latin1`:

```
mysql> SHOW VARIABLES LIKE 'character_set%';
+--------------------------+--------------------------------+
| Variable_name            | Value                          |
+--------------------------+--------------------------------+
| character_set_client     | latin1                         |
| character_set_connection | latin1                         |
| character_set_database   | utf8mb4                        |
| character_set_filesystem | binary                         |
| character_set_results    | latin1                         |
| character_set_server     | utf8mb4                        |
| character_set_system     | utf8mb3                        |
| character_sets_dir       | /usr/share/mysql-8.4/charsets/ |
+--------------------------+--------------------------------+
```

The database is `utf8mb4`, but `client`, `connection` and `results` are `latin1`. Text written through this connection is converted as latin1 on the way in, and comparisons use `latin1_swedish_ci`: in that session `'a' = 'a '` was true. The fix is on the client: `mysql --default-character-set=utf8mb4`, the same line under `[client]` in an option file, or `SET NAMES utf8mb4` as the first statement of a session. Drivers have their own parameter (`charset=utf8mb4` in most connection strings). With a correct connection, the same query that treated `'e' = 'é'` as true in the default collation gives:

```
mysql> SELECT 'e' = 'é' COLLATE utf8mb4_0900_as_cs AS strict_equal;
+--------------+
| strict_equal |
+--------------+
|            0 |
+--------------+
```

PostgreSQL has the same idea in `client_encoding`, but it converts between the client's encoding and the server's for you and refuses text that cannot be converted, instead of storing a corrupt value.

## PostgreSQL and MySQL side by side

| | PostgreSQL | MySQL 8.4 |
|---|---|---|
| Encoding set at | `CREATE DATABASE` (and `initdb`) | server, database, table or column |
| UTF-8 name | `UTF8` | `utf8mb4` (not `utf8`) |
| Default comparison | case- and accent-sensitive (libc `en_US.utf8` here) | `utf8mb4_0900_ai_ci`, insensitive |
| Case-insensitive unique | `lower()` index or a non-deterministic collation | the default collation |
| Wrong client encoding | converted or refused | silent corruption if the connection setting is wrong |
| Collation upgrade risk | index rebuild needed when the library version changes | collation files ship with the server; changing a column's collation rebuilds its indexes |

> **Note:** Mixing collations in one comparison is an error in both engines (`collation mismatch between explicit collations` in PostgreSQL, `Illegal mix of collations` in MySQL). It usually appears after a table was created from a script with a different default than the rest of the database, so keep one default per server.

> **Key idea:** Use UTF-8 everywhere (`utf8mb4`, never `utf8`, in MySQL), decide on purpose whether comparisons ignore case (MySQL's default does, PostgreSQL's does not), make the client's connection character set match, and in PostgreSQL watch the collation version so an operating-system upgrade does not leave a silently broken index.
