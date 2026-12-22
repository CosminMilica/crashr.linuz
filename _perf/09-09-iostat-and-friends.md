---
title: "iostat & friends"
order: 9
level: disks
summary: "Read every column of iostat -x that matters, then sar -d for history, PSI for stalls and pidstat -d for the process."
topics: ["iostat", "sar -d", "/proc/pressure/io", "pidstat -d"]
takeaways:
  - "Check `/proc/pressure/io` (PSI) first, then `iostat -xz 1` to find the disk, then `pidstat -d` to find the process."
  - "In `iostat -x`, `r_await` is OS queue plus device time, and `aqu-sz` (about IOPS times await) shows saturation."
  - "`%util` means not idle, not full: NVMe at 78% may have headroom, while a hard disk at 98% with `aqu-sz` near 2 is saturated."
  - "`pidstat -d` `iodelay` measures pain, but since kernel 5.14 it needs `kernel.task_delayacct=1`."
  - "`sar -d` keeps the same counters so you can look at a disk problem after it happened."
---

## Four counters, four questions

These tools read counters the kernel always keeps, so they cost almost nothing and need no root. Use them in this order:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 92" role="img" aria-label="Drill down from PSI, which tells you whether any task is stalled on I/O, to iostat, which tells you which disk and how slow, to pidstat -d, which tells you which process, to tracing tools, which tell you which code path.">
    <defs><marker id="iostat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 30H209" marker-end="url(#iostat-head)" />
    <path class="edge" d="M362 30H399" marker-end="url(#iostat-head)" />
    <path class="edge" d="M552 30H589" marker-end="url(#iostat-head)" />
    <g class="node node--call"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">/proc/pressure</text></g>
    <g class="node node--proc"><rect x="211" y="10" width="150" height="40" rx="8" /><text x="286" y="30">iostat -xz</text></g>
    <g class="node node--proc"><rect x="401" y="10" width="150" height="40" rx="8" /><text x="476" y="30">pidstat -d</text></g>
    <g class="node node--muted"><rect x="591" y="10" width="148" height="40" rx="8" /><text x="665" y="30">tracing</text></g>
    <text class="edge-label" x="86" y="78">anyone stalled?</text>
    <text class="edge-label" x="286" y="78">which disk?</text>
    <text class="edge-label" x="476" y="78">which process?</text>
    <text class="edge-label" x="665" y="78">which code?</text>
  </svg>
  <figcaption>From "is there a problem" to "who causes it"; tracing is the next module</figcaption>
</figure>

All of them come from the `sysstat` package, except PSI, which is a kernel file. The basics of `iostat`, `iotop` and `pidstat` are in [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %}); this module goes deeper.

## iostat -x: the columns that matter

`iostat` shows **block devices**, not files. An application can do lots of file I/O that never reaches a disk (page cache hits), and the disk can be busy with I/O no application asked for (write-back, read-ahead, journaling).

```
$ iostat -xz 1
Linux 6.8.0-51-generic (db-03)    12/21/2026      _x86_64_        (16 CPU)
[... first report: averages since boot ...]

avg-cpu:  %user   %nice %system %iowait  %steal   %idle
          22.41    0.00    6.12    3.87    0.00   67.60

Device      r/s    rkB/s rrqm/s %rrqm r_await rareq-sz    w/s    wkB/s wrqm/s %wrqm w_await wareq-sz [d.. f..] aqu-sz %util
nvme0n1 2841.00 45456.00   0.00  0.00    0.21    16.00 612.00 24480.00  88.00 12.57    0.04    40.00             0.65 78.40
sdb      182.00  1456.00   0.00  0.00    9.84     8.00   4.00    64.00  12.00 75.00   14.50    16.00             1.85 98.00
```

The real output is wider: six discard columns (`d/s` ... `dareq-sz`) and two flush columns (`f/s`, `f_await`) sit where `[d.. f..]` is. Here nvme0n1 had 41 flushes/s at 0.62 ms and no discards.

