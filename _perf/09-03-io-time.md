---
title: "I/O time & patterns"
order: 3
level: disks
summary: "Wait, service and request time, how slow disk I/O can get, the caches that avoid it, and the patterns that describe a workload: random or sequential, read/write mix, I/O size."
topics: ["service time", "await", "random I/O", "I/O size"]
takeaways:
  - "Request time is wait plus service; ask whether someone means kernel request time (`await`) or device service time."
  - "Estimated service time is utilization divided by IOPS, but only for a device that serves one I/O at a time, like one HDD."
  - "A disk returns cache hits and misses, so latency has two peaks and the average that `iostat` prints describes neither."
  - "Pattern matters a lot on HDDs (seeks), barely for SSD reads, and cannot be seen from offsets on virtual disks."
  - "Mostly reads call for more cache; mostly writes call for more or faster disks."
---

## Wait, service and request time

Every I/O spends time **waiting** in a queue, then being **served**. The two together are its **request time** (or response time). An I/O passes through two sets of queues, the kernel's and the disk's, so the same words get used for two different spans:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 186" role="img" aria-label="A timeline of one I/O. It waits in kernel queues from creation until it is issued to the device: that is block I/O wait time. Then it waits in the on-disk queue and is served by the disk: together that is block I/O service time, which equals the disk request time. The whole span from creation to completion is the block I/O request time, which iostat shows as r_await and w_await.">
    <path class="edge" d="M20 44V34H720V44" />
    <text class="edge-label" x="370" y="24">block I/O request time (iostat r_await, w_await)</text>
    <g class="node node--call"><rect x="20" y="54" width="300" height="44" rx="6" /><text x="170" y="76">kernel queues</text></g>
    <g class="node node--proc"><rect x="324" y="54" width="176" height="44" rx="6" /><text x="412" y="76">disk wait</text></g>
    <g class="node node--ok"><rect x="504" y="54" width="216" height="44" rx="6" /><text x="612" y="76">disk service</text></g>
    <path class="edge" d="M20 108V118H320V108" />
    <path class="edge" d="M324 108V118H720V108" />
    <text class="edge-label" x="170" y="136">block I/O wait</text>
    <text class="edge-label" x="522" y="136">block I/O service = disk request time</text>
    <path class="edge" d="M20 148V160M322 148V160M720 148V160" />
    <text class="edge-label" x="56" y="178">created</text>
    <text class="edge-label" x="322" y="178">issued to the disk</text>
    <text class="edge-label" x="680" y="178">completed</text>
  </svg>
  <figcaption>The kernel sees the whole bar but can't see inside the disk; the disk only sees its own part</figcaption>
</figure>

| Seen from | Term | From → to |
|---|---|---|
| kernel | **block I/O wait** | created and queued → issued to the device |
| kernel | **block I/O service** | issued → the device's completion interrupt |
| kernel | **block I/O request** | created → completed: the whole I/O |
| disk | **disk wait** | time in the on-disk queue |
| disk | **disk service** | time actually working on it; short for a cache hit |
| disk | **disk request** | disk wait + disk service = block I/O service |

