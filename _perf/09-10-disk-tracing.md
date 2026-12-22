---
title: "Disk tracing"
order: 10
level: disks
summary: "perf block tracepoints, biolatency, biosnoop, biotop, biostacks, blktrace and bpftrace per I/O; smartctl, nvme and storcli below the OS."
topics: ["biolatency", "biosnoop", "blktrace", "smartctl"]
takeaways:
  - "Counters say a disk is slow; tracing says which I/O, from whom and why."
  - "`biolatency` shows the latency shape (use `-F` to split by flags), `biosnoop` lists each I/O, and `biotop` ranks processes."
  - "Process names on block tracing are best effort, since a kernel thread often issues the I/O later."
  - "`biostacks.bt` prints the kernel stack that started each I/O, explaining disk I/O no application seems to cause."
  - "`blktrace` with `btt` splits time into stages: Q2C total, D2C device, I2D OS queue."
---

## Where each tool looks

Counters tell you a disk is slow. Tracing tells you which I/O, from whom, and why. Below the kernel, only vendor and drive tools can see inside.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Per process</span><span class="stack-mode">accounting</span></div>
    <ul><li>pidstat -d</li><li>iotop</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Block layer and drivers</span><span class="stack-mode">tracepoints</span></div>
    <ul><li>perf block:*</li><li>biolatency</li><li>biosnoop</li><li>biotop</li><li>biostacks</li><li>blktrace</li><li>bpftrace</li><li>SCSI logging</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Drives and controllers</span></div>
    <ul><li>smartctl</li><li>nvme smart-log</li><li>storcli / perccli</li></ul>
  </div>
  <figcaption>Process accounting, kernel tracing, and the device's own counters</figcaption>
</figure>

The `bio*` tools come from **bcc**; `biostacks` and the `.bt` versions from **bpftrace**. All need root.

| Distribution | Packages | Tool names |
|---|---|---|
| Debian, Ubuntu | `bpfcc-tools`, `bpftrace` | `biolatency-bpfcc`, `biosnoop-bpfcc`, `biotop-bpfcc`; `biostacks.bt` |
| Fedora, RHEL | `bcc-tools`, `bpftrace` | `/usr/share/bcc/tools/biolatency`, ...; `/usr/share/bpftrace/tools/biostacks.bt` |

This module uses the short names.

## The life of one I/O

Most tools measure a part of this path. Know which part before you compare their numbers:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 180" role="img" aria-label="One block I/O goes through events Q, queued in the block layer; G, a request allocated; I, inserted in the scheduler queue; D, issued to the device; and C, completed. From I to D it waits in the OS queue, from D to C it is on the device. biolatency, biosnoop and btt D2C measure D to C. btt I2D measures the OS queue. iostat await, biolatency -Q and btt Q2C measure the whole time from Q to C.">
    <text class="edge-label" x="22" y="16">Q</text>
    <text class="edge-label" x="110" y="16">G</text>
    <text class="edge-label" x="200" y="16">I</text>
    <text class="edge-label" x="380" y="16">D</text>
    <text class="edge-label" x="718" y="16">C</text>
    <path class="edge" d="M22 22V48" />
    <path class="edge" d="M110 22V48" />
    <path class="edge" d="M200 22V48" />
    <path class="edge" d="M380 22V48" />
    <path class="edge" d="M718 22V48" />
    <g class="node node--muted"><rect x="24" y="50" width="174" height="40" rx="8" /><text x="111" y="70">plug, merge</text></g>
    <g class="node node--call"><rect x="202" y="50" width="176" height="40" rx="8" /><text x="290" y="70">OS queue</text></g>
    <g class="node node--proc"><rect x="382" y="50" width="334" height="40" rx="8" /><text x="549" y="70">on the device</text></g>
    <path class="edge" d="M204 98V106H376V98" />
    <text class="edge-label" x="290" y="124">I2D</text>
    <path class="edge" d="M384 98V106H714V98" />
    <text class="edge-label" x="549" y="124">D2C: biolatency, biosnoop</text>
    <path class="edge" d="M24 140V148H714V140" />
    <text class="edge-label" x="370" y="168">Q2C: iostat await, biolatency -Q</text>
  </svg>
  <figcaption>The letters are blktrace's names for each event</figcaption>