| Option | Meaning |
|---|---|
| `-x` | extended statistics: all the columns below |
| `-z` | hide devices with no activity in the interval |
| `1` | report every second |
| `-y` | skip the first report (averages since boot, rarely what you want) |
| `-t` | timestamp each report |
| `-p ALL` | add partitions |
| `-s` | short output that fits 80 columns: `tps kB/s rqm/s await aqu-sz areq-sz %util` |
| `-m`, `-h` | megabytes; human-readable units |

Each device line splits into the same groups for reads (`r`), writes (`w`), discards (`d`, TRIM) and flushes (`f`), then two totals:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>r/s rkB/s</code><small>workload</small></span>
    <span class="part part--plain"><code> rrqm/s %rrqm </code><small>merges</small></span>
    <span class="part part--2"><code>r_await</code><small>latency</small></span>
    <span class="part part--1"><code> rareq-sz</code><small>size</small></span>
    <span class="part part--plain"><code> w.. d.. f.. </code><small>same for w, d, f</small></span>
    <span class="part part--3"><code>aqu-sz</code><small>saturation</small></span>
    <span class="part part--4"><code> %util</code><small>utilization</small></span>
  </div>
  <figcaption>Workload, latency, then the USE columns at the end</figcaption>
</figure>

| Column | Meaning |
|---|---|
| `r/s`, `w/s` | reads and writes **completed** per second, after merging: the IOPS the device saw |
| `rkB/s`, `wkB/s` | kilobytes read and written per second |
| `rrqm/s`, `wrqm/s` | requests **merged** into a neighbor per second before reaching the device. Non-zero means adjacent I/O: a sign of sequential access |
| `%rrqm`, `%wrqm` | merged requests as a share of all requests of that type |
| `r_await`, `w_await` | average time per I/O in ms, from entering the kernel's block layer to completion: OS queue time **plus** device time |
| `rareq-sz`, `wareq-sz` | average I/O size in KiB, after merging. 4 to 16 KiB usually means random I/O that could not merge |
| `d/s`, `dkB/s`, `d_await`... | the same for discards (TRIM): freeing blocks on SSDs |
| `f/s`, `f_await` | cache flushes the device was asked to do (`fsync`, journal commits), and their average time |
| `aqu-sz` | average number of requests waiting **or** being served. Roughly IOPS × await |
| `%util` | share of the interval when the device had at least one request in flight |

`r_await` is usually the number that matters most to applications: they wait for reads, while the page cache absorbs most writes. Expect around 0.1 to 0.5 ms for NVMe, under 1 ms for SATA SSDs, and 2 to 10 ms for random reads on a hard disk. It rises with queueing, larger I/O, random access on HDDs and device errors.

Reading the example:

- **nvme0n1**: 2,841 reads/s of 16 KiB at 0.21 ms. `%util` is 78%, but NVMe serves many requests in parallel, so this disk can still take more. Fine.
- **sdb**: a hard disk at 98% busy, 186 IOPS of 8 KiB, `aqu-sz` near 2 and reads taking ~10 ms. That's queueing: this disk is saturated.

> **Note:** `%util` means "not idle", not "at capacity". For devices that serve requests in parallel (NVMe, SSDs, RAID volumes, cloud disks), 100% can still have headroom. Judge them by latency and by `aqu-sz` against the queue depth they can handle.

> **Note:** older sysstat versions use other names: `avgqu-sz` for `aqu-sz`, `avgrq-sz` (in sectors) for `areq-sz`. Their `svctm` column was a guess that is wrong for parallel devices; it is gone from current sysstat. Ignore it if you see it.

`iostat` does not show disk **errors**: get them from `dmesg`, SMART or the controller (next module).

## sar -d: the past

`sar` records the same counters in the background (enable the `sysstat` service), so you can look at a disk problem after it happened. `-d` selects disks, `-p` prints device names instead of `dev259-0`:

