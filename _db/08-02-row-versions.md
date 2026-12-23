---
title: "Row versions"
order: 2
level: storage-internals
summary: "What an UPDATE, a DELETE and a ROLLBACK leave on a PostgreSQL page: xmin and xmax, the ctid chain, line pointer states, HOT updates and the index entries a normal update adds."
topics: ["xmin", "xmax", "HOT update", "line pointer"]
takeaways:
  - "An `UPDATE` writes a new row version with a new `ctid`; the old version stays on the page with its `xmax` set."
  - "`t_ctid` of an old version points at the newer one, so a chain of versions can be followed inside a page."
  - "An update of an indexed column adds an entry to every index; a HOT update (no indexed column changed) adds none."
  - "A rollback does no undo work in PostgreSQL: the aborted version just stays in the table until VACUUM."
  - "Line pointers move between unused, normal, redirect and dead; VACUUM turns dead versions into reusable space."
---

## An update is an insert

The Transactions section showed MVCC from the SQL side: readers see a snapshot and never wait for writers. This lesson shows what that costs on the page. PostgreSQL never edits a row in place. An `UPDATE` writes a **new version** of the row, and the old version stays where it is until nobody can need it.

Take one line of `order_items` and update it twice:

```
shop=# SELECT ctid, xmin, xmax, quantity FROM order_items WHERE order_id = 12 AND product_id = 6;
  ctid  | xmin | xmax | quantity
--------+------+------+----------
 (0,20) |  671 |    0 |        2
(1 row)

shop=# UPDATE order_items SET quantity = 3 WHERE order_id = 12 AND product_id = 6;
shop=# UPDATE order_items SET quantity = 4 WHERE order_id = 12 AND product_id = 6;
shop=# SELECT ctid, xmin, xmax, quantity FROM order_items WHERE order_id = 12 AND product_id = 6;
  ctid  | xmin | xmax | quantity
--------+------+------+----------
 (0,27) |  680 |    0 |        4
(1 row)
```

A query sees one row, at line pointer 27. The page holds three:

```
shop=# SELECT lp, lp_flags AS flags, t_xmin, t_xmax, t_ctid,
shop-#        array_to_string(array(SELECT f FROM unnest(raw_flags) f WHERE f ~ 'UPDATED|ONLY'), ' ') AS chain
shop-#   FROM heap_page_items(get_raw_page('order_items', 0)),
shop-#        LATERAL heap_tuple_infomask_flags(t_infomask, t_infomask2)
shop-#  WHERE lp IN (20, 26, 27);
 lp | flags | t_xmin | t_xmax | t_ctid |                     chain
----+-------+--------+--------+--------+-----------------------------------------------
 20 |     1 |    671 |    679 | (0,26) | HEAP_HOT_UPDATED
 26 |     1 |    679 |    680 | (0,27) | HEAP_UPDATED HEAP_HOT_UPDATED HEAP_ONLY_TUPLE
 27 |     1 |    680 |      0 | (0,27) | HEAP_UPDATED HEAP_ONLY_TUPLE
(3 rows)
```

Read the three versions like a linked list:

| Column | Meaning | Here |
|---|---|---|
| `t_xmin` | the transaction that created this version | 671, then 679, then 680 |
| `t_xmax` | the transaction that ended it (deleted it, or replaced it by an update); 0 while it is current | 679 and 680 on the two old versions |
| `t_ctid` | the address of the **newer** version; a current row points at itself | 20 → 26 → 27, and 27 points at itself |
| `lp_flags` | state of the line pointer (see the table below) | 1, all normal |

Whether a version is visible to you is decided from `xmin` and `xmax` and the commit status of those transactions, kept in `pg_xact` (the commit status files in the data directory). To avoid asking `pg_xact` every time, the first reader that finds out a transaction committed sets a flag on the row, a **hint bit** (`HEAP_XMIN_COMMITTED` and friends in `t_infomask`). That is also why a plain `SELECT` can dirty a page.