</figure>

## perf: block tracepoints

The kernel has static tracepoints for every step above. The useful ones:

| Tracepoint | Fires when |
|---|---|
| `block:block_bio_queue` | a new I/O enters the block layer (Q) |
| `block:block_rq_insert` | a request goes into the scheduler queue (I) |
| `block:block_rq_issue` | a request is sent to the device (D) |
| `block:block_rq_complete` | the device completes it (C), with an error code |
| `block:block_bio_backmerge`, `block_split` | merging and splitting |

Record issued I/O with stack traces for 10 seconds, to see what code caused them:

```
# perf record -e block:block_rq_issue -a -g -- sleep 10
# perf script
postgres  1840 [005] 88214.902117: block:block_rq_issue: 259,0 WS 8192 () 4183920 + 16 [postgres]
        blk_mq_start_request
        nvme_queue_rq
        [...]
        ext4_sync_file
        do_fsync
        [...]
        XLogFlush (/usr/lib/postgresql/16/bin/postgres)
```

After the event name: device major,minor (`259,0`), the type (`WS` = synchronous write), bytes, the starting sector `+` the number of sectors, and the process. The stack shows a Postgres WAL flush calling `fsync`.

> **Note:** I/O is often issued later by a kernel thread, so `block_rq_issue` shows that thread, not the process that asked. Trace `block_rq_insert` for a better guess at the origin; it misses I/O that skips the queue.

Filters keep the volume down (`nr_sector` counts 512-byte sectors, `rwbs` is the type string):

```
# perf record -e block:block_rq_complete --filter 'nr_sector > 200' -a        # I/O over 100 KiB
# perf record -e block:block_rq_complete --filter 'rwbs ~ "*W*"' -a           # all writes
```

Recording both `block_rq_issue` and `block_rq_complete` lets you compute the latency of every I/O yourself, but the BPF tools below do it in the kernel, far cheaper.

## biolatency: the latency distribution

```
# biolatency 10 1
Tracing block device I/O... Hit Ctrl-C to end.
     usecs               : count     distribution
        32 -> 63         : 118      |*                                       |
        64 -> 127        : 3204     |*******************                     |
       128 -> 255        : 6511     |****************************************|
       256 -> 511        : 2087     |************                            |
       512 -> 1023       : 301      |*                                       |
      1024 -> 2047       : 990      |******                                  |
      2048 -> 4095       : 1412     |********                                |
      4096 -> 8191       : 203      |*                                       |
      8192 -> 16383      : 14       |                                        |
```

Two modes: most I/O takes 64 to 511 µs, a second group 1 to 4 ms. An average would hide that. The next question is what makes the slow group different: size, direction, flags.

| Option | Meaning |
|---|---|
| `-m` | milliseconds |
| `-Q` | include the OS queue time (Q to C, like `await`) |
| `-D` | one histogram per disk |
| `-F` | one histogram per I/O flag set (`Read`, `Write`, `Sync-Write`, `Flush`, `ReadAhead-Read`...) |
| `10 1` | one 10-second interval |

`-F` often answers it at once: here, writes and flushes were the slow mode.

## biosnoop: every I/O

```
# biosnoop
TIME(s)     COMM           PID     DISK      T SECTOR     BYTES  LAT(ms)
0.000000    postgres       1840    nvme0n1   R 81772320   16384     0.18
0.000214    postgres       1840    nvme0n1   R 77910464   16384     0.17
0.001130    jbd2/nvme0n1p2 412     nvme0n1   W 2219008    8192      0.05
0.004871    pg_dump        3307    nvme0n1   W 15204352   131072    1.12
0.005093    pg_dump        3307    nvme0n1   W 15204608   131072    1.33
0.005322    pg_dump        3307    nvme0n1   W 15204864   131072    1.56
[...]
```

| Column | Meaning |
|---|---|
| `TIME(s)` | completion time |
| `COMM`, `PID` | the process, best effort (see the note on issue above) |
| `T` | `R` read, `W` write |
| `SECTOR`, `BYTES` | where on the disk (in 512-byte sectors) and how big |
| `LAT(ms)` | device time, issue to completion. `-Q` adds a `QUE(ms)` column for OS queue time |

