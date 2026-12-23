---
title: "Logical cutover"
order: 3
level: upgrades-and-migrations
summary: "Upgrading PostgreSQL by moving the data instead of the files: dump and restore with the new version's tools, and logical replication from an 18 server to a 19 server with a cutover that takes seconds."
topics: ["pg_dump", "pg_restore", "logical replication", "cutover"]
takeaways:
  - "Dump with the new version's `pg_dump` against the old server: it can read older servers but refuses newer ones."
  - "`pg_dumpall --globals-only` carries roles and tablespaces; per-database dumps do not."
  - "Logical replication copies rows, not schema: load the schema with `pg_dump --schema-only` before `CREATE SUBSCRIPTION`."
  - "Sequences are not replicated from an 18 publisher, so before cutover run `setval` on the new side or inserts fail with duplicate keys."
  - "The cutover is: stop writes, wait until the subscriber has the source's last WAL position, fix sequences, drop the subscription, repoint clients."
---

## Why move the data and not the files

`pg_upgrade` keeps your data directory. Sometimes you cannot: you are changing the operating system, the CPU architecture, the block layout or the encoding, you want to drop bloat at the same time, or the old server must stay writable until the last second. Then you build a **new server** and move the rows. There are two ways, and they trade effort for downtime.

| | Dump and restore | Logical replication |
|---|---|---|
| Downtime | the whole dump plus load | seconds, at cutover |
| Needs | nothing special | `wal_level = logical` on the old server, a primary key (or replica identity) on every table that gets updates or deletes |
| Copies schema | yes | no, you load it first |
| Copies sequences, roles | roles with `pg_dumpall`; sequences yes | sequences no (from an 18 publisher), roles no |
| Old server afterwards | untouched | untouched |

## Dump and restore

For a small database, this is the simplest method that works across any two versions. Run the **new** version's tools against the **old** server: `pg_dump` can read servers older than itself, and refuses servers newer than itself. Two steps, because roles are not inside a database dump:

```
$ pg_dumpall -h pg-old -U postgres --globals-only > globals.sql
$ pg_dump -h pg-old -U postgres -Fd -j 2 -f shop.dir shop
$ ls shop.dir | head -3
3474.dat.gz
3476.dat.gz
3478.dat.gz
```

The directory format (`-Fd`) is the one that allows parallel jobs on both the dump and the restore side. On the new server:

```
$ psql -U postgres -f globals.sql
psql:globals.sql:16: ERROR:  role "postgres" already exists
$ createdb -U postgres shop
$ pg_restore -U postgres -j 2 -d shop shop.dir
$ psql -U postgres -d shop -Atc "select count(*) from order_items"
25
```

The error is the expected one: the file creates every role, including the one that already exists on a fresh server. Read the list of other errors, though, and run `ANALYZE` afterwards (the Statistics lesson), because a restore carries rows and not statistics. The full tool options are in the Backups section. The cost is time: every byte is read, written, and every index is rebuilt, so measure it on a copy before you promise a window.

## Logical replication upgrade

A publication on the old server and a subscription on the new one keep the new server up to date while clients still use the old one. You only pay downtime at the end.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Timeline of a logical replication upgrade. Phase 1, prepare: copy the schema to the new server and create a publication on the old one. Phase 2, sync: create the subscription, which copies the tables and then streams changes while clients keep writing to the old server. Phase 3, cutover: stop writes to the old server, wait for the new one to catch up, set the sequences, drop the subscription. Phase 4: clients connect to the new server.">
    <defs><marker id="b1703-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="2" y="16" style="text-anchor:start">pg-old (18)</text>
    <text class="edge-label" x="2" y="136" style="text-anchor:start">pg-new (19)</text>
    <g class="node node--proc"><rect x="130" y="2" width="470" height="30" rx="6" /><text x="365" y="17">clients read and write</text></g>
    <g class="node node--call"><rect x="610" y="2" width="140" height="30" rx="6" /><text x="680" y="17">writes stopped</text></g>
    <g class="node node--muted"><rect x="130" y="122" width="170" height="30" rx="6" /><text x="215" y="137">schema loaded</text></g>
    <g class="node node--call"><rect x="320" y="122" width="270" height="30" rx="6" /><text x="455" y="137">subscription follows</text></g>
    <g class="node node--ok"><rect x="610" y="122" width="140" height="30" rx="6" /><text x="680" y="137">clients</text></g>
    <path class="edge" d="M455 32V120" marker-end="url(#b1703-head)" />
    <text class="edge-label" x="548" y="82">rows and changes</text>
    <text class="edge-label" x="215" y="196">1 prepare</text>
    <text class="edge-label" x="455" y="196">2 sync</text>
    <text class="edge-label" x="680" y="196">3 cutover</text>
    <text class="edge-label" x="680" y="216">4 repoint</text>
  </svg>
  <figcaption>Clients stay on the old server until the very end; the subscription does the long copy in the background</figcaption>
