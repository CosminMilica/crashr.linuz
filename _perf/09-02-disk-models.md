---
title: "Disk models"
order: 2
level: disks
summary: "Three simple pictures: a disk with a queue, a disk with a cache, and a controller between the CPUs and the disks."
topics: ["queue", "write-back cache", "HBA", "controller"]
takeaways:
  - "A disk is a queue in front of a server: the busier it gets, the longer each I/O waits, and firmware may reorder the queue."
  - "A write-back disk cache completes writes fast but loses data on power failure without a battery or capacitor."
  - "`cat /sys/block/sda/queue/write_cache` shows the mode, and `fsync()` makes the kernel send flush commands."
  - "The controller or HBA sits between the CPU and the storage links; NVMe puts its controller on the drive."
  - "Any of the queue, cache, controller or links can be the limit."
---

## A disk with a queue

A modern disk accepts several I/O at once. Each one either waits in the disk's own queue or is being served:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 100" role="img" aria-label="New I/O enter the on-disk queue, wait behind other I/O, are served one after another, and complete.">
    <defs><marker id="models-q-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M112 55H148" marker-end="url(#models-q-head)" />
    <path class="edge" d="M381 55H420" marker-end="url(#models-q-head)" />
    <path class="edge" d="M563 55H600" marker-end="url(#models-q-head)" />
    <text class="edge-label" x="265" y="13">on-disk queue</text>
    <g class="node node--muted"><rect x="1" y="35" width="110" height="40" rx="8" /><text x="56" y="55">new I/O</text></g>
    <g class="node node--muted"><rect x="150" y="22" width="230" height="66" rx="8" /></g>
    <g class="node node--call"><rect x="162" y="35" width="62" height="40" rx="6" /><text x="193" y="55">I/O</text></g>
    <g class="node node--call"><rect x="234" y="35" width="62" height="40" rx="6" /><text x="265" y="55">I/O</text></g>
    <g class="node node--call"><rect x="306" y="35" width="62" height="40" rx="6" /><text x="337" y="55">I/O</text></g>
    <g class="node node--ok"><rect x="422" y="35" width="140" height="40" rx="8" /><text x="492" y="55">service</text></g>
    <g class="node node--muted"><rect x="602" y="35" width="96" height="40" rx="8" /><text x="650" y="55">done</text></g>
  </svg>
  <figcaption>Like a checkout line: waiting time grows quickly as the line gets busy</figcaption>
</figure>

This is the shape queueing theory describes, so its rules apply: the busier the disk, the longer each I/O waits. The queue is not always first come, first served. The disk's firmware may reorder it: a rotating disk sorts I/O by position to save head travel, a flash drive may keep reads and writes apart.

## A disk with a cache

Most disks carry a little DRAM as a cache. A read that hits it comes back in microseconds; a miss goes to the media and takes as long as the media needs:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 112" role="img" aria-label="An I/O reaches the on-disk cache. A hit is answered straight from the cache. A miss goes on to the media, platters or flash, which is much slower.">
    <defs><marker id="models-c-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M102 82H198" marker-end="url(#models-c-head)" />
    <path class="edge" d="M392 82H458" marker-end="url(#models-c-head)" />
    <path class="edge" d="M295 62V30H51V60" marker-end="url(#models-c-head)" />
    <text class="edge-label" x="172" y="22">hit: microseconds</text>
    <text class="edge-label" x="425" y="72">miss</text>
    <g class="node node--proc"><rect x="1" y="62" width="100" height="40" rx="8" /><text x="51" y="82">I/O</text></g>
    <g class="node node--ok"><rect x="200" y="62" width="190" height="40" rx="8" /><text x="295" y="82">on-disk cache</text></g>
    <g class="node node--muted"><rect x="460" y="62" width="238" height="40" rx="8" /><text x="579" y="82">platters or flash</text></g>
  </svg>
  <figcaption>Hits and misses differ by orders of magnitude, so their average describes neither</figcaption>
</figure>

The cache also helps writes:

| Mode | A write completes when | Trade-off |
|---|---|---|
| **write-back** | the data reaches the cache | fast, but the data is lost on power failure unless a battery or capacitor protects the cache |
| **write-through** | the data reaches the media | safe, but every write pays the full media latency |

Linux tells you which mode a disk uses. For a volatile write-back cache, the kernel sends **flush** commands when you call `fsync()`, so your data still reaches the media:

```
$ cat /sys/block/sda/queue/write_cache
write back
```

## A controller in between

Disks don't plug straight into the CPU. A **disk controller**, also called a **host bus adapter** (HBA), bridges the CPU's bus and the storage links:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="The CPUs connect over PCIe to a disk controller, also called an HBA. The controller connects over SAS or SATA links to three disks.">
    <defs><marker id="models-h-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M102 100H198" marker-end="url(#models-h-head)" />
    <path class="edge" d="M372 100H470" />
    <path class="edge" d="M470 100V30H558" marker-end="url(#models-h-head)" />
    <path class="edge" d="M470 100H558" marker-end="url(#models-h-head)" />
    <path class="edge" d="M470 100V170H558" marker-end="url(#models-h-head)" />
    <text class="edge-label" x="150" y="90">PCIe</text>
    <text class="edge-label" x="420" y="90">SAS / SATA</text>
    <g class="node node--proc"><rect x="1" y="80" width="100" height="40" rx="8" /><text x="51" y="100">CPUs</text></g>
    <g class="node node--call"><rect x="200" y="80" width="170" height="40" rx="8" /><text x="285" y="100">controller</text></g>
    <g class="node node--muted"><rect x="560" y="10" width="158" height="40" rx="8" /><text x="639" y="30">disk</text></g>
    <g class="node node--muted"><rect x="560" y="80" width="158" height="40" rx="8" /><text x="639" y="100">disk</text></g>
    <g class="node node--muted"><rect x="560" y="150" width="158" height="40" rx="8" /><text x="639" y="170">disk</text></g>
  </svg>
  <figcaption>Four places to hit a limit: either link, the controller, or the disks</figcaption>
</figure>

An NVMe drive has its controller on the drive itself and sits directly on PCIe, so one of those links disappears. Controllers, RAID and links come back in [Interfaces & arrays]({{ site.baseurl }}{% link _perf/09-06-interfaces-and-arrays.md %}).

> **Key idea:** a disk is a queue in front of a server, often with a cache that makes some I/O very fast and leaves the rest slow. Between it and the CPUs sit a controller and two links, and any of them can be the limit.
