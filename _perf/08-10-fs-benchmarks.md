---
title: "FS benchmarks"
order: 10
level: file-systems
summary: "Test file system performance with dd and fio, know whether you are hitting the cache or the disk, and start from a cold cache with drop_caches."
topics: ["fio", "dd", "drop_caches", "WSS"]
takeaways:
  - "Run `iostat -xz 1` beside every file system benchmark to see whether the test reaches the disks at all."
  - "Working set size against RAM decides what you measure: 8 GB on a 64 GB server tests the cache, 1 TB tests the disk."
  - "Plain `dd` mostly measures memory; add `conv=fdatasync` or `oflag=direct` to involve the disk."
  - "`fio` is the standard tool: set `--rw`, `--bs`, `--size`, `--direct` and `--ioengine`, and read the latency percentiles."
  - "`sync; echo 3 > /proc/sys/vm/drop_caches` gives a cold start, but never run it on production to free memory."
---

## Watch the disks while you test

Before any file system benchmark, open a second terminal with `iostat -xz 1` (covered in the Disks section). It tells you whether the test reaches the disks at all. A read test on a file that fits in memory should show almost no disk reads; if it does, you are benchmarking the page cache, which may be exactly what you want, or not.

## Working set size decides everything

The **working set size** (WSS) is how much data the test touches. Compare it with the RAM available for the page cache:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="If the working set fits in the page cache, reads are cache hits and the benchmark measures memory and CPU, at microseconds per read. If the working set is larger than the cache, most reads go to disk and the benchmark measures the storage, at hundreds of microseconds or more.">
    <defs><marker id="fsbench-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M200 60L278 34" marker-end="url(#fsbench-head)" />
    <path class="edge" d="M200 90L278 116" marker-end="url(#fsbench-head)" />
    <path class="edge" d="M512 30H548" marker-end="url(#fsbench-head)" />
    <path class="edge" d="M512 120H548" marker-end="url(#fsbench-head)" />
    <g class="node node--proc"><rect x="1" y="52" width="198" height="46" rx="8" /><text x="100" y="75">working set</text></g>
    <g class="node node--ok"><rect x="280" y="8" width="230" height="44" rx="8" /><text x="395" y="30">fits in RAM</text></g>
    <g class="node node--call"><rect x="280" y="98" width="230" height="44" rx="8" /><text x="395" y="120">bigger than RAM</text></g>
    <g class="node node--ok"><rect x="550" y="8" width="188" height="44" rx="8" /><text x="644" y="30">cache: µs</text></g>
    <g class="node node--call"><rect x="550" y="98" width="188" height="44" rx="8" /><text x="644" y="120">disk: 100 µs+</text></g>
  </svg>
  <figcaption>The same benchmark measures RAM or disk depending only on the size of its files</figcaption>
</figure>

What to expect on a server with 64 GB of RAM:

| Test | WSS | Expect |
|---|---|---|
| random read | 8 GB | all cache hits after warm-up |
| random read, direct I/O | 8 GB | all disk reads |
| random read | 1 TB | mostly disk, roughly 5% hits (the share that fits) |
| sequential read | 8 GB | all cache hits |
| sequential read | 1 TB | mostly hits thanks to read-ahead, with disk reads behind them |
| buffered writes | 8 GB | memory speed, until dirty limits throttle the writer |
| synchronous writes | 8 GB | every write waits for the disk |

Run a test once on a freshly mounted file system and again with a warm cache: the gap shows how much the cache is worth. Some "disk benchmarks" use a small file and never touch the disk; others use direct I/O and skip the file system's caching. Know which one you are running.

## Ad hoc: dd

`dd` gives a quick number for sequential throughput (see [dd]({{ site.baseurl }}{% link _modules/03-03-dd.md %})):