The `pg_dump` writes take a bit longer each: subtract `LAT` from `TIME` and they all **started** at about the same moment. A batch queued on the device and completed one after another.

To study **outliers**, save the output, sort by latency, then look at what happened just before the slowest:

```
# biosnoop > out.biosnoop
# sort -n -k 8 out.biosnoop | tail -3
```

If the I/O before it were slow too, it queued behind them. If not, the device reordered it, or (on a VM) the hypervisor paused the guest.

## iotop and biotop: top for disks

`iotop` (see [Resource usage]({{ site.baseurl }}{% link _modules/08-05-resource-usage.md %})) uses the kernel's per-task accounting, needs delay accounting on, and is known to undercount writes. `biotop` traces the block layer instead:

```
# biotop -C 5
10:51:20 loadavg: 3.21 2.88 2.40 5/811 41022

PID     COMM             D MAJ MIN DISK       I/O  Kbytes     AVGms
1840    postgres         R 259 0   nvme0n1  14211  227376      0.19
3307    pg_dump          W 259 0   nvme0n1    702   89856      1.21
412     jbd2/nvme0n1p2-8 W 259 0   nvme0n1    148    1184      0.06
```

`D` is the direction, `I/O` and `Kbytes` totals for the interval, `AVGms` the average device latency. `-C` keeps the screen from clearing; `-r N` limits the rows. Process names are best effort, as with biosnoop.

## biostacks: why the I/O happened

`biostacks.bt` prints a latency histogram for each **kernel stack** that started an I/O. It explains disk I/O that no application seems to cause:

```
# biostacks.bt
@usecs[
    blk_mq_submit_bio+1
    submit_bio_noacct+222
    ext4_mpage_readpages+528
    read_pages+105
    page_cache_ra_unbounded+366
    filemap_get_pages+267
    filemap_read+226
    vfs_read+575
    ksys_read+111
]:
[128, 256)           711 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[256, 512)           198 |@@@@@@@@@@@@@@                                      |
```

This stack is read-ahead from ordinary `read()` calls. Other common surprises: path lookups, metadata updates, journal commits, background file system jobs (a scrub, a TRIM run).

## blktrace: every event of every I/O

`blktrace` records each step (Q, G, I, D, C and more) per I/O. `btrace` runs it with its parser `blkparse`:

```
# btrace /dev/sdb
  8,16   2      1   0.000000000  3307  Q   R 184773880 + 8 [cksum]
  8,16   2      2   0.000001712  3307  G   R 184773880 + 8 [cksum]
  8,16   2      3   0.000003290  3307  I   R 184773880 + 8 [cksum]
  8,16   2      4   0.000004801  3307  D   R 184773880 + 8 [cksum]
  8,16   0      1   0.004212566     0  C   R 184773880 + 8 [0]
```

Columns: device, CPU, sequence number, time, PID, **action**, **RWBS**, then sector `+` size and process. This 4 KiB read took 4.2 ms on the disk (D to C).

| Action | Meaning |
|---|---|
| `Q` | queued by the block layer |
| `G` | request allocated |
| `M`, `F` | merged at the back / front of a queued request |
| `I` | inserted into the scheduler queue |
| `D` | issued to the driver |
| `C` | completed |
| `X`, `A` | split; remapped (partitions, device mapper) |

**RWBS** is the I/O type, built from letters: `R` read, `W` write, `S` synchronous, `M` metadata, `A` read-ahead, `F` flush or force unit access, `D` discard, `N` none. `WS` is a synchronous write, `RA` a read-ahead read. perf and bpftrace show the same string.

`-a issue` keeps only one action type (also `read`, `write`, `sync`). For statistics, record to files and run `btt`:

```
# blktrace -d /dev/nvme0n1 -o out -w 10
# blkparse -i out -d out.bin > /dev/null
# btt -i out.bin | head
```

`btt` prints min, average and max for each stage: **Q2C** total time, **D2C** device time, **I2D** OS queue time, **M2D** merge to issue. A large max in one stage points to where outliers come from. `iowatcher` (same package) draws the trace as graphs.

