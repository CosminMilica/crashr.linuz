---
title: "Disk experiments"
order: 12
level: disks
summary: "Test disks with dd, hdparm, ioping and fio: direct I/O, queue depth, latency percentiles, and replaying a real workload."
topics: ["fio", "ioping", "dd", "direct I/O"]
takeaways:
  - "Use direct I/O and keep `iostat -xz 1` running, or you measure memory instead of the disk."
  - "Write tests on a device destroy data; use a test file or a disk you can wipe, and `readonly=1` in fio for read tests."
  - "`hdparm -T` measures memory and CPU; `-t` is the disk number, and `dd` keeps one I/O in flight so it understates NVMe."
  - "`ioping` is the only test light enough for production: one small read per second shows whether the disk is slow now."
  - "fio reports percentiles; check them with Little's law: in flight = IOPS times latency."
---

## Ground rules

- **Bypass the page cache.** Without direct I/O (`O_DIRECT`), you measure memory, not the disk. Every tool below has an option for it.
- **Keep `iostat -xz 1` running** in another terminal. It confirms what the disk really did: IOPS, size, latency, queue length.
- **Write tests destroy data** when they target a device. Write to a test file on a file system, or to a disk you can wipe. Read tests on a device are safe.
- Follow the micro-benchmark plan from [Disk methods]({{ site.baseurl }}{% link _perf/09-08-disk-methods.md %}): change one factor at a time.

## Ad hoc: dd

`dd` (see [dd]({{ site.baseurl }}{% link _modules/03-03-dd.md %})) is a quick sequential test, one I/O at a time:

```
# dd if=/dev/nvme0n1 of=/dev/null bs=1M count=4096 iflag=direct      # sequential read, safe
4294967296 bytes (4.3 GB, 4.0 GiB) copied, 1.98 s, 2.2 GB/s

$ dd if=/dev/zero of=/data/ddtest bs=1M count=2048 oflag=direct     # sequential write, to a file
2147483648 bytes (2.1 GB, 2.0 GiB) copied, 1.21 s, 1.8 GB/s
```

`iflag=direct` and `oflag=direct` open the input or output with `O_DIRECT`. The file test includes a little file system overhead; that's the price of not wiping a disk. `dd` keeps only one I/O in flight, so it understates SSDs and NVMe, which need many in flight to reach full speed.

> **Note:** the book suggests `raw` character devices to bypass the cache. The raw driver was removed in Linux 5.14; direct I/O is the way now.

## Custom load generators

To reproduce a specific pattern, write a small program that opens the device (or a file) with `O_DIRECT` and issues exactly the I/O you want. With `O_DIRECT`, the buffer address, offset and size must be multiples of the device's logical block size (`cat /sys/block/nvme0n1/queue/logical_block_size`), or the call fails with `EINVAL`. In higher-level languages, use the unbuffered system calls (`os.pread` in Python, not `file.read`). Before writing one, check whether a fio job file can do it.

## hdparm and ioping

`hdparm -Tt` gives two numbers:

```
# hdparm -Tt /dev/sda
/dev/sda:
 Timing cached reads:   21450 MB in  1.99 seconds = 10781.42 MB/sec
 Timing buffered disk reads: 1648 MB in  3.00 seconds = 549.12 MB/sec
```

`-T` reads from the Linux buffer cache, so it measures memory and CPU, not the disk. `-t` reads the device sequentially: that's the disk number.

`ioping` is `ping` for disks: one small read per second, with its latency.

```
# ioping -c 5 /dev/nvme0n1
4 KiB <<< /dev/nvme0n1 (block device 476.9 GiB): request=1 time=91.0 us (warmup)
4 KiB <<< /dev/nvme0n1 (block device 476.9 GiB): request=2 time=82.4 us
4 KiB <<< /dev/nvme0n1 (block device 476.9 GiB): request=3 time=101.7 us
4 KiB <<< /dev/nvme0n1 (block device 476.9 GiB): request=4 time=87.0 us
4 KiB <<< /dev/nvme0n1 (block device 476.9 GiB): request=5 time=90.1 us

--- /dev/nvme0n1 (block device 476.9 GiB) ioping statistics ---
4 requests completed in 361.2 us, 16 KiB read, 11.1 k iops, 43.3 MiB/s
generated 5 requests in 4.00 s, 20 KiB, 1 iops, 5.00 KiB/s
min/avg/max/mdev = 82.4 us / 90.3 us / 101.7 us / 7.6 us
```

The load is tiny (well under 1% `%util`), so you can run it on a production server to check whether a disk responds slowly **right now**. The other tools here drive the disk to 100%. Point it at a directory (`ioping -c 10 /var/lib/postgresql`) to test through the file system.

## fio: the standard benchmark

**fio** (flexible I/O tester) can generate almost any pattern: reads, writes or a mix, random or sequential, any size, any queue depth, on files or devices. Describe the test in a job file:

```
; randread.fio: 4 KiB random reads, 4 jobs x 32 in flight
[global]
filename=/dev/nvme0n1
readonly=1
direct=1
ioengine=io_uring
rw=randread
bs=4k
iodepth=32
numjobs=4
time_based=1
runtime=60
group_reporting=1

[randread]
```

| Option | Meaning |
|---|---|
| `filename` | a device, or a file (then add `size=10G`) |
| `readonly=1` | safety net: fio refuses to write |
| `direct=1` | `O_DIRECT`, no page cache |
| `ioengine` | how I/O is submitted: `io_uring` (kernel 5.1+), `libaio`, or `psync` (one at a time) |
| `rw` | `read`, `write`, `randread`, `randwrite`, `randrw` (with `rwmixread=70`) |
| `bs` | I/O size |
| `iodepth` × `numjobs` | I/O in flight: here 128 |
| `time_based`, `runtime` | run for 60 s, whatever the amount of data |