</figure>

### 1. Prepare

The old server needs `wal_level = logical` (a restart if it was `replica`). Create a publication for all tables, then copy the schema, because logical replication moves rows only:

```
shop=# CREATE PUBLICATION upgrade_pub FOR ALL TABLES;
CREATE PUBLICATION
$ pg_dump -h pg-old -U postgres --schema-only shop | psql -U postgres -d shop
```

(The `shop` database was created on the new server first.) Any table that receives `UPDATE` or `DELETE` needs a primary key or an explicit `REPLICA IDENTITY`, or those statements fail on the old server once it is published.

### 2. Sync

```
shop=# CREATE SUBSCRIPTION upgrade_sub
shop-#   CONNECTION 'host=pg-old dbname=shop user=postgres password=pw'
shop-#   PUBLICATION upgrade_pub;
NOTICE:  created replication slot "upgrade_sub" on publisher
CREATE SUBSCRIPTION
shop=# SELECT srrelid::regclass, srsubstate FROM pg_subscription_rel ORDER BY 1;
   srrelid   | srsubstate 
-------------+------------
 customers   | r
 order_items | r
 orders      | r
 products    | r
```

State `r` means ready: copied, now streaming. The subscription made a replication slot on the old server; if you abandon the migration, drop the subscription so the slot does not pin WAL (the disk risk of unused slots is explained in the Replication section). A change on the old server shows up within a moment:

```
pg-old: INSERT INTO customers (email, name, country) VALUES ('ana@example.com', 'Ana Pop', 'RO');
pg-old: UPDATE orders SET status = 'shipped' WHERE id = 3;
pg-new: SELECT id, email FROM customers WHERE id >= 8 ORDER BY 1;
 id |         email          
----+------------------------
  8 | hugo.silva@example.com
  9 | ana@example.com
```

Use this period to test the application against the new server, read-only, and to compare row counts.

### 3. Cutover

Pause writes on the old server (stop the application, or make the database read-only for the application role), then confirm the new side has everything. The old server's WAL position and the subscriber's received position must match:

```
pg-old:  SELECT pg_current_wal_lsn() AS source_lsn;
 0/1BECD10
pg-new:  SELECT subname, received_lsn, latest_end_lsn FROM pg_stat_subscription;
   subname   | received_lsn | latest_end_lsn 
-------------+--------------+----------------
 upgrade_sub | 0/01BECD10   | 0/01BECD10
```

Now the step people forget. **Sequences are not replicated** by a publisher of version 18 (the newer synchronization feature needs a version 19 publisher), so the identity columns on the new server still start at 1:

```
pg-new: INSERT INTO customers (email, name, country) VALUES ('bob@example.com', 'Bob Ion', 'RO');
ERROR:  duplicate key value violates unique constraint "customers_pkey"
DETAIL:  Key (id)=(1) already exists.
```

Read the last values on the old server and apply them on the new one:

```
pg-old: SELECT 'select setval(' || quote_literal(sequencename) || ', ' || last_value || ');'
        FROM pg_sequences WHERE schemaname = 'public' AND last_value IS NOT NULL;
select setval('customers_id_seq', 9);
select setval('products_id_seq', 6);
select setval('orders_id_seq', 14);
pg-new: (run those three lines)
pg-new: INSERT INTO customers (email, name, country) VALUES ('bob@example.com', 'Bob Ion', 'RO') RETURNING id;
 id 
----
 10
```

Finally drop the subscription (which also drops its slot on the old server), point the application at the new server, and re-enable writes:

```
shop=# DROP SUBSCRIPTION upgrade_sub;
NOTICE:  dropped replication slot "upgrade_sub" on publisher
DROP SUBSCRIPTION
```

### What it does not copy

| Not replicated | What to do |
|---|---|
| schema and DDL changes | freeze DDL during the migration, or apply each change to the new side first |
| sequences (from an 18 publisher) | `setval` at cutover, as above |
| large objects | move them separately |
| roles, grants, extensions, settings | create them on the new server with `pg_dumpall --globals-only` and your configuration management |
| cumulative statistics | run `ANALYZE` on the new server before the cutover |

Keep the old server, switched to read-only, for a few days. If the new one disappoints, you go back by repeating the process in reverse, which is why a short freeze after the cutover is worth it.

> **Key idea:** Dump and restore costs downtime proportional to data size; logical replication moves the long copy into the background and leaves a cutover of seconds, as long as you load the schema first and set the sequences by hand.
