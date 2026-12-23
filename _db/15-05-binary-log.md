---
title: "Binary log"
order: 5
level: replication
summary: "The MySQL side of replication starts at the source: what the binary log holds, row, statement and mixed formats and their warnings, server_id, the replication account and a source configuration."
topics: ["binary log", "binlog_format", "server_id", "SHOW BINLOG EVENTS"]
takeaways:
  - "A MySQL replica replays the source's binary log, which is on by default in 8.4 with the `ROW` format."
  - "`ROW` logs the changed rows, `STATEMENT` logs the SQL text, and unsafe statements raise warning 1592 in statement format."
  - "`SHOW BINLOG EVENTS` lists one transaction as `Gtid`, `BEGIN`, `Table_map`, `Update_rows` and `Xid` events."
  - "Every server needs a unique `server_id`; the replication account needs only `REPLICATION SLAVE`."
  - "The source keeps binary logs for 30 days by default: a replica that stays away longer cannot catch up from them."
---

## What the source writes

Every MySQL server in 8.4 writes a **binary log** unless you turn it off with `--skip-log-bin`: an ordered record of everything that changes data, committed transactions only. The same file serves point-in-time recovery (the Backups section) and replication. A replica connects, asks for events from a given point, and the source's dump thread sends them.

| What | How to look |
|---|---|
| is it on | `SELECT @@log_bin` |
| current file and position | `SHOW BINARY LOG STATUS` |
| all files | `SHOW BINARY LOGS` |
| events in a file | `SHOW BINLOG EVENTS IN 'binlog.000002' FROM 6046` |
| connected replicas | `SHOW REPLICAS` |
| how long files live | `binlog_expire_logs_seconds`, 30 days by default; `PURGE BINARY LOGS` removes earlier |

```
mysql> SHOW BINARY LOGS;
+---------------+-----------+-----------+
| Log_name      | File_size | Encrypted |
+---------------+-----------+-----------+
| binlog.000001 |   2981297 | No        |
| binlog.000002 |      5514 | No        |
+---------------+-----------+-----------+
```

Expiry, purging and the disk it uses are in [Disk space]({{ site.baseurl }}{% link _db/09-08-disk-space.md %}); the difference between this log and InnoDB's redo log is in [Buffer pool and redo]({{ site.baseurl }}{% link _db/08-07-buffer-pool-and-redo.md %}). Replication is only as long-lived as the log: a replica that is away for longer than the retention period has to be rebuilt.

## Row or statement

`binlog_format` decides what an event contains. The format can be set per session, which matters for the examples below; `binlog_format` is deprecated and a future version is expected to keep only `ROW`.

| Format | The log holds | Good | Bad |
|---|---|---|---|
| `ROW` (default) | the changed rows: before and after images | exact on the replica, safe for any statement | a bulk `UPDATE` of a million rows logs a million rows |
| `STATEMENT` | the SQL text | small | the replica runs the statement again and may get a different result |
| `MIXED` | statements, switching to rows when a statement is unsafe | a middle road | harder to reason about; the switch is automatic |

The same two-row `UPDATE` run once in each format, then listed with `SHOW BINLOG EVENTS`:

```
mysql> UPDATE shop.products SET price = ROUND(price * 1.10, 2) WHERE sku IN ('MS-002','HD-003');
mysql> SET SESSION binlog_format = 'STATEMENT';
mysql> UPDATE shop.products SET price = ROUND(price * 1.10, 2) WHERE sku IN ('MS-002','HD-003');
mysql> SHOW BINLOG EVENTS IN 'binlog.000002' FROM 6046;
+---------------+------+-------------+-----------+-------------+------------------------------------------------------------------------------------------+
| Log_name      | Pos  | Event_type  | Server_id | End_log_pos | Info                                                                                     |
+---------------+------+-------------+-----------+-------------+------------------------------------------------------------------------------------------+
| binlog.000002 | 6046 | Gtid        |         1 |        6125 | SET @@SESSION.GTID_NEXT= '5f364a3c-fed4-11f1-873a-16aae45fd6b8:18'                       |
| binlog.000002 | 6125 | Query       |         1 |        6207 | BEGIN                                                                                    |
| binlog.000002 | 6207 | Table_map   |         1 |        6276 | table_id: 87 (shop.products)                                                             |
| binlog.000002 | 6276 | Update_rows |         1 |        6454 | table_id: 87 flags: STMT_END_F                                                           |
| binlog.000002 | 6454 | Xid         |         1 |        6485 | COMMIT /* xid=46 */                                                                      |
| binlog.000002 | 6485 | Gtid        |         1 |        6564 | SET @@SESSION.GTID_NEXT= '5f364a3c-fed4-11f1-873a-16aae45fd6b8:19'                       |
| binlog.000002 | 6564 | Query       |         1 |        6646 | BEGIN                                                                                    |
| binlog.000002 | 6646 | Query       |         1 |        6811 | UPDATE shop.products SET price = ROUND(price * 1.10, 2) WHERE sku IN ('MS-002','HD-003') |
| binlog.000002 | 6811 | Xid         |         1 |        6842 | COMMIT /* xid=48 */                                                                      |
...
+---------------+------+-------------+-----------+-------------+------------------------------------------------------------------------------------------+
```

