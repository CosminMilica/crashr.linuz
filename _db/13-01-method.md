---
title: "Method"
order: 1
level: tuning
summary: "How to tune without fooling yourself: find the bottleneck first, take a repeatable baseline with pgbench and a MySQL query loop, change one setting, repeat the run, and trust counters more than a single throughput number."
topics: ["baseline", "pgbench", "noise", "one change at a time"]
takeaways:
  - "Tune in a loop: baseline, change exactly one thing, measure again, then keep it or revert it."
  - "Identical runs on a shared machine differed by more than 30% (24,679 vs 17,895 tps), so repeat each run at least three times."
  - "Compare counters that do not move with machine noise: cache hit ratio, requested checkpoints, temp files, `Threads_created`."
  - "A setting is rarely the first fix: queries, indexes and plans usually matter more than any memory parameter."
  - "Write down every change with its before and after numbers, and know how to undo it before you apply it."
---

## The loop

Tuning is changing a setting and seeing whether the server got better. The trap is that a server's speed moves for many reasons that have nothing to do with your change: a cache warms up, a backup starts, a neighbour on the same host wakes up. So you tune with a loop, and you never skip a step.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 244" role="img" aria-label="The tuning loop. Find the bottleneck, then take a repeatable baseline, change one setting, measure again with the same test, and compare. If it is better, keep the change and write it down. If it is not, revert it. Both outcomes lead back to finding the next bottleneck.">
    <defs><marker id="a1301-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="0" width="170" height="50" rx="8" /><text x="85" y="25">find the limit</text></g>
    <g class="node node--proc"><rect x="190" y="0" width="170" height="50" rx="8" /><text x="275" y="25">baseline x3</text></g>
    <g class="node node--proc"><rect x="380" y="0" width="170" height="50" rx="8" /><text x="465" y="25">change ONE</text></g>
    <g class="node node--proc"><rect x="570" y="0" width="170" height="50" rx="8" /><text x="655" y="25">measure x3</text></g>
    <g class="node node--ok"><rect x="570" y="100" width="170" height="50" rx="8" /><text x="655" y="125">better: keep</text></g>
    <g class="node node--muted"><rect x="380" y="100" width="170" height="50" rx="8" /><text x="465" y="125">worse: revert</text></g>
    <g class="node node--muted"><rect x="0" y="190" width="740" height="50" rx="8" /><text x="370" y="215">log the change, the numbers and the undo; then find the next limit</text></g>
    <path class="edge" d="M170 25H188" marker-end="url(#a1301-head)" />
    <path class="edge" d="M360 25H378" marker-end="url(#a1301-head)" />
    <path class="edge" d="M550 25H568" marker-end="url(#a1301-head)" />
    <path class="edge" d="M655 50V98" marker-end="url(#a1301-head)" />
    <path class="edge" d="M570 135H552" marker-end="url(#a1301-head)" />
    <path class="edge" d="M655 150V188" marker-end="url(#a1301-head)" />
    <path class="edge" d="M465 150V188" marker-end="url(#a1301-head)" />
  </svg>
  <figcaption>Every setting goes through the same loop; the last box feeds the first one</figcaption>
</figure>

## Find the limit first

Before you touch a setting, say what is slow and what is the limit. A parameter helps only when it removes the thing the server is actually waiting for.

| You see | The limit is probably | Look at | Then |
|---|---|---|---|
| one query is slow, others fine | the query or a missing index | the plan (Query plans section), indexes (see [Index basics]({{ site.baseurl }}{% link _db/10-01-index-basics.md %})) | fix the query, not a setting |
| everything is slow, CPU is high | too many active sessions, or heavy queries | connections and top statements (Monitoring section) | pooling, query fixes |
| reads are slow, disk reads are high | cache too small for the working set | cache hit ratio (next lessons) | more cache |
| commits are slow, disk is busy | the write path | WAL or redo and checkpoint counters | durability and checkpoint settings |
| sorts and joins write temp files | not enough working memory | temp file counters | per-query memory |
| slow only at certain hours | a job, a backup, a vacuum or purge | logs and schedules | move or throttle the job |

The operating system has its own limits, and the [Systems Performance]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}) course gives a method for them: for every resource, check utilization, saturation and errors. A database that waits on a saturated disk will not get faster from a bigger buffer.

> **Note:** Settings are the last lever, not the first. A missing index or a plan that scans a whole table is usually worth far more than any memory parameter, and it costs no RAM. The Indexes and Query plans sections come before this one for that reason.

## A baseline you can repeat

A baseline is a test that you can run again tomorrow and get comparable numbers. It needs a fixed data set, a fixed number of clients, a fixed duration, and the same server state each time.

PostgreSQL ships `pgbench`, a load generator with its own small bank schema. The `-s` scale factor sets the size (scale 10 is 1,000,000 account rows), `-c` the clients, `-j` the threads and `-T` the duration in seconds:

```
$ pgbench -U postgres -i -s 10 bench
$ pgbench -U postgres -c 8 -j 4 -T 15 bench
```

`bench` is a separate database made only for this; `shop` keeps its small data. The default script is a write transaction (three updates, a select and an insert). `-S` runs only a select, which is the read-only test the next lessons use.

