---
title: "Purge lag"
order: 7
level: maintenance
summary: "How InnoDB purge keeps up with deletes and updates, the settings that control it, how to read the history list length, how to throttle writers with innodb_max_purge_lag, and how undo tablespaces grow and shrink."
topics: ["purge", "history list length", "innodb_max_purge_lag", "undo tablespace"]
takeaways:
  - "Purge removes delete-marked rows and frees undo pages in the background; there is no vacuum to schedule in InnoDB."
  - "The history list length counts undo logs, roughly transactions, not rows: six updates of 50000 rows showed a length of 7."
  - "`innodb_max_purge_lag` is 0 (off) by default; when set, writes are delayed once the lag passes it."
  - "Undo tablespaces above `innodb_max_undo_log_size` (1 GiB default) are cut back to 16 MB when truncation is on."
  - "Alert on a history list that keeps rising for hours: it means purge cannot keep up or an old read view is open."
---

## What purge does

In InnoDB a `DELETE` or `UPDATE` does not remove anything at once. The row is marked deleted, the old version goes to the undo log, and the transaction's undo records join a list called the **history list**. Once no read view can need those versions, **purge** physically removes the delete-marked rows and index entries and frees the undo pages. Purge threads run all the time; compare this with the PostgreSQL lessons, where cleanup is a scheduled job you size and watch. In InnoDB there is almost nothing to schedule, and you watch only one number: how long the list is.

The lesson [Long transactions]({{ site.baseurl }}{% link _db/04-08-long-transactions.md %}) showed the first cause of a growing list, a snapshot that stays open. This lesson covers the rest: measuring, the other causes, the settings, and the disk side.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 748 172" role="img" aria-label="The purge pipeline. A commit adds its undo records to the history list. Purge threads work through the list and remove delete-marked rows and free undo pages, so the space can be reused. The oldest open read view holds purge back. innodb_max_purge_lag adds a delay to writes when the list grows too long.">
    <defs><marker id="a0907-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="120" height="40" rx="8" /><text x="60" y="34">commit</text></g>
    <g class="node node--call"><rect x="170" y="10" width="180" height="40" rx="8" /><text x="260" y="34">history list</text></g>
    <g class="node node--ok"><rect x="400" y="10" width="180" height="40" rx="8" /><text x="490" y="34">purge threads</text></g>
    <g class="node node--muted"><rect x="630" y="10" width="114" height="40" rx="8" /><text x="687" y="34">space freed</text></g>
    <path class="edge" d="M120 30H168" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M350 30H398" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M580 30H628" marker-end="url(#a0907-arrow)" />
    <g class="node node--muted"><rect x="0" y="120" width="250" height="40" rx="8" /><text x="125" y="144">innodb_max_purge_lag</text></g>
    <path class="edge" d="M60 120V52" marker-end="url(#a0907-arrow)" />
    <text class="edge-label" x="130" y="92">delays writes</text>
    <g class="node node--call"><rect x="400" y="120" width="180" height="40" rx="8" /><text x="490" y="144">oldest read view</text></g>
    <path class="edge" d="M490 120V52" marker-end="url(#a0907-arrow)" />
    <text class="edge-label" x="540" y="92">holds back</text>
  </svg>
  <figcaption>Purge can only remove what no open read view still needs; the lag setting slows writers instead of letting the list grow without limit</figcaption>
</figure>

## Settings

| Variable | Default | What it does |
|---|---|---|
| `innodb_purge_threads` | 1 (4 if the server has more than 16 logical CPUs) | maximum purge threads; up to 32 |
| `innodb_purge_batch_size` | 300 | undo pages purge reads per batch; advanced tuning, leave it |
| `innodb_max_purge_lag` | 0 | history length above which writers are delayed; 0 means never |
| `innodb_max_purge_lag_delay` | 0 | upper limit of that delay, in microseconds; 0 means no cap |
| `innodb_purge_rseg_truncate_frequency` | 128 | how often (in purge rounds) undo space is freed and looked at for truncation |
| `innodb_undo_log_truncate` | `ON` | shrink undo tablespaces that grew too big |
| `innodb_max_undo_log_size` | 1 GiB | size over which an undo tablespace is truncated |

Purge works per table. If writes are concentrated on one table, a single purge thread does that table's work however many you configure, and purge can fall behind. More threads help when changes are spread over many tables, and they compete with each other, and with your sessions, when changes are concentrated. When the lag limit is exceeded, work is spread across the available threads. All of these variables are dynamic; the [system variables]({{ site.baseurl }}{% link _db/06-05-system-variables.md %}) lesson shows how to set and persist them.

## Measuring

The length of the history list is the purge lag. Two places show it:

```
mysql> SELECT name, count FROM information_schema.innodb_metrics WHERE name = 'trx_rseg_history_len';
+----------------------+-------+
| name                 | count |
+----------------------+-------+
| trx_rseg_history_len |     7 |
+----------------------+-------+

mysql> SHOW ENGINE INNODB STATUS\G
...
TRANSACTIONS
Trx id counter 2108
Purge done for trx's n:o < 2104 undo n:o < 0 state: running but idle
History list length 2
```