A `DELETE` is the same story with no new version: it only sets `xmax`.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 244" role="img" aria-label="Two states of the same page. After two updates there are three versions: line pointer 20 with xmax 679, line pointer 26 with xmax 680, and line pointer 27 which is live; each ctid points to the next version. After VACUUM, line pointer 20 is a redirect to 27, line pointer 26 is unused and free for reuse, and line pointer 27 is live.">
    <defs><marker id="a0802-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="68" y="50">two updates</text>
    <g class="node node--muted"><rect x="150" y="16" width="170" height="56" rx="8" /><text x="235" y="34">lp 20</text><text x="235" y="56">xmax 679</text></g>
    <g class="node node--muted"><rect x="355" y="16" width="170" height="56" rx="8" /><text x="440" y="34">lp 26</text><text x="440" y="56">xmax 680</text></g>
    <g class="node node--ok"><rect x="560" y="16" width="170" height="56" rx="8" /><text x="645" y="34">lp 27</text><text x="645" y="56">live</text></g>
    <path class="edge" d="M320 44H345" marker-end="url(#a0802-arrow)" />
    <path class="edge" d="M525 44H550" marker-end="url(#a0802-arrow)" />
    <text class="edge-label" x="337" y="10">ctid</text>
    <text class="edge-label" x="541" y="10">ctid</text>
    <text class="edge-label" x="68" y="160">after VACUUM</text>
    <g class="node node--call"><rect x="150" y="126" width="170" height="56" rx="8" /><text x="235" y="144">lp 20</text><text x="235" y="166">redirect to 27</text></g>
    <g class="node node--muted"><rect x="355" y="126" width="170" height="56" rx="8" /><text x="440" y="144">lp 26</text><text x="440" y="166">unused</text></g>
    <g class="node node--ok"><rect x="560" y="126" width="170" height="56" rx="8" /><text x="645" y="144">lp 27</text><text x="645" y="166">live</text></g>
    <path class="edge" d="M235 182V212H645V192" marker-end="url(#a0802-arrow)" />
    <text class="edge-label" x="440" y="232">indexes still point at lp 20</text>
  </svg>
  <figcaption>VACUUM removes the dead versions but keeps lp 20 as a signpost, because index entries still hold that address</figcaption>
</figure>

## Line pointer states

The pointer array is what makes the cleanup possible. Each pointer is in one of four states (`lp_flags`):

| `lp_flags` | State | Meaning |
|---|---|---|
| 0 | unused | free; a new row may take this slot |
| 1 | normal | points at a row version, live or dead |
| 2 | redirect | no data of its own; `lp_off` holds the number of another pointer on the page |
| 3 | dead | the version is gone, but an index entry may still point here, so the slot cannot be reused yet |

Run `VACUUM` and look at the same slots:

```
shop=# VACUUM order_items;
VACUUM
shop=# SELECT lp, lp_flags AS flags, lp_off, lp_len, t_xmin, t_xmax, t_ctid
shop-#   FROM heap_page_items(get_raw_page('order_items', 0)) WHERE lp IN (20, 26, 27);
 lp | flags | lp_off | lp_len | t_xmin | t_xmax | t_ctid
----+-------+--------+--------+--------+--------+--------
 20 |     2 |     27 |      0 |        |        |
 26 |     0 |      0 |      0 |        |        |
 27 |     1 |   6792 |     51 |    680 |      0 | (0,27)
(3 rows)
```

Pointer 26 is unused, its bytes are free space again, and pointer 20 became a redirect to 27 (`lp_off` is 27 here, a pointer number and not a byte offset). Anything that holds the address `(0,20)` still finds the live row.

## HOT updates

Look at the two updates above: the flags `HEAP_HOT_UPDATED` and `HEAP_ONLY_TUPLE` mark a **heap-only tuple** (HOT) update. It is possible when two conditions hold:

1. the update changes no column that is part of any index, and
2. the new version fits on the same page as the old one.

Then no index needs a new entry: the existing entries point at the first version (pointer 20), and the page follows the chain from there. Old links in the middle of the chain can be cleaned up by any query that touches the page, without a `VACUUM`.

Now change a column that **is** indexed, the unique email of customer 1:

