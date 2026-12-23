---
title: "MySQL PITR"
order: 7
level: backup-restore
summary: "A real point-in-time recovery in MySQL: restore a dump, find the DROP TABLE in the binary log, replay up to the event before it with mysqlbinlog, and keep the binary log safe."
topics: ["binary log", "mysqlbinlog", "stop-position", "SHOW BINLOG EVENTS"]
takeaways:
  - "Binary logging is on by default in MySQL 8.4 and files expire after 30 days, so copy them off the server."
  - "Restore the dump, then pipe `mysqlbinlog` with a start position and a stop position into `mysql`."
  - "Stop by position: `--stop-datetime` is read in the time zone of the machine running `mysqlbinlog`."
  - "Replay all files through one `mysql` connection, in one pipe, never one pipe per file."
  - "The official `mysql:8.4` image has no `mysqlbinlog`, and binary logs older than the expiry are gone: copy them off the server."
---

## What the binary log gives you

The binary log records every committed change in order. With a full backup and the log that followed it, you can replay history up to any event. Check what you have:

```
mysql> SELECT @@log_bin, @@log_bin_basename, @@binlog_format, @@binlog_expire_logs_seconds, @@sync_binlog, @@max_binlog_size;
+-----------+-----------------------+-----------------+------------------------------+---------------+-------------------+
| @@log_bin | @@log_bin_basename    | @@binlog_format | @@binlog_expire_logs_seconds | @@sync_binlog | @@max_binlog_size |
+-----------+-----------------------+-----------------+------------------------------+---------------+-------------------+
|         1 | /var/lib/mysql/binlog | ROW             |                      2592000 |             1 |        1073741824 |
+-----------+-----------------------+-----------------+------------------------------+---------------+-------------------+
mysql> SHOW BINARY LOGS;
+---------------+-----------+-----------+
| Log_name      | File_size | Encrypted |
+---------------+-----------+-----------+
| binlog.000001 |   2981297 | No        |
| binlog.000002 |      5518 | No        |
| binlog.000003 |      2323 | No        |
+---------------+-----------+-----------+
```

Binary logging is on by default in 8.4, in `ROW` format (each changed row, not the statement). The files sit in the data directory and are removed automatically after `binlog_expire_logs_seconds` (2592000 seconds, 30 days). A new file starts when the server restarts, on `FLUSH LOGS` (what `mysqldump --flush-logs` does), or when a file reaches `max_binlog_size`.

Two things must be true for PITR to work: the log from the moment of your backup to the moment of the mistake is **complete** (no file purged, no gap), and you **have it somewhere other than the dead server**.

## The scenario

The same story as the PostgreSQL lesson, on the shop in MySQL.

| Step | What happens |
|---|---|
| Monday | `mysqldump --single-transaction --flush-logs --source-data=2` writes `shop-mon.sql`; its position line says `binlog.000003`, position 158 |
| Tuesday | a customer and orders 15 and 16 are added |
| 13:18:45 | the last moment you want back |
| right after | `DROP TABLE order_items` |
| after that | order 17 is placed |

The restore server starts empty. Load the backup first:

```
$ mysql -uroot -p < shop-mon.sql
```

It now holds Monday's data. The binary log of the original server (file `binlog.000003`) holds everything after it.

## Find the mistake in the log

If you know roughly when it happened, `SHOW BINLOG EVENTS` lists a file's events with their positions and works on the live server with no extra tools:

```
mysql> SHOW BINLOG EVENTS IN 'binlog.000003';
+---------------+------+----------------+-----------+-------------+------------------------------------------------------------------------------+
| Log_name      | Pos  | Event_type     | Server_id | End_log_pos | Info                                                                         |
+---------------+------+----------------+-----------+-------------+------------------------------------------------------------------------------+
| binlog.000003 |    4 | Format_desc    |         1 |         127 | Server ver: 8.4.13, Binlog ver: 4                                            |
| binlog.000003 |  127 | Previous_gtids |         1 |         158 |                                                                              |
| binlog.000003 |  158 | Anonymous_Gtid |         1 |         237 | SET @@SESSION.GTID_NEXT= 'ANONYMOUS'                                         |
| binlog.000003 |  237 | Query          |         1 |         322 | BEGIN                                                                        |
| binlog.000003 |  322 | Table_map      |         1 |         393 | table_id: 164 (shop.customers)                                               |
...
| binlog.000003 | 1762 | Xid            |         1 |        1793 | COMMIT /* xid=250 */                                                         |
| binlog.000003 | 1793 | Anonymous_Gtid |         1 |        1870 | SET @@SESSION.GTID_NEXT= 'ANONYMOUS'                                         |
| binlog.000003 | 1870 | Query          |         1 |        2006 | use `shop`; DROP TABLE `order_items` /* generated by server */ /* xid=258 */ |
| binlog.000003 | 2006 | Anonymous_Gtid |         1 |        2085 | SET @@SESSION.GTID_NEXT= 'ANONYMOUS'                                         |
...
```