Monitoring exporters read the same value (the Monitoring section lists it). Three things to know when you read it:

1. **It counts undo logs, not rows.** Six single statements that each updated all 50000 rows of `order_events`, with a snapshot held open meanwhile, gave a length of 7. One huge transaction is one entry but a lot of undo. So a small number does not mean a small backlog: look at the undo tablespace size too.
2. **It is usually small.** The manual calls a few thousand typical. A write-heavy server may reach tens of thousands in a burst and recover.
3. **The trend matters, not the value.** Draw it over time. A sawtooth that always returns to near zero is healthy; a line that climbs for hours is not.

The `purge_*` and `undo_*` counters in `information_schema.innodb_metrics` (for example `purge_invoked` and `undo_truncate_count`) are disabled by default; turn one on with `SET GLOBAL innodb_monitor_enable = 'purge_invoked'`.

## When it climbs

| Cause | How to tell | Fix |
|---|---|---|
| an old transaction or a long `mysqldump --single-transaction` | `information_schema.innodb_trx` has an old `trx_started` | end it, or schedule the backup in a quiet hour (see the Long transactions lesson) |
| purge too slow for the write rate | no old transaction, the list grows during bursts and recovers slowly | spread the writes, check disk speed, consider more purge threads if writes touch many tables |
| one table takes all the writes | the same table in every busy statement | batch the writes; shorter transactions; accept the limit of one thread per table |
| undo for big BLOB or JSON updates | undo tablespaces are large | smaller updates, update only the changed column |

Reads get slower too: while old versions are waiting, a query that touches recently changed rows must walk the undo chain to find the version its snapshot may see.

### Throttling writers

If purge cannot be sped up, you can make writers wait for it. When `innodb_max_purge_lag` is set and the lag passes it, InnoDB delays every `INSERT`, `UPDATE` and `DELETE`; the delay grows with the excess, following `(purge_lag / innodb_max_purge_lag - 0.9995) * 10000` microseconds. The manual's example for a problem workload is 1000000 (a million entries). Always set `innodb_max_purge_lag_delay` as well, so one bad moment cannot stall the application:

```sql
SET PERSIST innodb_max_purge_lag = 1000000;
SET PERSIST innodb_max_purge_lag_delay = 100000;
```

This trades latency for stability, so treat it as a safety net behind an alert, not a fix.

## Undo space

The undo log lives in undo tablespaces: two files named `undo_001` and `undo_002` in the data directory by default (`innodb_undo_001` and `innodb_undo_002` in `information_schema`). A burst of changes with a lagging purge makes them grow, and freed pages stay in the file, as the first lesson showed for tables. Automatic truncation gives the space back: an undo tablespace that is above `innodb_max_undo_log_size` is taken out of use, purge empties it, and it is cut back to 16 MB and reactivated. At least two active undo tablespaces are needed so that one always serves transactions.

On the test server a mass delete had made `innodb_undo_002` 80 MB. To watch the truncation, lower the limit (the minimum the manual allows is 10 MiB) and make purge look more often:

```
mysql> SET GLOBAL innodb_max_undo_log_size = 10485760;
mysql> SET GLOBAL innodb_purge_rseg_truncate_frequency = 1;
mysql> SELECT name, ROUND(file_size/1024/1024) AS mb, state
    -> FROM information_schema.innodb_tablespaces WHERE name LIKE 'innodb_undo%';
+-----------------+------+--------+
| name            | mb   | state  |
+-----------------+------+--------+
| innodb_undo_001 |   32 | active |
| innodb_undo_002 |   80 | active |
+-----------------+------+--------+
```

After more writes and a purge cycle, the same query showed:

```
+-----------------+------+
| name            | mb   |
+-----------------+------+
| innodb_undo_001 |   32 |
| innodb_undo_002 |   16 |
+-----------------+------+
```

Do not leave `innodb_purge_rseg_truncate_frequency` at 1 on a busy server; the default of 128 is a compromise, and a lower value costs purge time. The 1 GiB default is fine for most servers. Lower it if a bounded size matters more than an occasional truncation. To truncate one tablespace at a time yourself, for example outside peak hours, you need at least three undo tablespaces: `CREATE UNDO TABLESPACE undo_003 ADD DATAFILE 'undo_003.ibu'` first, then `ALTER UNDO TABLESPACE innodb_undo_001 SET INACTIVE`, wait for the state `empty`, and `SET ACTIVE` again.

> **Note:** Restoring to the default after the demo is as easy as `SET GLOBAL innodb_max_undo_log_size = DEFAULT` and the same for the frequency; both are dynamic and neither is saved, so a restart also resets them.

> **Key idea:** InnoDB purge needs no schedule, only a watch on the history list trend and the undo tablespace size; fix the old transaction behind a rising list, and use `innodb_max_purge_lag` with a delay cap as a safety net.
