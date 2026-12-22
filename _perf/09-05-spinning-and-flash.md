---
title: "Spinning & flash"
order: 5
level: disks
summary: "How HDDs and SSDs work inside and where each gets slow: seek and rotation, the flash translation layer, write amplification, wear, and persistent memory."
topics: ["HDD", "SSD", "FTL", "TRIM"]
takeaways:
  - "A random HDD read pays seek, rotation and transfer; average rotation is 4.2 ms at 7,200 rpm."
  - "NCQ lets an HDD reorder queued I/O, so one distant I/O can wait long and become a latency outlier."
  - "SSD flash is written in pages but erased in whole blocks, so the FTL copies data around: write amplification."
  - "`fstrim` (TRIM) and free space keep SSDs fast; slow spells come from garbage collection, a full SLC buffer or throttling."
  - "More bits per cell means less endurance: SLC 50,000-100,000 P/E cycles, QLC around 1,000."
---

## Rotating disks (HDD)

An HDD stores bits magnetically on spinning **platters**. An arm moves **heads** across them; data sits in circular **tracks**, each split into sectors. Being mechanical, HDDs are slow at random I/O, but they still win on cost per terabyte for bulk and archive data.

Each random read pays three costs:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>seek</code><small>move the arm, ~2–10 ms</small></span>
    <span class="part part--plain"><code> + </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>rotation</code><small>wait for the sector, ~4 ms</small></span>
    <span class="part part--plain"><code> + </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>transfer</code><small>read the bits, fast</small></span>
  </div>
  <figcaption>Sequential I/O skips the first two: the next sector is already under the head</figcaption>
</figure>

On average the disk waits half a turn for the sector to come around:

| Speed | Half a turn |
|---|---|
| 5,400 rpm | 5.6 ms |
| 7,200 rpm | 4.2 ms |
| 10,000 rpm | 3.0 ms |
| 15,000 rpm | 2.0 ms |

Ways to cut seeks and rotation: cache to avoid the I/O, keep different workloads on different disks, use copy-on-write or log-structured layouts that turn writes sequential, and let the disk reorder its queue.

| Detail | What to know |
|---|---|
| **command queueing** | NCQ (SATA) and TCQ (SCSI) let the disk reorder queued I/O by position, like an elevator sweeping floors. A lone I/O far from the busy area can wait a long time: a latency outlier |
| **zoning** | outer tracks hold more sectors, so they are faster. Benchmarks using only the outer edge ("short-stroking") look better than real life |
| **sector size** | most disks use 4 KB physical sectors. "512e" disks still accept 512-byte writes, but have to read, modify and rewrite the 4 KB sector. Misaligned I/O touches two sectors (alignment is in [Partitions]({{ site.baseurl }}{% link _modules/04-01-partitions.md %})) |
| **error retries** | a sector that fails its checksum (ECC) is reread on the next turn, adding milliseconds. Rising error counts in `smartctl -a /dev/sda` warn of a dying disk |
| **slow disks** | some disks return I/O that takes over a second with no error at all. Vibration also slows disks |
| **SMR** | shingled recording overlaps tracks for about a quarter more capacity, but rewriting data means rewriting neighbors. Fine for archives, bad for random writes and RAID rebuilds. Linux shows zoned disks in `/sys/block/DEV/queue/zoned` |

The disk's firmware decides the real layout and hides it: the geometry it reports is synthetic, so you can't compute throughput from it.

## Solid-state drives (SSD)

An SSD stores data in **NAND flash**, with no moving parts: no seeks, no rotation, no vibration trouble, and random reads orders of magnitude faster than an HDD. Its quirks come from how flash is written:

- Reads and writes work on **pages** (a few KB).
- A page can only be written once it has been erased.
- Erasing works only on whole **blocks** of many pages (hundreds of KB to MB).