```
shop=# UPDATE customers SET email = 'ana.p@example.com' WHERE id = 1;
shop=# SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('customers', 0)) WHERE lp IN (1, 9);
 lp | t_xmin | t_xmax | t_ctid
----+--------+--------+--------
  1 |    668 |    681 | (0,9)
  9 |    681 |      0 | (0,9)
(2 rows)

shop=# SELECT itemoffset, ctid FROM bt_page_items('customers_pkey', 1) WHERE ctid IN ('(0,1)', '(0,9)');
 itemoffset | ctid
------------+-------
          1 | (0,1)
          2 | (0,9)
(2 rows)

shop=# SELECT itemoffset, ctid FROM bt_page_items('customers_email_key', 1) WHERE ctid IN ('(0,1)', '(0,9)');
 itemoffset | ctid
------------+-------
          1 | (0,9)
          2 | (0,1)
(2 rows)
```

The primary key index now has two entries for customer 1, one per version, and so has the email index. Every index of the table got a new entry for a one-column update, and the entries for the old version stay until `VACUUM` removes them. A table with six indexes pays seven writes per non-HOT update. The counters in `pg_stat_user_tables` show how often you get the cheap path:

```
shop=# SELECT pg_stat_force_next_flush();
shop=# SELECT relname, n_tup_upd, n_tup_hot_upd FROM pg_stat_user_tables
shop-#  WHERE relname IN ('order_items', 'customers') ORDER BY 1;
   relname   | n_tup_upd | n_tup_hot_upd
-------------+-----------+---------------
 customers   |         1 |             0
 order_items |         2 |             2
(2 rows)
```

To raise the share of HOT updates on a hot table, do not index columns that change often (a `status` or `updated_at` column is the classic case) and leave room on each page with a lower `fillfactor`:

```
ALTER TABLE orders SET (fillfactor = 85);
```

The setting only affects pages written afterwards; existing pages keep their fill until the table is rewritten.

## Rollback leaves a version behind

What if the transaction does not commit? There is nothing to undo, because the old version was never touched:

```
shop=# BEGIN;
shop=*# SELECT pg_current_xact_id();
 pg_current_xact_id
--------------------
                682
(1 row)

shop=*# UPDATE products SET price = 99 WHERE sku = 'KB-001';
UPDATE 1
shop=*# ROLLBACK;
ROLLBACK
shop=# SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('products', 0))
shop-#  WHERE t_xmin = '682'::xid OR t_xmax = '682'::xid;
 lp | t_xmin | t_xmax | t_ctid
----+--------+--------+--------
  1 |    669 |    682 | (0,7)
  7 |    682 |      0 | (0,7)
(2 rows)

shop=# SELECT pg_xact_status('682');
 pg_xact_status
----------------
 aborted
(1 row)
```

Both versions are still on the page. The new one was created by transaction 682, which `pg_xact` now records as **aborted**, so no snapshot will ever show it, and the old one's `xmax` of 682 is ignored for the same reason. `ROLLBACK` cost almost nothing: PostgreSQL only marked the transaction as aborted. The price is paid later by `VACUUM`, which removes the aborted version, and in the meantime by the table, which is bigger than its live data. The same table under InnoDB works the other way round, as the last lesson of this section shows with numbers.

## What this means for operators

| Fact | Consequence |
|---|---|
| Every update and delete leaves a dead version | a table with heavy churn grows until `VACUUM` reuses the space; the Maintenance section covers autovacuum |
| Dead versions are visible to old snapshots | one long transaction keeps them alive (see "Long transactions" in the Transactions section) |
| Non-HOT updates add an entry to every index | indexes you do not use slow every update and grow with it |
| Space freed by `VACUUM` is reused by the table, not returned to the operating system | a table that shrinks in rows keeps its file size (the lesson on the free space map shows it) |

> **Key idea:** PostgreSQL stores history in the table itself: an update is a new row version, a delete or rollback only marks one, and line pointers let `VACUUM` reclaim the space without breaking index addresses. HOT updates keep indexes untouched; everything else adds an entry to each of them.
