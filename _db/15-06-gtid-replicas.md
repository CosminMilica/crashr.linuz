---
title: "GTID replicas"
order: 6
level: replication
summary: "Build a MySQL replica with GTID auto-positioning: seed it with mysqldump, CHANGE REPLICATION SOURCE TO, START REPLICA, read SHOW REPLICA STATUS, secure the link, keep it read-only and spot errant transactions."
topics: ["GTID", "CHANGE REPLICATION SOURCE TO", "SHOW REPLICA STATUS", "super_read_only"]
takeaways:
  - "A GTID is `source_uuid:number`; with `SOURCE_AUTO_POSITION=1` the replica asks for every transaction it does not have yet."
  - "Seed with `mysqldump --single-transaction`: the dump sets `GTID_PURGED`, so the replica starts exactly where the dump ended."
  - "With `caching_sha2_password` the replica needs `SOURCE_SSL=1` or `GET_SOURCE_PUBLIC_KEY=1`, or the I/O thread fails with error 2061."
  - "`read_only` does not stop accounts with `SUPER`; use `super_read_only`, and compare GTID sets to find writes made on the replica."
  - "If the source purged logs the replica needs, error 1236 stops it and you must provision the replica again."
---

## GTIDs

A **global transaction identifier** names one committed transaction: the UUID of the server that first committed it, a colon and a counter. A set is written as ranges.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>5f364a3c-fed4-11f1-873a-16aae45fd6b8</code><small>server_uuid of the source</small></span>
    <span class="part part--plain"><code>:</code><small></small></span>
    <span class="part part--2"><code>1-29</code><small>transactions 1 to 29</small></span>
  </div>
  <figcaption>A GTID set: everything the server with that UUID has committed, from the first to the 29th transaction</figcaption>
</figure>

Without GTIDs, a replica is pointed at a binary log file and a byte position, which you have to read from the source at the exact moment of the copy and get right by hand. With GTIDs the replica tells the source which transactions it already has, and the source sends the rest. That is **auto-positioning**, and it is what makes seeding, moving a replica to another source and promotion much less error-prone. Use it on every new setup.

| Variable | Set to | Why |
|---|---|---|
| `gtid_mode` | `ON` | every transaction gets a GTID |
| `enforce_gtid_consistency` | `ON` | the server refuses the few statements that cannot be logged safely as one transaction |

Both go on the source and on every replica. They are read from the option file at start; turning them on in a running topology is a staged procedure (the online mode change in the documentation), so for new servers set them from the first start.

## Build the replica

**1. Configure it.** A replica needs its own `server_id`, the same GTID settings and, for safety, to refuse writes and to wait for you before it starts replicating. This file passed `mysqld --validate-config`:

```
[mysqld]
server-id = 2
gtid-mode = ON
enforce-gtid-consistency = ON
read-only = ON
super-read-only = ON
skip-replica-start
relay-log-recovery = ON
binlog-expire-logs-seconds = 604800
```

| Setting | What it does |
|---|---|
| `skip-replica-start` | do not start replicating at boot, so a restarted replica does not apply anything before you look |
| `relay-log-recovery` | after a crash, throw away the relay log and fetch it again from the source |
| `read-only`, `super-read-only` | see Keep the replica read-only, below |

Binary logging stays on in the replica (it is the default, and `log_replica_updates` is on), so a replica can later become a source or be backed up with point-in-time recovery.

**2. Seed it.** The replica must hold the same data as the source at one known point. `mysqldump --single-transaction` (explained in the Backups section) takes a consistent copy without blocking writers, and because the source uses GTIDs the dump contains the point as a statement:

```
$ mysqldump -uroot --single-transaction --databases shop > shop-dump.sql
$ grep GTID_PURGED shop-dump.sql
SET @@GLOBAL.GTID_PURGED=/*!80000 '+'*/ '5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-20';
```

A server that was just initialized may have run transactions of its own. They carry its own UUID and would travel with it forever, so clear them before the load. This is safe only on an empty, new server:

```
mysql> SELECT @@global.gtid_executed;
+------------------------------------------+
| @@global.gtid_executed                   |
+------------------------------------------+
| 5f4e0bd6-fed4-11f1-ace5-5a3e05feb577:1-5 |
+------------------------------------------+
mysql> RESET BINARY LOGS AND GTIDS;
```

```
$ mysql -uroot < shop-dump.sql
mysql> SELECT @@global.gtid_executed, @@global.gtid_purged;
+-------------------------------------------+-------------------------------------------+
| @@global.gtid_executed                    | @@global.gtid_purged                      |
+-------------------------------------------+-------------------------------------------+
| 5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-20 | 5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-20 |
+-------------------------------------------+-------------------------------------------+
```