```
$ dd if=/dev/zero of=file1 bs=1M count=4096
4096+0 records in
4096+0 records out
4294967296 bytes (4.3 GB, 4.0 GiB) copied, 2.13 s, 2.0 GB/s
$ dd if=file1 of=/dev/null bs=1M
4096+0 records in
4096+0 records out
4294967296 bytes (4.3 GB, 4.0 GiB) copied, 0.93 s, 4.6 GB/s
```

Both numbers mostly measure memory. The write only dirtied the page cache, and the read came back from it. To involve the disk, add `conv=fdatasync` (count the final flush), `oflag=direct` or `iflag=direct` (skip the cache), or drop the caches before reading.

## fio

**fio** (Flexible I/O tester, by Jens Axboe) is the standard tool. It describes a workload in options or job files, runs it on any I/O engine, and reports latency percentiles.

A random read test with an uneven access pattern, closer to real life than uniform random:

```
$ fio --name=randread --filename=fio.tmp --size=16g --rw=randread --bs=8k \
      --random_distribution=pareto:0.9 --ioengine=psync --numjobs=4 \
      --runtime=60 --time_based --group_reporting
randread: (groupid=0, jobs=4): err= 0: pid=20211: Mon Dec 21 11:48:30 2026
  read: IOPS=96.4k, BW=753MiB/s (790MB/s)(44.1GiB/60001msec)
    clat (usec): min=1, max=7210, avg=40.66, stdev=71.20
    clat percentiles (usec):
     |  1.00th=[    2],  5.00th=[    2], 10.00th=[    3], 20.00th=[    3],
     | 30.00th=[    3], 40.00th=[    4], 50.00th=[    4], 60.00th=[    5],
     | 70.00th=[   78], 80.00th=[   91], 90.00th=[  110], 95.00th=[  133],
     | 99.00th=[  210], 99.50th=[  269], 99.90th=[  537], 99.95th=[  865],
     | 99.99th=[ 2442]
```

Up to the 60th percentile reads take 2 to 5 µs: cache hits. From the 70th they jump to around 80 µs and above: NVMe reads. The percentiles hide the shape a bit, but they show the part that matters most: the tail of the slow mode.

| Option | Effect |
|---|---|
| `--rw=` | `read`, `write`, `randread`, `randwrite`, `randrw` |
| `--bs=` | I/O size |
| `--size=` | file size: your working set |
| `--ioengine=` | `psync` (plain `pread`/`pwrite`), `libaio`, `io_uring` |
| `--iodepth=` | I/Os in flight per job (async engines only) |
| `--direct=1` | `O_DIRECT`: skip the page cache |
| `--fsync=N`, `--sync=1` | fsync every N writes, or `O_SYNC` writes |
| `--numjobs=` | parallel workers |
| `--random_distribution=` | `random`, `zipf:1.2`, `pareto:0.9`: hot and cold data |

## Other benchmark tools

| Tool | Notes |
|---|---|
| Bonnie++ | simple single-file tests. Its per-character tests measure the C library more than the file system, and the default file can fit in the cache |
| SysBench `fileio` | simple and scriptable, a lighter alternative to fio |
| FileBench | models whole applications (mail server, database) in its own language; powerful but hard to learn |

Whatever the tool, check what it actually measured: CPU use near 100% and no disk I/O means you tested the cache.

## Starting cold: drop_caches

To start from an empty cache, as after a reboot, flush dirty data and then drop caches:

```
# sync
# echo 3 > /proc/sys/vm/drop_caches
```

| Value | Drops |
|---|---|
| `1` | page cache |
| `2` | reclaimable slab objects, including dentries and inodes |
| `3` | both |

It only drops clean, unused objects, which is why `sync` comes first. It is documented in the kernel's `Documentation/admin-guide/sysctl/vm.rst`.

> **Note:** never do this on a production server to "free memory". Every application then rereads its files from disk, and performance drops until the cache warms up again.

> **Key idea:** a file system benchmark measures the cache or the disk depending on the working set size and on direct I/O. Know which one you want, use fio, and watch `iostat` to confirm it.