The official MySQL image does not contain `mysqlslap`, the load emulator that comes with the server packages, so the lab uses a query loop: a file of statements per client and several `mysql` processes in parallel. This is the generator and the runner:

```
for i in 1 2 3 4 5 6 7 8; do
  awk -v s=$i 'BEGIN{srand(s); for(k=0;k<30000;k++)
    printf "SELECT note FROM bench.sales WHERE id = %d;\n", 1+int(rand()*2000000)}' > q$i.sql
done

start=$(date +%s.%N)
for i in 1 2 3 4 5 6 7 8; do mysql -uroot -B -N < q$i.sql > /dev/null & done; wait
end=$(date +%s.%N)
awk -v s=$start -v e=$end 'BEGIN{printf "%.1f s, %d queries/s\n", e-s, 240000/(e-s)}'
```

The table `bench.sales` has 2,000,000 rows (id, customer_id, a 120-character note) and two indexes: about 314 MB of data and 64 MB of indexes. A fixed random seed per client means every run asks for the same rows.

Where `mysqlslap` is installed, it does the same job with less typing, and `pgbench -r` adds per-statement latency. The loop above is enough to compare two settings, which is all this section asks of it.

## Noise is part of the result

Three runs of the same `pgbench` command on the same server, with nothing changed:

```
tps = 24679.692845 (without initial connection time)
tps = 17895.093346 (without initial connection time)
tps = 18120.100847 (without initial connection time)
```

The first is 38% above the others, with identical settings. The lab shares a machine with other work, and a production host has the same problem in other forms. The MySQL loop showed it too: 1.8 s for 240,000 queries once and 2.3 s the next time.

So:

- **Run each variant at least three times** and compare the middle values, not the best.
- **Throw away the first run**, which pays for a cold cache. Decide on purpose whether you want warm or cold numbers.
- **Alternate** A, B, A, B instead of A, A, B, B, so a slow period hits both.
- **Keep the test long enough** (15 to 60 seconds) that one hiccup does not dominate.
- **Read counters next to throughput.** Counters count work, not time, so a noisy neighbour does not move them.

| Counter | Where | What a change should do to it |
|---|---|---|
| cache hit ratio | PostgreSQL `pg_stat_database.blks_hit` and `blks_read`; MySQL `Innodb_buffer_pool_reads` and `Innodb_buffer_pool_read_requests` | a bigger cache raises the ratio |
| requested checkpoints | PostgreSQL `pg_stat_checkpointer.num_requested` | a larger `max_wal_size` takes it toward 0 |
| temp files | PostgreSQL `pg_stat_database.temp_files`; MySQL `Created_tmp_disk_tables`, `Sort_merge_passes` | more working memory lowers them |
| WAL volume | PostgreSQL `pg_stat_wal.wal_bytes` | fewer checkpoints means less full-page WAL |
| threads created | MySQL `Threads_created` | a thread cache stops it growing |
| waiting clients | the pooler's `cl_waiting` (PgBouncer) | a right-sized pool keeps it near 0 |

For the cache ratio the lab used `pg_stat_database`:

```
SELECT datname, blks_hit, blks_read,
       round(100.0 * blks_hit / (blks_hit + blks_read), 2) AS hit_pct
FROM pg_stat_database WHERE datname = 'postgres';
```

## Change one thing, and write it down

If you change `shared_buffers` and `work_mem` together and the server gets faster, you do not know which one helped, and one of them may have hurt. Change one setting per round, or one group that cannot be separated.

Before you apply a change, write three lines in your change log (a ticket, a file in Git next to the config):

| Field | Example |
|---|---|
| what and why | `max_wal_size` 1 GB to 4 GB, because 33 requested checkpoints in 20 s |
| numbers before and after | requested checkpoints 33 to 0 |
| how to undo | `ALTER SYSTEM RESET max_wal_size;` then reload |

The reload-or-restart rules are in [Reload or restart]({{ site.baseurl }}{% link _db/06-03-reload-or-restart.md %}), and where to keep the lines is in [Starter settings]({{ site.baseurl }}{% link _db/06-08-starter-settings.md %}): small drop-in files make a change a clean diff. A setting that needs a restart (`shared_buffers`, `max_connections`) deserves a window and a plan for the cold cache afterwards.

## Lab and production

A lab result is a direction, not a promise.

- **Same version, same data shape.** Plans and cache behaviour depend on the data size, not on the settings alone. A test on 1% of the data tells you little about memory.
- **Remember what the lab hides.** The numbers in this section ran on a laptop VM where the disk is very fast (a synced write took about 65 microseconds) and the "disk" of the throwaway servers is RAM. On a real network disk the same change can matter more or less. Each lesson says where that applies.
- **Measure in production too.** The best baseline is the production server itself, watched through the Monitoring section's metrics, before and after a change, at the same time of day.
- **Never leave a test setting behind.** Anything relaxed for a benchmark (durability, checkpoint timing) goes back to the safe value.

> **Key idea:** Find the real limit, take a baseline you can repeat, change one thing at a time, repeat each run, trust counters over a single throughput number, and write every change down with its undo.