When someone says "disk latency", ask which span they mean. Tools usually report block I/O request time (`iostat`'s `r_await` and `w_await`) or block I/O service time (tracing tools later in this section). Block I/O service time also includes any queueing in the driver and controller under the block layer, so it is not purely the disk.

### Working out service time

The kernel doesn't measure the disk's service time, but you can estimate the average:

```
service time = utilization / IOPS
```

A disk busy 50% of the time at 250 IOPS: 0.5 s / 250 = **2 ms** per I/O. This only holds for a device that serves one I/O at a time, like a single HDD. SSDs, NVMe drives and arrays serve many in parallel, and the result is wrong for them. Older `iostat` versions printed this estimate as `svctm`; current sysstat dropped it for that reason. To measure service time for real, trace each I/O's issue and completion (`biolatency` and friends, later in this section).

## Time scales

Disk latency spans six orders of magnitude. Typical values (check your own devices with a micro-benchmark):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 262" role="img" aria-label="Latency ranges on a logarithmic scale from 10 microseconds to 10 seconds. A disk cache hit takes 10 to 100 microseconds. An NVMe SSD read takes about 50 to 500 microseconds, a SATA SSD read 100 microseconds to 1 millisecond. An HDD sequential read takes about 0.5 to 2 milliseconds, a cloud network volume 0.5 to 5 milliseconds, an HDD random read 4 to 15 milliseconds. A random read on an HDD with a long queue takes 50 to 500 milliseconds, and the worst case for a RAID-5 virtual disk passes one second.">
    <text class="edge-label" x="125" y="22">cache hit</text>
    <g class="node node--ok"><rect x="250" y="10" width="80" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="50">NVMe SSD read</text>
    <g class="node node--proc"><rect x="306" y="38" width="80" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="78">SATA SSD read</text>
    <g class="node node--proc"><rect x="330" y="66" width="80" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="106">HDD sequential read</text>
    <g class="node node--call"><rect x="386" y="94" width="48" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="134">cloud network volume</text>
    <g class="node node--muted"><rect x="386" y="122" width="80" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="162">HDD random read</text>
    <g class="node node--call"><rect x="458" y="150" width="46" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="190">HDD random, long queue</text>
    <g class="node node--call"><rect x="546" y="178" width="80" height="16" rx="4" /></g>
    <text class="edge-label" x="125" y="218">RAID-5 virtual disk, worst</text>
    <g class="node node--call"><rect x="650" y="206" width="38" height="16" rx="4" /></g>
    <path class="edge" d="M250 234H730M250 230V238M330 230V238M410 230V238M490 230V238M570 230V238M650 230V238M730 230V238" />
    <text class="edge-label" x="250" y="256">10 µs</text>
    <text class="edge-label" x="330" y="256">100 µs</text>
    <text class="edge-label" x="410" y="256">1 ms</text>
    <text class="edge-label" x="490" y="256">10 ms</text>
    <text class="edge-label" x="570" y="256">100 ms</text>
    <text class="edge-label" x="650" y="256">1 s</text>
    <text class="edge-label" x="730" y="256">10 s</text>
  </svg>
  <figcaption>Each step on the axis is ten times slower than the last. Larger I/O sit at the right end of each range</figcaption>
</figure>

- At the slow end, **one** I/O can ruin a request. At the fast end, disk I/O only hurts in large numbers.
- What counts as "slow" depends on the workload. A database on local NVMe may care about 1 ms; a web app that already waits on the network may not notice 20 ms.
- A disk returns a mix of cache hits and misses, so its latency has **two peaks**. An average (which is what `iostat` prints) lands between them and describes neither. Look at a histogram.

## Caching

The fastest disk I/O is the one that never happens. Every layer tries to absorb reads and buffer writes. Above the disk driver, that is the page cache (see the file systems section). Below it:

| Cache | Example |
|---|---|
| block device cache | `dm-cache` or `bcache`: an SSD in front of an HDD |
| controller cache | RAM on a RAID card |
| storage array cache | gigabytes of RAM in an array |
| on-disk cache | the DRAM inside the drive |

## Random and sequential

Whether an I/O starts where the last one ended is the workload's **pattern**:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 136" role="img" aria-label="A row of ten disk blocks shown twice. In the sequential row, I/O 1 to 6 hit six neighboring blocks in order. In the random row, I/O 1 to 6 jump to scattered blocks.">
    <rect class="band" x="0" y="4" width="720" height="60" rx="10" />
    <rect class="band" x="0" y="72" width="720" height="60" rx="10" />
    <text class="band-label" x="16" y="34">Sequential</text>
    <text class="band-label" x="16" y="102">Random</text>
    <g class="node node--ok"><rect x="150" y="16" width="50" height="36" rx="6" /><text x="175" y="34">1</text></g>
    <g class="node node--ok"><rect x="206" y="16" width="50" height="36" rx="6" /><text x="231" y="34">2</text></g>
    <g class="node node--ok"><rect x="262" y="16" width="50" height="36" rx="6" /><text x="287" y="34">3</text></g>
    <g class="node node--ok"><rect x="318" y="16" width="50" height="36" rx="6" /><text x="343" y="34">4</text></g>
    <g class="node node--ok"><rect x="374" y="16" width="50" height="36" rx="6" /><text x="399" y="34">5</text></g>
    <g class="node node--ok"><rect x="430" y="16" width="50" height="36" rx="6" /><text x="455" y="34">6</text></g>
    <g class="node node--muted"><rect x="486" y="16" width="50" height="36" rx="6" /></g>
    <g class="node node--muted"><rect x="542" y="16" width="50" height="36" rx="6" /></g>
    <g class="node node--muted"><rect x="598" y="16" width="50" height="36" rx="6" /></g>
    <g class="node node--muted"><rect x="654" y="16" width="50" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="150" y="84" width="50" height="36" rx="6" /><text x="175" y="102">4</text></g>
    <g class="node node--muted"><rect x="206" y="84" width="50" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="262" y="84" width="50" height="36" rx="6" /><text x="287" y="102">2</text></g>
    <g class="node node--call"><rect x="318" y="84" width="50" height="36" rx="6" /><text x="343" y="102">6</text></g>
    <g class="node node--muted"><rect x="374" y="84" width="50" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="430" y="84" width="50" height="36" rx="6" /><text x="455" y="102">5</text></g>
    <g class="node node--muted"><rect x="486" y="84" width="50" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="542" y="84" width="50" height="36" rx="6" /><text x="567" y="102">1</text></g>
    <g class="node node--muted"><rect x="598" y="84" width="50" height="36" rx="6" /></g>
    <g class="node node--call"><rect x="654" y="84" width="50" height="36" rx="6" /><text x="679" y="102">3</text></g>
  </svg>
  <figcaption>Numbers are the order of the I/O. Sequential walks the disk; random jumps around it</figcaption>
</figure>

| Device | Does the pattern matter? |
|---|---|
| HDD | a lot: every jump costs a head seek plus part of a rotation, milliseconds each |
| SSD | barely for reads. Small random **writes** can still cost more, because flash rewrites in large units |
| virtual disk | you can't tell from offsets: the OS's addresses may not match the physical layout. Rising service time is often the only clue |

Sequential work is also called **streaming**, a word usually used for files.

## Read/write mix

The share of reads versus writes (by IOPS or bytes) points to different fixes:

- **mostly reads**: more cache helps most.
- **mostly writes**: more disks or faster disks help most, since writes must reach the media eventually.

Reads and writes often behave differently: random reads with sequential writes is common (copy-on-write filesystems write sequentially), and their sizes can differ too.

## I/O size

Bigger I/O move more bytes per operation, so throughput goes up, but each one takes longer. Look at the size distribution, not only the average (`rareq-sz` and `wareq-sz` in `iostat -x`).

- The size the disk sees is often not what the application asked for: the filesystem may add metadata or read ahead, the block layer may merge neighbors or split big requests (`/sys/block/DEV/queue/max_sectors_kb`).
- Flash drives can have favorite sizes, for example small reads and large writes. Find them in the vendor's documentation or with a micro-benchmark.

> **Key idea:** say which span "latency" covers: kernel queue plus device (request time) or device only (service time). Then describe the workload by pattern, read/write mix and I/O size, because the same disk can be fast for one and slow for another.