```
# fio randread.fio
randread: (groupid=0, jobs=4): err= 0: pid=5121: Mon Dec 21 11:02:14 2026
  read: IOPS=412k, BW=1609MiB/s (1687MB/s)(94.3GiB/60001msec)
    slat (nsec): min=671, max=88412, avg=1880.20, stdev=903.11
    clat (usec): min=14, max=4810, avg=308.41, stdev=87.92
     lat (usec): min=16, max=4812, avg=310.29, stdev=87.95
    clat percentiles (usec):
     |  1.00th=[  159],  5.00th=[  194], 10.00th=[  215], 20.00th=[  245],
     | 50.00th=[  302], 90.00th=[  412], 95.00th=[  453], 99.00th=[  562],
     | 99.90th=[  840], 99.99th=[ 1663]
[...]
```

| Line | Meaning |
|---|---|
| `IOPS`, `BW` | operations and bandwidth over the run |
| `slat` | submission latency: time to hand the I/O to the kernel |
| `clat` | completion latency: from submission to completion, mostly the device |
| `lat` | the total, `slat` + `clat` |
| `clat percentiles` | the distribution: p99 562 µs, p99.99 1.7 ms. Quote these, not only the average |

The numbers agree with each other: 128 I/O in flight ÷ 412,000 IOPS = 0.31 ms, the average latency. This is Little's law, and a good sanity check for any benchmark.

## Queue depth: more load, same disk

Run the same random-read test with 1, 2, 3, 4 and 5 I/O in flight on a hard disk and watch `iostat`:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 232" role="img" aria-label="Two bar charts for one hard disk under random reads with one to five I/O in flight. Reads per second grow slowly: 190, 255, 290, 310 and 322. Read latency grows steadily: 5.2, 7.8, 10.3, 12.9 and 15.5 milliseconds.">
    <path class="edge" d="M44 180H350" />
    <path class="edge" d="M404 180H710" />
    <g class="node node--proc"><rect x="60" y="102" width="40" height="78" rx="4" /></g>
    <text class="edge-label" x="80" y="94">190</text>
    <text class="edge-label" x="80" y="198">1</text>
    <g class="node node--proc"><rect x="118" y="75" width="40" height="105" rx="4" /></g>
    <text class="edge-label" x="138" y="67">255</text>
    <text class="edge-label" x="138" y="198">2</text>
    <g class="node node--proc"><rect x="176" y="61" width="40" height="119" rx="4" /></g>
    <text class="edge-label" x="196" y="53">290</text>
    <text class="edge-label" x="196" y="198">3</text>
    <g class="node node--proc"><rect x="234" y="52" width="40" height="128" rx="4" /></g>
    <text class="edge-label" x="254" y="44">310</text>
    <text class="edge-label" x="254" y="198">4</text>
    <g class="node node--proc"><rect x="292" y="47" width="40" height="133" rx="4" /></g>
    <text class="edge-label" x="312" y="39">322</text>
    <text class="edge-label" x="312" y="198">5</text>
    <g class="node node--call"><rect x="420" y="134" width="40" height="46" rx="4" /></g>
    <text class="edge-label" x="440" y="126">5.2</text>
    <text class="edge-label" x="440" y="198">1</text>
    <g class="node node--call"><rect x="478" y="112" width="40" height="68" rx="4" /></g>
    <text class="edge-label" x="498" y="104">7.8</text>
    <text class="edge-label" x="498" y="198">2</text>
    <g class="node node--call"><rect x="536" y="90" width="40" height="90" rx="4" /></g>
    <text class="edge-label" x="556" y="82">10.3</text>
    <text class="edge-label" x="556" y="198">3</text>
    <g class="node node--call"><rect x="594" y="67" width="40" height="113" rx="4" /></g>
    <text class="edge-label" x="614" y="59">12.9</text>
    <text class="edge-label" x="614" y="198">4</text>
    <g class="node node--call"><rect x="652" y="44" width="40" height="136" rx="4" /></g>
    <text class="edge-label" x="672" y="36">15.5</text>
    <text class="edge-label" x="672" y="198">5</text>
    <text class="edge-label" x="196" y="224">r/s, by I/O in flight</text>
    <text class="edge-label" x="556" y="224">r_await (ms), by I/O in flight</text>
  </svg>
  <figcaption><span class="flow-key flow-key--proc"></span>throughput flattens <span class="flow-key flow-key--call"></span>latency keeps climbing</figcaption>
</figure>

- `%util` is 100% from the first step: one I/O at a time keeps a hard disk busy.
- `aqu-sz` steps 1, 2, 3, 4, 5, following the load.
- IOPS still grow a little, because the disk reorders queued I/O to shorten seeks. Latency grows almost linearly: each new I/O mostly waits for the others.

An NVMe drive behaves differently: IOPS keep climbing up to dozens or hundreds in flight before latency takes off. Find that knee for your own disks with `iodepth`; it is the best operating point.

## Replaying a real workload

Micro-benchmarks miss the mix of a real workload. To reproduce it, record it with `blktrace` and replay it:

- **fio** replays blktrace files: merge them with `blkparse -i out -d out.bin`, then run fio with `read_iolog=out.bin` (and `replay_redirect=/dev/sdX` to target another disk).
- **blkreplay** is a dedicated toolkit for the same job, for larger replays and comparisons.

> **Note:** a replay repeats the same I/O at the same offsets. If the system has changed (more memory, another file system, a new cache), the real workload would have produced different I/O, so the result can mislead.

> **Key idea:** benchmark disks with direct I/O, watch `iostat` while you do, and vary one factor at a time. fio's percentiles and Little's law (in flight = IOPS × latency) tell you whether the numbers make sense; `ioping` is the one test light enough for production.