## bpftrace: your own questions

When the tools above don't ask the question you have, write it. Recent bpftrace uses `args.field`; versions before 0.20 use `args->field`.

| One-liner | Shows |
|---|---|
| `bpftrace -e 't:block:block_rq_issue { @[args.rwbs] = count(); }'` | I/O count by type |
| `bpftrace -e 't:block:block_rq_issue { @[comm] = hist(args.bytes); }'` | I/O size histogram per process |
| `bpftrace -e 't:block:block_rq_insert { @[ustack] = count(); }'` | user stacks that queued I/O |
| `bpftrace -e 't:block:block_rq_complete /args.error/ { @[args.dev, args.error] = count(); }'` | failed I/O by device and error |
| `bpftrace -e 't:scsi:scsi_dispatch_cmd_start { @[args.opcode] = count(); }'` | SCSI commands by opcode |
| `bpftrace -e 't:nvme:nvme_setup_cmd { @[args.opcode] = count(); }'` | NVMe commands by opcode |

Large I/O is slow simply because it moves more data; many small I/O waste CPU in the stack. A size histogram shows which you have. `biolatency.bt` is a ten-line script that pairs issue and complete by device and sector; read it as a model for your own latency tools.

## Below the OS: controllers and drives

Controllers and drives queue, cache, retry and reorder internally, invisible to every tracer. Their own tools give configuration, health and error counters, not per-I/O detail.

### RAID controllers

The book's `MegaCli` has been replaced by Broadcom's **StorCLI** (`storcli64`; Dell's build is `perccli`, HPE uses `ssacli`):

```
# storcli64 /c0 show all                 # controller, cache, BBU, rates, firmware
# storcli64 /c0/eall/sall show all       # per drive, incl. Media Error Count, Predictive Failure Count
# storcli64 /c0 show patrolread          # when the background patrol read runs
```

Background jobs (patrol read, consistency check, rebuild) read every disk and slow down normal I/O. If latency rises at the same hour each night, check their schedule.

### Drive health: smartctl and nvme

```
# smartctl -a /dev/sda                    # SATA/SAS: health, temperature, reallocated sectors, error log
# smartctl -a -d megaraid,0 /dev/sda      # disk 0 behind a MegaRAID controller
# nvme smart-log /dev/nvme0
Smart Log for NVME device:nvme0 namespace-id:ffffffff
critical_warning                        : 0
temperature                             : 41 °C (314 K)
available_spare                         : 100%
percentage_used                         : 3%
media_errors                            : 0
num_err_log_entries                     : 0
[...]
```

`nvme` comes from the `nvme-cli` package (`smartctl -a /dev/nvme0` works too). Watch `critical_warning`, `media_errors` and `percentage_used` (wear: 100% is the rated endurance). Growing error counts predict failure; they don't explain one slow I/O.

### SCSI logging

The SCSI layer can log every command to the kernel log. It floods the log under load, so turn it on briefly:

```
# scsi_logging_level -s --all 3          # sg3-utils; or sysctl dev.scsi.logging_level=...
# dmesg | tail
# scsi_logging_level -s --all 0
```

Useful for errors and timeouts; NVMe is not SCSI and does not use it (trace the `nvme:*` tracepoints instead). SCSI device names are explained in [SCSI]({{ site.baseurl }}{% link _modules/03-06-scsi.md %}).

## Other tools

| Tool | What for |
|---|---|
| `/proc/diskstats`, `/sys/block/DEV/stat` | the raw counters behind `iostat` |
| `vmstat`, `swapon` | swapping, which turns memory pressure into disk I/O |
| `bitesize` (bcc) | I/O size histogram per process |
| `biopattern` (bcc) | share of random vs sequential I/O per disk |
| `mdflush` (bcc) | flushes on software RAID (md) |
| `seekwatcher`, `iowatcher` | draw blktrace data: offsets over time |

> **Key idea:** `biolatency` for the shape of latency, `biosnoop` for the single slow I/O, `biotop` and `biostacks` for who and why, `blktrace` when you need every step; then `smartctl`, `nvme` and the controller's CLI for what happens inside the hardware.
