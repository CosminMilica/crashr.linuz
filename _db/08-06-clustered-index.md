---
title: "Clustered index"
order: 6
level: storage-internals
summary: "How InnoDB stores a table: rows inside the primary key B-tree, secondary indexes that carry the primary key, 16 KB pages, tablespaces and .ibd files, and how to measure sizes with INFORMATION_SCHEMA."
topics: ["clustered index", "InnoDB page", ".ibd", "INNODB_INDEXES"]
takeaways:
  - "An InnoDB table is its primary key B-tree: the leaf pages hold the whole rows, in primary key order."
  - "Every secondary index entry stores the primary key value, so a long primary key makes every index bigger."
  - "A query that needs only indexed columns plus the primary key is answered from the secondary index alone (`Using index`)."
  - "InnoDB pages are 16 KB; by default each table is its own `.ibd` file, and `ibdata1` is the system tablespace."
  - "Sizes in `information_schema.tables` are cached statistics; run `ANALYZE TABLE` to refresh them."
---

## The table is the index

PostgreSQL keeps rows in a heap and indexes point into it. **InnoDB has no heap.** The table itself is a B-tree built on the primary key, called the **clustered index**, and its leaf pages hold the complete rows. "Looking up a row by primary key" and "reading the table" are the same operation.

The consequence is visible with the three rows used in the first lesson, inserted out of order:

```
mysql> CREATE TABLE tags (id int PRIMARY KEY, label varchar(20));
mysql> INSERT INTO tags VALUES (3, 'c'), (1, 'a'), (2, 'b');
mysql> SELECT * FROM tags;
+----+-------+
| id | label |
+----+-------+
|  1 | a     |
|  2 | b     |
|  3 | c     |
+----+-------+

mysql> UPDATE tags SET label = 'B' WHERE id = 2;
mysql> SELECT * FROM tags;
+----+-------+
| id | label |
+----+-------+
|  1 | a     |
|  2 | B     |
|  3 | c     |
+----+-------+
```

A full scan walks the leaf pages in key order, so the rows come out sorted by primary key, and an update changes the row where it is. PostgreSQL returned the same rows in insertion order and moved the updated row to a new place (`(0,2)` and then `(0,4)`). (Without `ORDER BY` neither order is a promise, but this is what each engine does in practice.)

This design has practical effects:

| Effect | Why |
|---|---|
| Lookup by primary key is the fastest access | one tree descent reaches the whole row |
| Rows with neighboring keys are neighbors on disk | range scans on the key read few pages |
| Inserting in key order is cheap, random keys are not | a random key lands in the middle of the tree and splits a full page |
| The primary key is not optional in practice | see below |

Page fullness shows the last point. InnoDB aims to leave about 1/16 of a page free; with ascending keys pages end up about 15/16 full, with random keys anywhere from 1/2 to 15/16 full. A random UUID as primary key therefore costs more pages, more cache and more I/O than an auto-increment number.

If you define no primary key, InnoDB uses the first `UNIQUE` index whose columns are all `NOT NULL`, and if there is none it creates a hidden 6-byte row id and clusters on that (`GEN_CLUST_INDEX`). That works, but you cannot use the hidden id yourself, so give every table a primary key.

## Secondary indexes carry the primary key

Every other index is a **secondary index**. Its leaf entries contain the indexed columns *and the primary key value*, and nothing else. To fetch the rest of the row InnoDB takes that key and does a second search in the clustered index.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 194" role="img" aria-label="Two B-trees. The secondary index on email has a root page and leaf pages whose entries hold the email and the primary key id. The clustered index PRIMARY has a root page and leaf pages whose entries hold the id and all the other columns. After finding id 1 in the email index, the search continues in the clustered index starting at its root.">
    <defs><marker id="a0806-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="250" y="10">secondary index: email</text>
    <g class="node node--call"><rect x="0" y="22" width="150" height="44" rx="8" /><text x="75" y="44">root page</text></g>
    <path class="edge" d="M150 44H220" marker-end="url(#a0806-arrow)" />
    <g class="node node--call"><rect x="230" y="22" width="260" height="44" rx="8" /><text x="360" y="44">leaf: email + id</text></g>
    <path class="edge" d="M300 66V92H75V116" marker-end="url(#a0806-arrow)" />
    <text class="edge-label" x="540" y="88">id = 1 found, now search the clustered index</text>
    <text class="edge-label" x="250" y="186">clustered index: PRIMARY</text>
    <g class="node node--proc"><rect x="0" y="122" width="150" height="44" rx="8" /><text x="75" y="144">root page</text></g>
    <path class="edge" d="M150 144H220" marker-end="url(#a0806-arrow)" />
    <g class="node node--ok"><rect x="230" y="122" width="260" height="44" rx="8" /><text x="360" y="144">leaf: id + all columns</text></g>
  </svg>
  <figcaption>A lookup through a secondary index is two tree descents; the second one is skipped when the index already has every column the query needs</figcaption>
</figure>

This has two consequences you will use.

**The primary key is copied into every index.** A table with a 36-character UUID string as key stores those 36 bytes in each secondary entry; an 8-byte `BIGINT` stores 8. The documentation's advice is to keep the primary key short.

