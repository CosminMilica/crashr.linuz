---
title: "Logical replication"
order: 4
level: replication
summary: "Copy chosen PostgreSQL tables with a publication and a subscription: set-up, the initial copy, what is not copied (DDL, sequences before 19, tables without replica identity) and how a conflict stops the stream."
topics: ["publication", "subscription", "wal_level = logical", "replica identity"]
takeaways:
  - "Logical replication needs `wal_level = logical` on the publisher, a `CREATE PUBLICATION`, and a `CREATE SUBSCRIPTION` on the subscriber."
  - "The subscriber is a normal writable database: create the tables first (`pg_dump --schema-only`); DDL is never replicated."
  - "`UPDATE` and `DELETE` on a published table need a primary key or `REPLICA IDENTITY`, or they fail on the publisher."
  - "A new published table needs `GRANT SELECT` for the replication role and `REFRESH PUBLICATION` on the subscriber."
  - "A conflict such as `insert_exists` stops the apply worker and the slot keeps WAL until you fix the row."
---

## Publish tables, subscribe to them

Streaming replication copies a whole cluster. **Logical replication** copies selected tables as row changes, and the receiving side is an ordinary database that you can write to, index differently and run on another major version. It is the tool for upgrades with little downtime (the Upgrades & migrations section), for sending a few tables to another system and for merging data from several places.

<figure class="flow" style="--w: 754px">
  <svg viewBox="-2 -2 754 142" role="img" aria-label="Logical replication. On the publisher, the source tables write WAL; a walsender with a logical slot decodes it into row changes and sends them to the apply worker on the subscriber, which writes the target tables. Separately, table sync workers copy the existing rows once with COPY from the source tables to the target tables.">
    <defs><marker id="a1504-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="0" width="150" height="44" rx="8" /><text x="75" y="22">source tables</text></g>
    <g class="node node--proc"><rect x="200" y="0" width="150" height="44" rx="8" /><text x="275" y="22">slot, walsender</text></g>
    <g class="node node--ok"><rect x="400" y="0" width="150" height="44" rx="8" /><text x="475" y="22">apply worker</text></g>
    <g class="node node--ok"><rect x="600" y="0" width="150" height="44" rx="8" /><text x="675" y="22">target tables</text></g>
    <path class="edge" d="M150 22H190" marker-end="url(#a1504-arrow)" />
    <path class="edge" d="M350 22H390" marker-end="url(#a1504-arrow)" />
    <path class="edge" d="M550 22H590" marker-end="url(#a1504-arrow)" />
    <path class="edge" d="M75 44V104H675V54" marker-end="url(#a1504-arrow)" />
    <text class="edge-label" x="375" y="76">row changes (pgoutput)</text>
    <text class="edge-label" x="375" y="124">one-time COPY by table sync workers</text>
  </svg>
  <figcaption>New changes flow through the slot; existing rows are copied once, in parallel, by separate workers</figcaption>
</figure>

| Term | Where | Is |
|---|---|---|
| **publication** | publisher | a named set of tables (or all tables, or all sequences) and the operations to send |
| **subscription** | subscriber | a connection string plus the publications to follow |
| **logical slot** | publisher | created by the subscription; remembers how far the subscriber has read |
| **replica identity** | each published table | the columns that identify a row for `UPDATE` and `DELETE`: the primary key by default |

## Set it up

The publisher needs `wal_level = logical`, which needs a restart; the default is `replica`.

```
postgres=# SHOW wal_level;
 wal_level 
-----------
 logical
(1 row)
```

Publish the shop tables, and create a role for the subscriber. It needs `REPLICATION` to open the stream and `SELECT` on the tables for the initial copy. Because the connection names the database, no `pg_hba.conf` line with the word `replication` is needed, only one that matches the database and role.

```
shop=# CREATE PUBLICATION shop_pub FOR TABLE customers, products, orders, order_items;
CREATE PUBLICATION
shop=# CREATE ROLE shop_sub WITH LOGIN REPLICATION PASSWORD 'sub-pw';
shop=# GRANT SELECT ON customers, products, orders, order_items TO shop_sub;
```

On the subscriber, the tables must exist first. Dump the structure from the publisher and load it, then subscribe:

```
$ pg_dump -U postgres --schema-only shop > schema.sql
$ psql -U postgres -c "CREATE DATABASE shop"
$ psql -U postgres -d shop -f schema.sql
```

```
shop=# CREATE SUBSCRIPTION shop_sub
shop-#   CONNECTION 'host=pg-pub dbname=shop user=shop_sub password=sub-pw'
shop-#   PUBLICATION shop_pub;
NOTICE:  created replication slot "shop_sub" on publisher
CREATE SUBSCRIPTION
```

The subscription created a slot on the publisher, copied the existing rows and then switched to streaming. The state of each table:

```
shop=# SELECT srrelid::regclass, srsubstate FROM pg_subscription_rel;
   srrelid   | srsubstate 
-------------+------------
 products    | r
 order_items | r
 orders      | r
 customers   | r
(4 rows)
```

`srsubstate` is `i` (initialize), `d` (copying data), `s` (copy done) or `r` (ready, streaming). On the publisher the slot is the thing to watch, and the subscription appears in `pg_stat_replication` like a standby (its `application_name` is the subscription name):

```
shop=# SELECT slot_name, plugin, slot_type, active, confirmed_flush_lsn FROM pg_replication_slots;
 slot_name |  plugin  | slot_type | active | confirmed_flush_lsn 
-----------+----------+-----------+--------+---------------------
 shop_sub  | pgoutput | logical   | t      | 0/01C3ACE0
(1 row)
```