So writes are slower than reads, and the drive can't overwrite in place. Its controller runs a **flash translation layer** (FTL), a small log-structured filesystem of its own, that presents the usual "array of sectors":

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 190" role="img" aria-label="The host writes sector 7. The flash translation layer writes the new data to a free page in an erased block and marks the old page holding sector 7 as stale. Later, garbage collection copies valid pages out of a mostly stale block and erases it.">
    <defs><marker id="flash-ftl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 95H198" marker-end="url(#flash-ftl-head)" />
    <path class="edge" d="M352 95H400V35H448" marker-end="url(#flash-ftl-head)" />
    <path class="edge" d="M352 95H400V155H448" marker-end="url(#flash-ftl-head)" />
    <text class="edge-label" x="372" y="52">write</text>
    <text class="edge-label" x="355" y="146">invalidate</text>
    <g class="node node--proc"><rect x="1" y="75" width="150" height="40" rx="8" /><text x="76" y="95">write sector 7</text></g>
    <g class="node node--call"><rect x="200" y="75" width="150" height="40" rx="8" /><text x="275" y="95">FTL map</text></g>
    <g class="node node--ok"><rect x="450" y="15" width="288" height="40" rx="8" /><text x="594" y="35">free page, erased block</text></g>
    <g class="node node--muted"><rect x="450" y="135" width="288" height="40" rx="8" /><text x="594" y="155">old page: now stale</text></g>
  </svg>
  <figcaption>Garbage collection later copies the still-valid pages out of a block and erases it, adding writes nobody asked for</figcaption>
</figure>

Those extra internal copies are **write amplification**. It is worst for small random writes and for nearly full drives, where the FTL has few free blocks to work with. **TRIM** (discard) tells the drive which sectors are no longer used, so it doesn't copy dead data around: run `fstrim` regularly (`fstrim.timer`) or mount with `discard`.

### Flash types and wear

Each flash block survives a limited number of program/erase cycles. Storing more bits per cell raises capacity and lowers endurance:

| Type | Bits per cell | Rough P/E cycles |
|---|---|---|
| SLC | 1 | 50,000–100,000 |
| MLC | 2 | 5,000–10,000 |
| TLC | 3 | ~3,000 |
| QLC | 4 | ~1,000 |

Current drives stack cells in layers (3D NAND), mostly TLC and QLC. The controller spreads writes evenly (**wear leveling**) and keeps spare blocks (**overprovisioning**). Vendors rate endurance in TBW or drive writes per day; `nvme smart-log /dev/nvme0` shows `percentage_used`.

### Where SSDs get slow

| Symptom | Cause |
|---|---|
| periodic latency spikes | garbage collection running under your I/O |
| writes collapse after a few GB | consumer TLC/QLC drives buffer writes in a small fast SLC area; once it fills, you get raw QLC speed |
| slower when nearly full | fewer free blocks, more write amplification |
| outliers on old drives | weaker cells need ECC retries |
| throughput drops under heavy load | thermal throttling, common on NVMe drives without cooling |

NVMe is a faster interface for the same flash, not a different medium: see [Interfaces & arrays]({{ site.baseurl }}{% link _perf/09-06-interfaces-and-arrays.md %}).

## Persistent memory

**Persistent memory** is byte-addressable and keeps its data without power, sitting between DRAM and flash in speed:

- **Battery- or capacitor-backed DRAM**: used as the write-back cache in RAID controllers and storage arrays.
- **3D XPoint (Intel Optane)**: around 10 µs, with steady latency, sold as SSDs and as memory modules. Intel discontinued it in 2022, so you meet it only in existing systems.

Linux exposes persistent memory modules as `/dev/pmem0` (managed with `ndctl`), and filesystems mounted with `-o dax` map it straight into memory, skipping the page cache.

> **Key idea:** HDDs are slow at random I/O because of seek and rotation. SSDs are fast at reads, and slow down on writes because flash erases in big blocks: write amplification, garbage collection and wear. TRIM and free space keep them fast.
