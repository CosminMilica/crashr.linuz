---
title: "Disk vocabulary"
order: 1
level: disks
summary: "The words this section uses: virtual disk, transport, sector, I/O, disk commands, throughput, bandwidth and latency."
topics: ["sector", "IOPS", "throughput", "latency"]
takeaways:
  - "Disk I/O can take thousands of times longer than memory, so under load disks are where CPUs sit idle waiting."
  - "An I/O is a direction, an address and a size; commands like flush and TRIM are disk commands, not I/O."
  - "Throughput is the rate now and bandwidth is the hardware ceiling; for disks, latency means the whole I/O, not just the start."
  - "`lsblk -d -o NAME,LOG-SEC,PHY-SEC,ROTA` shows sector sizes and whether a disk spins (1) or is flash (0)."
  - "A write smaller than the physical sector costs the disk extra work."
---

## Why disks

A disk I/O can take thousands of times longer than a memory access. Under load, disks become the bottleneck: CPUs sit idle while threads wait for their reads and writes. Find and remove that wait and an application can get many times faster.

In this section, **disks** means a system's main storage devices: flash-based **SSDs** and rotating magnetic **HDDs**. SSDs are much faster, but they have their own ways of being slow.

You should already know how Linux names disks ([Device names]({{ site.baseurl }}{% link _modules/03-04-device-names.md %})), splits them into partitions ([Partitions]({{ site.baseurl }}{% link _modules/04-01-partitions.md %})) and which part of the kernel does what ([Who does what]({{ site.baseurl }}{% link _modules/04-05-who-does-what.md %})). Applications usually reach disks through a filesystem and its cache, which the file systems section covers; this section starts where the filesystem sends I/O to the device.

## The terms

| Term | Meaning |
|---|---|
| **virtual disk** | something the OS sees as one disk, but that is built from several disks or a slice of one: a hardware RAID volume, a cloud volume, an LVM volume |
| **transport** | the link that carries I/O and commands: SATA, SAS, PCIe, a network |
| **sector** | the smallest unit a disk reads or writes: 512 bytes on old disks, 4 KB on most current ones |
| **I/O** | strictly, a read or a write: a transfer of data |
| **disk command** | anything else you can ask a disk to do, such as flushing its cache or discarding unused blocks (TRIM) |
| **IOPS** | I/O operations per second |
| **throughput** | the data rate right now, in bytes per second |
| **bandwidth** | the highest data rate a transport or controller can carry; a hardware limit |
| **I/O latency** | how long one I/O takes from start to end. Where you start and stop the clock matters (see [I/O time]({{ site.baseurl }}{% link _perf/09-03-io-time.md %})) |
| **latency outlier** | an I/O far slower than the rest |

> **Note:** network people use "latency" for the time it takes to *start* an I/O, before the data moves. For disks it means the whole I/O.

## Anatomy of an I/O

Every disk I/O carries at least three things:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>read</code><small>direction</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>sector 2048</code><small>address (offset)</small></span>
    <span class="part part--plain"><code>  </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>4096 bytes</code><small>size</small></span>
  </div>
  <figcaption>Direction, where on the disk, and how much. Everything else (pattern, mix, sizes) comes from these</figcaption>
</figure>

Linux's block layer always counts addresses in 512-byte units, whatever the disk's real sector size. The disk reports two sizes:

```
$ lsblk -d -o NAME,SIZE,LOG-SEC,PHY-SEC,ROTA
NAME      SIZE LOG-SEC PHY-SEC ROTA
sda       3.6T     512    4096    1
nvme0n1 953.9G     512     512    0
```

| Column | Meaning |
|---|---|
| `LOG-SEC` | logical sector: the smallest unit the disk accepts |
| `PHY-SEC` | physical sector: what the disk really writes. Smaller writes cost it extra work |
| `ROTA` | `1` for a rotating disk, `0` for flash |

> **Key idea:** an I/O is a direction, an address and a size. Throughput is what you get now, bandwidth is the ceiling, and latency only means something once you say where it was measured.
