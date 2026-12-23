---
title: "Partitions"
order: 6
level: tuning
summary: "Range partitioning by date in PostgreSQL and MySQL: when it pays off, how pruning works, the key and foreign key rules, and dropping old partitions as a retention job instead of a slow DELETE."
topics: ["range partitioning", "partition pruning", "DETACH PARTITION", "retention"]
takeaways:
  - "Dropping a partition took 3 ms; deleting the same 205,094 rows took 52 ms and left dead rows for vacuum."
  - "A query is pruned to one partition only if its `WHERE` compares the partition key itself; `order_id = 3` scanned all six."
  - "In both engines a primary or unique key must contain the partition column, so the key becomes `(id, event_at)`."
  - "MySQL partitioned tables cannot have foreign keys; PostgreSQL can, but a row outside every range is an error without a default partition."
  - "Create next month's partition ahead of time, and use `DETACH PARTITION ... CONCURRENTLY` in PostgreSQL to avoid a long lock."
---

## What it is for

A partitioned table looks like one table but is stored as several smaller ones, each holding a range of one column. The manual lists real benefits, and for an operator one stands out: **removing old data**. Dropping a partition is a metadata change, while `DELETE` rewrites rows one by one, creates dead rows to vacuum (or history to purge) and fills the log. Partitioning is the tool for "keep 90 days, then drop".

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A table order_events partitioned by month. Rows from January to March sit in three partitions; the oldest, January, is dropped by the retention job, and a new partition for April is created ahead of time. A query with a date range reads only the matching partition.">
    <defs><marker id="a1306-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="270" y="0" width="200" height="40" rx="8" /><text x="370" y="20">order_events</text></g>
    <g class="node node--muted"><rect x="0" y="100" width="150" height="40" rx="8" /><text x="75" y="120">2026_01</text></g>
    <g class="node node--proc"><rect x="190" y="100" width="150" height="40" rx="8" /><text x="265" y="120">2026_02</text></g>
    <g class="node node--ok"><rect x="380" y="100" width="150" height="40" rx="8" /><text x="455" y="120">2026_03</text></g>
    <g class="node node--call"><rect x="570" y="100" width="170" height="40" rx="8" /><text x="655" y="120">2026_04 new</text></g>
    <path class="edge" d="M320 40L110 98" marker-end="url(#a1306-head)" />
    <path class="edge" d="M345 40L280 98" marker-end="url(#a1306-head)" />
    <path class="edge" d="M395 40L440 98" marker-end="url(#a1306-head)" />
    <path class="edge" d="M440 40L600 98" marker-end="url(#a1306-head)" />
    <text class="edge-label" x="75" y="168">DROP: retention</text>
    <text class="edge-label" x="455" y="168">pruned read</text>
    <text class="edge-label" x="655" y="168">CREATE ahead</text>
  </svg>
  <figcaption>One logical table, one physical piece per month: old data leaves by dropping a piece, new data gets a piece before it arrives</figcaption>
</figure>

Partitioning also costs: more objects to manage, more planning work, and rules for keys. The manual's rule of thumb is that a table should be larger than the server's memory before the benefits are worth it. Use it when you have a clear time-based retention or a table whose hot part is the recent part, not as a general speed-up.

The lab adds a table to `shop` in both engines for this lesson: `order_events`, one row per status change of an order. It has 1,200,000 rows spread over the first half of 2026, and a plain copy named `order_events_flat` with the same data, to compare.

## PostgreSQL

```
CREATE TABLE order_events (
    id        bigint GENERATED ALWAYS AS IDENTITY,
    order_id  bigint NOT NULL,
    event_at  timestamptz NOT NULL,
    status    text NOT NULL,
    PRIMARY KEY (id, event_at)
) PARTITION BY RANGE (event_at);

CREATE TABLE order_events_2026_01 PARTITION OF order_events
    FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE order_events_2026_02 PARTITION OF order_events
    FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
-- ... one per month, through 2026_06

CREATE INDEX ON order_events (order_id);
```

Each range includes its lower bound and excludes the upper one, so there are no gaps and no overlaps. The index on the parent creates a matching index on every partition, now and later. The primary key has to include `event_at`: a unique constraint on a partitioned table must contain every partition column, because each partition's index can only check its own rows.

