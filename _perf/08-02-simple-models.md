---
title: "Simple models"
order: 2
level: file-systems
summary: "Three pictures of a file system: a box with operations going in, a memory cache in front of the disk, and a second cache on flash."
topics: ["interfaces", "cache hit", "cache miss", "L2ARC"]
takeaways:
  - "Treat the file system as a black box you time from outside: how long does each operation take?"
  - "A cache hit is served from RAM in microseconds; a miss goes to disk and then stays in the cache."
  - "Writes can land in the cache and reach the disk later (flushing)."
  - "A second-level cache on flash (L2ARC, bcache, dm-cache) helps random reads on slow disks, not all-flash servers."
---

## The file system as a box

The simplest model treats the file system as a black box. Applications send it operations; it sends I/O to the disks.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 144" role="img" aria-label="An application sends operations such as open, read, write, stat and fsync to the file system. This is logical I/O. The file system sends reads and writes to the disks. This is physical I/O.">
    <defs><marker id="fsmodel-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 60H268" marker-end="url(#fsmodel-head)" />
    <path class="edge" d="M470 60H588" marker-end="url(#fsmodel-head)" />
    <text class="edge-label" x="209" y="50">operations</text>
    <text class="edge-label" x="529" y="50">reads, writes</text>
    <text class="edge-label" x="209" y="134">logical I/O</text>
    <text class="edge-label" x="529" y="134">physical I/O</text>
    <g class="node node--proc"><rect x="1" y="38" width="148" height="44" rx="8" /><text x="75" y="60">application</text></g>
    <g class="node node--call"><rect x="270" y="20" width="198" height="84" rx="8" /><text x="369" y="50">file system</text><text x="369" y="76">(black box)</text></g>
    <g class="node node--muted"><rect x="590" y="38" width="148" height="44" rx="8" /><text x="664" y="60">disks</text></g>
    <path class="edge" d="M150 112V120H268V112" />
    <path class="edge" d="M470 112V120H588V112" />
  </svg>
  <figcaption>Logical I/O goes in on the left, physical I/O comes out on the right</figcaption>
</figure>

The operations are the familiar calls: `open`, `close`, `read`, `write`, `stat`, `fsync`, `mkdir`, `unlink`. Linux adds variants (`openat`, `pread64`, `readv`, `preadv2`, ...) that do the same jobs.

A black box is enough for a first, useful measurement: **how long each operation takes**. That is latency analysis, covered in [Analysis methods]({{ site.baseurl }}{% link _perf/08-07-analysis-methods.md %}).

## The file system cache

Inside the box, a cache in main memory serves most reads.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="A read goes to the cache in main memory. On a hit the data is returned straight away. On a miss the file system reads from disk, stores the data in the cache, and then returns it.">
    <defs><marker id="fscache-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 50H278" marker-end="url(#fscache-head)" />
    <path class="edge" d="M278 70H150" marker-end="url(#fscache-head)" />
    <path class="edge" d="M350 82V128" marker-end="url(#fscache-head)" />
    <path class="edge" d="M410 130V84" marker-end="url(#fscache-head)" />
    <path class="edge" d="M482 150H588" marker-end="url(#fscache-head)" />
    <text class="edge-label" x="214" y="40">read</text>
    <text class="edge-label" x="214" y="92">hit: data</text>
    <text class="edge-label" x="318" y="110">miss</text>
    <text class="edge-label" x="440" y="110">fill</text>
    <text class="edge-label" x="535" y="140">read</text>
    <g class="node node--proc"><rect x="1" y="38" width="148" height="44" rx="8" /><text x="75" y="60">application</text></g>
    <g class="node node--ok"><rect x="280" y="38" width="200" height="44" rx="8" /><text x="380" y="60">cache (RAM)</text></g>
    <g class="node node--call"><rect x="280" y="130" width="200" height="40" rx="8" /><text x="380" y="150">file system</text></g>
    <g class="node node--muted"><rect x="590" y="130" width="148" height="44" rx="8" /><text x="664" y="152">disk</text></g>
  </svg>
  <figcaption>A miss costs a disk read and leaves the data in the cache for next time</figcaption>
</figure>

| Event | What happens |
|---|---|
| **hit** | data comes from RAM, in microseconds |
| **miss** | data comes from disk, in hundreds of microseconds (flash) to milliseconds (spinning disk), and is then kept in the cache |
| **warm-up** | right after boot the cache is empty (cold) and misses are common; it fills as files are read |
| **write buffering** | writes can land in the cache and reach the disk later (**flushing**) |

Applications can skip the cache with **direct I/O**, covered in [Latency & caching]({{ site.baseurl }}{% link _perf/08-03-latency-and-caching.md %}).

## A second-level cache

Between RAM and the disks you can add a second, larger and slower cache, usually on flash.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 80" role="img" aria-label="A read checks the RAM cache first, then the flash second-level cache, then the disks. Each level is larger and slower than the one before.">
    <defs><marker id="fsl2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 44H198" marker-end="url(#fsl2-head)" />
    <path class="edge" d="M341 44H398" marker-end="url(#fsl2-head)" />
    <path class="edge" d="M541 44H598" marker-end="url(#fsl2-head)" />
    <text class="edge-label" x="370" y="30">miss</text>
    <text class="edge-label" x="570" y="30">miss</text>
    <g class="node node--proc"><rect x="1" y="22" width="138" height="44" rx="8" /><text x="70" y="44">read</text></g>
    <g class="node node--ok"><rect x="200" y="22" width="139" height="44" rx="8" /><text x="270" y="44">RAM cache</text></g>
    <g class="node node--ok"><rect x="400" y="22" width="139" height="44" rx="8" /><text x="470" y="44">flash cache</text></g>
    <g class="node node--muted"><rect x="600" y="22" width="139" height="44" rx="8" /><text x="670" y="44">disks</text></g>
  </svg>
  <figcaption>Each level is bigger and slower than the one above it</figcaption>
</figure>

| Implementation | Where |
|---|---|
| L2ARC | ZFS, behind its RAM cache (the ARC) |
| bcache | Linux block layer: an SSD in front of a hard disk |
| dm-cache (lvmcache) | device mapper, set up with LVM |

These pay off for random reads on slow disks. With an all-flash server there is little left to gain.

> **Key idea:** think of the file system as a box you time from outside, with a RAM cache inside that answers most reads. Every miss is a trip to the disk.