The replica now says "I have transactions 1 to 20 of that server", which is true. For databases too big for a dump the Backups section covers the clone plugin and MySQL Shell dump and load, and either ends the same way: a replica whose GTID set matches its data.

**3. Point it at the source and start.**

```
mysql> CHANGE REPLICATION SOURCE TO
    ->   SOURCE_HOST='my-source', SOURCE_USER='repl', SOURCE_PASSWORD='repl-pw',
    ->   SOURCE_AUTO_POSITION=1, SOURCE_SSL=1;
mysql> START REPLICA;
```

`START REPLICA` starts the receiving and the applying threads (the diagram below shows them). `STOP REPLICA` stops them, and `START REPLICA IO_THREAD` or `SQL_THREAD` starts one. The password is stored in plain text in the replica's `mysql.slave_master_info` table, another reason for the dedicated account.

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 748 190" role="img" aria-label="Threads of a MySQL replica. On the source, the binary log is read by a dump thread. On the replica, the I/O thread receives the events and writes them to the relay log. The coordinator thread reads the relay log and hands transactions to worker threads, which write the tables.">
    <defs><marker id="a1506-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="10" style="text-anchor:start">source</text>
    <text class="edge-label" x="396" y="10" style="text-anchor:start">replica</text>
    <g class="node node--proc"><rect x="0" y="20" width="150" height="44" rx="8" /><text x="75" y="42">binary log</text></g>
    <g class="node node--proc"><rect x="198" y="20" width="150" height="44" rx="8" /><text x="273" y="42">dump thread</text></g>
    <g class="node node--ok"><rect x="396" y="20" width="150" height="44" rx="8" /><text x="471" y="42">I/O thread</text></g>
    <g class="node node--ok"><rect x="594" y="20" width="150" height="44" rx="8" /><text x="669" y="42">relay log</text></g>
    <g class="node node--ok"><rect x="594" y="130" width="150" height="44" rx="8" /><text x="669" y="152">coordinator</text></g>
    <g class="node node--ok"><rect x="396" y="130" width="150" height="44" rx="8" /><text x="471" y="152">workers</text></g>
    <g class="node node--muted"><rect x="198" y="130" width="150" height="44" rx="8" /><text x="273" y="152">tables</text></g>
    <path class="edge" d="M150 42H188" marker-end="url(#a1506-arrow)" />
    <path class="edge" d="M348 42H386" marker-end="url(#a1506-arrow)" />
    <path class="edge" d="M546 42H584" marker-end="url(#a1506-arrow)" />
    <path class="edge" d="M669 64V120" marker-end="url(#a1506-arrow)" />
    <path class="edge" d="M594 152H556" marker-end="url(#a1506-arrow)" />
    <path class="edge" d="M396 152H358" marker-end="url(#a1506-arrow)" />
    <text class="edge-label" x="679" y="98" style="text-anchor:start">read</text>
    <text class="edge-label" x="560" y="122">assign</text>
    <text class="edge-label" x="362" y="122">commit</text>
  </svg>
  <figcaption>Receiving and applying are separate threads, so a slow apply does not stop the copy of the log; the gap between them is what you see in the status</figcaption>
</figure>

## Reading the status

`SHOW REPLICA STATUS\G` prints about fifty fields. A few matter:

```
mysql> SHOW REPLICA STATUS\G
             Replica_IO_State: Waiting for source to send event
                  Source_Host: my-source
                  Source_User: repl
           Replica_IO_Running: Yes
          Replica_SQL_Running: Yes
                   Last_Errno: 0
           Source_SSL_Allowed: Yes
        Seconds_Behind_Source: 0
                  Source_UUID: 5f364a3c-fed4-11f1-873a-16aae45fd6b8
           Retrieved_Gtid_Set: 
            Executed_Gtid_Set: 5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-20
                Auto_Position: 1
```

| Field | Healthy | Meaning |
|---|---|---|
| `Replica_IO_Running` | `Yes` | the receiving thread is connected; `Connecting` means it cannot reach or log in to the source |
| `Replica_SQL_Running` | `Yes` | the applying threads run; `No` with an error means a transaction failed |
| `Last_IO_Error`, `Last_SQL_Error` | empty | the last error of each side, with its number |
| `Seconds_Behind_Source` | small | an estimate of lag, and `NULL` when the SQL side is not running |
| `Retrieved_Gtid_Set` | | transactions received since the I/O thread connected |
| `Executed_Gtid_Set` | | transactions applied, including those from the seed |