**Some queries never touch the clustered index.** If everything the query asks for is already in the secondary entry (the indexed columns plus the key), it is a *covering* query:

```
mysql> EXPLAIN SELECT id FROM customers WHERE email = 'ana.pop@example.com';
+----+-------------+-----------+------------+-------+---------------+-------+---------+-------+------+----------+-------------+
| id | select_type | table     | partitions | type  | possible_keys | key   | key_len | ref   | rows | filtered | Extra       |
+----+-------------+-----------+------------+-------+---------------+-------+---------+-------+------+----------+-------------+
|  1 | SIMPLE      | customers | NULL       | const | email         | email | 1022    | const |    1 |   100.00 | Using index |
+----+-------------+-----------+------------+-------+---------------+-------+---------+-------+------+----------+-------------+
```

`Using index` in `Extra` means the email index alone answered it, because `id` is in every email entry. Selecting `name` as well would force the second lookup. The Indexes section builds on this.

The index list of a table is in `INFORMATION_SCHEMA`. For `customers` and for a bigger table, `events`, added in the PostgreSQL lessons and created here with the same shape (300,000 rows):

```
mysql> CREATE TABLE events (
    ->     id          bigint unsigned NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ->     customer_id int NOT NULL,
    ->     kind        varchar(20) NOT NULL,
    ->     payload     varchar(200) NOT NULL,
    ->     created_at  datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ->     KEY events_customer_id (customer_id)
    -> ) ENGINE=InnoDB;
mysql> SET SESSION cte_max_recursion_depth = 400000;
mysql> INSERT INTO events (customer_id, kind, payload)
    -> WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 300000)
    -> SELECT 1 + i % 8, ELT(1 + i % 3, 'view', 'cart', 'buy'), REPEAT(MD5(i), 5) FROM n;
Query OK, 300000 rows affected (...)

mysql> SELECT t.name AS table_name, i.name AS index_name, i.type, i.n_fields, i.page_no
    -> FROM information_schema.innodb_indexes i JOIN information_schema.innodb_tables t USING (table_id)
    -> WHERE t.name IN ('shop/customers', 'shop/events') ORDER BY t.name, i.type DESC;
+----------------+--------------------+------+----------+---------+
| table_name     | index_name         | type | n_fields | page_no |
+----------------+--------------------+------+----------+---------+
| shop/customers | PRIMARY            |    3 |        7 |       4 |
| shop/customers | email              |    2 |        2 |       5 |
| shop/events    | PRIMARY            |    3 |        7 |       4 |
| shop/events    | events_customer_id |    0 |        2 |       5 |
+----------------+--------------------+------+----------+---------+
```

`type` 3 is the clustered index, 2 a unique secondary, 0 a plain secondary; `n_fields` is 7 for the clustered index of both tables (the key plus all other columns, plus the two hidden ones described next) and 2 for each secondary: the indexed column and the primary key. `page_no` is the page where the tree's root lives.

## Hidden columns

InnoDB adds fields to every clustered-index record. They are the bridge to the next lessons:

| Hidden field | Size | Holds |
|---|---|---|
| `DB_TRX_ID` | 6 bytes | the id of the last transaction that inserted or updated the row |
| `DB_ROLL_PTR` | 7 bytes | a pointer to the undo record that can rebuild the previous version |
| `DB_ROW_ID` | 6 bytes | a row id, only when the table has no usable primary key |

Where PostgreSQL stores the history of a row as extra versions in the table, InnoDB stores the newest version in the tree and, through `DB_ROLL_PTR`, a way to reach older ones. Secondary index entries carry no such fields: when a secondary entry may be stale, InnoDB goes to the clustered record to check.

## Pages, extents, files

| Unit | Size | Notes |
|---|---|---|
| page | 16 KB | fixed when the instance is initialized (`innodb_page_size`); 4, 8, 32 and 64 KB exist |
| extent | 1 MB = 64 pages | the unit of allocation once a segment is bigger than 32 pages |
| segment | grows by extents | each index has two: one for its leaf pages, one for the rest of the tree |
| tablespace | one or more files | the container of segments |

The kinds of tablespace and the files you saw in [Data directory]({{ site.baseurl }}{% link _db/05-05-data-directory.md %}):

| Tablespace | File | Contains |
|---|---|---|
| file-per-table (default, `innodb_file_per_table`) | `shop/events.ibd` | one table with its indexes |
| system | `ibdata1` | the change buffer area and, if you ask for it, tables |
| general | any `.ibd` path you choose | several tables, made with `CREATE TABLESPACE` |
| undo | `undo_001`, `undo_002` | undo logs (last lesson) |
| temporary | `ibtmp1`, `#innodb_temp/` | internal and temporary tables |