```
CREATE UNIQUE INDEX ON order_events (order_id);
ERROR:  UNIQUE constraint on partitioned table must include all partitioning columns
DETAIL:  UNIQUE constraint on table "order_events" lacks column "event_at" which is part of the partition key.
```

A row that fits no partition is refused:

```
INSERT INTO order_events (order_id, event_at, status) VALUES (1, '2026-09-15', 'new');
ERROR:  no partition of relation "order_events" found for row
DETAIL:  Partition key of the failing row contains (event_at) = (2026-09-15 00:00:00+00).
```

That is a production outage if the job that creates next month's partition fails. Either monitor it, or add a catch-all `DEFAULT` partition so inserts always land somewhere (and watch that it stays small).

### Pruning

The planner skips partitions that cannot match, but only when it can prove it from the `WHERE` on the partition key. Three queries on the lab table:

```
EXPLAIN (COSTS OFF) SELECT count(*) FROM order_events
WHERE event_at >= '2026-03-10' AND event_at < '2026-03-20';
...
         ->  Parallel Seq Scan on order_events_2026_03 order_events
               Filter: ((event_at >= '2026-03-10 00:00:00+00'::timestamp with time zone) AND (event_at < '2026-03-20 00:00:00+00'::timestamp with time zone))
```

One partition. The same table with `WHERE order_id = 3` visited **all six** partitions (an `Index Only Scan` on each `order_events_2026_NN_order_id_idx`), because the key is not in the condition. And hiding the key in a function defeats pruning:

```
EXPLAIN (COSTS OFF) SELECT count(*) FROM order_events
WHERE date_trunc('month', event_at) = '2026-03-01';
...
               ->  Parallel Seq Scan on order_events_2026_03 order_events_3
               ->  Parallel Seq Scan on order_events_2026_05 order_events_5
               ->  Parallel Seq Scan on order_events_2026_01 order_events_1
               ...
```

All six again. Write the range directly (`event_at >= ... AND event_at < ...`), as the first query did. `enable_partition_pruning` is on by default; keep it that way. Every partition that stays in the plan adds planning time and memory in each session, and the manual advises a few thousand partitions at most.

### Retention

```
\timing on
ALTER TABLE order_events DETACH PARTITION order_events_2026_01 CONCURRENTLY;
ALTER TABLE
Time: 0.627 ms
DROP TABLE order_events_2026_01;
DROP TABLE
Time: 2.445 ms
CREATE TABLE order_events_2026_07 PARTITION OF order_events
    FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
```

For comparison, on the plain copy:

```
DELETE FROM order_events_flat WHERE event_at < '2026-02-01';
DELETE 205094
Time: 52.674 ms
```

| Method | Time | What it leaves behind |
|---|---|---|
| `DETACH PARTITION CONCURRENTLY`, then `DROP TABLE` | about 3 ms | nothing |
| `DELETE` of the same month (205,094 rows) | 52.7 ms | dead rows and WAL until vacuum runs: after this delete and a second one for February, `n_dead_tup` was 390,336 |