Check it with a write on the source:

```
mysql> INSERT INTO shop.customers (email, name, country) VALUES ('ioana.dima@example.com', 'Ioana Dima', 'RO');
mysql> SELECT id, name FROM shop.customers ORDER BY id DESC LIMIT 2;
+----+------------+
| id | name       |
+----+------------+
|  9 | Ioana Dima |
|  8 | Hugo Silva |
+----+------------+
```

(the second statement ran on the replica). The details of lag and of failures are in Replica lag.

## Secure the link

The account `repl` uses `caching_sha2_password`, the default. That plugin refuses to send a password over an unencrypted connection and the replica says so:

```
Replica_IO_Running: Connecting
Last_IO_Errno: 2061
Last_IO_Error: Error connecting to source 'repl@my-source:3306'. This was attempt 1/10, with a delay of 60 seconds between attempts. Message: Authentication plugin 'caching_sha2_password' reported error: Authentication requires secure connection.
```

That was `SOURCE_SSL=0`, right after `FLUSH PRIVILEGES` on the source, which empties the password cache that would otherwise let a repeat login pass without the secure channel. Two fixes: `SOURCE_SSL=1` (use TLS; add `SOURCE_SSL_CA` and `SOURCE_SSL_VERIFY_SERVER_CERT=1` so the replica checks who it talks to), or `GET_SOURCE_PUBLIC_KEY=1` (exchange the password with the source's RSA key, no TLS). Use TLS: replication carries all your data. The certificates are in [TLS]({{ site.baseurl }}{% link _db/07-06-tls.md %}).

## Keep the replica read-only

A replica that takes writes drifts from its source. `read_only = ON` blocks ordinary users but not accounts with the `SUPER` privilege, including `root`:

```
mysql> INSERT INTO shop.customers (email, name, country) VALUES ('local@example.com', 'Local', 'RO');
mysql> SELECT @@global.gtid_executed\G
*************************** 1. row ***************************
@@global.gtid_executed: 5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-21,
5f4e0bd6-fed4-11f1-ace5-5a3e05feb577:1
```

That write got a GTID of the replica's own UUID. It exists on this server only: an **errant transaction**. It does not break replication, but no other server has it, so a replica that is promoted later carries a history that the rest do not share. Find such transactions by subtracting the source's set from the replica's:

```
mysql> SELECT GTID_SUBTRACT(@@global.gtid_executed, '5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-21') AS errant;
+----------------------------------------+
| errant                                 |
+----------------------------------------+
| 5f4e0bd6-fed4-11f1-ace5-5a3e05feb577:1 |
+----------------------------------------+
```

Prevent them with `super_read_only = ON`, which blocks `SUPER` too:

```
mysql> SET GLOBAL super_read_only = ON;
mysql> INSERT INTO shop.customers (email, name, country) VALUES ('q@example.com', 'Q', 'RO');
ERROR 1290 (HY000): The MySQL server is running with the --super-read-only option so it cannot execute this statement
```

`super_read_only` also refuses `INSTALL PLUGIN`, so switch it off for a moment when you add a plugin and on again after. If an errant transaction already exists, undo its effect on the data, then either settle its GTID on the source with an empty transaction of that GTID (the same trick the documentation shows for skipping a failed transaction) or rebuild the replica before you ever promote it.

## When the source has forgotten

The replica asks for transactions the source has already purged:

```
mysql> PURGE BINARY LOGS TO 'binlog.000003';
mysql> START REPLICA;
Replica_IO_Running: No
Last_IO_Errno: 13114
Last_IO_Error: Got fatal error 1236 from source when reading data from binary log: 'Cannot replicate because the source purged required binary logs. Replicate the missing transactions from elsewhere, or provision a new replica from backup. Consider increasing the source's binary log expiration period. The GTID set sent by the replica is '5f364a3c-fed4-11f1-873a-16aae45fd6b8:1-29,
```

Nothing can be fixed by restarting. Provision the replica again (dump or clone, `RESET REPLICA ALL`, `RESET BINARY LOGS AND GTIDS`, load, `CHANGE REPLICATION SOURCE TO`). Prevent it by keeping `binlog_expire_logs_seconds` longer than any replica can be away, and by watching `Replica_IO_Running`.

> **Key idea:** with GTIDs a replica is a clean dump with its `GTID_PURGED` set plus `CHANGE REPLICATION SOURCE TO ... SOURCE_AUTO_POSITION=1`; give it TLS, keep it in `super_read_only`, and treat a GTID of its own UUID or an error 1236 as signs that it must be checked or rebuilt.