```
mysql> SELECT name, space, row_format, page_size, file_size, allocated_size
    -> FROM information_schema.innodb_tablespaces WHERE name LIKE 'shop/%' ORDER BY space;
+------------------+-------+------------+-----------+-----------+----------------+
| name             | space | row_format | page_size | file_size | allocated_size |
+------------------+-------+------------+-----------+-----------+----------------+
| shop/customers   |     2 | Dynamic    |     16384 |    131072 |         131072 |
| shop/products    |     3 | Dynamic    |     16384 |    131072 |         131072 |
| shop/orders      |     4 | Dynamic    |     16384 |    131072 |         131072 |
| shop/order_items |     5 | Dynamic    |     16384 |    131072 |         131072 |
| shop/tags        |     6 | Dynamic    |     16384 |    114688 |         114688 |
| shop/events      |     7 | Dynamic    |     16384 |  83886080 |       83886080 |
+------------------+-------+------------+-----------+-----------+----------------+
```

```
$ ls -l /var/lib/mysql/shop
-rw-r----- 1 mysql mysql   131072 Dec 23 12:34 customers.ibd
-rw-r----- 1 mysql mysql 83886080 Dec 23 12:34 events.ibd
-rw-r----- 1 mysql mysql   131072 Dec 23 12:34 order_items.ibd
...
```

A table of eight rows already occupies 128 KB (8 pages) and `tags`, with one index and three rows, 112 KB: the tablespace file has its own header pages and rooted trees even when nearly empty. A file size divided by 16384 is the page count.

How full are the pages? The table `INNODB_BUFFER_PAGE` describes every page currently in memory, including how many bytes of each are used. On a big pool this is heavy, so use it only on a test server:

```
mysql> SELECT index_name, count(*) AS pages_cached, sum(number_records) AS records, round(avg(data_size)) AS avg_bytes_used
    -> FROM information_schema.innodb_buffer_page WHERE table_name = '`shop`.`events`' GROUP BY index_name;
+--------------------+--------------+---------+----------------+
| index_name         | pages_cached | records | avg_bytes_used |
+--------------------+--------------+---------+----------------+
| PRIMARY            |         4007 |  304006 |          15116 |
| events_customer_id |          330 |  300329 |          15475 |
+--------------------+--------------+---------+----------------+
```

The primary key pages hold about 15.1 KB of their 16 KB: the "15/16 full" of ascending inserts. (The counts include a few non-leaf pages, which is why the records exceed 300,000.)

## Sizes

```
mysql> SELECT table_name, data_length, index_length, data_free FROM information_schema.tables
    -> WHERE table_schema = 'shop' AND table_name = 'events';
+------------+-------------+--------------+-----------+
| TABLE_NAME | DATA_LENGTH | INDEX_LENGTH | DATA_FREE |
+------------+-------------+--------------+-----------+
| events     |       16384 |        16384 |   6291456 |
+------------+-------------+--------------+-----------+

mysql> ANALYZE TABLE events;
+-------------+---------+----------+----------+
| Table       | Op      | Msg_type | Msg_text |
+-------------+---------+----------+----------+
| shop.events | analyze | status   | OK       |
+-------------+---------+----------+----------+

mysql> SELECT table_name, data_length, index_length, data_free FROM information_schema.tables
    -> WHERE table_schema = 'shop' AND table_name = 'events';
+------------+-------------+--------------+-----------+
| TABLE_NAME | DATA_LENGTH | INDEX_LENGTH | DATA_FREE |
+------------+-------------+--------------+-----------+
| events     |    66682880 |      6832128 |   6291456 |
+------------+-------------+--------------+-----------+
```

The first answer, 16 KB, is **stale on purpose**. `information_schema.tables` serves cached statistics, refreshed after `information_schema_stats_expiry` seconds (a day by default) or by `ANALYZE TABLE`. Never trust the sizes of a table you just loaded or deleted from without refreshing them.

| Column | Means for InnoDB |
|---|---|
| `DATA_LENGTH` | size of the clustered index: the table itself (here 4070 pages of 16 KB) |
| `INDEX_LENGTH` | size of all secondary indexes |
| `DATA_FREE` | free space in the table's own tablespace file, not given back to the operating system |

The sum of the first two is 73.5 MB, while the file is 80 MB: the rest is free and reserved extents. Compare with PostgreSQL for the same data: a 63 MB heap, 6.6 MB primary key and 1.9 MB secondary index, 72 MB in total. For the same data the two engines end up close: 80 MB against 72 MB.

## Long values

A long `VARCHAR`, `TEXT` or `BLOB` is the InnoDB counterpart of TOAST. The default row format, `DYNAMIC`, keeps a value in the row if the whole row fits on the page; if the row does not fit, InnoDB moves its longest columns, whole, to separate **overflow pages** until it does, and the clustered record keeps a 20-byte pointer (`TEXT` and `BLOB` values of 40 bytes or less always stay inline). Unlike PostgreSQL, nothing is compressed unless you choose the `COMPRESSED` row format or page compression. The operator conclusion is the same as there: `SELECT *` on a table with big columns reads the overflow pages, naming only the columns you need does not.

> **Key idea:** InnoDB stores each table as a B-tree on its primary key, with the rows in the leaves, and every other index is a smaller tree that ends in primary key values. Choose a short, ascending primary key, expect two descents unless an index covers the query, and refresh the statistics before trusting sizes.