<figure class="flow" style="--w: 748px">
  <svg viewBox="-2 -2 752 170" role="img" aria-label="Events of one transaction in the binary log. With ROW format: Gtid, BEGIN, Table_map, Update_rows, Xid commit. With STATEMENT format: Gtid, BEGIN, the UPDATE statement text, Xid commit.">
    <defs><marker id="a1505-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="0" y="12" style="text-anchor:start">binlog_format = ROW</text>
    <g class="node node--muted"><rect x="0" y="22" width="130" height="40" rx="8" /><text x="65" y="42">Gtid</text></g>
    <g class="node node--muted"><rect x="154" y="22" width="130" height="40" rx="8" /><text x="219" y="42">BEGIN</text></g>
    <g class="node node--proc"><rect x="308" y="22" width="130" height="40" rx="8" /><text x="373" y="42">Table_map</text></g>
    <g class="node node--proc"><rect x="462" y="22" width="130" height="40" rx="8" /><text x="527" y="42">Update_rows</text></g>
    <g class="node node--ok"><rect x="616" y="22" width="130" height="40" rx="8" /><text x="681" y="42">Xid: COMMIT</text></g>
    <path class="edge" d="M130 42H144" marker-end="url(#a1505-arrow)" />
    <path class="edge" d="M284 42H298" marker-end="url(#a1505-arrow)" />
    <path class="edge" d="M438 42H452" marker-end="url(#a1505-arrow)" />
    <path class="edge" d="M592 42H606" marker-end="url(#a1505-arrow)" />
    <text class="edge-label" x="0" y="102" style="text-anchor:start">binlog_format = STATEMENT</text>
    <g class="node node--muted"><rect x="0" y="112" width="130" height="40" rx="8" /><text x="65" y="132">Gtid</text></g>
    <g class="node node--muted"><rect x="154" y="112" width="130" height="40" rx="8" /><text x="219" y="132">BEGIN</text></g>
    <g class="node node--call"><rect x="308" y="112" width="284" height="40" rx="8" /><text x="450" y="132">Query: the UPDATE text</text></g>
    <g class="node node--ok"><rect x="616" y="112" width="130" height="40" rx="8" /><text x="681" y="132">Xid: COMMIT</text></g>
    <path class="edge" d="M130 132H144" marker-end="url(#a1505-arrow)" />
    <path class="edge" d="M284 132H298" marker-end="url(#a1505-arrow)" />
    <path class="edge" d="M592 132H606" marker-end="url(#a1505-arrow)" />
  </svg>
  <figcaption>One transaction in the log: the middle events carry either the changed rows or the statement text</figcaption>
</figure>

A row event hides the values in this listing; a client such as `mysqlbinlog` decodes them. The statement event is readable but is run again on the replica, and that is where it goes wrong:

```
mysql> SET SESSION binlog_format='STATEMENT';
mysql> UPDATE shop.orders SET status='paid' WHERE status='new' LIMIT 1;
mysql> SHOW WARNINGS\G
  Level: Note
   Code: 1592
Message: Unsafe statement written to the binary log using statement format since BINLOG_FORMAT = STATEMENT. The statement is unsafe because it uses a LIMIT clause. This is unsafe because the set of rows included cannot be predicted.
```

Without an `ORDER BY`, `LIMIT 1` may pick another row on the replica, and the two servers then disagree without any error. `UUID()`, `RAND()`-style functions and several others get the same warning. Keep `ROW`. Its cost is log size for big updates and a duty on the replica: to apply a row change it must find the row, which is fast with a primary key and slow without one (see Replica lag). `binlog_row_image` is `FULL` by default; `MINIMAL` logs only the changed columns and the key, and shrinks the log.

## The source's settings

| Setting | Default | What to do |
|---|---|---|
| `server_id` | `1` | give every server in the topology its own number; `0` stops a server from taking part |
| `log_bin` | on | leave on; it needs a restart to change |
| `gtid_mode`, `enforce_gtid_consistency` | `OFF` | `ON` for both on a new server; the next lesson shows why |
| `binlog_expire_logs_seconds` | `2592000` (30 days) | longer than the longest outage of any replica, and sized for the disk |
| `sync_binlog` | `1` | flush the log at every commit; keep it for durable replication |
| `binlog_format` | `ROW` | leave it |

In an option file (the order they are read in is in [Option files]({{ site.baseurl }}{% link _db/06-04-option-files.md %})):

```
[mysqld]
server-id = 1
gtid-mode = ON
enforce-gtid-consistency = ON
binlog-expire-logs-seconds = 604800
```

The replica logs in with an account on the source. It needs one privilege, `REPLICATION SLAVE`, and nothing else; the replica keeps its login in readable form in its own metadata, so use a separate account and not `root`. The host part says where replicas connect from:

```
mysql> CREATE USER 'repl'@'%' IDENTIFIED BY 'repl-pw';
mysql> GRANT REPLICATION SLAVE ON *.* TO 'repl'@'%';
mysql> SHOW GRANTS FOR 'repl'@'%';
+----------------------------------------------+
| Grants for repl@%                            |
+----------------------------------------------+
| GRANT REPLICATION SLAVE ON *.* TO `repl`@`%` |
+----------------------------------------------+
```

Account design, host patterns and `caching_sha2_password` are in [Roles & accounts]({{ site.baseurl }}{% link _db/07-01-roles-and-accounts.md %}); use a narrow host pattern in production, and the demo password only here.

> **Key idea:** the MySQL source already writes the log replicas need, in row format by default; give each server a unique `server_id`, turn on GTIDs on new servers, keep the binary logs longer than any replica can be away, and use a dedicated account with only `REPLICATION SLAVE`.