```
$ sar -d -p 1 3
Linux 6.8.0-51-generic (db-03)    12/21/2026      _x86_64_        (16 CPU)

10:42:07 AM       DEV       tps     rkB/s     wkB/s     dkB/s   areq-sz    aqu-sz     await     %util
10:42:08 AM   nvme0n1   3494.00  45456.00  24480.00      0.00     20.01      0.65      0.19     78.40
10:42:08 AM       sdb    186.00   1456.00     64.00      0.00      8.17      1.85      9.94     98.00
```

The columns match `iostat -x`, with reads and writes merged. Read a saved day with `sar -d -p -f /var/log/sysstat/sa21` (Debian, Ubuntu) or `/var/log/sa/sa21` (Fedora, RHEL); add `-s 03:00:00 -e 03:30:00` for a time window.

## PSI: is anyone waiting for I/O?

**Pressure stall information** gives one saturation number for the whole system: the share of time tasks were stalled on I/O.

```
$ cat /proc/pressure/io
some avg10=12.40 avg60=6.81 avg300=2.05 total=93485123
full avg10=9.87 avg60=5.32 avg300=1.61 total=78211907
```

| Field | Meaning |
|---|---|
| `some` | % of time **at least one** task was waiting on I/O |
| `full` | % of time **all** non-idle tasks were waiting on I/O at once: nothing useful happened |
| `avg10`, `avg60`, `avg300` | averages over 10 s, 60 s and 5 min. avg10 above avg300 means it is getting worse |
| `total` | total stall time in µs, for your own rates |

Here 12% of the last 10 seconds had a stalled task, rising. Each cgroup has its own `io.pressure` file in `/sys/fs/cgroup/...`, to see which service or container suffers. Like the load average, PSI is good for alerts and dashboards; then use the other tools to find the cause.

> **Note:** some enterprise kernels (RHEL 8 and 9) build PSI in but turn it off; boot with `psi=1` to enable it. If `/proc/pressure` is missing, that is why.

## pidstat -d: which process

```
$ pidstat -d 1
Linux 6.8.0-51-generic (db-03)    12/21/2026      _x86_64_        (16 CPU)

10:44:31 AM   UID       PID   kB_rd/s   kB_wr/s kB_ccwr/s iodelay  Command
10:44:32 AM   113      1840  45012.00   1220.00      0.00      14  postgres
10:44:32 AM     0      3307      0.00  18432.00      0.00       0  pg_dump
10:44:32 AM     0       412      0.00   5112.00      0.00       3  jbd2/nvme0n1p2-8
```

| Column | Meaning |
|---|---|
| `kB_rd/s` | KiB per second the process caused to be **read from disk** (page cache hits don't count) |
| `kB_wr/s` | KiB per second it **wrote toward disk**, counted when it dirties the page cache, not when the disk is written later |
| `kB_ccwr/s` | KiB per second of such writes **cancelled** before reaching disk (file truncated or deleted) |
| `iodelay` | clock ticks the process spent blocked waiting for block I/O (and swap-in) in the interval |

`iodelay` is the column that measures pain: `postgres` waited on reads, `pg_dump` didn't wait on its writes because they went to the page cache. The kernel's flusher threads write that data later, often under their own names (`kworker/...flush-259:0`).

> **Note:** since kernel 5.14, delay accounting is off by default, and `iodelay` stays at 0. Turn it on with `sysctl kernel.task_delayacct=1` (or boot with `delayacct`). It costs a little CPU on every context switch.

As a normal user you see only your own processes; root sees all. The numbers come from `/proc/PID/io`.

> **Key idea:** use PSI to know whether tasks stall on I/O, `iostat -xz 1` to find the disk (latency in `r_await`, saturation in `aqu-sz`, busyness in `%util`, which lies for parallel devices), and `pidstat -d` with delay accounting on to find the process that waits.