On the subscriber, `pg_stat_subscription` has the worker and `pg_stat_subscription_stats` counts errors and conflicts. Settings: the subscriber's `max_logical_replication_workers` (4), `max_sync_workers_per_subscription` (2) and `max_active_replication_origins` (10) are the defaults to raise when you add many subscriptions or tables.

> **Note:** keep the password out of the connection string in real use: put it in the `.pgpass` of the `postgres` user on the subscriber, as for a standby, or use a client certificate.

## What it does not copy

Logical replication moves rows and nothing else. Each item below was tried on the pair above.

| Not replicated | What you see | What to do |
|---|---|---|
| **DDL** (new column, new table, new index) | the apply worker fails when a row arrives that does not fit | apply the same change on the subscriber first |
| **sequences**, before 19 or if not published | the subscriber's `customers_id_seq` stays at `last_value 1`, `is_called f` while the ids are copied | publish them with `FOR ALL SEQUENCES` (19) and run `ALTER SUBSCRIPTION ... REFRESH SEQUENCES` before a switchover |
| **tables without a key** | `UPDATE`/`DELETE` fail on the publisher | add a primary key, or `ALTER TABLE ... REPLICA IDENTITY FULL` (it sends whole old rows) |
| **large objects**, views, foreign tables | not supported | store data in normal tables |

Adding a column on the publisher and then updating a row:

```
ERROR:  logical replication target relation "public.customers" is missing replicated column: "phone"
CONTEXT:  processing remote data for replication origin "pg_16459" during message type "UPDATE" in transaction 677, finished at 0/01BD9FC8
```

The worker restarts every few seconds and fails again. `ALTER TABLE customers ADD COLUMN phone text` on the subscriber fixes it, and the stream continues where it stopped. Additive changes go to the subscriber first, then to the publisher.

The lab also has a small table, `audit_log (at timestamptz, note text)`, created on both sides and published, with no primary key. It refuses updates on the publisher itself, so the application sees the error:

```
shop=# UPDATE audit_log SET note = 'b';
ERROR:  cannot update table "audit_log" because it does not have a replica identity and publishes updates
HINT:  To enable updating the table, set REPLICA IDENTITY using ALTER TABLE.
```

Sequences in 19: publish them, subscribe again to the new publication, grant `SELECT` on them, then refresh after the publisher has moved on:

```
shop=# CREATE PUBLICATION shop_seq_pub FOR ALL SEQUENCES;
shop=# GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO shop_sub;
```

```
shop=# ALTER SUBSCRIPTION shop_sub ADD PUBLICATION shop_seq_pub;
shop=# ALTER SUBSCRIPTION shop_sub REFRESH PUBLICATION;
shop=# ALTER SUBSCRIPTION shop_sub REFRESH SEQUENCES;
shop=# SELECT last_value, is_called FROM customers_id_seq;
 last_value | is_called 
------------+-----------
         49 | t
(1 row)
```

### A new table needs a grant

Adding a table to a publication is two steps, and a missing grant is the usual failure:

```
shop=# ALTER PUBLICATION shop_pub ADD TABLE audit_log;
shop=# ALTER SUBSCRIPTION shop_sub REFRESH PUBLICATION;
```

The subscriber's log then repeats this, and the table stays in state `d`:

```
ERROR:  could not start initial contents copy for table "public.audit_log": ERROR:  permission denied for table audit_log
```

`GRANT SELECT ON audit_log TO shop_sub;` on the publisher fixes it; the next retry copies the table and the state becomes `r`.

## Conflicts

The subscriber is writable, so it can disagree with the publisher. If a row arrives that breaks a unique constraint, the apply worker stops:

```
ERROR:  conflict detected on relation "public.customers": conflict=insert_exists
DETAIL:  Could not apply remote change: remote row (50, local@example.com, Remote, RO, 2026-12-23 13:13:38.661448+00, null).
	Key already exists in unique index "customers_email_key", modified in transaction 732: key (email)=(local@example.com), local row (1000, local@example.com, Local, RO, 2026-12-23 13:13:38.612267+00, null).
```

```
shop=# SELECT apply_error_count, confl_insert_exists FROM pg_stat_subscription_stats;
 apply_error_count | confl_insert_exists 
-------------------+---------------------
                 5 |                   2
(1 row)
```

Nothing is skipped: the worker keeps retrying the same transaction. Remove or change the local row and replication resumes by itself. An `UPDATE` or `DELETE` for a row that is missing on the subscriber is only skipped and counted (`update_missing`, `delete_missing`), so differences there go unnoticed. Turn on `track_commit_timestamp` on the subscriber if you also want to detect rows that another origin has changed (`update_origin_differs`).

While a worker is stuck the publisher's slot cannot move, and WAL piles up in `pg_wal` as described in [Disk space]({{ site.baseurl }}{% link _db/09-08-disk-space.md %}). Alert on the subscription's error count and on slot lag, and treat the subscriber as read-only for replicated tables.

| Choose | When |
|---|---|
| streaming (physical) | a full copy for availability or read scaling, same major version |
| logical | a subset of tables, another major version, a writable copy, feeding another system |

> **Key idea:** a publication and a subscription copy rows of chosen tables to a writable database, but not DDL, so you create and change the tables on both sides yourself, give every table a key, grant the role `SELECT`, and clear conflicts quickly because a stuck subscriber holds WAL on the publisher.