Every transaction is a group: a GTID event (even with GTIDs off, an `Anonymous_Gtid` marks the start), then `BEGIN`, the row events and a commit. DDL is one group with the statement itself. The `DROP TABLE` is in the group that starts at **1793**, so the last good position is the end of the group before it, which is 1793.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="A bar for binlog.000003 with positions on top. From position 158, where the dump ends, to position 1793 the bar is teal and is replayed: the customer insert and orders 15 and 16. From 1793 to 2006 it is amber: the DROP TABLE group, which is not replayed. From 2006 to 2323 it is grey: order 17, which is not replayed either. Replay stops at stop-position 1793.">
    <g class="node node--ok"><rect x="60" y="50" width="400" height="44" rx="6" /><text x="260" y="72">replayed: customer, orders 15 and 16</text></g>
    <g class="node node--call"><rect x="460" y="50" width="130" height="44" rx="6" /><text x="525" y="72">DROP TABLE</text></g>
    <g class="node node--muted"><rect x="590" y="50" width="130" height="44" rx="6" /><text x="655" y="72">order 17</text></g>
    <text class="edge-label" x="60" y="36">158</text>
    <text class="edge-label" x="460" y="36">1793</text>
    <text class="edge-label" x="590" y="36">2006</text>
    <text class="edge-label" x="720" y="36">2323</text>
    <text class="edge-label" x="60" y="128">--start-position=158</text>
    <text class="edge-label" x="470" y="128">--stop-position=1793</text>
  </svg>
  <figcaption>Positions are byte offsets in the file; the stop position is the first byte that must not be applied</figcaption>
</figure>

`--stop-position=N` excludes every event that begins at N or later. That is why the stop is 1793 (the start of the `DROP` group) and not 1870 (the `DROP` statement): stopping at 1870 would include the group's first event and leave a half-applied group.

## Replay

`mysqlbinlog` turns the binary file into SQL and the `mysql` client applies it. Preview first:

```
$ mysqlbinlog --base64-output=DECODE-ROWS -v --start-position=158 --stop-position=1793 binlog.000003 | grep '^### '
### INSERT INTO `shop`.`customers`
### INSERT INTO `shop`.`orders`
### INSERT INTO `shop`.`order_items`
### INSERT INTO `shop`.`order_items`
### INSERT INTO `shop`.`orders`
### INSERT INTO `shop`.`order_items`
```

Six row events, exactly the Tuesday work and nothing from the `DROP`. Then apply:

```
$ mysqlbinlog --start-position=158 --stop-position=1793 binlog.000003 | mysql -uroot -p
$ mysql -uroot -p -t -e "select id, customer_id, status from shop.orders where id >= 14; select count(*) as items from shop.order_items"
+----+-------------+--------+
| id | customer_id | status |
+----+-------------+--------+
| 14 |           2 | paid   |
| 15 |           9 | paid   |
| 16 |           9 | new    |
+----+-------------+--------+
+-------+
| items |
+-------+
|    28 |
+-------+
```

Orders 15 and 16 are back, the table exists with all 28 lines, and order 17 is not applied. Rules for the replay:

- **Start where the dump ended.** The `--source-data` line gives the file and position. A different start position means lost or duplicated changes.
- **Several files, one connection.** `mysqlbinlog binlog.000003 binlog.000004 | mysql` shares session state (temporary tables, user variables) across files. Two separate pipes do not, and the manual calls that unsafe. `--start-position` applies to the first file, `--stop-position` to the last.
- **Positions, not times.** `--stop-datetime` exists, but its value is read in the **local time zone of the machine where `mysqlbinlog` runs**. The server here stores UTC; asked for the same instant, `mysqlbinlog` on a UTC machine printed six row events and on a machine in Bucharest zero:

```
$ TZ=UTC mysqlbinlog --base64-output=DECODE-ROWS -v --start-position=158 \
    --stop-datetime='2026-12-23 13:18:46' binlog.000003 | grep -c '^### INSERT'
6
$ TZ=Europe/Bucharest mysqlbinlog --base64-output=DECODE-ROWS -v --start-position=158 \
    --stop-datetime='2026-12-23 13:18:46' binlog.000003 | grep -c '^### INSERT'
0
```

Use times only to find the position, as above, then stop with `--stop-position`.

- **GTIDs.** On a server with `gtid_mode=ON` you can also select by transaction identifier (`--include-gtids`, `--exclude-gtids`), which lets you replay everything **except** the one bad transaction, something positions alone cannot do when later work depends on it.
- **No `mysqlbinlog` in the server image.** The official `mysql:8.4` container ships `mysqld`, `mysql`, `mysqldump` and `mysqlsh`, not `mysqlbinlog`. Install the MySQL client tools package on the machine where you replay, or copy the binary log file out of the container and use any 8.4 or newer `mysqlbinlog` on it.
- **Encrypted binary logs** cannot be read from the file; `mysqlbinlog` reads them through the server with `--read-from-remote-server`.

## Keep the binary log somewhere else

The log on the server dies with the server and is purged after 30 days, so a PITR plan needs its own copy:

| Method | How | Notes |
|---|---|---|
| copy closed files | after `FLUSH LOGS`, copy every file except the newest to the backup store | simple; the newest file is open and not safe to copy |
| stream continuously | `mysqlbinlog --read-from-remote-server --host=HOST --raw --stop-never binlog.000130` | saves raw files as the server writes them, like a replica would; needs a replication account |
| replicate | a replica keeps its own copy of events as relay logs | not an archive; the Replication section explains why |

Set `binlog_expire_logs_seconds` longer than the gap between your full backups plus the time it takes you to notice a problem: if the dump is 7 days old, the log from 7 days ago must still exist. Do not run `PURGE BINARY LOGS` or `RESET BINARY LOGS AND GTIDS` by hand on a server that you rely on for recovery.

> **Key idea:** MySQL PITR is the dump's recorded position, `SHOW BINLOG EVENTS` to find the bad group, and `mysqlbinlog --start-position --stop-position | mysql`; stop at the start of the bad transaction, never by time, and copy the log off the server.