The gap is small here because the table is small: `DROP` stays flat as the month grows, while `DELETE` grows with the rows. The detach form needs only a light lock on the parent (`SHARE UPDATE EXCLUSIVE`); a plain `DROP TABLE` on a partition takes `ACCESS EXCLUSIVE` on the parent and queues behind running queries (see the Transactions section's table-lock lessons). Detaching first also lets you archive the old table (`pg_dump`, `COPY`) before dropping it. It cannot run inside a transaction block.

Adding a partition by `CREATE TABLE ... PARTITION OF` takes a strong lock on the parent; for a table with heavy traffic, create the table by itself, load and check it, then `ATTACH PARTITION`, which needs only the lighter lock. Adding a `CHECK` constraint that matches the range first avoids a full scan during the attach.

## MySQL

```
CREATE TABLE order_events (
  id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id  BIGINT UNSIGNED NOT NULL,
  event_at  DATETIME NOT NULL,
  status    VARCHAR(20) NOT NULL,
  PRIMARY KEY (id, event_at),
  KEY (order_id)
) ENGINE=InnoDB
PARTITION BY RANGE COLUMNS (event_at) (
  PARTITION p2026_01 VALUES LESS THAN ('2026-02-01'),
  PARTITION p2026_02 VALUES LESS THAN ('2026-03-01'),
  -- ... through p2026_06
  PARTITION p_future VALUES LESS THAN (MAXVALUE)
);
```

`RANGE COLUMNS` takes the column itself (a date, a datetime or a string); plain `RANGE (expr)` needs an integer expression such as `TO_DAYS(event_at)`. Partition bounds here are "less than", so each partition ends where the next begins. The last partition, `p_future`, catches everything above. Without it an insert beyond the last range fails:

```
ERROR 1526 (HY000): Table has no partition for value from column_list
```

The same key rule applies, with its own message, and MySQL adds a harder one:

```
ALTER TABLE order_events ADD UNIQUE KEY (order_id);
ERROR 1503 (HY000): A UNIQUE INDEX must include all columns in the table's partitioning function (prefixed columns are not considered).

ALTER TABLE order_events ADD CONSTRAINT fk FOREIGN KEY (order_id) REFERENCES orders(id);
ERROR 1506 (HY000): Foreign keys are not yet supported in conjunction with partitioning
```

So a partitioned InnoDB table cannot reference `orders` and `orders` cannot reference it. Integrity then lives in the application. Other limits: a table can have at most 8,192 partitions (subpartitions included), and the storage engine must be InnoDB (or NDB).

### Pruning and retention

`EXPLAIN` has a `partitions` column that shows what is read:

```
EXPLAIN SELECT COUNT(*) FROM order_events WHERE event_at >= '2026-03-10' AND event_at < '2026-03-20';
+----+-------------+--------------+------------+-------+------------------+----------+---------+------+--------+----------+--------------------------+
| id | select_type | table        | partitions | type  | possible_keys    | key      | key_len | ref  | rows   | filtered | Extra                    |
+----+-------------+--------------+------------+-------+------------------+----------+---------+------+--------+----------+--------------------------+
|  1 | SIMPLE      | order_events | p2026_03   | index | PRIMARY,order_id | order_id | 8       | NULL | 205405 |    11.11 | Using where; Using index |
+----+-------------+--------------+------------+-------+------------------+----------+---------+------+--------+----------+--------------------------+
```

One partition. With `WHERE MONTH(event_at) = 3` the same column listed `p2026_02,p2026_03,p2026_04,p2026_05,p2026_06,p2026_07,p_future`: a function over the column prevents pruning on a `RANGE COLUMNS` table, as in PostgreSQL.

The maintenance statements:

```
ALTER TABLE order_events DROP PARTITION p2026_01;
ALTER TABLE order_events REORGANIZE PARTITION p_future INTO (
  PARTITION p2026_07 VALUES LESS THAN ('2026-08-01'),
  PARTITION p_future VALUES LESS THAN (MAXVALUE));
```

| Method | Time on the lab server |
|---|---|
| `ALTER TABLE ... DROP PARTITION p2026_01` | 0.06 s |
| `DELETE FROM order_events_flat WHERE event_at < '2026-02-01'` | 0.70 s |
| `REORGANIZE PARTITION p_future INTO (...)` to add the next month | 0.06 s (the catch-all was empty) |

(Both times include about 0.04 s of client start.) `REORGANIZE` of the empty catch-all partition is cheap, which is the reason to keep it empty and split it each month. Splitting a partition that holds rows copies them, so do it before the data arrives.

## Side by side

| | PostgreSQL | MySQL |
|---|---|---|
| declare | `PARTITION BY RANGE (col)`, one `CREATE TABLE ... PARTITION OF` per range | `PARTITION BY RANGE COLUMNS (col) (...)` in the table |
| key rule | every unique or primary key contains the partition column | the same |
| foreign keys | allowed | not supported on partitioned InnoDB tables |
| range with no partition | error, unless a `DEFAULT` partition exists | error, unless `MAXVALUE` catches it |
| drop old data | `DETACH PARTITION ... CONCURRENTLY`, then `DROP TABLE` | `ALTER TABLE ... DROP PARTITION` |
| add the next range | `CREATE TABLE ... PARTITION OF`, or attach a prepared table | `REORGANIZE PARTITION` of the catch-all |
| see pruning | `EXPLAIN`: only matching partitions appear | `EXPLAIN`: the `partitions` column |

The monthly job that creates the next partition and drops the oldest belongs in a scheduler with an alert on failure. Test it on a copy first: a missed month is an outage in PostgreSQL and a slow split in MySQL.

> **Key idea:** Partition by time for retention: dropping a partition is instant where a DELETE is slow and leaves dead rows. Always filter on the raw partition column, include it in every key, and create the next partition before it is needed.
